const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json());

const COST_PER_SECOND = 6.00 / 3600; 

const users = {
  "alex": { username: "alex", password: "123", balance: 5.00 },
  "sam":  { username: "sam",  password: "123", balance: 0.05 }
};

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
        header h1 { font-size: 24px; font-weight: 700; color: var(--accent-cyan); }
        .badge { background: rgba(56, 189, 248, 0.1); color: var(--accent-cyan); padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; }
        .grid { display: grid; grid-template-columns: 2fr 1fr; gap: 24px; }
        .card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 12px; padding: 24px; margin-bottom: 24px; }
        .card h2 { font-size: 16px; font-weight: 600; margin-bottom: 16px; color: var(--text-main); }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { text-align: left; padding: 10px 12px; font-size: 12px; font-weight: 600; color: var(--text-muted); border-bottom: 1px solid var(--border-color); text-transform: uppercase; }
        td { padding: 12px; font-size: 14px; border-bottom: 1px solid var(--border-color); }
        input, select { background: #030712; border: 1px solid var(--border-color); color: var(--text-main); padding: 10px 14px; border-radius: 8px; font-size: 14px; width: 100%; margin-bottom: 12px; outline: none; }
        button { background: var(--accent-cyan); color: #030712; border: none; padding: 10px 16px; border-radius: 8px; font-weight: 600; font-size: 14px; cursor: pointer; width: 100%; }
        button.danger { background: var(--accent-red); color: white; width: auto; padding: 6px 12px; font-size: 12px; }
        button.success { background: var(--accent-green); width: auto; padding: 6px 12px; font-size: 12px; }
        .status-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: 600; }
        .status-locked { background: rgba(248, 113, 113, 0.1); color: var(--accent-red); }
        .status-unlocked { background: rgba(74, 222, 128, 0.1); color: var(--accent-green); }
        .empty-state { color: var(--text-muted); text-align: center; padding: 24px; }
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
            <table id="pcTable">
              <tr><th>Terminal Name</th><th>Status</th><th>Session User</th><th>Action</th></tr>
            </table>
          </div>
        </div>
        <div>
          <div class="card">
            <h2>👥 Member Accounts</h2>
            <table id="userTable">
              <tr><th>Username</th><th>Balance</th></tr>
            </table>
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

        async function remoteUnlock(socketId) {
          const username = document.getElementById('user-select-' + socketId).value;
          await fetch('/api/remote-unlock', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ socketId, username })
          });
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

app.get('/api/status', async (req, res) => {
  const sockets = await io.fetchSockets();
  const activePCs = {};
  for (const s of sockets) {
    if (s.data && s.data.pcName) {
      activePCs[s.id] = {
        socketId: s.id,
        pcName: s.data.pcName,
        status: s.data.status || "LOCKED",
        user: s.data.user || null
      };
    }
  }
  res.json({ users, activePCs });
});

app.post('/api/remote-unlock', async (req, res) => {
  const { socketId, username } = req.body;
  const user = users[username];
  const sockets = await io.fetchSockets();
  const targetSocket = sockets.find(s => s.id === socketId);

  if (!targetSocket || !user) return res.status(404).json({ error: "Not found" });

  targetSocket.data.status = "UNLOCKED";
  targetSocket.data.user = username;
  
  targetSocket.emit('unlock_pc', { username, balance: user.balance });
  io.emit('admin_update');
  res.json({ success: true });
});

app.post('/api/force-lock', async (req, res) => {
  const { socketId } = req.body;
  const sockets = await io.fetchSockets();
  const targetSocket = sockets.find(s => s.id === socketId);

  if (targetSocket) {
    targetSocket.data.status = "LOCKED";
    targetSocket.data.user = null;
    targetSocket.emit('lock_pc', { reason: "Locked by Admin" });
    io.emit('admin_update');
  }
  res.json({ success: true });
});

io.on('connection', (socket) => {
  socket.data.status = "LOCKED";
  socket.data.user = null;

  socket.on('register_pc', (data) => {
    socket.data.pcName = data.pcName;
    console.log(`PC Registered: ${data.pcName} (${socket.id})`);
    io.emit('admin_update');
  });

  socket.disconnectSockets = () => {};
});

// Billing Loop
setInterval(async () => {
  const sockets = await io.fetchSockets();
  for (const socket of sockets) {
    if (socket.data.status === "UNLOCKED" && socket.data.user) {
      const user = users[socket.data.user];
      if (user) {
        user.balance -= COST_PER_SECOND;
        if (user.balance <= 0) {
          user.balance = 0;
          socket.data.status = "LOCKED";
          socket.data.user = null;
          socket.emit('lock_pc', { reason: "Balance exhausted" });
          io.emit('admin_update');
        } else {
          socket.emit('balance_tick', { balance: user.balance });
        }
      }
    }
  }
}, 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));