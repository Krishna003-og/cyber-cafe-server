const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json());

// Rate: $6.00 per hour ($0.10 per minute)
const COST_PER_SECOND = 6.00 / 3600; 

// Mock Database (Replace with PostgreSQL in production)
const users = {
  "alex": { username: "alex", password: "123", balance: 5.00 },
  "sam":  { username: "sam",  password: "123", balance: 0.05 } // Low balance for quick lock testing!
};

const transactions = [];
const activePCs = {}; // Tracks connected PCs: { socketId: { pcName, status, user } }

// Serve the Admin Dashboard directly at the root URL
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Cafe Admin Dashboard</title>
      <style>
        body { font-family: system-ui, sans-serif; background: #121212; color: #fff; padding: 20px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
        .card { background: #1e1e1e; padding: 20px; border-radius: 8px; border: 1px solid #333; }
        button { background: #2563eb; color: white; border: none; padding: 8px 12px; border-radius: 4px; cursor: pointer; }
        button.danger { background: #dc2626; }
        input { padding: 8px; border-radius: 4px; border: 1px solid #444; background: #2a2a2a; color: white; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        td, th { padding: 10px; border-bottom: 1px solid #333; text-align: left; }
      </style>
    </head>
    <body>
      <h1>Cyber Cafe Admin Panel</h1>
      <div class="grid">
        <div class="card">
          <h2>Connected PCs</h2>
          <table id="pcTable"><tr><th>PC Name</th><th>Status</th><th>Active User</th><th>Action</th></tr></table>
        </div>
        <div class="card">
          <h2>Member Wallets</h2>
          <div style="margin-bottom: 15px;">
            <input id="topupUser" placeholder="Username (e.g. alex)">
            <input id="topupAmount" type="number" placeholder="Amount ($)">
            <button onclick="topUp()">Add Funds</button>
          </div>
          <table id="userTable"><tr><th>Username</th><th>Balance</th></tr></table>
        </div>
      </div>

      <script src="/socket.io/socket.io.js"></script>
      <script>
        const socket = io();
        socket.on('admin_update', loadData);

        async function loadData() {
          const res = await fetch('/api/status');
          const data = await res.json();

          const pcTable = document.getElementById('pcTable');
          pcTable.innerHTML = '<tr><th>PC Name</th><th>Status</th><th>Active User</th><th>Action</th></tr>';
          Object.values(data.activePCs).forEach(pc => {
            pcTable.innerHTML += `<tr>
              <td>${pc.pcName}</td>
              <td style="color:${pc.status === 'LOCKED' ? '#f87171' : '#4ade80'}">${pc.status}</td>
              <td>${pc.user || '-'}</td>
              <td>${pc.status === 'UNLOCKED' ? `<button class="danger" onclick="forceLock('${pc.socketId}')">Force Lock</button>` : ''}</td>
            </tr>`;
          });

          const userTable = document.getElementById('userTable');
          userTable.innerHTML = '<tr><th>Username</th><th>Balance</th></tr>';
          Object.values(data.users).forEach(u => {
            userTable.innerHTML += `<tr><td>${u.username}</td><td>$${u.balance.toFixed(2)}</td></tr>`;
          });
        }

        async function topUp() {
          const username = document.getElementById('topupUser').value;
          const amount = document.getElementById('topupAmount').value;
          await fetch('/api/topup', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, amount })
          });
          loadData();
        }

        async function forceLock(socketId) {
          await fetch('/api/force-lock', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ socketId })
          });
        }

        setInterval(loadData, 2000);
        loadData();
      </script>
    </body>
    </html>
  `);
});

// Admin API: Get current system state
app.get('/api/status', (req, res) => {
  res.json({ users, activePCs, transactions: transactions.slice(-10) });
});

// Admin API: Top up member wallet
app.post('/api/topup', (req, res) => {
  const { username, amount } = req.body;
  if (!users[username]) return res.status(404).json({ error: "User not found" });
  
  const addAmount = parseFloat(amount);
  users[username].balance += addAmount;
  transactions.push({ user: username, amount: `+${addAmount.toFixed(2)}`, type: "TOP_UP", time: new Date().toLocaleTimeString() });
  
  io.emit('admin_update');
  res.json({ success: true, newBalance: users[username].balance });
});

// Admin API: Force Lock a PC remotely
app.post('/api/force-lock', (req, res) => {
  const { socketId } = req.body;
  if (activePCs[socketId]) {
    activePCs[socketId].status = "LOCKED";
    activePCs[socketId].user = null;
    io.to(socketId).emit('lock_pc', { reason: "Locked by Admin" });
    io.emit('admin_update');
  }
  res.json({ success: true });
});

// Real-Time WebSocket Connection for PC Clients
io.on('connection', (socket) => {
  console.log(`New connection: ${socket.id}`);

  // PC registers itself on startup
  socket.on('register_pc', (data) => {
    activePCs[socket.id] = { socketId: socket.id, pcName: data.pcName, status: "LOCKED", user: null };
    io.emit('admin_update');
  });

  // Member attempts to log in on the PC Lock Screen
  socket.on('member_login', ({ username, password }) => {
    const user = users[username];
    if (!user || user.password !== password) {
      return socket.emit('login_error', "Invalid username or password");
    }
    if (user.balance <= 0.01) {
      return socket.emit('login_error', "Insufficient wallet balance. Please top up at front desk.");
    }

    activePCs[socket.id].status = "UNLOCKED";
    activePCs[socket.id].user = username;
    socket.emit('unlock_pc', { username, balance: user.balance });
    io.emit('admin_update');
  });

  // Member logs out manually
  socket.on('member_logout', () => {
    if (activePCs[socket.id]) {
      activePCs[socket.id].status = "LOCKED";
      activePCs[socket.id].user = null;
      socket.emit('lock_pc', { reason: "Logged out" });
      io.emit('admin_update');
    }
  });

  // PC disconnects (unplugged or closed)
  socket.on('disconnect', () => {
    delete activePCs[socket.id];
    io.emit('admin_update');
  });
});

// Server-Side Time Tracking & Billing Loop (Runs every 1 second)
setInterval(() => {
  for (const [socketId, pc] of Object.entries(activePCs)) {
    if (pc.status === "UNLOCKED" && pc.user) {
      const user = users[pc.user];
      user.balance -= COST_PER_SECOND;

      if (user.balance <= 0) {
        user.balance = 0;
        pc.status = "LOCKED";
        pc.user = null;
        transactions.push({ user: user.username, amount: "0.00", type: "DEPLETED", time: new Date().toLocaleTimeString() });
        io.to(socketId).emit('lock_pc', { reason: "Wallet balance reached $0.00" });
        io.emit('admin_update');
      } else {
        // Send live balance update to the PC
        io.to(socketId).emit('balance_tick', { balance: user.balance });
      }
    }
  }
}, 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
// Admin API: Remote Unlock a PC for a specific user
app.post('/api/remote-unlock', (req, res) => {
  const { socketId, username } = req.body;
  const user = users[username];

  if (!activePCs[socketId]) return res.status(404).json({ error: "PC not found" });
  if (!user) return res.status(404).json({ error: "User not found" });
  if (user.balance <= 0.01) return res.status(400).json({ error: "Insufficient balance" });

  activePCs[socketId].status = "UNLOCKED";
  activePCs[socketId].user = username;

  io.to(socketId).emit('unlock_pc', { username, balance: user.balance });
  io.emit('admin_update');
  res.json({ success: true });
});
