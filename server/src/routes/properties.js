import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { env } from '../config/env.js';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { createNotification } from '../services/notificationService.js';

if (!fs.existsSync(env.uploadDir)) {
  fs.mkdirSync(env.uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `prop-${Date.now()}-${uuidv4().slice(0, 6)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const createPropertySchema = z.object({
  localityId: z.string().min(1),
  title: z.string().min(4),
  description: z.string().min(8),
  bhk: z.coerce.number().int().min(1).max(6),
  propertyType: z.string().default('2BHK'),
  monthlyRent: z.coerce.number().min(2000),
  securityDeposit: z.coerce.number().min(0).default(0),
  areaSqFt: z.coerce.number().min(150).default(900),
  furnishing: z.enum(['Unfurnished', 'Semi-Furnished', 'Fully Furnished']).default('Semi-Furnished'),
  availableFrom: z.string().default(() => new Date().toISOString().slice(0, 10)),
  status: z.enum(['available', 'rented', 'inactive']).default('available'),
  amenities: z.union([z.array(z.string()), z.string()]).optional(),
  imageUrls: z.union([z.array(z.string()), z.string()]).optional(),
});

function enrichProperty(db, property, userId = null) {
  const locality = db.findById('localities', property.localityId);
  const landlord = db.findById('landlords', property.landlordId);
  const images = db.findAll('propertyImages', (img) => img.propertyId === property.id);
  const isSaved = userId
    ? Boolean(db.findOne('savedProperties', (sp) => sp.userId === userId && sp.propertyId === property.id))
    : false;

  return {
    ...property,
    locality: locality ? { id: locality.id, name: locality.name, city: locality.city, lat: locality.lat, lng: locality.lng } : null,
    landlord: landlord ? { id: landlord.id, fullName: landlord.fullName, agencyName: landlord.agencyName, phone: landlord.phone, verified: landlord.verified } : null,
    images,
    isSaved,
  };
}

export function createPropertiesRouter(db) {
  const router = express.Router();

  router.get('/saved/list', authenticate, (req, res) => {
    const saved = db.findAll('savedProperties', (s) => s.userId === req.user.id);
    const items = saved
      .map((s) => {
        const prop = db.findById('properties', s.propertyId);
        return prop ? enrichProperty(db, prop, req.user.id) : null;
      })
      .filter(Boolean);
    res.json({ savedProperties: items });
  });

  router.get('/', optionalAuth, (req, res) => {
    const { localityId, q, minRent, maxRent, bhk, status, sort } = req.query;
    let items = db.findAll('properties');

    if (status && status !== 'all') {
      items = items.filter((p) => p.status === status);
    } else if (!status) {
      items = items.filter((p) => p.status === 'available');
    }

    if (localityId && localityId !== 'all') {
      items = items.filter((p) => p.localityId === localityId);
    }

    if (bhk && bhk !== 'all') {
      items = items.filter((p) => p.bhk === Number(bhk));
    }

    if (minRent) {
      items = items.filter((p) => p.monthlyRent >= Number(minRent));
    }

    if (maxRent) {
      items = items.filter((p) => p.monthlyRent <= Number(maxRent));
    }

    if (q) {
      const term = String(q).toLowerCase();
      items = items.filter((p) => {
        const loc = db.findById('localities', p.localityId);
        return (
          p.title.toLowerCase().includes(term) ||
          p.description.toLowerCase().includes(term) ||
          (loc && `${loc.name} ${loc.city}`.toLowerCase().includes(term))
        );
      });
    }

    if (sort === 'rent_asc') {
      items.sort((a, b) => a.monthlyRent - b.monthlyRent);
    } else if (sort === 'rent_desc') {
      items.sort((a, b) => b.monthlyRent - a.monthlyRent);
    } else {
      items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    res.json({
      properties: items.map((p) => enrichProperty(db, p, req.user?.id)),
    });
  });

  router.post(
    '/',
    authenticate,
    requireRole('landlord', 'admin'),
    upload.array('photos', 5),
    (req, res, next) => {
      try {
        const parsed = createPropertySchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, 'Invalid property details', parsed.error.flatten().fieldErrors);
        }

        const locality = db.findById('localities', parsed.data.localityId);
        if (!locality) throw new AppError(404, 'Selected locality does not exist');

        let landlord = db.findOne('landlords', (l) => l.userId === req.user.id);
        if (!landlord) {
          landlord = db.insert('landlords', {
            id: `landlord-${uuidv4().slice(0, 8)}`,
            userId: req.user.id,
            fullName: req.user.name,
            agencyName: req.user.role === 'admin' ? 'Platform Admin Listing' : 'Independent Landlord',
            phone: '',
            verified: req.user.role === 'admin',
            bio: '',
            createdAt: new Date().toISOString(),
          });
        }

        let amenitiesList = [];
        if (Array.isArray(parsed.data.amenities)) {
          amenitiesList = parsed.data.amenities;
        } else if (typeof parsed.data.amenities === 'string' && parsed.data.amenities.trim()) {
          amenitiesList = parsed.data.amenities.split(',').map((s) => s.trim()).filter(Boolean);
        }

        const now = new Date().toISOString();
        const propertyId = `prop-${uuidv4().slice(0, 8)}`;

        const property = db.insert('properties', {
          id: propertyId,
          landlordId: landlord.id,
          localityId: locality.id,
          title: parsed.data.title.trim(),
          description: parsed.data.description.trim(),
          bhk: parsed.data.bhk,
          propertyType: parsed.data.propertyType || `${parsed.data.bhk}BHK`,
          monthlyRent: parsed.data.monthlyRent,
          securityDeposit: parsed.data.securityDeposit || parsed.data.monthlyRent,
          areaSqFt: parsed.data.areaSqFt,
          furnishing: parsed.data.furnishing,
          availableFrom: parsed.data.availableFrom,
          status: parsed.data.status,
          amenities: amenitiesList,
          viewsCount: 0,
          isReported: false,
          reportReason: '',
          createdAt: now,
          updatedAt: now,
        });

        // Handle uploaded files
        const files = req.files || [];
        files.forEach((f, idx) => {
          db.insert('propertyImages', {
            id: `img-${uuidv4().slice(0, 8)}`,
            propertyId,
            url: `/uploads/${f.filename}`,
            caption: parsed.data.title,
            isPrimary: idx === 0,
            createdAt: now,
          });
        });

        // Handle imageUrls if provided in JSON
        let urlList = [];
        if (Array.isArray(parsed.data.imageUrls)) urlList = parsed.data.imageUrls;
        else if (typeof parsed.data.imageUrls === 'string' && parsed.data.imageUrls.trim()) {
          urlList = parsed.data.imageUrls.split(',').map((s) => s.trim()).filter(Boolean);
        }

        urlList.forEach((url, idx) => {
          db.insert('propertyImages', {
            id: `img-${uuidv4().slice(0, 8)}`,
            propertyId,
            url,
            caption: parsed.data.title,
            isPrimary: files.length === 0 && idx === 0,
            createdAt: now,
          });
        });

        // Default fallback photo if none uploaded
        if (files.length === 0 && urlList.length === 0) {
          db.insert('propertyImages', {
            id: `img-${uuidv4().slice(0, 8)}`,
            propertyId,
            url: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=80',
            caption: parsed.data.title,
            isPrimary: true,
            createdAt: now,
          });
        }

        res.status(201).json({ property: enrichProperty(db, property, req.user.id) });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/:id', optionalAuth, (req, res, next) => {
    try {
      const property = db.findById('properties', req.params.id);
      if (!property) throw new AppError(404, 'Property not found');

      const updated = db.updateById('properties', property.id, {
        viewsCount: (property.viewsCount || 0) + 1,
      });

      res.json({ property: enrichProperty(db, updated, req.user?.id) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', authenticate, requireRole('landlord', 'admin'), (req, res, next) => {
    try {
      const property = db.findById('properties', req.params.id);
      if (!property) throw new AppError(404, 'Property not found');

      if (req.user.role !== 'admin') {
        const landlord = db.findOne('landlords', (l) => l.userId === req.user.id);
        if (!landlord || property.landlordId !== landlord.id) {
          throw new AppError(403, 'You do not have permission to edit another landlord\'s listing.');
        }
      }

      const allowedFields = [
        'title',
        'description',
        'bhk',
        'propertyType',
        'monthlyRent',
        'securityDeposit',
        'areaSqFt',
        'furnishing',
        'availableFrom',
        'status',
        'amenities',
        'localityId',
      ];
      const updates = { updatedAt: new Date().toISOString() };
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }

      const updated = db.updateById('properties', property.id, updates);

      // Notify users who saved this property if rent or status changed
      if (req.body.monthlyRent !== undefined || req.body.status !== undefined) {
        const savers = db.findAll('savedProperties', (sp) => sp.propertyId === property.id);
        for (const saver of savers) {
          createNotification(db, {
            userId: saver.userId,
            type: 'saved_property_update',
            title: 'Saved Property Updated',
            message: `"${updated.title}" has been updated (₹${updated.monthlyRent.toLocaleString('en-IN')}/mo · ${updated.status}).`,
            link: `/properties`,
          });
        }
      }

      res.json({ property: enrichProperty(db, updated, req.user.id) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', authenticate, requireRole('landlord', 'admin'), (req, res, next) => {
    try {
      const property = db.findById('properties', req.params.id);
      if (!property) throw new AppError(404, 'Property not found');

      if (req.user.role !== 'admin') {
        const landlord = db.findOne('landlords', (l) => l.userId === req.user.id);
        if (!landlord || property.landlordId !== landlord.id) {
          throw new AppError(403, 'You do not have permission to delete another landlord\'s listing.');
        }
      }

      db.deleteWhere('propertyImages', (img) => img.propertyId === property.id);
      db.deleteWhere('savedProperties', (sp) => sp.propertyId === property.id);
      db.deleteById('properties', property.id);

      res.json({ deleted: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/save', authenticate, (req, res, next) => {
    try {
      const property = db.findById('properties', req.params.id);
      if (!property) throw new AppError(404, 'Property not found');

      const existing = db.findOne(
        'savedProperties',
        (sp) => sp.userId === req.user.id && sp.propertyId === property.id
      );
      if (existing) return res.json({ saved: existing, alreadySaved: true });

      const saved = db.insert('savedProperties', {
        id: `sp-${uuidv4().slice(0, 8)}`,
        userId: req.user.id,
        propertyId: property.id,
        createdAt: new Date().toISOString(),
      });
      res.status(201).json({ saved });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id/save', authenticate, (req, res) => {
    const removed = db.deleteWhere(
      'savedProperties',
      (sp) => sp.userId === req.user.id && sp.propertyId === req.params.id
    );
    res.json({ removed: removed > 0 });
  });

  router.post('/:id/report', authenticate, (req, res, next) => {
    try {
      const property = db.findById('properties', req.params.id);
      if (!property) throw new AppError(404, 'Property not found');

      const reason = String(req.body?.reason || 'Suspicious or inaccurate listing details').trim();
      const updated = db.updateById('properties', property.id, {
        isReported: true,
        reportReason: reason,
        updatedAt: new Date().toISOString(),
      });

      const admins = db.findAll('users', (u) => u.role === 'admin');
      for (const admin of admins) {
        createNotification(db, {
          userId: admin.id,
          type: 'reported_listing',
          title: 'Property Listing Reported',
          message: `"${property.title}" was reported: ${reason}`,
          link: '/admin',
        });
      }

      res.json({ reported: true, property: updated });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
