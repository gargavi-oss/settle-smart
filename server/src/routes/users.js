import express from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  avatarUrl: z.string().optional(),
  agencyName: z.string().optional(),
  bio: z.string().optional(),
  companyName: z.string().optional(),
  workplaceAddress: z.string().optional(),
});

export function createUsersRouter(db) {
  const router = express.Router();

  router.get('/me', authenticate, (req, res, next) => {
    try {
      const user = db.findById('users', req.user.id);
      if (!user) throw new AppError(404, 'User not found');

      const { passwordHash: _ph, resetToken: _rt, resetTokenExpiresAt: _rte, ...safeUser } = user;
      const landlordProfile =
        user.role === 'landlord' ? db.findOne('landlords', (l) => l.userId === user.id) : null;
      const employerProfile =
        user.role === 'employer' ? db.findOne('employers', (e) => e.userId === user.id) : null;

      res.json({
        user: safeUser,
        landlordProfile,
        employerProfile,
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/me', authenticate, (req, res, next) => {
    try {
      const parsed = updateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Validation failed', parsed.error.flatten().fieldErrors);
      }

      const { name, phone, avatarUrl, agencyName, bio, companyName, workplaceAddress } = parsed.data;
      const updates = { updatedAt: new Date().toISOString() };
      if (name !== undefined) updates.name = name.trim();
      if (phone !== undefined) updates.phone = phone;
      if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl;

      const updatedUser = db.updateById('users', req.user.id, updates);
      if (!updatedUser) throw new AppError(404, 'User not found');

      if (updatedUser.role === 'landlord') {
        const landlord = db.findOne('landlords', (l) => l.userId === req.user.id);
        if (landlord) {
          db.updateById('landlords', landlord.id, {
            ...(name !== undefined ? { fullName: name.trim() } : {}),
            ...(phone !== undefined ? { phone } : {}),
            ...(agencyName !== undefined ? { agencyName } : {}),
            ...(bio !== undefined ? { bio } : {}),
          });
        }
      }

      if (updatedUser.role === 'employer') {
        const employer = db.findOne('employers', (e) => e.userId === req.user.id);
        if (employer) {
          db.updateById('employers', employer.id, {
            ...(companyName !== undefined ? { companyName } : {}),
            ...(workplaceAddress !== undefined ? { workplaceAddress } : {}),
          });
        }
      }

      const { passwordHash: _ph, resetToken: _rt, resetTokenExpiresAt: _rte, ...safeUser } = updatedUser;
      res.json({ user: safeUser });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
