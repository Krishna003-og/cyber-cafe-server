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
  res.json({ ok: true, ratePerHour: HOURLY_RATE, members });
});

app.get('/', (req, res) => {
  res.type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cyber Cafe Command Center</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: Arial, sans-serif; }
    body { background: #0f172a; color: #f8fafc; padding: 24px; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #334155; }
    .badge { padding: 6px 12px; border-radius: 999px; border: 1px solid #38bdf8; color: #38bdf8; font-size: 12px; font-weight: bold; }
    .grid { display: grid; grid-template-columns: 1fr 1.2fr; gap: 20px; }
    @media (max-width: 960px) { .grid { grid-template-columns: 1fr; } }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 20px; }
    h2 { font-size: 16px; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #334155; font-size: 13px; vertical-align: top; }
    th { color: #94a3b8; font-size: 11px; text-transform: uppercase; }
    input, select { background: #0f172a; color: #f8fafc; border: 1px solid #475569; border-radius: 6px; padding: 8px 10px; font-size: 13px; }
    button { border: none; border-radius: 6px; padding: 7px 12px; font-size: 12px; font-weight: bold; cursor: pointer; }
    .btn-blue { background: #38bdf8; color: #0f172a; }
    .btn-green { background: #22c55e; color: #0f172a; }
    .btn-red { background: #ef4444; color: #ffffff; }
    .row-form { display: flex; gap: 8px; flex-wrap: wrap; }
    .row-form input[type="text"] { flex: 1; min-width: 140px; }
    .row-form input[type="number"] { width: 110px; }
    #statusBox { margin-top: 8px; font-size: 12px; min-height: 18px; color: #38bdf8; }
    .actions { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; align-items: center; }
    .tag-warn { display: inline-block; margin-top: 4px; padding: 2px 6px; border-radius: 4px; background: rgba(239,68,68,0.2); color: #ef4444; font-size: 11px; font-weight: bold; }
    .tag-req { display: inline-block; margin-top: 4px; margin-right: 4px; padding: 3px 8px; border-radius: 4px; background: #38bdf8; color: #0f172a; font-size: 11px; font-weight: bold; }
  </style>
</head>
<body>
  <header>
    <h1>Cyber Cafe Command Center (₹50/hr)</h1>
    <div class="badge" id="connBadge">CONNECTING...</div>
  </header>

  <div class="grid">
    <div class="card">
      <h2>Active Terminals (<span id="termCount">0</span>)</h2>
      <table>
        <thead>
          <tr><th>Terminal</th><th>State</th><th>User / Alerts</th><th>Control</th></tr>
        </thead>
        <tbody id="termBody"></tbody>
      </table>
    </div>

    <div class="card">
      <h2>Members &amp; Wallet</h2>
      <div class="row-form">
        <input type="text" id="uName" placeholder="Username" />
        <input type="number" id="uBal" value="50" min="0" step="5" />
        <button type="button" class="btn-blue" id="btnAddUser">Add User</button>
      </div>
      <div id="statusBox"></div>

      <table>
        <thead>
          <tr><th>User</th><th>Balance (₹)</th><th>Adjust Time / Wallet</th></tr>
        </thead>
        <tbody id="memBody"></tbody>
      </table>
    </div>
  </div>

  <script src="/socket.io/socket.io.js"></script>
  <script>
    const socket = io({ transports: ["websocket", "polling"] });
    const badge = document.getElementById("connBadge");

    socket.on("connect", () => {
      badge.textContent = "ONLINE";
      badge.style.color = "#22c55e";
      badge.style.borderColor = "#22c55e";
      refreshUI();
    });

    socket.on("disconnect", () => {
      badge.textContent = "OFFLINE";
      badge.style.color = "#ef4444";
      badge.style.borderColor = "#ef4444";
    });

    socket.on("state_sync", refreshUI);

    document.getElementById("btnAddUser").addEventListener("click", addUser);
    document.getElementById("uName").addEventListener("keydown", (e) => {
      if (e.key === "Enter") addUser();
    });

    async function postJson(url, payload) {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        throw new Error(data.error || "Request failed (" + res.status + ")");
      }
      return data;
    }

    async function addUser() {
      const statusBox = document.getElementById("statusBox");
      const nameInput = document.getElementById("uName");
      const balInput = document.getElementById("uBal");
      const username = nameInput.value.trim().toLowerCase();
      const balance = parseFloat(balInput.value);

      if (!username) {
        statusBox.style.color = "#ef4444";
        statusBox.textContent = "Enter a username.";
        return;
      }

      try {
        await postJson("/api/members/add", {
          username: username,
          balance: Number.isNaN(balance) ? 0 : balance
        });
        nameInput.value = "";
        balInput.value = "50";
        statusBox.style.color = "#22c55e";
        statusBox.textContent = "Added " + username + ".";
        await refreshUI();
      } catch (err) {
        statusBox.style.color = "#ef4444";
        statusBox.textContent = err.message;
      }
    }

    async function topup(username, amount) {
      const statusBox = document.getElementById("statusBox");
      try {
        await postJson("/api/members/topup", { username: username, amount: amount });
        await refreshUI();
      } catch (err) {
        statusBox.style.color = "#ef4444";
        statusBox.textContent = err.message;
      }
    }

    async function removeUser(username) {
      await postJson("/api/members/remove", { username: username });
      await refreshUI();
    }

    async function unlockTerm(socketId, operator) {
      await postJson("/api/command/unlock", { socketId: socketId, operator: operator });
      await refreshUI();
    }

    async function lockTerm(socketId) {
      await postJson("/api/command/lock", { socketId: socketId });
      await refreshUI();
    }

    async function clearAlert(socketId, type) {
      await postJson("/api/command/clear-request", { socketId: socketId, type: type });
      await refreshUI();
    }

    function makeBtn(label, cls, onClick) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = cls;
      btn.textContent = label;
      btn.addEventListener("click", onClick);
      return btn;
    }

    async function refreshUI() {
      try {
        const res = await fetch("/api/telemetry", { cache: "no-store" });
        const data = await res.json();
        const terms = Object.values(data.computers || {});
        const mems = Object.values(data.members || {});

        document.getElementById("termCount").textContent = String(terms.length);
        const termBody = document.getElementById("termBody");
        termBody.innerHTML = "";

        if (!terms.length) {
          const tr = document.createElement("tr");
          const td = document.createElement("td");
          td.colSpan = 4;
          td.textContent = "No terminals connected.";
          tr.appendChild(td);
          termBody.appendChild(tr);
        } else {
          terms.forEach((t) => {
            const tr = document.createElement("tr");

            const tdName = document.createElement("td");
            tdName.textContent = t.name || "TERMINAL";

            const tdState = document.createElement("td");
            tdState.textContent = t.state || "LOCKED";

            const tdInfo = document.createElement("td");
            tdInfo.textContent = t.operator || "-";
            const memObj = t.operator && data.members ? data.members[t.operator] : null;
            if (t.state === "UNLOCKED" && memObj && Number(memObj.balance) <= 4.17) {
              const warn = document.createElement("div");
              warn.className = "tag-warn";
              warn.textContent = "5 MIN LEFT";
              tdInfo.appendChild(warn);
            }
            if (t.foodRequest) {
              tdInfo.appendChild(makeBtn("Food: " + t.foodRequest + " (x)", "tag-req", () => clearAlert(t.id, "food")));
            }
            if (t.commandRequest) {
              tdInfo.appendChild(makeBtn("Help: " + t.commandRequest + " (x)", "tag-req", () => clearAlert(t.id, "command")));
            }

            const tdCtrl = document.createElement("td");
            if (t.state === "LOCKED") {
              if (!mems.length) {
                tdCtrl.textContent = "No members";
              } else {
                const sel = document.createElement("select");
                mems.forEach((m) => {
                  const opt = document.createElement("option");
                  opt.value = m.username;
                  opt.textContent = m.username + " (₹" + Number(m.balance).toFixed(2) + ")";
                  sel.appendChild(opt);
                });
                tdCtrl.appendChild(sel);
                tdCtrl.appendChild(document.createTextNode(" "));
                tdCtrl.appendChild(makeBtn("Unlock", "btn-green", () => unlockTerm(t.id, sel.value)));
              }
            } else {
              tdCtrl.appendChild(makeBtn("Lock", "btn-red", () => lockTerm(t.id)));
            }

            tr.appendChild(tdName);
            tr.appendChild(tdState);
            tr.appendChild(tdInfo);
            tr.appendChild(tdCtrl);
            termBody.appendChild(tr);
          });
        }

        const memBody = document.getElementById("memBody");
        memBody.innerHTML = "";
        mems.forEach((m) => {
          const tr = document.createElement("tr");

          const tdUser = document.createElement("td");
          const strong = document.createElement("strong");
          strong.textContent = m.username;
          tdUser.appendChild(strong);

          const tdBal = document.createElement("td");
          tdBal.textContent = "₹" + Number(m.balance).toFixed(2);

          const tdAct = document.createElement("td");
          const presetRow = document.createElement("div");
          presetRow.className = "actions";
          presetRow.appendChild(makeBtn("+30m (₹25)", "btn-green", () => topup(m.username, 25)));
          presetRow.appendChild(makeBtn("+1h (₹50)", "btn-green", () => topup(m.username, 50)));
          presetRow.appendChild(makeBtn("+2h (₹100)", "btn-green", () => topup(m.username, 100)));
          presetRow.appendChild(makeBtn("Remove", "btn-red", () => removeUser(m.username)));

          const customRow = document.createElement("div");
          customRow.className = "actions";
          const amtInput = document.createElement("input");
          amtInput.type = "number";
          amtInput.placeholder = "₹ amount";
          amtInput.min = "0";
          amtInput.step = "5";
          amtInput.style.width = "90px";

          customRow.appendChild(amtInput);
          customRow.appendChild(makeBtn("+ Add", "btn-green", () => {
            const val = parseFloat(amtInput.value);
            if (!Number.isNaN(val) && val > 0) {
              amtInput.value = "";
              topup(m.username, val);
            }
          }));
          customRow.appendChild(makeBtn("- Reduce", "btn-red", () => {
            const val = parseFloat(amtInput.value);
            if (!Number.isNaN(val) && val > 0) {
              amtInput.value = "";
              topup(m.username, -val);
            }
          }));

          tdAct.appendChild(presetRow);
          tdAct.appendChild(customRow);

          tr.appendChild(tdUser);
          tr.appendChild(tdBal);
          tr.appendChild(tdAct);
          memBody.appendChild(tr);
        });
      } catch (e) {
        console.error(e);
      }
    }

    setInterval(refreshUI, 2000);
    refreshUI();
  </script>
</body>
</html>`);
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
  const username = String((req.body && req.body.username) || "").trim().toLowerCase();
  const balance = parseFloat(req.body && req.body.balance);
  if (!username) return res.status(400).json({ error: "Username is required." });
  if (members[username]) return res.status(400).json({ error: "User already exists." });
  members[username] = {
    username,
    password: "123",
    balance: Number.isNaN(balance) || balance < 0 ? 0 : balance
  };
  console.log(`[ADD MEMBER] ${username} -> ₹${members[username].balance.toFixed(2)}`);
  io.emit('state_sync');
  res.json({ success: true });
});

app.post('/api/members/topup', (req, res) => {
  const username = String((req.body && req.body.username) || "").trim().toLowerCase();
  const amount = parseFloat(req.body && req.body.amount) || 0;
  if (!members[username]) return res.status(404).json({ error: "Member not found." });
  members[username].balance = Math.max(0, members[username].balance + amount);
  io.emit('state_sync');
  res.json({ success: true });
});

app.post('/api/members/remove', async (req, res) => {
  const username = String((req.body && req.body.username) || "").trim().toLowerCase();
  if (!members[username]) return res.status(404).json({ error: "Member not found." });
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
  const { socketId, type } = req.body || {};
  const sockets = await io.fetchSockets();
  const target = sockets.find((s) => s.id === socketId);
  if (target) {
    if (type === 'food') target.data.foodRequest = null;
    if (type === 'command') target.data.commandRequest = null;
    target.emit('request_accepted', { type });
    io.emit('state_sync');
  }
  res.json({ success: true });
});

app.post('/api/command/unlock', async (req, res) => {
  const { socketId, operator } = req.body || {};
  const mem = members[operator];
  const sockets = await io.fetchSockets();
  const target = sockets.find((s) => s.id === socketId);
  if (!target || !mem) return res.status(404).json({ error: "Terminal or member not found." });
  target.data.state = "UNLOCKED";
  target.data.operator = operator;
  target.data.lowTimeWarned = false;
  target.emit('directive_unlock', { operator, balance: mem.balance });
  io.emit('state_sync');
  res.json({ success: true });
});

app.post('/api/command/lock', async (req, res) => {
  const { socketId } = req.body || {};
  const sockets = await io.fetchSockets();
  const target = sockets.find((s) => s.id === socketId);
  if (target) {
    resetSocketSession(target, "Locked by administrator.");
    io.emit('state_sync');
  }
  res.json({ success: true });
});

io.on('connection', (socket) => {
  resetSocketSession(socket);
  console.log(`[CLIENT CONNECTED] ${socket.id}`);

  socket.on('register_computer', (data) => {
    socket.data.name = (data && data.computerName) || "COMPUTER-01";
    console.log(`[REGISTERED] ${socket.data.name} (${socket.id})`);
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
    console.log(`[CLIENT DISCONNECTED] ${socket.id}`);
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
  console.log(`Server listening on http://0.0.0.0:${PORT} (₹50/hr)`);
});
