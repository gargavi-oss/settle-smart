import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { signToken } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { createNotification } from '../services/notificationService.js';

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['tenant', 'landlord', 'employer']).default('tenant'),
  phone: z.string().optional().default(''),
  agencyName: z.string().optional().default(''),
  companyName: z.string().optional().default(''),
});

const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const forgotSchema = z.object({
  email: z.string().email('Valid email is required'),
});

const resetSchema = z.object({
  token: z.string().min(6, 'Reset token is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export function createAuthRouter(db) {
  const router = express.Router();

  router.post('/register', async (req, res, next) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Validation failed', parsed.error.flatten().fieldErrors);
      }

      const { name, email, password, role, phone, agencyName, companyName } = parsed.data;
      const normalizedEmail = email.toLowerCase().trim();

      const existing = db.findOne('users', (u) => u.email.toLowerCase() === normalizedEmail);
      if (existing) {
        throw new AppError(409, 'An account with this email already exists.');
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const now = new Date().toISOString();
      const userId = `user-${uuidv4().slice(0, 8)}`;

      const user = db.insert('users', {
        id: userId,
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role,
        phone: phone || '',
        avatarUrl: '',
        isActive: true,
        resetToken: null,
        resetTokenExpiresAt: null,
        createdAt: now,
        updatedAt: now,
      });

      if (role === 'landlord') {
        db.insert('landlords', {
          id: `landlord-${uuidv4().slice(0, 8)}`,
          userId,
          fullName: name.trim(),
          agencyName: agencyName || 'Independent Landlord',
          phone: phone || '',
          verified: false,
          bio: '',
          createdAt: now,
        });
      } else if (role === 'employer') {
        db.insert('employers', {
          id: `employer-${uuidv4().slice(0, 8)}`,
          userId,
          companyName: companyName || `${name.trim()} Organization`,
          officeName: 'Chandigarh–Mohali Office',
          workplaceAddress: 'IT Park, Chandigarh',
          workplaceLat: 30.7285,
          workplaceLng: 76.8432,
          industry: 'Technology',
          relocationAllowanceInr: 35000,
          activeEmployeesCount: 0,
          createdAt: now,
        });
      }

      createNotification(db, {
        userId,
        type: 'welcome',
        title: 'Welcome to Settle Smart',
        message: `Your ${role} account is ready. Complete your profile to get started.`,
        link: role === 'landlord' ? '/landlord' : role === 'employer' ? '/employer' : '/dashboard',
      });

      const token = signToken(user);
      const { passwordHash: _ph, resetToken: _rt, resetTokenExpiresAt: _rte, ...safeUser } = user;

      res.status(201).json({ token, user: safeUser });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Validation failed', parsed.error.flatten().fieldErrors);
      }

      const { email, password } = parsed.data;
      const normalizedEmail = email.toLowerCase().trim();

      const user = db.findOne('users', (u) => u.email.toLowerCase() === normalizedEmail);
      if (!user) {
        throw new AppError(401, 'Invalid email or password.');
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        throw new AppError(401, 'Invalid email or password.');
      }

      const token = signToken(user);
      const { passwordHash: _ph, resetToken: _rt, resetTokenExpiresAt: _rte, ...safeUser } = user;

      res.json({ token, user: safeUser });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', (_req, res) => {
    res.json({ success: true, message: 'Logged out successfully.' });
  });

  router.post('/forgot-password', (req, res, next) => {
    try {
      const parsed = forgotSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Valid email is required');
      }
      const normalizedEmail = parsed.data.email.toLowerCase().trim();
      const user = db.findOne('users', (u) => u.email.toLowerCase() === normalizedEmail);

      if (!user) {
        // Return generic message to avoid user enumeration
        return res.json({
          success: true,
          message: 'If an account exists for that email, a password reset token has been generated.',
        });
      }

      const resetToken = uuidv4().slice(0, 12).toUpperCase();
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      db.updateById('users', user.id, {
        resetToken,
        resetTokenExpiresAt: expiresAt,
        updatedAt: new Date().toISOString(),
      });

      return res.json({
        success: true,
        message: 'Password reset token generated (valid for 30 minutes).',
        // Returned in local dev mode since no external SMTP server is configured
        devResetToken: resetToken,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reset-password', async (req, res, next) => {
    try {
      const parsed = resetSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Validation failed', parsed.error.flatten().fieldErrors);
      }

      const { token, newPassword } = parsed.data;
      const user = db.findOne('users', (u) => u.resetToken === token);
      if (!user || !user.resetTokenExpiresAt || new Date(user.resetTokenExpiresAt) < new Date()) {
        throw new AppError(400, 'Invalid or expired password reset token.');
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);
      db.updateById('users', user.id, {
        passwordHash,
        resetToken: null,
        resetTokenExpiresAt: null,
        updatedAt: new Date().toISOString(),
      });

      res.json({ success: true, message: 'Password has been reset. You may now log in.' });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
