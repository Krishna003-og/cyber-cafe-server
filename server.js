const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json());

const RATE_PER_SECOND = 6.00 / 3600;

const members = {
  "alex":   { username: "alex",   password: "123", balance: 15.00 },
  "sam":    { username: "sam",    password: "123", balance: 8.50 },
  "jordan": { username: "jordan", password: "123", balance: 20.00 }
};

app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>CyberSphere // Enterprise Command OS</title>
      <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
      <style>
        :root {
          --bg-base: #060913;
          --bg-panel: rgba(17, 24, 39, 0.7);
          --border-glass: rgba(255, 255, 255, 0.08);
          --accent-neon: #06b6d4;
          --accent-success: #10b981;
          --accent-danger: #ef4444;
          --accent-warn: #f59e0b;
          --text-main: #f8fafc;
          --text-muted: #64748b;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', sans-serif; }
        body { background-color: var(--bg-base); color: var(--text-main); min-height: 100vh; padding: 40px; }
        
        header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 40px; border-bottom: 1px solid var(--border-glass); padding-bottom: 24px; }
        .logo-area h1 { font-size: 22px; font-weight: 700; color: var(--text-main); display: flex; align-items: center; gap: 10px; }
        .logo-area span { color: var(--accent-neon); }
        .system-badge { background: rgba(6, 182, 212, 0.1); border: 1px solid rgba(6, 182, 212, 0.3); color: var(--accent-neon); padding: 8px 16px; border-radius: 30px; font-size: 11px; font-weight: 700; letter-spacing: 1px; }

        .dashboard-grid { display: grid; grid-template-columns: 1.6fr 1.2fr; gap: 30px; }
        @media (max-width: 1100px) { .dashboard-grid { grid-template-columns: 1fr; } }

        .glass-card { background: var(--bg-panel); backdrop-filter: blur(16px); border: 1px solid var(--border-glass); border-radius: 20px; padding: 30px; box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4); margin-bottom: 30px; }
        .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
        .card-header h2 { font-size: 16px; font-weight: 600; color: var(--text-main); display: flex; align-items: center; gap: 10px; }

        table { width: 100%; border-collapse: collapse; }
        th { text-align: left; padding: 12px 14px; font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; border-bottom: 1px solid var(--border-glass); }
        td { padding: 14px; font-size: 14px; border-bottom: 1px solid var(--border-glass); vertical-align: middle; }
        tr:last-child td { border-bottom: none; }

        .status-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 20px; font-size: 11px; font-weight: 700; text-transform: uppercase; }
        .status-pill.locked { background: rgba(239, 68, 68, 0.1); color: var(--accent-danger); border: 1px solid rgba(239, 68, 68, 0.2); }
        .status-pill.unlocked { background: rgba(16, 185, 129, 0.1); color: var(--accent-success); border: 1px solid rgba(16, 185, 129, 0.2); }
        
        .alert-badge { background: rgba(245, 158, 11, 0.2); color: var(--accent-warn); border: 1px solid rgba(245, 158, 11, 0.4); padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; display: inline-block; margin-top: 4px; cursor: pointer; }

        select, input { background: #030712; border: 1px solid var(--border-glass); color: var(--text-main); padding: 10px 14px; border-radius: 10px; font-size: 13px; width: 100%; outline: none; }
        select:focus, input:focus { border-color: var(--accent-neon); }

        .btn { background: var(--accent-neon); color: #030712; border: none; padding: 10px 16px; border-radius: 10px; font-weight: 700; font-size: 12px; cursor: pointer; text-transform: uppercase; white-space: nowrap; }
        .btn:hover { filter: brightness(1.1); }
        .btn.danger { background: var(--accent-danger); color: white; width: auto; padding: 6px 12px; font-size: 11px; }
        .btn.success { background: var(--accent-success); color: #030712; width: auto; padding: 6px 12px; font-size: 11px; }
        .btn.warn { background: var(--accent-warn); color: #030712; width: auto; padding: 6px 10px; font-size: 11px; }

        .empty-state { text-align: center; padding: 40px; color: var(--text-muted); font-size: 14px; }
        .action-group { display: flex; gap: 6px; align-items: center; }
        .add-form { display: grid; grid-template-columns: 1.5fr 1fr auto; gap: 10px; margin-bottom: 20px; padding-bottom: 20px; border-bottom: 1px solid var(--border-glass); }
      </style>
    </head>
    <body>
      <header>
        <div class="logo-area">
          <h1>⚡ CYBER<span>SPHERE</span> ENTERPRISE</h1>
        </div>
        <div class="system-badge">
          <span id="syncStatus">LIVE TELEMETRY ACTIVE</span>
        </div>
      </header>

      <div class="dashboard-grid">
        <div>
          <div class="glass-card">
            <div class="card-header">
              <h2>🖥️ Computer Grid</h2>
              <span id="activeCount" style="font-size: 12px; color: var(--accent-neon); font-weight: 600;">0 Computers Connected</span>
            </div>
            <table>
              <thead>
                <tr><th>Computer Name</th><th>State</th><th>Active User / Requests</th><th>Command Control</th></tr>
              </thead>
              <tbody id="computerTable">
                <tr><td colspan="4" class="empty-state">Awaiting computer handshakes...</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <div class="glass-card">
            <div class="card-header">
              <h2>👤 Member Database</h2>
            </div>

            <div class="add-form">
              <input type="text" id="newUsername" placeholder="New username (e.g. rahul)" />
              <input type="number" id="newBalance" placeholder="Balance ($)" step="0.50" min="0" value="10" />
              <button class="btn" onclick="createMember()">+ Add User</button>
            </div>

            <table>
              <thead>
                <tr><th>Handle</th><th>Credit Balance</th><th>Manage</th></tr>
              </thead>
              <tbody id="memberTable"></tbody>
            </table>
          </div>
        </div>
      </div>

      <script src="/socket.io/socket.io.js"></script>
      <script>
        const socket = io({ transports: ['websocket', 'polling'] });

        socket.on('connect', () => {
          document.getElementById('syncStatus').innerText = 'LIVE TELEMETRY ACTIVE';
          document.getElementById('syncStatus').style.color = 'var(--accent-neon)';
        });

        socket.on('disconnect', () => {
          document.getElementById('syncStatus').innerText = 'CONNECTION LOST';
          document.getElementById('syncStatus').style.color = 'var(--accent-danger)';
        });

        socket.on('state_sync', renderDashboard);

        async function renderDashboard() {
          try {
            const res = await fetch('/api/telemetry');
            const data = await res.json();
            
            const computers = Object.values(data.computers);
            document.getElementById('activeCount').innerText = computers.length + ' Computers Connected';
            
            const compTable = document.getElementById('computerTable');
            if (computers.length === 0) {
              compTable.innerHTML = '<tr><td colspan="4" class="empty-state">Awaiting computer handshakes...</td></tr>';
            } else {
              compTable.innerHTML = '';
              computers.forEach(function(comp) {
                let actionMarkup = '';
                let userInfo = 'None';

                if (comp.state === 'LOCKED') {
                  const memberKeys = Object.keys(data.members);
                  if (memberKeys.length === 0) {
                    actionMarkup = '<span style="font-size:12px; color:var(--text-muted);">Add a member first</span>';
                  } else {
                    let options = memberKeys.map(function(m) {
                      return '<option value="' + m + '">' + m + ' ($' + data.members[m].balance.toFixed(2) + ')</option>';
                    }).join('');
                    actionMarkup = '<div class="action-group"><select id="sel-' + comp.id + '" style="padding:6px 10px;">' + options + '</select>' +
                                   '<button class="btn success" data-id="' + comp.id + '" onclick="executeUnlock(this.dataset.id)">Authorize</button></div>';
                  }
                } else {
                  userInfo = comp.operator;
                  if (comp.foodRequest) {
                    userInfo += '<br><span class="alert-badge" data-id="' + comp.id + '" onclick="clearRequest(this.dataset.id, &quot;food&quot;)">🍔 Food: ' + comp.foodRequest + ' (Accept)</span>';
                  }
                  if (comp.commandRequest) {
                    userInfo += '<br><span class="alert-badge" data-id="' + comp.id + '" onclick="clearRequest(this.dataset.id, &quot;command&quot;)">⚠️ Cmd: ' + comp.commandRequest + ' (Accept)</span>';
                  }

                  actionMarkup = '<button class="btn danger" data-id="' + comp.id + '" onclick="executeLock(this.dataset.id)">Lockdown</button>';
                }

                compTable.innerHTML += '<tr>' +
                  '<td style="font-weight: 600;">' + comp.name + '</td>' +
                  '<td><span class="status-pill ' + comp.state.toLowerCase() + '">' + comp.state + '</span></td>' +
                  '<td>' + userInfo + '</td>' +
                  '<td>' + actionMarkup + '</td>' +
                '</tr>';
              });
            }

            const memTable = document.getElementById('memberTable');
            const memberList = Object.values(data.members);
            if (memberList.length === 0) {
              memTable.innerHTML = '<tr><td colspan="3" class="empty-state">No members registered.</td></tr>';
            } else {
              memTable.innerHTML = '';
              memberList.forEach(function(m) {
                memTable.innerHTML += '<tr>' +
                  '<td style="font-weight: 600;">' + m.username + '</td>' +
                  '<td style="color: var(--accent-success); font-weight: 600;">$' + m.balance.toFixed(2) + '</td>' +
                  '<td><div class="action-group">' +
                    '<button class="btn warn" data-user="' + m.username + '" onclick="topupMember(this.dataset.user, 5)">+$5</button>' +
                    '<button class="btn danger" data-user="' + m.username + '" onclick="deleteMember(this.dataset.user)">Remove</button>' +
                  '</div></td>' +
                '</tr>';
              });
            }
          } catch (e) {
            console.error('Telemetry sync error:', e);
          }
        }

        async function createMember() {
          const usernameInput = document.getElementById('newUsername');
          const balanceInput = document.getElementById('newBalance');
          const username = usernameInput.value.trim().toLowerCase();
          const balance = parseFloat(balanceInput.value) || 0;

          if (!username) return alert('Please enter a username.');

          const res = await fetch('/api/members/add', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, balance })
          });

          if (res.ok) {
            usernameInput.value = '';
            renderDashboard();
          } else {
            const err = await res.json();
            alert(err.error || 'Could not add user');
          }
        }

        async function topupMember(username, amount) {
          await fetch('/api/members/topup', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, amount })
          });
          renderDashboard();
        }

        async function deleteMember(username) {
          if (!confirm('Remove member "' + username + '"? Any active session for this user will be locked.')) return;
          await fetch('/api/members/remove', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username })
          });
          renderDashboard();
        }

        async function clearRequest(socketId, type) {
          await fetch('/api/command/clear-request', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ socketId, type })
          });
          renderDashboard();
        }

        async function executeUnlock(socketId) {
          const operator = document.getElementById('sel-' + socketId).value;
          await fetch('/api/command/unlock', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ socketId, operator })
          });
          renderDashboard();
        }

        async function executeLock(socketId) {
          await fetch('/api/command/lock', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ socketId })
          });
          renderDashboard();
        }

        setInterval(renderDashboard, 2000);
        renderDashboard();
      </script>
    </body>
    </html>
  `);
});

app.get('/api/telemetry', async (req, res) => {
  const sockets = await io.fetchSockets();
  const computers = {};
  for (const s of sockets) {
    if (s.data && s.data.name) {
      computers[s.id] = {
        id: s.id,
        name: s.data.name,
        state: s.data.state || "LOCKED",
        operator: s.data.operator || null,
        foodRequest: s.data.foodRequest || null,
        commandRequest: s.data.commandRequest || null
      };
    }
  }
  res.json({ members, computers });
});

app.post('/api/members/add', (req, res) => {
  const username = (req.body.username || "").trim().toLowerCase();
  const balance = parseFloat(req.body.balance);

  if (!username) return res.status(400).json({ error: "Username is required." });
  if (members[username]) return res.status(400).json({ error: "User already exists." });

  members[username] = {
    username,
    password: "123",
    balance: isNaN(balance) || balance < 0 ? 0 : balance
  };

  io.emit('state_sync');
  res.json({ success: true });
});

app.post('/api/members/topup', (req, res) => {
  const username = (req.body.username || "").trim().toLowerCase();
  const amount = parseFloat(req.body.amount) || 0;

  if (!members[username]) return res.status(404).json({ error: "Member not found." });

  members[username].balance += amount;
  io.emit('state_sync');
  res.json({ success: true });
});

app.post('/api/members/remove', async (req, res) => {
  const username = (req.body.username || "").trim().toLowerCase();
  if (!members[username]) return res.status(404).json({ error: "Member not found." });

  delete members[username];
  const sockets = await io.fetchSockets();
  for (const s of sockets) {
    if (s.data.state === "UNLOCKED" && s.data.operator === username) {
      s.data.state = "LOCKED";
      s.data.operator = null;
      s.emit('directive_lock', { reason: "Account removed by administrator." });
    }
  }

  io.emit('state_sync');
  res.json({ success: true });
});

app.post('/api/command/clear-request', async (req, res) => {
  const { socketId, type } = req.body;
  const sockets = await io.fetchSockets();
  const targetSocket = sockets.find(s => s.id === socketId);
  if (targetSocket) {
    if (type === 'food') targetSocket.data.foodRequest = null;
    if (type === 'command') targetSocket.data.commandRequest = null;
    targetSocket.emit('request_accepted', { type });
    io.emit('state_sync');
  }
  res.json({ success: true });
});

app.post('/api/command/unlock', async (req, res) => {
  const { socketId, operator } = req.body;
  const mem = members[operator];
  const sockets = await io.fetchSockets();
  const targetSocket = sockets.find(s => s.id === socketId);

  if (!targetSocket || !mem) return res.status(404).json({ error: "Target not found" });

  targetSocket.data.state = "UNLOCKED";
  targetSocket.data.operator = operator;

  targetSocket.emit('directive_unlock', { operator, balance: mem.balance });
  io.emit('state_sync');
  res.json({ success: true });
});

app.post('/api/command/lock', async (req, res) => {
  const { socketId } = req.body;
  const sockets = await io.fetchSockets();
  const targetSocket = sockets.find(s => s.id === socketId);

  if (targetSocket) {
    targetSocket.data.state = "LOCKED";
    targetSocket.data.operator = null;
    targetSocket.data.foodRequest = null;
    targetSocket.data.commandRequest = null;
    targetSocket.emit('directive_lock', { reason: "Locked by Command Hub" });
    io.emit('state_sync');
  }
  res.json({ success: true });
});

io.on('connection', (socket) => {
  socket.data.state = "LOCKED";
  socket.data.operator = null;

  socket.on('register_computer', (data) => {
    socket.data.name = data.computerName;
    io.emit('state_sync');
  });

  socket.on('client_login', (data) => {
    const username = (data.username || "").trim().toLowerCase();
    const mem = members[username];
    if (mem && mem.balance > 0) {
      socket.data.state = "UNLOCKED";
      socket.data.operator = username;
      socket.emit('directive_unlock', { operator: username, balance: mem.balance });
      io.emit('state_sync');
    } else {
      socket.emit('login_error', { message: "Invalid member or zero balance." });
    }
  });

  socket.on('request_food', (data) => {
    socket.data.foodRequest = data.item || "Snack & Drink Combo";
    io.emit('state_sync');
  });

  socket.on('request_command', (data) => {
    socket.data.commandRequest = data.action || "Technical Assistance";
    io.emit('state_sync');
  });

  socket.on('end_session', () => {
    socket.data.state = "LOCKED";
    socket.data.operator = null;
    socket.data.foodRequest = null;
    socket.data.commandRequest = null;
    socket.emit('directive_lock', { reason: "Session Ended by User" });
    io.emit('state_sync');
  });
});

setInterval(async () => {
  const sockets = await io.fetchSockets();
  for (const socket of sockets) {
    if (socket.data.state === "UNLOCKED" && socket.data.operator) {
      const mem = members[socket.data.operator];
      if (mem) {
        mem.balance -= RATE_PER_SECOND;
        if (mem.balance <= 0) {
          mem.balance = 0;
          socket.data.state = "LOCKED";
          socket.data.operator = null;
          socket.emit('directive_lock', { reason: "Time Credit Expired" });
          io.emit('state_sync');
        } else {
          socket.emit('telemetry_tick', { balance: mem.balance });
        }
      }
    }
  }
}, 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`CyberSphere Enterprise Engine online on port ${PORT}`));
