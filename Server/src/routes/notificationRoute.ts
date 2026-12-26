import express from 'express';
import { getMyNotifications, markRead, markAllRead } from '../controller/notificationController';
import { verifyToken } from '../middleware/auth';

const router = express.Router();

router.get('/', verifyToken, getMyNotifications);
router.patch('/read-all', verifyToken, markAllRead); // before '/:id/read'
router.patch('/:id/read', verifyToken, markRead);

export default router;
