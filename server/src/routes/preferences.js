import express from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { DEFAULT_WEIGHTS } from '../services/matchingEngine.js';

export const preferencesSchema = z.object({
  monthlyBudgetMin: z.number().min(0).default(10000),
  monthlyBudgetMax: z.number().min(1000),
  workplaceName: z.string().min(1).default('IT Park, Chandigarh'),
  workplaceLat: z.number().min(-90).max(90),
  workplaceLng: z.number().min(-180).max(180),
  maxCommuteMinutes: z.number().min(5).max(180).default(30),
  transportMode: z.enum(['car', 'two_wheeler', 'transit', 'walk']).default('two_wheeler'),
  householdStatus: z.enum(['family', 'bachelor', 'student']).default('family'),
  preferredPropertyType: z.enum(['1BHK', '2BHK', '3BHK']).default('2BHK'),
  healthcarePriority: z.number().min(1).max(5).default(3),
  schoolPriority: z.number().min(1).max(5).default(3),
  groceryPriority: z.number().min(1).max(5).default(3),
  transitPriority: z.number().min(1).max(5).default(3),
  safetyPriority: z.number().min(1).max(5).default(4),
  connectivityPriority: z.number().min(1).max(5).default(3),
  lifestylePreferences: z.array(z.string()).default([]),
  weights: z
    .object({
      affordability: z.number().min(0).default(25),
      commute: z.number().min(0).default(25),
      healthcare: z.number().min(0).default(15),
      education: z.number().min(0).default(10),
      connectivity: z.number().min(0).default(10),
      lifestyle: z.number().min(0).default(10),
      safety: z.number().min(0).default(5),
    })
    .default(DEFAULT_WEIGHTS),
});

export function createPreferencesRouter(db) {
  const router = express.Router();

  router.get('/', authenticate, (req, res) => {
    const prefs = db.findOne('userPreferences', (p) => p.userId === req.user.id);
    res.json({ preferences: prefs });
  });

  router.post('/', authenticate, (req, res, next) => {
    try {
      const parsed = preferencesSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Invalid preferences payload', parsed.error.flatten().fieldErrors);
      }

      const now = new Date().toISOString();
      const existing = db.findOne('userPreferences', (p) => p.userId === req.user.id);

      let saved;
      if (existing) {
        saved = db.updateById('userPreferences', existing.id, {
          ...parsed.data,
          updatedAt: now,
        });
      } else {
        saved = db.insert('userPreferences', {
          id: `pref-${uuidv4().slice(0, 8)}`,
          userId: req.user.id,
          ...parsed.data,
          updatedAt: now,
        });
      }

      res.json({ preferences: saved });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
