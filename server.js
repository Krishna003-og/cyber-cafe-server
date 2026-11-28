const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Rate: $6.00 per hour ($0.10 per minute)
const COST_PER_SECOND = 6.00 / 3600; 

// Mock Database (Replace with PostgreSQL in production)
const users = {
  "alex": { username: "alex", password: "123", balance: 5.00 },
  "sam":  { username: "sam",  password: "123", balance: 0.05 } // Low balance for quick lock testing!
};

const transactions = [];
const activePCs = {}; // Tracks connected PCs: { socketId: { pcName, status, user } }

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