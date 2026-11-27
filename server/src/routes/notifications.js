import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';

export function createNotificationsRouter(db) {
  const router = express.Router();

  router.get('/', authenticate, (req, res) => {
    const items = db
      .findAll('notifications', (n) => n.userId === req.user.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const unreadCount = items.filter((n) => !n.isRead).length;
    res.json({ notifications: items, unreadCount });
  });

  router.patch('/:id/read', authenticate, (req, res, next) => {
    try {
      const notif = db.findById('notifications', req.params.id);
      if (!notif) throw new AppError(404, 'Notification not found');
      if (notif.userId !== req.user.id) throw new AppError(403, 'Access denied');

      const updated = db.updateById('notifications', notif.id, { isRead: true });
      res.json({ notification: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/read-all', authenticate, (req, res) => {
    const items = db.findAll('notifications', (n) => n.userId === req.user.id && !n.isRead);
    for (const n of items) {
      db.updateById('notifications', n.id, { isRead: true });
    }
    res.json({ markedRead: items.length });
  });

  return router;
}
