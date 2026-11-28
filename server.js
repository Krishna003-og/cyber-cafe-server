const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json());

// Rate: $6.00 per hour ($0.10 per minute)
const COST_PER_SECOND = 6.00 / 3600; 

// Mock Database
const users = {
  "alex": { username: "alex", password: "123", balance: 5.00 },
  "sam":  { username: "sam",  password: "123", balance: 0.05 }
};

const transactions = [];
const activePCs = {};

// Serve the Upgraded Admin Dashboard at root
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>CyberCafe Command Hub</title>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
      <style>
        :root {
          --bg-main: #0b0f19;
          --bg-card: #111827;
          --border-color: #1f2937;
          --accent-cyan: #38bdf8;
          --accent-green: #4ade80;
          --accent-red: #f87171;
          --text-main: #f9fafb;
          --text-muted: #9ca3af;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Inter', sans-serif; }
        body { background-color: var(--bg-main); color: var(--text-main); padding: 30px; }
        header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px; }
        header h1 { font-size: 24px; font-weight: 700; color: var(--accent-cyan); letter-spacing: 0.5px; }
        .badge { background: rgba(56, 189, 248, 0.1); color: var(--accent-cyan); padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; }
        .grid { display: grid; grid-template-columns: 2fr 1fr; gap: 24px; }
        @media (max-width: 1024px) { .grid { grid-template-columns: 1fr; } }
        .card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 12px; padding: 24px; margin-bottom: 24px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
        .card h2 { font-size: 16px; font-weight: 600; margin-bottom: 16px; color: var(--text-main); display: flex; align-items: center; gap: 8px; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { text-align: left; padding: 10px 12px; font-size: 12px; font-weight: 600; color: var(--text-muted); border-bottom: 1px solid var(--border-color); text-transform: uppercase; }
        td { padding: 12px; font-size: 14px; border-bottom: 1px solid var(--border-color); }
        tr:last-child td { border-bottom: none; }
        input, select { background: #030712; border: 1px solid var(--border-color); color: var(--text-main); padding: 10px 14px; border-radius: 8px; font-size: 14px; width: 100%; margin-bottom: 12px; outline: none; transition: border-color 0.2s; }
        input:focus, select:focus { border-color: var(--accent-cyan); }
        .form-row { display: flex; gap: 10px; }
        button { background: var(--accent-cyan); color: #030712; border: none; padding: 10px 16px; border-radius: 8px; font-weight: 600; font-size: 14px; cursor: pointer; transition: opacity 0.2s, transform 0.1s; width: 100%; }
        button:hover { opacity: 0.9; }
        button:active { transform: scale(0.98); }
        button.danger { background: var(--accent-red); color: white; width: auto; padding: 6px 12px; font-size: 12px; }
        button.success { background: var(--accent-green); width: auto; padding: 6px 12px; font-size: 12px; }
        .status-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: 600; }
        .status-locked { background: rgba(248, 113, 113, 0.1); color: var(--accent-red); }
        .status-unlocked { background: rgba(74, 222, 128, 0.1); color: var(--accent-green); }
        .empty-state { color: var(--text-muted); text-align: center; padding: 24px; font-size: 14px; }
      </style>
    </head>
    <body>
      <header>
        <h1>⚡ CyberCafe Command Hub</h1>
        <div class="badge">SYSTEM ONLINE</div>
      </header>

      <div class="grid">
        <div>
          <div class="card">
            <h2>🖥️ Active Terminals</h2>
            <div style="overflow-x: auto;">
              <table id="pcTable">
                <tr><th>Terminal Name</th><th>Status</th><th>Session User</th><th>Action</th></tr>
              </table>
            </div>
          </div>
        </div>

        <div>
          <div class="card">
            <h2>➕ Register New Member</h2>
            <input id="newUsername" placeholder="Username">
            <input id="newPassword" type="password" placeholder="Password">
            <input id="newBalance" type="number" placeholder="Initial Balance ($)" value="10">
            <button onclick="createUser()">Create Account</button>
          </div>

          <div class="card">
            <h2>💳 Wallet Top-Up</h2>
            <input id="topupUser" placeholder="Username">
            <input id="topupAmount" type="number" placeholder="Amount ($)" value="5">
            <button onclick="topUp()" style="background: #10b981; color: white;">Add Funds</button>
          </div>

          <div class="card">
            <h2>👥 Member Accounts</h2>
            <div style="overflow-x: auto; max-height: 250px; overflow-y: auto;">
              <table id="userTable">
                <tr><th>Username</th><th>Balance</th></tr>
              </table>
            </div>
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
          const pcs = Object.values(data.activePCs);
          
          if (pcs.length === 0) {
            pcTable.innerHTML = '<tr><td colspan="4" class="empty-state">No client terminals connected.</td></tr>';
          } else {
            pcTable.innerHTML = '<tr><th>Terminal Name</th><th>Status</th><th>Session User</th><th>Action</th></tr>';
            pcs.forEach(pc => {
              let actionHtml = '';
              if (pc.status === 'LOCKED') {
                let userOptions = Object.keys(data.users).map(u => '<option value="' + u + '">' + u + ' ($' + data.users[u].balance.toFixed(2) + ')</option>').join('');
                actionHtml = '<div style="display:flex; gap:6px;"><select id="user-select-' + pc.socketId + '" style="margin:0; padding:6px;">' + userOptions + '</select>' +
                             '<button class="success" onclick="remoteUnlock(\'' + pc.socketId + '\')">Unlock</button></div>';
              } else {
                actionHtml = '<button class="danger" onclick="forceLock(\'' + pc.socketId + '\')">Force Lock</button>';
              }

              pcTable.innerHTML += '<tr>' +
                '<td style="font-weight:600;">' + pc.pcName + '</td>' +
                '<td><span class="status-pill ' + (pc.status === 'LOCKED' ? 'status-locked' : 'status-unlocked') + '">' + pc.status + '</span></td>' +
                '<td>' + (pc.user || '-') + '</td>' +
                '<td>' + actionHtml + '</td>' +
              '</tr>';
            });
          }

          const userTable = document.getElementById('userTable');
          userTable.innerHTML = '<tr><th>Username</th><th>Balance</th></tr>';
          Object.values(data.users).forEach(u => {
            userTable.innerHTML += '<tr><td>' + u.username + '</td><td style="color: var(--accent-green); font-weight:600;">$' + u.balance.toFixed(2) + '</td></tr>';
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
          const res = await fetch('/api/topup', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, amount })
          });
          const data = await res.json();
          if(data.error) alert(data.error);
          else {
            document.getElementById('topupUser').value = '';
            document.getElementById('topupAmount').value = '';
            loadData();
          }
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
          loadData();
        }

        setInterval(loadData, 2000);
        loadData();
      </script>
    </body>
    </html>
  `);
});

app.get('/api/status', (req, res) => {
  res.json({ users, activePCs, transactions: transactions.slice(-10) });
});

app.post('/api/create-user', (req, res) => {
  const { username, password, balance } = req.body;
  if (!username || !password) return res.status(400).json({ error: "Username and password required" });
  if (users[username]) return res.status(400).json({ error: "User already exists" });

  users[username] = { username, password, balance: parseFloat(balance) || 0.00 };
  io.emit('admin_update');
  res.json({ success: true });
});

app.post('/api/topup', (req, res) => {
  const { username, amount } = req.body;
  if (!users[username]) return res.status(404).json({ error: "User not found" });
  
  users[username].balance += parseFloat(amount);
  io.emit('admin_update');
  res.json({ success: true, newBalance: users[username].balance });
});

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

io.on('connection', (socket) => {
  socket.on('register_pc', (data) => {
    activePCs[socket.id] = { socketId: socket.id, pcName: data.pcName, status: "LOCKED", user: null };
    io.emit('admin_update');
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