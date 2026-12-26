import express from 'express';
import { getDashboard } from '../controller/dashboardController';
import { verifyToken } from '../middleware/auth';

const router = express.Router();

router.get('/', verifyToken, getDashboard);

export default router;
