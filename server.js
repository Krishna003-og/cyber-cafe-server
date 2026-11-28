const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json());

const RATE_PER_SECOND = 6.00 / 3600;

const members = {
  "alex": { username: "alex", password: "123", balance: 15.00 },
  "sam":  { username: "sam",  password: "123", balance: 8.50 },
  "jordan": { username: "jordan", password: "123", balance: 20.00 }
};

app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>CyberSphere // Command OS</title>
      <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
      <style>
        :root {
          --bg-base: #060913;
          --bg-panel: rgba(17, 24, 39, 0.7);
          --border-glass: rgba(255, 255, 255, 0.08);
          --accent-neon: #06b6d4;
          --accent-success: #10b981;
          --accent-danger: #ef4444;
          --text-main: #f8fafc;
          --text-muted: #64748b;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', sans-serif; }
        body { background-color: var(--bg-base); color: var(--text-main); min-height: 100vh; padding: 40px; background-image: radial-gradient(circle at 10% 20%, rgba(6, 182, 212, 0.05) 0%, transparent 40%); }
        
        header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 40px; border-bottom: 1px solid var(--border-glass); padding-bottom: 24px; }
        .logo-area h1 { font-size: 22px; font-weight: 700; color: var(--text-main); display: flex; align-items: center; gap: 10px; letter-spacing: -0.5px; }
        .logo-area span { color: var(--accent-neon); }
        .system-badge { background: rgba(6, 182, 212, 0.1); border: 1px solid rgba(6, 182, 212, 0.3); color: var(--accent-neon); padding: 8px 16px; border-radius: 30px; font-size: 11px; font-weight: 700; letter-spacing: 1px; display: flex; align-items: center; gap: 8px; }
        .pulse-dot { width: 8px; height: 8px; background: var(--accent-neon); border-radius: 50%; box-shadow: 0 0 10px var(--accent-neon); animation: pulse 2s infinite; }
        @keyframes pulse { 0% { transform: scale(0.95); opacity: 0.8; } 50% { transform: scale(1.2); opacity: 1; } 100% { transform: scale(0.95); opacity: 0.8; } }

        .dashboard-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 30px; }
        @media (max-width: 1100px) { .dashboard-grid { grid-template-columns: 1fr; } }

        .glass-card { background: var(--bg-panel); backdrop-filter: blur(16px); border: 1px solid var(--border-glass); border-radius: 20px; padding: 30px; box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4); margin-bottom: 30px; }
        .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
        .card-header h2 { font-size: 16px; font-weight: 600; color: var(--text-main); display: flex; align-items: center; gap: 10px; }

        table { width: 100%; border-collapse: collapse; }
        th { text-align: left; padding: 12px 16px; font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid var(--border-glass); }
        td { padding: 16px; font-size: 14px; border-bottom: 1px solid var(--border-glass); vertical-align: middle; }
        tr:last-child td { border-bottom: none; }

        .status-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 20px; font-size: 11px; font-weight: 700; text-transform: uppercase; }
        .status-pill.locked { background: rgba(239, 68, 68, 0.1); color: var(--accent-danger); border: 1px solid rgba(239, 68, 68, 0.2); }
        .status-pill.unlocked { background: rgba(16, 185, 129, 0.1); color: var(--accent-success); border: 1px solid rgba(16, 185, 129, 0.2); }

        select, input { background: #030712; border: 1px solid var(--border-glass); color: var(--text-main); padding: 12px 16px; border-radius: 12px; font-size: 14px; width: 100%; margin-bottom: 14px; outline: none; transition: all 0.3s; }
        select:focus, input:focus { border-color: var(--accent-neon); box-shadow: 0 0 0 3px rgba(6, 182, 212, 0.15); }

        .btn { background: var(--accent-neon); color: #030712; border: none; padding: 12px 20px; border-radius: 12px; font-weight: 700; font-size: 13px; cursor: pointer; transition: all 0.2s; width: 100%; text-transform: uppercase; letter-spacing: 0.5px; }
        .btn:hover { filter: brightness(1.1); transform: translateY(-1px); }
        .btn.danger { background: var(--accent-danger); color: white; width: auto; padding: 8px 16px; font-size: 11px; }
        .btn.success { background: var(--accent-success); color: #030712; width: auto; padding: 8px 16px; font-size: 11px; }

        .empty-state { text-align: center; padding: 40px; color: var(--text-muted); font-size: 14px; }
        .action-group { display: flex; gap: 8px; align-items: center; }
      </style>
    </head>
    <body>
      <header>
        <div class="logo-area">
          <h1>⚡ CYBER<span>SPHERE</span> OS</h1>
        </div>
        <div class="system-badge">
          <div class="pulse-dot"></div>
          <span id="syncStatus">LIVE TELEMETRY ACTIVE</span>
        </div>
      </header>

      <div class="dashboard-grid">
        <div>
          <div class="glass-card">
            <div class="card-header">
              <h2>🖥️ Terminal Grid</h2>
              <span id="activeCount" style="font-size: 12px; color: var(--accent-neon); font-weight: 600;">0 Terminals Connected</span>
            </div>
            <table>
              <thead>
                <tr><th>Terminal ID</th><th>State</th><th>Active Operator</th><th>Command Control</th></tr>
              </thead>
              <tbody id="terminalTable">
                <tr><td colspan="4" class="empty-state">Awaiting terminal handshakes...</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <div class="glass-card">
            <div class="card-header">
              <h2>👤 Member Database</h2>
            </div>
            <table>
              <thead>
                <tr><th>Handle</th><th>Credit Balance</th></tr>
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
            
            const terminals = Object.values(data.terminals);
            document.getElementById('activeCount').innerText = terminals.length + ' Terminals Connected';
            
            const termTable = document.getElementById('terminalTable');
            if (terminals.length === 0) {
              termTable.innerHTML = '<tr><td colspan="4" class="empty-state">Awaiting terminal handshakes...</td></tr>';
            } else {
              termTable.innerHTML = '';
              terminals.forEach(term => {
                let actionMarkup = '';
                if (term.state === 'LOCKED') {
                  let options = Object.keys(data.members).map(function(m) {
                    return '<option value="' + m + '">' + m + ' ($' + data.members[m].balance.toFixed(2) + ')</option>';
                  }).join('');
                  actionMarkup = '<div class="action-group"><select id="sel-' + term.id + '" style="margin:0; padding:8px;">' + options + '</select>' +
                                 '<button class="btn success" onclick="executeUnlock(\\'' + term.id + '\\')">Authorize</button></div>';
                } else {
                  actionMarkup = '<button class="btn danger" onclick="executeLock(\\'' + term.id + '\\')">Lockdown</button>';
                }

                termTable.innerHTML += '<tr>' +
                  '<td style="font-weight: 600;">' + term.name + '</td>' +
                  '<td><span class="status-pill ' + term.state.toLowerCase() + '">' + term.state + '</span></td>' +
                  '<td>' + (term.operator || 'None') + '</td>' +
                  '<td>' + actionMarkup + '</td>' +
                '</tr>';
              });
            }

            const memTable = document.getElementById('memberTable');
            memTable.innerHTML = '';
            Object.values(data.members).forEach(function(m) {
              memTable.innerHTML += '<tr><td>' + m.username + '</td><td style="color: var(--accent-success); font-weight: 600;">$' + m.balance.toFixed(2) + '</td></tr>';
            });
          } catch (e) {
            console.error('Telemetry sync error:', e);
          }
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
  const terminals = {};
  for (const s of sockets) {
    if (s.data && s.data.name) {
      terminals[s.id] = {
        id: s.id,
        name: s.data.name,
        state: s.data.state || "LOCKED",
        operator: s.data.operator || null
      };
    }
  }
  res.json({ members, terminals });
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
    targetSocket.emit('directive_lock', { reason: "Restricted by Command Hub" });
    io.emit('state_sync');
  }
  res.json({ success: true });
});

io.on('connection', (socket) => {
  socket.data.state = "LOCKED";
  socket.data.operator = null;

  socket.on('register_terminal', (data) => {
    socket.data.name = data.terminalName;
    console.log(`[TERMINAL ONLINE] ${data.terminalName} -> ID: ${socket.id}`);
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
          socket.emit('directive_lock', { reason: "Credit Balance Depleted" });
          io.emit('state_sync');
        } else {
          socket.emit('telemetry_tick', { balance: mem.balance });
        }
      }
    }
  }
}, 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`CyberSphere Engine online on port ${PORT}`));
