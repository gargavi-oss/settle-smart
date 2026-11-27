import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { createNotification } from '../services/notificationService.js';

const createEnquirySchema = z.object({
  propertyId: z.string().min(1),
  message: z.string().min(5, 'Please include a short message for the landlord'),
  moveInDate: z.string().optional().default(''),
});

const updateEnquirySchema = z.object({
  status: z.enum(['pending', 'accepted', 'declined', 'contacted']),
  landlordReply: z.string().optional().default(''),
});

function enrichEnquiry(db, enq) {
  const property = db.findById('properties', enq.propertyId);
  const locality = property ? db.findById('localities', property.localityId) : null;
  const tenant = db.findById('users', enq.tenantId);
  const landlord = db.findById('landlords', enq.landlordId);
  return {
    ...enq,
    property: property
      ? { id: property.id, title: property.title, monthlyRent: property.monthlyRent, bhk: property.bhk }
      : null,
    locality: locality ? { id: locality.id, name: locality.name, city: locality.city } : null,
    tenant: tenant ? { id: tenant.id, name: tenant.name, email: tenant.email, phone: tenant.phone } : null,
    landlord: landlord ? { id: landlord.id, fullName: landlord.fullName, agencyName: landlord.agencyName } : null,
  };
}

export function createEnquiriesRouter(db) {
  const router = express.Router();

  router.post('/', authenticate, (req, res, next) => {
    try {
      const parsed = createEnquirySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Invalid enquiry payload', parsed.error.flatten().fieldErrors);
      }

      const property = db.findById('properties', parsed.data.propertyId);
      if (!property) throw new AppError(404, 'Property not found');

      const landlord = db.findById('landlords', property.landlordId);
      const now = new Date().toISOString();

      const enquiry = db.insert('enquiries', {
        id: `enq-${uuidv4().slice(0, 8)}`,
        propertyId: property.id,
        tenantId: req.user.id,
        landlordId: property.landlordId,
        message: parsed.data.message.trim(),
        moveInDate: parsed.data.moveInDate || '',
        status: 'pending',
        landlordReply: '',
        createdAt: now,
        updatedAt: now,
      });

      if (landlord) {
        createNotification(db, {
          userId: landlord.userId,
          type: 'enquiry_received',
          title: 'New Property Enquiry',
          message: `${req.user.name} enquired about "${property.title}".`,
          link: '/landlord',
        });
      }

      res.status(201).json({ enquiry: enrichEnquiry(db, enquiry) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/', authenticate, (req, res, next) => {
    try {
      let rows = [];
      if (req.user.role === 'admin') {
        rows = db.findAll('enquiries');
      } else if (req.user.role === 'landlord') {
        const landlord = db.findOne('landlords', (l) => l.userId === req.user.id);
        rows = landlord ? db.findAll('enquiries', (e) => e.landlordId === landlord.id) : [];
      } else {
        rows = db.findAll('enquiries', (e) => e.tenantId === req.user.id);
      }

      rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      res.json({ enquiries: rows.map((e) => enrichEnquiry(db, e)) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', authenticate, (req, res, next) => {
    try {
      const enquiry = db.findById('enquiries', req.params.id);
      if (!enquiry) throw new AppError(404, 'Enquiry not found');

      if (req.user.role === 'landlord') {
        const landlord = db.findOne('landlords', (l) => l.userId === req.user.id);
        if (!landlord || enquiry.landlordId !== landlord.id) {
          throw new AppError(403, 'You cannot manage enquiries belonging to another landlord.');
        }
      } else if (req.user.role !== 'admin') {
        throw new AppError(403, 'Only the property landlord or admin can update enquiry status.');
      }

      const parsed = updateEnquirySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Invalid enquiry update', parsed.error.flatten().fieldErrors);
      }

      const updated = db.updateById('enquiries', enquiry.id, {
        status: parsed.data.status,
        landlordReply: parsed.data.landlordReply,
        updatedAt: new Date().toISOString(),
      });

      const property = db.findById('properties', enquiry.propertyId);
      createNotification(db, {
        userId: enquiry.tenantId,
        type: 'enquiry_status_updated',
        title: `Enquiry ${parsed.data.status.toUpperCase()}`,
        message: `Your enquiry for "${property?.title || 'property'}" was marked as ${parsed.data.status}.${
          parsed.data.landlordReply ? ` Reply: "${parsed.data.landlordReply}"` : ''
        }`,
        link: '/properties',
      });

      res.json({ enquiry: enrichEnquiry(db, updated) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
