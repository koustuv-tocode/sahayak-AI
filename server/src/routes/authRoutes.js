import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { isMongoConnected } from '../config/db.js';

const router = Router();
const inMemoryUsers = new Map();

function signToken(user) {
  const secret = process.env.JWT_SECRET || 'retailmind-demo-secret-key';
  return jwt.sign(
    { id: user.id, email: user.email, storeName: user.storeName },
    secret,
    { expiresIn: '7d' }
  );
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, storeName, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 10);

    if (isMongoConnected()) {
      const existing = await User.findOne({ email: normalizedEmail });
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      const created = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        storeName: (storeName || 'My Retail Store').trim(),
        passwordHash,
      });
      const userObj = {
        id: created._id.toString(),
        name: created.name,
        email: created.email,
        storeName: created.storeName,
        role: created.role,
      };
      return res.status(201).json({ user: userObj, token: signToken(userObj), mode: 'mongodb' });
    }

    if (inMemoryUsers.has(normalizedEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const userObj = {
      id: `mem-${Date.now()}`,
      name: name.trim(),
      email: normalizedEmail,
      storeName: (storeName || 'My Retail Store').trim(),
      role: 'Retailer Admin',
      passwordHash,
    };
    inMemoryUsers.set(normalizedEmail, userObj);
    const { passwordHash: _, ...publicUser } = userObj;
    return res.status(201).json({ user: publicUser, token: signToken(publicUser), mode: 'demo-memory' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Registration failed.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const normalizedEmail = email.trim().toLowerCase();

    if (isMongoConnected()) {
      const user = await User.findOne({ email: normalizedEmail });
      if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      const userObj = {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        storeName: user.storeName,
        role: user.role,
      };
      return res.json({ user: userObj, token: signToken(userObj), mode: 'mongodb' });
    }

    const memUser = inMemoryUsers.get(normalizedEmail);
    if (!memUser || !(await bcrypt.compare(password, memUser.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const { passwordHash: _, ...publicUser } = memUser;
    return res.json({ user: publicUser, token: signToken(publicUser), mode: 'demo-memory' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Login failed.' });
  }
});

export default router;
