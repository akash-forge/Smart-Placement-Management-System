import express from 'express';
import { applyToJob, getMyApplications, withdrawApplication, getReceivedApplications, updateApplicationStatus } from '../controller/applicationController';
import { verifyToken, requireRole, requireVerifiedIfStaff } from '../middleware/auth';

const router = express.Router();

// '/mine' is declared before '/:id' so it isn't captured as an id.
router.get('/mine', verifyToken, requireRole(['STUDENT']), getMyApplications);
router.get('/received', verifyToken, requireRole(['COMPANY', 'STAFF', 'ADMIN']), getReceivedApplications);
router.patch('/:id/status', verifyToken, requireRole(['COMPANY', 'STAFF', 'ADMIN']), requireVerifiedIfStaff, updateApplicationStatus);
router.post('/', verifyToken, requireRole(['STUDENT']), applyToJob);
router.delete('/:id', verifyToken, requireRole(['STUDENT']), withdrawApplication);

export default router;
