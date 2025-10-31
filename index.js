require('dotenv').config();
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');

const app = express();
app.use(express.json());
app.use(cookieParser());

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'supersecret_jwt_key_for_dev';
const TOKEN_COOKIE_NAME = 'token';

// In-memory storage
let users = [];
let tasks = [];
let userIdCounter = 1;
let taskIdCounter = 1;

// Seed users (passwords hashed)
(async function seed() {
  const adminPassword = await bcrypt.hash('adminpass', 10);
  const userPassword = await bcrypt.hash('userpass', 10);

  users.push({ id: userIdCounter++, email: 'admin@test.com', password: adminPassword, firstName: 'Admin', role: 'admin' });
  users.push({ id: userIdCounter++, email: 'user@test.com', password: userPassword, firstName: 'User', role: 'user' });

  // Seed tasks
  tasks.push({ id: taskIdCounter++, userId: 1, title: 'Admin Task', description: 'Admin only task', completed: false, createdAt: new Date().toISOString() });
  tasks.push({ id: taskIdCounter++, userId: 2, title: 'User Task', description: 'Regular user task', completed: false, createdAt: new Date().toISOString() });
})();

// Helper: set cookie options
function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 1000 * 60 * 60 // 1 hour
  };
}

// Auth middleware - validates token from cookie
function authenticateToken(req, res, next) {
  const token = req.cookies[TOKEN_COOKIE_NAME];
  if (!token) return res.status(401).json({ message: 'Authentication token missing' });

  jwt.verify(token, JWT_SECRET, (err, payload) => {
    if (err) return res.status(401).json({ message: 'Invalid or expired token' });
    // attach user info to request
    const user = users.find(u => u.id === payload.id);
    if (!user) return res.status(401).json({ message: 'User not found' });
    req.user = { id: user.id, email: user.email, firstName: user.firstName, role: user.role };
    next();
  });
}

// Role check middleware
function requireRole(role) {
  return function (req, res, next) {
    if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
    if (req.user.role !== role) return res.status(403).json({ message: 'Forbidden: insufficient privileges' });
    next();
  };
}

// Register
app.post('/register', async (req, res) => {
  // debug: log incoming body to help diagnose missing fields
  console.log('[POST /register] body:', req.body);
  const { email, password, firstName } = req.body || {};
  if (!email || !password || !firstName) return res.status(400).json({ message: 'email, password and firstName required' });
  if (users.some(u => u.email === email)) return res.status(400).json({ message: 'Email already registered' });

  const hashed = await bcrypt.hash(password, 10);
  const newUser = { id: userIdCounter++, email, password: hashed, firstName, role: 'user' };
  users.push(newUser);
  const { password: _p, ...safe } = newUser;
  res.status(201).json({ message: 'Registered', user: safe });
});

// Login
app.post('/login', async (req, res) => {
  // debug: log incoming body to help diagnose missing fields
  console.log('[POST /login] body:', req.body);
  console.log('[POST /login] current users:', users.map(u => ({ email: u.email, role: u.role })));
  
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: 'email and password required' });

  const user = users.find(u => u.email === email);
  console.log('[POST /login] found user:', user ? { email: user.email, role: user.role } : 'not found');
  
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });

  const ok = await bcrypt.compare(password, user.password);
  console.log('[POST /login] password check:', ok ? 'matched' : 'failed');
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '1h' });
  res.cookie(TOKEN_COOKIE_NAME, token, cookieOptions());
  res.json({ message: 'Logged in' });
});

// Logout
app.post('/logout', (req, res) => {
  res.clearCookie(TOKEN_COOKIE_NAME, { httpOnly: true, sameSite: 'strict' });
  res.json({ message: 'Logged out' });
});

// Profile
app.get('/profile', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

// Tasks: user-specific
app.get('/tasks', authenticateToken, (req, res) => {
  const userTasks = tasks.filter(t => t.userId === req.user.id);
  res.json({ tasks: userTasks });
});

app.post('/tasks', authenticateToken, (req, res) => {
  const { title, description } = req.body;
  if (!title) return res.status(400).json({ message: 'title required' });
  const newTask = { id: taskIdCounter++, userId: req.user.id, title, description: description || '', completed: false, createdAt: new Date().toISOString() };
  tasks.push(newTask);
  res.status(201).json({ task: newTask });
});

app.delete('/tasks/:id', authenticateToken, (req, res) => {
  const id = Number(req.params.id);
  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) return res.status(404).json({ message: 'Task not found' });
  const task = tasks[idx];
  if (task.userId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ message: 'Forbidden: cannot delete this task' });
  tasks.splice(idx, 1);
  res.json({ message: 'Deleted' });
});

// Admin endpoints
app.get('/admin/users', authenticateToken, requireRole('admin'), (req, res) => {
  // Do not send password hashes
  const safe = users.map(u => ({ id: u.id, email: u.email, firstName: u.firstName, role: u.role }));
  res.json({ users: safe });
});

app.get('/admin/tasks', authenticateToken, requireRole('admin'), (req, res) => {
  res.json({ tasks });
});

// Default error handler for unknown routes
app.use((req, res) => {
  res.status(404).json({ message: 'Not found' });
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
