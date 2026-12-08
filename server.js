const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const HOURLY_RATE = 50.00;
const RATE_PER_SECOND = HOURLY_RATE / 3600;
const FIVE_MINUTES_BALANCE = RATE_PER_SECOND * 300; // ₹4.17

const members = {
  "alex":   { username: "alex",   password: "123", balance: 100.00 },
  "sam":    { username: "sam",    password: "123", balance: 50.00 },
  "jordan": { username: "jordan", password: "123", balance: 150.00 }
};

function resetSocketSession(socket, reason = null) {
  socket.data.state = "LOCKED";
  socket.data.operator = null;
  socket.data.foodRequest = null;
  socket.data.commandRequest = null;
  socket.data.lowTimeWarned = false;
  if (reason) {
    socket.emit('directive_lock', { reason });
  }
}

app.get('/health', (req, res) => {
  res.json({ ok: true, ratePerHour: HOURLY_RATE, membersCount: Object.keys(members).length });
});

app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Cyber Cafe Command Center</title>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
      <style>
        :root {
          --bg-base: #0f172a;
          --bg-card: #1e293b;
          --border-color: #334155;
          --accent-blue: #38bdf8;
          --accent-success: #22c55e;
          --accent-danger: #ef4444;
          --accent-warn: #f59e0b;
          --text-main: #f8fafc;
          --text-muted: #94a3b8;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Inter', sans-serif; }
        body { background-color: var(--bg-base); color: var(--text-main); min-height: 100vh; padding: 30px; }

        header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px; }
        header h1 { font-size: 20px; font-weight: 700; color: var(--text-main); }
        .system-badge { background: rgba(56, 189, 248, 0.1); border: 1px solid var(--accent-blue); color: var(--accent-blue); padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: 600; }

        .dashboard-grid { display: grid; grid-template-columns: 1.4fr 1.6fr; gap: 24px; }
        @media (max-width: 1200px) { .dashboard-grid { grid-template-columns: 1fr; } }

        .card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 12px; padding: 24px; margin-bottom: 24px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); }
        .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
        .card-header h2 { font-size: 15px; font-weight: 600; color: var(--text-main); }

        table { width: 100%; border-collapse: collapse; }
        th { text-align: left; padding: 10px 12px; font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; border-bottom: 1px solid var(--border-color); }
        td { padding: 12px; font-size: 13px; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
        tr:last-child td { border-bottom: none; }

        .status-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 600; text-transform: uppercase; }
        .status-pill.locked { background: rgba(239, 68, 68, 0.1); color: var(--accent-danger); border: 1px solid rgba(239, 68, 68, 0.2); }
        .status-pill.unlocked { background: rgba(34, 197, 94, 0.1); color: var(--accent-success); border: 1px solid rgba(34, 197, 94, 0.2); }

        .alert-badge { background: rgba(245, 158, 11, 0.15); color: var(--accent-warn); border: 1px solid rgba(245, 158, 11, 0.3); padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; display: inline-block; margin-top: 4px; cursor: pointer; }
        .warn-badge { background: rgba(239, 68, 68, 0.2); color: #ef4444; border: 1px solid #ef4444; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; display: inline-block; margin-top: 4px; }

        select, input { background: #0f172a; border: 1px solid var(--border-color); color: var(--text-main); padding: 8px 12px; border-radius: 8px; font-size: 13px; width: 100%; outline: none; }
        select:focus, input:focus { border-color: var(--accent-blue); }

        .btn { background: var(--accent-blue); color: #0f172a; border: none; padding: 8px 14px; border-radius: 8px; font-weight: 600; font-size: 12px; cursor: pointer; white-space: nowrap; }
        .btn:hover { opacity: 0.9; }
        .btn.danger { background: var(--accent-danger); color: white; padding: 6px 10px; font-size: 11px; }
        .btn.success { background: var(--accent-success); color: #0f172a; padding: 6px 10px; font-size: 11px; }

        .empty-state { text-align: center; padding: 30px; color: var(--text-muted); font-size: 13px; }
        .action-group { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
        .add-form { display: grid; grid-template-columns: 1.5fr 1fr auto; gap: 8px; margin-bottom: 12px; }
        .wallet-controls { display: flex; gap: 4px; margin-top: 6px; align-items: center; }
        .wallet-controls input { width: 95px; padding: 5px 8px; font-size: 12px; }
        .form-msg { font-size: 12px; min-height: 18px; margin-bottom: 12px; color: var(--accent-warn); }
      </style>
    </head>
    <body>
      <header>
        <h1>Cyber Cafe Command Center (₹50/hr)</h1>
        <div class="system-badge" id="syncStatus">CONNECTING...</div>
      </header>

      <div class="dashboard-grid">
        <div class="card">
          <div class="card-header">
            <h2>Active Terminals</h2>
            <span id="activeCount" style="font-size: 12px; color: var(--accent-blue); font-weight: 600;">0 online</span>
          </div>
          <table>
            <thead>
              <tr><th>Terminal</th><th>Status</th><th>User / Requests</th><th>Actions</th></tr>
            </thead>
            <tbody id="computerTable">
              <tr><td colspan="4" class="empty-state">No computers connected.</td></tr>
            </tbody>
          </table>
        </div>

        <div class="card">
          <div class="card-header">
            <h2>Member Accounts & Wallets</h2>
          </div>

          <div class="add-form">
            <input type="text" id="newUsername" placeholder="Username (e.g. rahul)" />
            <input type="number" id="newBalance" placeholder="Balance (₹)" step="5" min="0" value="50" />
            <button type="button" class="btn" id="addUserBtn">Add User</button>
          </div>
          <div class="form-msg" id="addUserMsg"></div>

          <table>
            <thead>
              <tr><th>Username</th><th>Balance</th><th>Time Add / Money Adjust</th></tr>
            </thead>
            <tbody id="memberTable"></tbody>
          </table>
        </div>
      </div>

      <script src="/socket.io/socket.io.js"></script>
      <script>
        const socket = io({ transports: ['websocket', 'polling'] });

        socket.on('connect', () => {
          const badge = document.getElementById('syncStatus');
          badge.innerText = 'CONNECTED';
          badge.style.color = '#38bdf8';
          renderDashboard();
        });

        socket.on('disconnect', () => {
          const badge = document.getElementById('syncStatus');
          badge.innerText = 'DISCONNECTED';
          badge.style.color = '#ef4444';
        });

        socket.on('state_sync', renderDashboard);

        document.getElementById('addUserBtn').addEventListener('click', createMember);
        document.getElementById('newUsername').addEventListener('keydown', (e) => {
          if (e.key === 'Enter') createMember();
        });

        async function renderDashboard() {
          try {
            const res = await fetch('/api/telemetry', { cache: 'no-store' });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const data = await res.json();

            const computers = Object.values(data.computers || {});
            document.getElementById('activeCount').innerText = computers.length + ' online';

            const compTable = document.getElementById('computerTable');
            if (computers.length === 0) {
              compTable.innerHTML = '<tr><td colspan="4" class="empty-state">No computers connected.</td></tr>';
            } else {
              compTable.innerHTML = '';
              computers.forEach(function(comp) {
                let actionMarkup = '';
                let userInfo = 'None';

                if (comp.state === 'LOCKED') {
                  const memberKeys = Object.keys(data.members || {});
                  if (memberKeys.length === 0) {
                    actionMarkup = '<span style="font-size:12px; color:var(--text-muted);">Add user first</span>';
                  } else {
                    const currentSel = document.getElementById('sel-' + comp.id);
                    const prevVal = currentSel ? currentSel.value : memberKeys[0];
                    let options = memberKeys.map(function(m) {
                      const selected = m === prevVal ? ' selected' : '';
                      return '<option value="' + m + '"' + selected + '>' + m + ' (₹' + Number(data.members[m].balance).toFixed(2) + ')</option>';
                    }).join('');
                    actionMarkup = '<div class="action-group"><select id="sel-' + comp.id + '" style="padding:6px; width: 140px;">' + options + '</select>' +
                                   '<button type="button" class="btn success" data-id="' + comp.id + '" onclick="executeUnlock(this.dataset.id)">Unlock</button></div>';
                  }
                } else {
                  userInfo = comp.operator;
                  const memberObj = data.members[comp.operator];
                  if (memberObj && Number(memberObj.balance) <= 4.17) {
                    userInfo += '<br><span class="warn-badge">5 MIN LEFT</span>';
                  }
                  if (comp.foodRequest) {
                    userInfo += '<br><span class="alert-badge" data-id="' + comp.id + '" onclick="clearRequest(this.dataset.id, \'food\')">Food: ' + comp.foodRequest + ' (Clear)</span>';
                  }
                  if (comp.commandRequest) {
                    userInfo += '<br><span class="alert-badge" data-id="' + comp.id + '" onclick="clearRequest(this.dataset.id, \'command\')">Help: ' + comp.commandRequest + ' (Clear)</span>';
                  }

                  actionMarkup = '<button type="button" class="btn danger" data-id="' + comp.id + '" onclick="executeLock(this.dataset.id)">Lock</button>';
                }

                compTable.innerHTML += '<tr>' +
                  '<td style="font-weight: 600;">' + comp.name + '</td>' +
                  '<td><span class="status-pill ' + String(comp.state || 'locked').toLowerCase() + '">' + (comp.state || 'LOCKED') + '</span></td>' +
                  '<td>' + userInfo + '</td>' +
                  '<td>' + actionMarkup + '</td>' +
                '</tr>';
              });
            }

            const memTable = document.getElementById('memberTable');
            const memberList = Object.values(data.members || {});
            if (memberList.length === 0) {
              memTable.innerHTML = '<tr><td colspan="3" class="empty-state">No users registered.</td></tr>';
            } else {
              memTable.innerHTML = '';
              memberList.forEach(function(m) {
                memTable.innerHTML += '<tr>' +
                  '<td style="font-weight: 600;">' + m.username + '</td>' +
                  '<td style="color: var(--accent-success); font-weight: 600;">₹' + Number(m.balance).toFixed(2) + '</td>' +
                  '<td>' +
                    '<div class="action-group">' +
                      '<button type="button" class="btn success" onclick="adjustMemberBalance(\'' + m.username + '\', 25)">+30m (₹25)</button>' +
                      '<button type="button" class="btn success" onclick="adjustMemberBalance(\'' + m.username + '\', 50)">+1h (₹50)</button>' +
                      '<button type="button" class="btn success" onclick="adjustMemberBalance(\'' + m.username + '\', 100)">+2h (₹100)</button>' +
                      '<button type="button" class="btn danger" onclick="deleteMember(\'' + m.username + '\')">Remove</button>' +
                    '</div>' +
                    '<div class="wallet-controls">' +
                      '<input type="number" id="cust-' + m.username + '" placeholder="Amount ₹" step="5" />' +
                      '<button type="button" class="btn success" onclick="customAdd(\'' + m.username + '\')">+ Add</button>' +
                      '<button type="button" class="btn danger" onclick="customReduce(\'' + m.username + '\')">- Reduce</button>' +
                    '</div>' +
                  '</td>' +
                '</tr>';
              });
            }
          } catch (e) {
            console.error('Dashboard sync error:', e);
          }
        }

        async function createMember() {
          const usernameInput = document.getElementById('newUsername');
          const balanceInput = document.getElementById('newBalance');
          const msgEl = document.getElementById('addUserMsg');
          const username = usernameInput.value.trim().toLowerCase();
          const balance = parseFloat(balanceInput.value);

          msgEl.style.color = '#f59e0b';
          if (!username) {
            msgEl.innerText = 'Enter a username first.';
            return;
          }

          try {
            const res = await fetch('/api/members/add', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                username,
                balance: Number.isNaN(balance) ? 0 : balance
              })
            });
            const data = await res.json();
            if (res.ok && data.success) {
              usernameInput.value = '';
              balanceInput.value = '50';
              msgEl.style.color = '#22c55e';
              msgEl.innerText = 'Added user "' + username + '".';
              await renderDashboard();
            } else {
              msgEl.style.color = '#ef4444';
              msgEl.innerText = data.error || 'Could not add user.';
            }
          } catch (err) {
            msgEl.style.color = '#ef4444';
            msgEl.innerText = 'Server request failed: ' + err.message;
          }
        }

        async function adjustMemberBalance(username, amount) {
          await fetch('/api/members/topup', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, amount })
          });
          await renderDashboard();
        }

        async function customAdd(username) {
          const inputElem = document.getElementById('cust-' + username);
          const amount = parseFloat(inputElem.value);
          if (isNaN(amount) || amount <= 0) return;
          await adjustMemberBalance(username, amount);
          inputElem.value = '';
        }

        async function customReduce(username) {
          const inputElem = document.getElementById('cust-' + username);
          const amount = parseFloat(inputElem.value);
          if (isNaN(amount) || amount <= 0) return;
          await adjustMemberBalance(username, -amount);
          inputElem.value = '';
        }

        async function deleteMember(username) {
          await fetch('/api/members/remove', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username })
          });
          await renderDashboard();
        }

        async function clearRequest(socketId, type) {
          await fetch('/api/command/clear-request', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ socketId, type })
          });
          await renderDashboard();
        }

        async function executeUnlock(socketId) {
          const selectElem = document.getElementById('sel-' + socketId);
          if (!selectElem) return;
          await fetch('/api/command/unlock', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ socketId, operator: selectElem.value })
          });
          await renderDashboard();
        }

        async function executeLock(socketId) {
          await fetch('/api/command/lock', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ socketId })
          });
          await renderDashboard();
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
  const username = String(req.body.username || "").trim().toLowerCase();
  const balance = parseFloat(req.body.balance);
  if (!username) {
    return res.status(400).json({ error: "Username is required." });
  }
  if (members[username]) {
    return res.status(400).json({ error: "User already exists." });
  }
  members[username] = {
    username,
    password: "123",
    balance: Number.isNaN(balance) || balance < 0 ? 0 : balance
  };
  console.log(`[MEMBER ADDED] ${username} -> ₹${members[username].balance.toFixed(2)}`);
  io.emit('state_sync');
  res.json({ success: true });
});

app.post('/api/members/topup', (req, res) => {
  const username = String(req.body.username || "").trim().toLowerCase();
  const amount = parseFloat(req.body.amount) || 0;
  if (!members[username]) return res.status(404).json({ error: "Not found." });
  members[username].balance = Math.max(0, members[username].balance + amount);
  io.emit('state_sync');
  res.json({ success: true });
});

app.post('/api/members/remove', async (req, res) => {
  const username = String(req.body.username || "").trim().toLowerCase();
  if (!members[username]) return res.status(404).json({ error: "Not found." });
  delete members[username];
  const sockets = await io.fetchSockets();
  for (const s of sockets) {
    if (s.data.operator === username) {
      resetSocketSession(s, "Account removed by administrator.");
    }
  }
  io.emit('state_sync');
  res.json({ success: true });
});

app.post('/api/command/clear-request', async (req, res) => {
  const { socketId, type } = req.body;
  const sockets = await io.fetchSockets();
  const target = sockets.find(s => s.id === socketId);
  if (target) {
    if (type === 'food') target.data.foodRequest = null;
    if (type === 'command') target.data.commandRequest = null;
    target.emit('request_accepted', { type });
    io.emit('state_sync');
  }
  res.json({ success: true });
});

app.post('/api/command/unlock', async (req, res) => {
  const { socketId, operator } = req.body;
  const mem = members[operator];
  const sockets = await io.fetchSockets();
  const target = sockets.find(s => s.id === socketId);
  if (target && mem) {
    target.data.state = "UNLOCKED";
    target.data.operator = operator;
    target.data.lowTimeWarned = false;
    target.emit('directive_unlock', { operator, balance: mem.balance });
    io.emit('state_sync');
  }
  res.json({ success: true });
});

app.post('/api/command/lock', async (req, res) => {
  const { socketId } = req.body;
  const sockets = await io.fetchSockets();
  const target = sockets.find(s => s.id === socketId);
  if (target) {
    resetSocketSession(target, "Locked by administrator.");
    io.emit('state_sync');
  }
  res.json({ success: true });
});

io.on('connection', (socket) => {
  resetSocketSession(socket);
  console.log(`[SOCKET CONNECTED] ${socket.id}`);

  socket.on('register_computer', (data) => {
    socket.data.name = (data && data.computerName) || "COMPUTER-01";
    console.log(`[TERMINAL REGISTERED] ${socket.data.name} (${socket.id})`);
    io.emit('state_sync');
  });

  socket.on('client_login', (data) => {
    const username = String((data && data.username) || "").trim().toLowerCase();
    const mem = members[username];
    if (mem && mem.balance > 0) {
      socket.data.state = "UNLOCKED";
      socket.data.operator = username;
      socket.data.lowTimeWarned = false;
      socket.emit('directive_unlock', { operator: username, balance: mem.balance });
      io.emit('state_sync');
    } else {
      socket.emit('login_error', { message: "Invalid account or zero balance." });
    }
  });

  socket.on('request_food', (data) => {
    socket.data.foodRequest = (data && data.item) || "Snack order";
    io.emit('state_sync');
  });

  socket.on('request_command', (data) => {
    socket.data.commandRequest = (data && data.action) || "Assistance";
    io.emit('state_sync');
  });

  socket.on('end_session', () => {
    resetSocketSession(socket, "Session ended.");
    io.emit('state_sync');
  });

  socket.on('disconnect', () => {
    console.log(`[SOCKET DISCONNECTED] ${socket.id} (${socket.data.name || 'unknown'})`);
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

        if (mem.balance > FIVE_MINUTES_BALANCE) {
          socket.data.lowTimeWarned = false;
        }

        if (mem.balance > 0 && mem.balance <= FIVE_MINUTES_BALANCE && !socket.data.lowTimeWarned) {
          socket.data.lowTimeWarned = true;
          socket.emit('low_time_shoutout', {
            balance: mem.balance,
            message: "WARNING: Only 5 minutes remaining!"
          });
          io.emit('state_sync');
        }

        if (mem.balance <= 0) {
          mem.balance = 0;
          resetSocketSession(socket, "Time balance expired.");
          io.emit('state_sync');
        } else {
          socket.emit('telemetry_tick', { balance: mem.balance });
        }
      }
    }
  }
}, 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Cyber Cafe Server running on port ${PORT} at ₹50/hr`);
});
