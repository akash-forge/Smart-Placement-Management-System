import prisma from '../config/prisma';

// GET /notification: latest 20 for the signed-in user, plus the unread count
export const getMyNotifications = async (req: any, res: any) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
      prisma.notification.count({ where: { userId: req.user.id, isRead: false } }),
    ]);
    res.status(200).json({ notifications, unreadCount });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ message: 'Failed to fetch notifications' });
  }
};

// PATCH /notification/:id/read: userId is part of the filter, so you can only touch your own
export const markRead = async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid notification ID' });
    const r = await prisma.notification.updateMany({ where: { id, userId: req.user.id }, data: { isRead: true } });
    res.status(200).json({ updated: r.count });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update notification' });
  }
};

// PATCH /notification/read-all
export const markAllRead = async (req: any, res: any) => {
  try {
    const r = await prisma.notification.updateMany({ where: { userId: req.user.id, isRead: false }, data: { isRead: true } });
    res.status(200).json({ updated: r.count });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update notifications' });
  }
};
