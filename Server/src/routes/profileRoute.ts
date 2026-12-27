import express from 'express';
import { getUserProfile, updateUserProfile } from '../controller/profileController';
import { verifyToken } from '../middleware/auth';

const router = express.Router();

router.get('/:id', verifyToken, getUserProfile);
router.put('/:id', verifyToken, updateUserProfile);

export default router;
