import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { optionalAuth, authenticate } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { rankLocalities, DEFAULT_WEIGHTS } from '../services/matchingEngine.js';
import { getRouteEstimate } from '../services/routingService.js';

function buildLocalityLookupMaps(db) {
  const localities = db.findAll('localities');
  const allMetrics = db.findAll('localityMetrics');
  const allAmenities = db.findAll('amenities');
  const allLinks = db.findAll('localityAmenities');

  const metricsByLocalityId = {};
  for (const m of allMetrics) {
    metricsByLocalityId[m.localityId] = m;
  }

  const amenityById = {};
  for (const a of allAmenities) {
    amenityById[a.id] = a;
  }

  const amenitiesByLocalityId = {};
  for (const loc of localities) {
    amenitiesByLocalityId[loc.id] = [];
  }
  for (const link of allLinks) {
    const am = amenityById[link.amenityId];
    if (am && amenitiesByLocalityId[link.localityId]) {
      amenitiesByLocalityId[link.localityId].push({
        ...am,
        distanceKm: link.distanceKm,
        travelMinutesEstimate: link.travelMinutesEstimate,
      });
    }
  }
  for (const key of Object.keys(amenitiesByLocalityId)) {
    amenitiesByLocalityId[key].sort((a, b) => a.distanceKm - b.distanceKm);
  }

  return { localities, metricsByLocalityId, amenitiesByLocalityId };
}

const DEFAULT_FALLBACK_PREFERENCES = {
  monthlyBudgetMin: 18000,
  monthlyBudgetMax: 32000,
  workplaceName: 'IT Park, Chandigarh',
  workplaceLat: 30.7285,
  workplaceLng: 76.8432,
  maxCommuteMinutes: 30,
  transportMode: 'two_wheeler',
  householdStatus: 'family',
  preferredPropertyType: '2BHK',
  healthcarePriority: 4,
  schoolPriority: 4,
  groceryPriority: 4,
  transitPriority: 3,
  safetyPriority: 5,
  connectivityPriority: 4,
  lifestylePreferences: ['family_friendly', 'parks_recreation'],
  weights: DEFAULT_WEIGHTS,
};

export function createMatchingRouter(db) {
  const router = express.Router();

  router.post('/recommendations', optionalAuth, async (req, res, next) => {
    try {
      const savedPrefs = req.user
        ? db.findOne('userPreferences', (p) => p.userId === req.user.id)
        : null;

      const preferences = {
        ...DEFAULT_FALLBACK_PREFERENCES,
        ...(savedPrefs || {}),
        ...(req.body && Object.keys(req.body).length > 0 ? req.body : {}),
      };

      const { localities, metricsByLocalityId, amenitiesByLocalityId } = buildLocalityLookupMaps(db);

      const routingResultsByLocalityId = {};
      await Promise.all(
        localities.map(async (loc) => {
          const est = await getRouteEstimate(
            loc.lat,
            loc.lng,
            preferences.workplaceLat,
            preferences.workplaceLng,
            preferences.transportMode
          );
          if (est) routingResultsByLocalityId[loc.id] = est;
        })
      );

      const rankedLocalities = rankLocalities({
        localities,
        metricsByLocalityId,
        amenitiesByLocalityId,
        preferences,
        routingResultsByLocalityId,
      });

      let resultId = null;
      if (req.user) {
        const record = db.insert('matchResults', {
          id: `match-${uuidv4().slice(0, 8)}`,
          userId: req.user.id,
          preferencesSnapshot: preferences,
          rankedLocalities,
          createdAt: new Date().toISOString(),
        });
        resultId = record.id;
      }

      res.json({
        resultId,
        preferencesUsed: preferences,
        totalLocalities: rankedLocalities.length,
        recommendations: rankedLocalities,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/results/:id', authenticate, (req, res, next) => {
    try {
      const result = db.findById('matchResults', req.params.id);
      if (!result) throw new AppError(404, 'Match result not found');
      if (result.userId !== req.user.id && req.user.role !== 'admin') {
        throw new AppError(403, 'Access denied');
      }
      res.json({ result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/compare', optionalAuth, async (req, res, next) => {
    try {
      const { localityIds, preferences: bodyPrefs } = req.body || {};
      if (!Array.isArray(localityIds) || localityIds.length < 2) {
        throw new AppError(400, 'Please provide at least two localityIds to compare.');
      }

      const savedPrefs = req.user
        ? db.findOne('userPreferences', (p) => p.userId === req.user.id)
        : null;

      const preferences = {
        ...DEFAULT_FALLBACK_PREFERENCES,
        ...(savedPrefs || {}),
        ...(bodyPrefs || {}),
      };

      const { localities, metricsByLocalityId, amenitiesByLocalityId } = buildLocalityLookupMaps(db);
      const selected = localities.filter((l) => localityIds.includes(l.id));
      if (selected.length < 2) {
        throw new AppError(404, 'One or more requested localities were not found.');
      }

      const comparison = rankLocalities({
        localities: selected,
        metricsByLocalityId,
        amenitiesByLocalityId,
        preferences,
      });

      res.json({
        preferencesUsed: preferences,
        comparedLocalities: comparison,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
