import { getMetrics, getPlacementReport, getPlacementTrends } from "../controller/metricsController";
import express from "express";
import { verifyToken, requireRole } from '../middleware/auth';

const router = express.Router();

// Shown on the shared dashboard every role lands on — any authenticated
// user can see these aggregate counts.
router.get('/', verifyToken, getMetrics);
router.get('/trends', verifyToken, getPlacementTrends);
router.get('/report', verifyToken, requireRole(['ADMIN', 'STAFF']), getPlacementReport);

export default router;
