import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';

const reviewSchema = z.object({
  rating: z.number().min(1).max(5),
  title: z.string().min(3),
  comment: z.string().min(5),
  residentType: z.enum(['family', 'bachelor', 'student']).default('family'),
});

export function createLocalitiesRouter(db) {
  const router = express.Router();

  router.get('/saved/list', authenticate, (req, res) => {
    const saved = db.findAll('savedLocalities', (s) => s.userId === req.user.id);
    const enriched = saved
      .map((s) => {
        const locality = db.findById('localities', s.localityId);
        const metrics = db.findOne('localityMetrics', (m) => m.localityId === s.localityId);
        if (!locality) return null;
        return { ...s, locality, metrics };
      })
      .filter(Boolean);
    res.json({ savedLocalities: enriched });
  });

  router.get('/', optionalAuth, (req, res) => {
    const { q, city, verifiedOnly } = req.query;
    let localities = db.findAll('localities');

    if (q) {
      const term = String(q).toLowerCase();
      localities = localities.filter(
        (l) =>
          l.name.toLowerCase().includes(term) ||
          l.city.toLowerCase().includes(term) ||
          l.description.toLowerCase().includes(term)
      );
    }

    if (city && city !== 'all') {
      localities = localities.filter((l) => l.city.toLowerCase() === String(city).toLowerCase());
    }

    if (verifiedOnly === 'true') {
      localities = localities.filter((l) => l.isVerified);
    }

    const savedIds = req.user
      ? new Set(db.findAll('savedLocalities', (s) => s.userId === req.user.id).map((s) => s.localityId))
      : new Set();

    const result = localities.map((loc) => {
      const metrics = db.findOne('localityMetrics', (m) => m.localityId === loc.id);
      const propertyCount = db.findAll(
        'properties',
        (p) => p.localityId === loc.id && p.status === 'available'
      ).length;
      return {
        ...loc,
        metrics,
        availablePropertiesCount: propertyCount,
        isSaved: savedIds.has(loc.id),
      };
    });

    res.json({ localities: result });
  });

  router.get('/:id', optionalAuth, (req, res, next) => {
    try {
      const locality = db.findById('localities', req.params.id);
      if (!locality) throw new AppError(404, 'Locality not found');

      const metrics = db.findOne('localityMetrics', (m) => m.localityId === locality.id);
      const links = db.findAll('localityAmenities', (la) => la.localityId === locality.id);
      const amenities = links
        .map((la) => {
          const am = db.findById('amenities', la.amenityId);
          return am ? { ...am, distanceKm: la.distanceKm, travelMinutesEstimate: la.travelMinutesEstimate } : null;
        })
        .filter(Boolean)
        .sort((a, b) => a.distanceKm - b.distanceKm);

      const reviews = db
        .findAll('reviews', (r) => r.localityId === locality.id)
        .map((r) => {
          const author = db.findById('users', r.userId);
          return { ...r, authorName: author?.name || 'Resident' };
        });

      const properties = db.findAll(
        'properties',
        (p) => p.localityId === locality.id && p.status === 'available'
      );

      const isSaved = req.user
        ? Boolean(db.findOne('savedLocalities', (s) => s.userId === req.user.id && s.localityId === locality.id))
        : false;

      res.json({
        locality,
        metrics,
        amenities,
        reviews,
        availablePropertiesCount: properties.length,
        isSaved,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/amenities', (req, res, next) => {
    try {
      const locality = db.findById('localities', req.params.id);
      if (!locality) throw new AppError(404, 'Locality not found');

      const links = db.findAll('localityAmenities', (la) => la.localityId === locality.id);
      const amenities = links
        .map((la) => {
          const am = db.findById('amenities', la.amenityId);
          return am ? { ...am, distanceKm: la.distanceKm, travelMinutesEstimate: la.travelMinutesEstimate } : null;
        })
        .filter(Boolean)
        .sort((a, b) => a.distanceKm - b.distanceKm);

      res.json({ localityId: locality.id, amenities });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/save', authenticate, (req, res, next) => {
    try {
      const locality = db.findById('localities', req.params.id);
      if (!locality) throw new AppError(404, 'Locality not found');

      const existing = db.findOne(
        'savedLocalities',
        (s) => s.userId === req.user.id && s.localityId === locality.id
      );
      if (existing) {
        return res.json({ saved: existing, alreadySaved: true });
      }

      const saved = db.insert('savedLocalities', {
        id: `sl-${uuidv4().slice(0, 8)}`,
        userId: req.user.id,
        localityId: locality.id,
        notes: req.body?.notes || '',
        createdAt: new Date().toISOString(),
      });
      res.status(201).json({ saved });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id/save', authenticate, (req, res) => {
    const removed = db.deleteWhere(
      'savedLocalities',
      (s) => s.userId === req.user.id && s.localityId === req.params.id
    );
    res.json({ removed: removed > 0 });
  });

  router.post('/:id/reviews', authenticate, (req, res, next) => {
    try {
      const locality = db.findById('localities', req.params.id);
      if (!locality) throw new AppError(404, 'Locality not found');

      const parsed = reviewSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Invalid review data', parsed.error.flatten().fieldErrors);
      }

      const review = db.insert('reviews', {
        id: `rev-${uuidv4().slice(0, 8)}`,
        localityId: locality.id,
        userId: req.user.id,
        ...parsed.data,
        createdAt: new Date().toISOString(),
      });

      res.status(201).json({ review });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
