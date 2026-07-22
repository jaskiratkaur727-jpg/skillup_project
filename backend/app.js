const crypto = require('crypto');
const express = require('express');
const path = require('path');
const { readStudents, writeStudents } = require('./db');

const app = express();
const port = Number(process.env.PORT) || 5000;
const adminEmail = process.env.ADMIN_EMAIL || 'admin@skillhub.local';
const adminPassword = process.env.ADMIN_PASSWORD || 'SkillHubAdmin2026!';
const tokenSecret = process.env.AUTH_SECRET || crypto.randomBytes(32).toString('hex');
let courses = [];

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

function createToken() {
  const expiresAt = String(Date.now() + 8 * 60 * 60 * 1000);
  const signature = crypto.createHmac('sha256', tokenSecret).update(expiresAt).digest('hex');
  return Buffer.from(`${expiresAt}.${signature}`).toString('base64url');
}

function requireAdmin(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ message: 'Admin authentication is required.' });
  try {
    const [expiresAt, signature] = Buffer.from(token, 'base64url').toString().split('.');
    const expected = crypto.createHmac('sha256', tokenSecret).update(expiresAt).digest('hex');
    if (!expiresAt || !signature || Date.now() > Number(expiresAt) || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) throw new Error('Invalid token');
    next();
  } catch {
    res.status(401).json({ message: 'Your admin session has expired. Please sign in again.' });
  }
}

function validateStudent(data) {
  const name = String(data.name || '').trim();
  const email = String(data.email || '').trim().toLowerCase();
  const age = Number(data.age);
  const course = String(data.course || '').trim();
  if (!name || !course || !/^\S+@\S+\.\S+$/.test(email) || !Number.isInteger(age) || age < 1 || age > 100) return null;
  return { id: crypto.randomUUID(), name, email, age, course, createdAt: new Date().toISOString() };
}

app.get('/', (req, res) => res.sendFile(path.join(__dirname, '..', 'frontend', 'project.html')));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (email !== adminEmail || password !== adminPassword) return res.status(401).json({ message: 'Incorrect admin email or password.' });
  res.json({ token: createToken(), admin: { email: adminEmail } });
});

app.get('/api/students', async (req, res, next) => { try { res.json(await readStudents()); } catch (error) { next(error); } });
app.post('/api/students', requireAdmin, async (req, res, next) => {
  try {
    const student = validateStudent(req.body);
    if (!student) return res.status(400).json({ message: 'Provide a name, valid email, age from 1 to 100, and course.' });
    const students = await readStudents();
    if (students.some(item => item.email === student.email && item.course === student.course)) return res.status(409).json({ message: 'This student is already registered for that course.' });
    students.push(student); await writeStudents(students); res.status(201).json(student);
  } catch (error) { next(error); }
});
app.delete('/api/students/:id', requireAdmin, async (req, res, next) => {
  try {
    const students = await readStudents(); const remaining = students.filter(student => student.id !== req.params.id);
    if (remaining.length === students.length) return res.status(404).json({ message: 'Student not found.' });
    await writeStudents(remaining); res.status(204).end();
  } catch (error) { next(error); }
});

app.get('/courses', (req, res) => res.json(courses));
app.post('/courses', (req, res) => { courses.push(req.body); res.status(201).json({ message: 'Course created' }); });
app.put('/courses/:id', (req, res) => {
  const index = Number(req.params.id);
  if (!Number.isInteger(index) || !courses[index]) return res.status(404).json({ message: 'Course not found.' });
  courses[index] = req.body; res.json({ message: 'Course updated' });
});
app.delete('/courses/:id', (req, res) => {
  const index = Number(req.params.id);
  if (!Number.isInteger(index) || !courses[index]) return res.status(404).json({ message: 'Course not found.' });
  courses.splice(index, 1); res.json({ message: 'Course deleted' });
});

app.use((error, req, res, next) => { console.error(error); res.status(500).json({ message: 'The server could not complete that request.' }); });
app.listen(port, () => console.log(`SkillHub LMS is running at http://localhost:${port}`));
