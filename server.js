const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json());

// Rate: $6.00 per hour ($0.10 per minute)
const COST_PER_SECOND = 6.00 / 3600; 

// Mock Database (Replace with PostgreSQL in production)
const users = {
  "alex": { username: "alex", password: "123", balance: 5.00 },
  "sam":  { username: "sam",  password: "123", balance: 0.05 }
};

const transactions = [];
const activePCs = {};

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
        .card { background: #1e1e1e; padding: 20px; border-radius: 8px; border: 1px solid #333; margin-bottom: 20px; }
        button { background: #2563eb; color: white; border: none; padding: 6px 10px; border-radius: 4px; cursor: pointer; }
        button.danger { background: #dc2626; }
        button.success { background: #16a34a; }
        input, select { padding: 6px; border-radius: 4px; border: 1px solid #444; background: #2a2a2a; color: white; margin-right: 5px; margin-bottom: 5px; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        td, th { padding: 10px; border-bottom: 1px solid #333; text-align: left; }
      </style>
    </head>
    <body>
      <h1>Cyber Cafe Admin Panel</h1>
      <div class="grid">
        <div>
          <div class="card">
            <h2>Connected PCs</h2>
            <table id="pcTable"><tr><th>PC Name</th><th>Status</th><th>Active User</th><th>Action</th></tr></table>
          </div>
        </div>
        <div>
          <div class="card">
            <h2>Create New User</h2>
            <input id="newUsername" placeholder="Username">
            <input id="newPassword" type="password" placeholder="Password">
            <input id="newBalance" type="number" placeholder="Initial Balance ($)" value="10">
            <button class="success" onclick="createUser()">Create User</button>
          </div>
          <div class="card">
            <h2>Member Wallets & Top Up</h2>
            <div style="margin-bottom: 15px;">
              <input id="topupUser" placeholder="Username">
              <input id="topupAmount" type="number" placeholder="Amount ($)">
              <button onclick="topUp()">Add Funds</button>
            </div>
            <table id="userTable"><tr><th>Username</th><th>Balance</th></tr></table>
          </div>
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
            let actionHtml = '';
            if (pc.status === 'LOCKED') {
              let userOptions = Object.keys(data.users).map(u => '<option value="' + u + '">' + u + ' ($' + data.users[u].balance.toFixed(2) + ')</option>').join('');
              actionHtml = '<select id="user-select-' + pc.socketId + '">' + userOptions + '</select>' +
                           '<button class="success" onclick="remoteUnlock(\'' + pc.socketId + '\')">Unlock</button>';
            } else {
              actionHtml = '<button class="danger" onclick="forceLock(\'' + pc.socketId + '\')">Force Lock</button>';
            }

            pcTable.innerHTML += '<tr>' +
              '<td>' + pc.pcName + '</td>' +
              '<td style="color:' + (pc.status === 'LOCKED' ? '#f87171' : '#4ade80') + '">' + pc.status + '</td>' +
              '<td>' + (pc.user || '-') + '</td>' +
              '<td>' + actionHtml + '</td>' +
            '</tr>';
          });

          const userTable = document.getElementById('userTable');
          userTable.innerHTML = '<tr><th>Username</th><th>Balance</th></tr>';
          Object.values(data.users).forEach(u => {
            userTable.innerHTML += '<tr><td>' + u.username + '</td><td>$' + u.balance.toFixed(2) + '</td></tr>';
          });
        }

        async function createUser() {
          const username = document.getElementById('newUsername').value;
          const password = document.getElementById('newPassword').value;
          const balance = document.getElementById('newBalance').value;
          const res = await fetch('/api/create-user', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, balance })
          });
          const data = await res.json();
          if(data.error) alert(data.error);
          else {
            document.getElementById('newUsername').value = '';
            document.getElementById('newPassword').value = '';
            loadData();
          }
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

        async function remoteUnlock(socketId) {
          const selectElem = document.getElementById('user-select-' + socketId);
          const username = selectElem.value;
          const res = await fetch('/api/remote-unlock', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ socketId, username })
          });
          const data = await res.json();
          if(data.error) alert(data.error);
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

// API: Status
app.get('/api/status', (req, res) => {
  res.json({ users, activePCs, transactions: transactions.slice(-10) });
});

// API: Create User
app.post('/api/create-user', (req, res) => {
  const { username, password, balance } = req.body;
  if (!username || !password) return res.status(400).json({ error: "Username and password required" });
  if (users[username]) return res.status(400).json({ error: "User already exists" });

  users[username] = { username, password, balance: parseFloat(balance) || 0.00 };
  io.emit('admin_update');
  res.json({ success: true });
});

// API: Top up
app.post('/api/topup', (req, res) => {
  const { username, amount } = req.body;
  if (!users[username]) return res.status(404).json({ error: "User not found" });
  
  const addAmount = parseFloat(amount);
  users[username].balance += addAmount;
  io.emit('admin_update');
  res.json({ success: true, newBalance: users[username].balance });
});

// API: Remote Unlock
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

// API: Force Lock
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

// Socket Handling
io.on('connection', (socket) => {
  socket.on('register_pc', (data) => {
    activePCs[socket.id] = { socketId: socket.id, pcName: data.pcName, status: "LOCKED", user: null };
    io.emit('admin_update');
  });

  socket.on('member_logout', () => {
    if (activePCs[socket.id]) {
      activePCs[socket.id].status = "LOCKED";
      activePCs[socket.id].user = null;
      io.to(socketId).emit('lock_pc', { reason: "Logged out" });
      io.emit('admin_update');
    }
  });

  socket.on('disconnect', () => {
    delete activePCs[socket.id];
    io.emit('admin_update');
  });
});

// Billing Loop
setInterval(() => {
  for (const [socketId, pc] of Object.entries(activePCs)) {
    if (pc.status === "UNLOCKED" && pc.user) {
      const user = users[pc.user];
      user.balance -= COST_PER_SECOND;

      if (user.balance <= 0) {
        user.balance = 0;
        pc.status = "LOCKED";
        pc.user = null;
        io.to(socketId).emit('lock_pc', { reason: "Wallet balance reached $0.00" });
        io.emit('admin_update');
      } else {
        io.to(socketId).emit('balance_tick', { balance: user.balance });
      }
    }
  }
}, 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));