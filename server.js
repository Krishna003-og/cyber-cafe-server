const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const RATE_PER_SECOND = 500.00 / 3600;

const members = {
  "alex":   { username: "alex",   password: "123", balance: 1200.00 },
  "sam":    { username: "sam",    password: "123", balance: 650.00 },
  "jordan": { username: "jordan", password: "123", balance: 1500.00 }
};

app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>CyberSphere Command Center</title>
      <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@500;700;900&family=Rajdhani:wght@500;600;700&display=swap" rel="stylesheet">
      <style>
        :root {
          --bg-deep: #050814;
          --bg-card: rgba(13, 20, 38, 0.85);
          --neon-cyan: #00f0ff;
          --neon-green: #00ff66;
          --neon-pink: #ff0055;
          --neon-yellow: #facc15;
          --border-glow: rgba(0, 240, 255, 0.3);
          --text-main: #f8fafc;
          --text-muted: #94a3b8;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Rajdhani', sans-serif; }
        body { background-color: var(--bg-deep); color: var(--text-main); min-height: 100vh; padding: 35px; background-image: radial-gradient(circle at 50% 0%, rgba(0, 240, 255, 0.08) 0%, transparent 60%), linear-gradient(rgba(5, 8, 20, 0.92), rgba(5, 8, 20, 0.92)); }
        
        header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 35px; border-bottom: 2px solid var(--border-glow); padding-bottom: 20px; box-shadow: 0 4px 25px rgba(0,240,255,0.06); }
        .logo-area h1 { font-family: 'Orbitron', sans-serif; font-size: 24px; font-weight: 900; color: var(--text-main); letter-spacing: 2px; text-shadow: 0 0 12px rgba(0,240,255,0.4); }
        .logo-area span { color: var(--neon-cyan); }
        .system-badge { font-family: 'Orbitron', sans-serif; background: rgba(0, 240, 255, 0.1); border: 1px solid var(--neon-cyan); color: var(--neon-cyan); padding: 8px 18px; border-radius: 6px; font-size: 11px; font-weight: 700; letter-spacing: 2px; box-shadow: 0 0 15px rgba(0,240,255,0.15); display: flex; align-items: center; gap: 8px; }
        .pulse-dot { width: 8px; height: 8px; background: var(--neon-cyan); border-radius: 50%; box-shadow: 0 0 10px var(--neon-cyan); animation: pulse 1.5s infinite; }
        @keyframes pulse { 0% { transform: scale(0.95); opacity: 0.6; } 50% { transform: scale(1.3); opacity: 1; } 100% { transform: scale(0.95); opacity: 0.6; } }

        .dashboard-grid { display: grid; grid-template-columns: 1.6fr 1.2fr; gap: 30px; }
        @media (max-width: 1100px) { .dashboard-grid { grid-template-columns: 1fr; } }

        .glass-card { background: var(--bg-card); backdrop-filter: blur(16px); border: 1px solid var(--border-glow); border-radius: 10px; padding: 25px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6), inset 0 0 20px rgba(0, 240, 255, 0.02); margin-bottom: 25px; }
        .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 12px; }
        .card-header h2 { font-family: 'Orbitron', sans-serif; font-size: 14px; font-weight: 700; color: var(--neon-cyan); letter-spacing: 1px; text-transform: uppercase; }

        table { width: 100%; border-collapse: collapse; }
        th { text-align: left; padding: 10px 12px; font-family: 'Orbitron', sans-serif; font-size: 10px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 1px; border-bottom: 1px solid rgba(255,255,255,0.1); }
        td { padding: 14px 12px; font-size: 15px; font-weight: 600; border-bottom: 1px solid rgba(255,255,255,0.04); vertical-align: middle; }
        tr:last-child td { border-bottom: none; }

        .status-pill { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 4px; font-family: 'Orbitron', sans-serif; font-size: 10px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
        .status-pill.locked { background: rgba(255, 0, 85, 0.15); color: var(--neon-pink); border: 1px solid var(--neon-pink); box-shadow: 0 0 10px rgba(255,0,85,0.2); }
        .status-pill.unlocked { background: rgba(0, 255, 102, 0.15); color: var(--neon-green); border: 1px solid var(--neon-green); box-shadow: 0 0 10px rgba(0,255,102,0.2); }
        
        .alert-badge { background: rgba(250, 204, 21, 0.15); color: var(--neon-yellow); border: 1px dashed var(--neon-yellow); padding: 5px 10px; border-radius: 4px; font-size: 12px; font-weight: 700; display: inline-block; margin-top: 6px; cursor: pointer; transition: 0.2s; box-shadow: 0 0 10px rgba(250,204,21,0.1); }
        .alert-badge:hover { background: rgba(250, 204, 21, 0.3); box-shadow: 0 0 15px rgba(250,204,21,0.3); }

        select, input { background: #020617; border: 1px solid rgba(0, 240, 255, 0.3); color: var(--text-main); padding: 10px 14px; border-radius: 6px; font-size: 14px; font-weight: 600; width: 100%; outline: none; transition: 0.2s; }
        select:focus, input:focus { border-color: var(--neon-cyan); box-shadow: 0 0 12px rgba(0, 240, 255, 0.35); }

        .btn { font-family: 'Orbitron', sans-serif; background: var(--neon-cyan); color: #030712; border: none; padding: 10px 16px; border-radius: 6px; font-weight: 700; font-size: 11px; cursor: pointer; text-transform: uppercase; letter-spacing: 1px; transition: 0.2s; white-space: nowrap; box-shadow: 0 0 12px rgba(0,240,255,0.25); }
        .btn:hover { background: #fff; box-shadow: 0 0 20px #00f0ff; transform: translateY(-1px); }
        .btn.danger { background: var(--neon-pink); color: white; box-shadow: 0 0 12px rgba(255,0,85,0.25); }
        .btn.danger:hover { background: #fff; color: var(--neon-pink); box-shadow: 0 0 20px var(--neon-pink); }
        .btn.success { background: var(--neon-green); color: #030712; box-shadow: 0 0 12px rgba(0,255,102,0.25); }
        .btn.success:hover { background: #fff; box-shadow: 0 0 20px var(--neon-green); }
        .btn.warn { background: var(--neon-yellow); color: #030712; box-shadow: 0 0 12px rgba(250,204,21,0.25); }

        .empty-state { text-align: center; padding: 40px; color: var(--text-muted); font-size: 13px; font-style: italic; }
        .action-group { display: flex; gap: 8px; align-items: center; }
        .add-form { display: grid; grid-template-columns: 1.5fr 1fr auto; gap: 10px; margin-bottom: 20px; padding-bottom: 20px; border-bottom: 1px solid rgba(255,255,255,0.08); }
      </style>
    </head>
    <body>
      <header>
        <div class="logo-area">
          <h1>⚡ CYBER<span>SPHERE</span> COMMAND</h1>
        </div>
        <div class="system-badge" id="syncStatus">
          <div class="pulse-dot"></div> TELEMETRY ONLINE
        </div>
      </header>

      <div class="dashboard-grid">
        <div>
          <div class="glass-card">
            <div class="card-header">
              <h2>🖥️ Active Computers</h2>
              <span id="activeCount" style="font-family: 'Orbitron', sans-serif; font-size: 11px; color: var(--neon-cyan); font-weight: 700;">0 ONLINE</span>
            </div>
            <table>
              <thead>
                <tr><th>Computer Name</th><th>Status</th><th>Active User / Requests</th><th>Controls</th></tr>
              </thead>
              <tbody id="computerTable">
                <tr><td colspan="4" class="empty-state">Scanning network for connected terminals...</td></tr>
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
              <input type="text" id="newUsername" placeholder="Username..." />
              <input type="number" id="newBalance" placeholder="Balance (₹)" step="100" min="0" value="500" />
              <button class="btn" onclick="createMember()">+ Add User</button>
            </div>

            <table>
              <thead>
                <tr><th>Username</th><th>Balance</th><th>Actions</th></tr>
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
          document.getElementById('syncStatus').innerHTML = '<div class="pulse-dot"></div> TELEMETRY ONLINE';
          document.getElementById('syncStatus').style.color = 'var(--neon-cyan)';
          document.getElementById('syncStatus').style.borderColor = 'var(--neon-cyan)';
        });

        socket.on('disconnect', () => {
          document.getElementById('syncStatus').innerHTML = '✕ LINK LOST';
          document.getElementById('syncStatus').style.color = 'var(--neon-pink)';
          document.getElementById('syncStatus').style.borderColor = 'var(--neon-pink)';
        });

        socket.on('state_sync', renderDashboard);

        async function renderDashboard() {
          try {
            const res = await fetch('/api/telemetry');
            const data = await res.json();
            
            const computers = Object.values(data.computers);
            document.getElementById('activeCount').innerText = computers.length + ' ONLINE';
            
            const compTable = document.getElementById('computerTable');
            if (computers.length === 0) {
              compTable.innerHTML = '<tr><td colspan="4" class="empty-state">Scanning network for connected terminals...</td></tr>';
            } else {
              compTable.innerHTML = '';
              computers.forEach(function(comp) {
                let actionMarkup = '';
                let userInfo = 'None';

                if (comp.state === 'LOCKED') {
                  const memberKeys = Object.keys(data.members);
                  if (memberKeys.length === 0) {
                    actionMarkup = '<span style="font-size:12px; color:var(--text-muted);">Add a user first</span>';
                  } else {
                    let options = memberKeys.map(function(m) {
                      return '<option value="' + m + '">' + m + ' (₹' + data.members[m].balance.toFixed(2) + ')</option>';
                    }).join('');
                    actionMarkup = '<div class="action-group"><select id="sel-' + comp.id + '" style="padding:6px 10px;">' + options + '</select>' +
                                   '<button class="btn success" data-id="' + comp.id + '" onclick="executeUnlock(this.dataset.id)">Unlock</button></div>';
                  }
                } else {
                  userInfo = '<span style="color:var(--neon-cyan); font-weight:700;">' + comp.operator + '</span>';
                  if (comp.foodRequest) {
                    userInfo += '<br><span class="alert-badge" data-id="' + comp.id + '" onclick="clearRequest(this.dataset.id, &quot;food&quot;)">🍔 Food: ' + comp.foodRequest + ' [Accept]</span>';
                  }
                  if (comp.commandRequest) {
                    userInfo += '<br><span class="alert-badge" data-id="' + comp.id + '" onclick="clearRequest(this.dataset.id, &quot;command&quot;)">⚠️ Help: ' + comp.commandRequest + ' [Resolve]</span>';
                  }

                  actionMarkup = '<button class="btn danger" data-id="' + comp.id + '" onclick="executeLock(this.dataset.id)">Lock</button>';
                }

                compTable.innerHTML += '<tr>' +
                  '<td style="font-family: \'Orbitron\', sans-serif; font-weight: 700; color: var(--neon-cyan); font-size: 13px;">' + comp.name + '</td>' +
                  '<td><span class="status-pill ' + comp.state.toLowerCase() + '">' + comp.state + '</span></td>' +
                  '<td>' + userInfo + '</td>' +
                  '<td>' + actionMarkup + '</td>' +
                '</tr>';
              });
            }

            const memTable = document.getElementById('memberTable');
            const memberList = Object.values(data.members);
            if (memberList.length === 0) {
              memTable.innerHTML = '<tr><td colspan="3" class="empty-state">No user profiles registered.</td></tr>';
            } else {
              memTable.innerHTML = '';
              memberList.forEach(function(m) {
                memTable.innerHTML += '<tr>' +
                  '<td style="font-weight: 700; letter-spacing: 0.5px;">' + m.username + '</td>' +
                  '<td style="color: var(--neon-green); font-family: \'Orbitron\', sans-serif; font-size: 13px;">₹' + m.balance.toFixed(2) + '</td>' +
                  '<td><div class="action-group">' +
                    '<button class="btn warn" data-user="' + m.username + '" onclick="topupMember(this.dataset.user, 200)">+₹200</button>' +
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

          if (!username) {
            alert('Please enter a username.');
            return;
          }

          try {
            const res = await fetch('/api/members/add', {
              method: 'POST', 
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ username, balance })
            });

            const data = await res.json();
            if (res.ok) {
              usernameInput.value = '';
              balanceInput.value = '500';
              renderDashboard();
            } else {
              alert(data.error || 'Could not add user');
            }
          } catch (err) {
            console.error('Network error adding user:', err);
            alert('Failed to connect to server.');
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
          if (!confirm('Remove user "' + username + '"? Active sessions will be locked.')) return;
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
          const selectElem = document.getElementById('sel-' + socketId);
          if (!selectElem) return;
          const operator = selectElem.value;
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
  try {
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
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
  }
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
    targetSocket.emit('directive_lock', { reason: "Locked by administrator." });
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
      socket.emit('login_error', { message: "Invalid username or zero balance." });
    }
  });

  socket.on('request_food', (data) => {
    socket.data.foodRequest = data.item || "Snack order";
    io.emit('state_sync');
  });

  socket.on('request_command', (data) => {
    socket.data.commandRequest = data.action || "Assistance requested";
    io.emit('state_sync');
  });

  socket.on('end_session', () => {
    socket.data.state = "LOCKED";
    socket.data.operator = null;
    socket.data.foodRequest = null;
    socket.data.commandRequest = null;
    socket.emit('directive_lock', { reason: "Session ended." });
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
          socket.emit('directive_lock', { reason: "Time balance expired." });
          io.emit('state_sync');
        } else {
          socket.emit('telemetry_tick', { balance: mem.balance });
        }
      }
    }
  }
}, 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
