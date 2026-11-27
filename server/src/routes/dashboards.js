import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { haversineDistanceKm, rankLocalities, DEFAULT_WEIGHTS } from '../services/matchingEngine.js';

const adminLocalityUpdateSchema = z.object({
  name: z.string().min(2).optional(),
  city: z.string().min(2).optional(),
  description: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  isVerified: z.boolean().optional(),
  dataFreshnessNote: z.string().optional(),
  rent1BhkMin: z.number().min(0).optional(),
  rent1BhkMax: z.number().min(0).optional(),
  rent2BhkMin: z.number().min(0).optional(),
  rent2BhkMax: z.number().min(0).optional(),
  rent3BhkMin: z.number().min(0).optional(),
  rent3BhkMax: z.number().min(0).optional(),
  safetyScore: z.number().min(0).max(100).optional(),
  walkabilityScore: z.number().min(0).max(100).optional(),
  connectivityScore: z.number().min(0).max(100).optional(),
  greenCoverScore: z.number().min(0).max(100).optional(),
  isIllustrative: z.boolean().optional(),
});

const adminAmenitySchema = z.object({
  name: z.string().min(2),
  category: z.enum(['hospital', 'school', 'grocery', 'transit', 'park']),
  lat: z.number(),
  lng: z.number(),
  address: z.string().min(2),
  rating: z.number().min(1).max(5).default(4.2),
  isIllustrative: z.boolean().default(true),
});

export function createDashboardsRouter(db) {
  const router = express.Router();

  // Landlord Dashboard — real DB metrics only
  router.get('/landlord', authenticate, requireRole('landlord', 'admin'), (req, res, next) => {
    try {
      const landlord = db.findOne('landlords', (l) => l.userId === req.user.id);
      if (!landlord && req.user.role === 'landlord') {
        throw new AppError(404, 'Landlord profile not found');
      }

      const listings = landlord
        ? db.findAll('properties', (p) => p.landlordId === landlord.id)
        : db.findAll('properties');

      const enrichedListings = listings.map((p) => ({
        ...p,
        locality: db.findById('localities', p.localityId),
        images: db.findAll('propertyImages', (img) => img.propertyId === p.id),
      }));

      const enquiries = landlord
        ? db.findAll('enquiries', (e) => e.landlordId === landlord.id)
        : db.findAll('enquiries');

      const enrichedEnquiries = enquiries
        .map((e) => {
          const prop = db.findById('properties', e.propertyId);
          const tenant = db.findById('users', e.tenantId);
          return {
            ...e,
            propertyTitle: prop?.title || 'Property',
            tenantName: tenant?.name || 'Tenant',
            tenantEmail: tenant?.email || '',
            tenantPhone: tenant?.phone || '',
          };
        })
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      const uniqueTenantIds = new Set(enquiries.map((e) => e.tenantId));

      const metrics = {
        totalListings: listings.length,
        activeListings: listings.filter((p) => p.status === 'available').length,
        totalViews: listings.reduce((sum, p) => sum + (p.viewsCount || 0), 0),
        enquiriesReceived: enquiries.length,
        pendingEnquiries: enquiries.filter((e) => e.status === 'pending').length,
        interestedTenants: uniqueTenantIds.size,
      };

      res.json({
        landlord,
        metrics,
        listings: enrichedListings,
        enquiries: enrichedEnquiries,
      });
    } catch (err) {
      next(err);
    }
  });

  // Admin Dashboard — real DB metrics only
  router.get('/admin', authenticate, requireRole('admin'), (_req, res) => {
    const users = db.findAll('users').map(({ passwordHash: _p, resetToken: _r, ...u }) => u);
    const landlords = db.findAll('landlords');
    const properties = db.findAll('properties');
    const localities = db.findAll('localities');
    const localityMetrics = db.findAll('localityMetrics');
    const amenities = db.findAll('amenities');
    const enquiries = db.findAll('enquiries');

    const metricsByLocalityId = Object.fromEntries(localityMetrics.map((m) => [m.localityId, m]));

    const enrichedLocalities = localities.map((l) => ({
      ...l,
      metrics: metricsByLocalityId[l.id] || null,
    }));

    const reportedListings = properties
      .filter((p) => p.isReported)
      .map((p) => ({
        ...p,
        locality: db.findById('localities', p.localityId),
        landlord: db.findById('landlords', p.landlordId),
      }));

    const avgCompleteness =
      localityMetrics.length > 0
        ? Math.round(
            localityMetrics.reduce((sum, m) => sum + (m.dataCompletenessPct || 0), 0) /
              localityMetrics.length
          )
        : 0;

    res.json({
      metrics: {
        registeredUsers: users.length,
        landlordsCount: landlords.length,
        activeProperties: properties.filter((p) => p.status === 'available').length,
        totalProperties: properties.length,
        localitiesCount: localities.length,
        verifiedLocalitiesCount: localities.filter((l) => l.isVerified).length,
        amenitiesCount: amenities.length,
        reportedListingsCount: reportedListings.length,
        totalEnquiries: enquiries.length,
        avgDataCompletenessPct: avgCompleteness,
      },
      users,
      landlords,
      localities: enrichedLocalities,
      amenities,
      reportedListings,
    });
  });

  // Admin Update Locality & Metrics
  router.patch('/admin/localities/:id', authenticate, requireRole('admin'), (req, res, next) => {
    try {
      const locality = db.findById('localities', req.params.id);
      if (!locality) throw new AppError(404, 'Locality not found');

      const parsed = adminLocalityUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Invalid locality update', parsed.error.flatten().fieldErrors);
      }

      const data = parsed.data;
      const now = new Date().toISOString();

      const locUpdates = { lastUpdatedAt: now };
      for (const key of ['name', 'city', 'description', 'lat', 'lng', 'isVerified', 'dataFreshnessNote']) {
        if (data[key] !== undefined) locUpdates[key] = data[key];
      }
      const updatedLocality = db.updateById('localities', locality.id, locUpdates);

      const metricRecord = db.findOne('localityMetrics', (m) => m.localityId === locality.id);
      const metricUpdates = { updatedAt: now };
      for (const key of [
        'rent1BhkMin',
        'rent1BhkMax',
        'rent2BhkMin',
        'rent2BhkMax',
        'rent3BhkMin',
        'rent3BhkMax',
        'safetyScore',
        'walkabilityScore',
        'connectivityScore',
        'greenCoverScore',
        'isIllustrative',
      ]) {
        if (data[key] !== undefined) metricUpdates[key] = data[key];
      }

      let updatedMetrics = metricRecord;
      if (metricRecord) {
        updatedMetrics = db.updateById('localityMetrics', metricRecord.id, metricUpdates);
      }

      res.json({ locality: updatedLocality, metrics: updatedMetrics });
    } catch (err) {
      next(err);
    }
  });

  // Admin Add Amenity & auto-link to nearby localities within 6.5 km
  router.post('/admin/amenities', authenticate, requireRole('admin'), (req, res, next) => {
    try {
      const parsed = adminAmenitySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Invalid amenity data', parsed.error.flatten().fieldErrors);
      }

      const amenity = db.insert('amenities', {
        id: `am-${uuidv4().slice(0, 8)}`,
        ...parsed.data,
      });

      const localities = db.findAll('localities');
      let linksCreated = 0;
      for (const loc of localities) {
        const dist = haversineDistanceKm(loc.lat, loc.lng, amenity.lat, amenity.lng);
        if (dist !== null && dist <= 6.5) {
          db.insert('localityAmenities', {
            id: `la-${loc.id}-${amenity.id}`,
            localityId: loc.id,
            amenityId: amenity.id,
            distanceKm: Number(dist.toFixed(2)),
            travelMinutesEstimate: Math.max(2, Math.round(dist * 2.8)),
          });
          linksCreated++;
        }
      }

      res.status(201).json({ amenity, linksCreated });
    } catch (err) {
      next(err);
    }
  });

  // Admin Resolve Reported Listing
  router.patch('/admin/properties/:id/resolve-report', authenticate, requireRole('admin'), (req, res, next) => {
    try {
      const prop = db.findById('properties', req.params.id);
      if (!prop) throw new AppError(404, 'Property not found');

      const action = req.body?.action === 'deactivate' ? 'inactive' : prop.status;
      const updated = db.updateById('properties', prop.id, {
        isReported: false,
        reportReason: '',
        status: action,
        updatedAt: new Date().toISOString(),
      });
      res.json({ property: updated });
    } catch (err) {
      next(err);
    }
  });

  // Employer / HR Relocation Dashboard
  router.get('/employer', authenticate, requireRole('employer', 'admin'), (req, res) => {
    const employer = db.findOne('employers', (e) => e.userId === req.user.id) || null;

    const localities = db.findAll('localities');
    const metricsByLocalityId = Object.fromEntries(
      db.findAll('localityMetrics').map((m) => [m.localityId, m])
    );
    const allAmenities = db.findAll('amenities');
    const amenityMap = Object.fromEntries(allAmenities.map((a) => [a.id, a]));
    const amenitiesByLocalityId = {};
    for (const loc of localities) amenitiesByLocalityId[loc.id] = [];
    for (const link of db.findAll('localityAmenities')) {
      const am = amenityMap[link.amenityId];
      if (am && amenitiesByLocalityId[link.localityId]) {
        amenitiesByLocalityId[link.localityId].push({ ...am, distanceKm: link.distanceKm });
      }
    }

    const recommendedForEmployees = rankLocalities({
      localities,
      metricsByLocalityId,
      amenitiesByLocalityId,
      preferences: {
        monthlyBudgetMax: employer?.relocationAllowanceInr || 35000,
        workplaceLat: employer?.workplaceLat || 30.7285,
        workplaceLng: employer?.workplaceLng || 76.8432,
        maxCommuteMinutes: 25,
        transportMode: 'car',
        householdStatus: 'family',
        preferredPropertyType: '2BHK',
        weights: DEFAULT_WEIGHTS,
      },
    }).slice(0, 5);

    res.json({
      employer,
      recommendedForEmployees,
      availablePropertiesCount: db.findAll('properties', (p) => p.status === 'available').length,
    });
  });

  return router;
}
