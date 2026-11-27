import { v4 as uuidv4 } from 'uuid';

export function createNotification(db, { userId, type, title, message, link = '/' }) {
  return db.insert('notifications', {
    id: `notif-${uuidv4().slice(0, 8)}`,
    userId,
    type,
    title,
    message,
    link,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
}
