import express from 'express';
import { createUser, deleteUserById, getAllUsers, getUserById, googleLogin, loginUser, patchData, putData } from '../controller/userController';
import { verifyToken, requireRole } from '../middleware/auth';

const router = express.Router();

// Creating arbitrary users (including ADMIN) is admin-only — self-signup
// goes through /student, /staff, and /company.
router.post('/', verifyToken, requireRole(['ADMIN']), createUser);
router.post('/login', loginUser);
router.post('/google', googleLogin);

// Listing every user is sensitive (was previously exposing password hashes
// to anyone, logged in or not) — restrict to admin.
router.get('/', verifyToken, requireRole(['ADMIN']), getAllUsers);

// Users can view/edit their own account; ADMIN can view/edit any, and
// STAFF can view user records by id.
router.get('/:id', verifyToken, getUserById);
router.put('/:id', verifyToken, putData);
router.patch('/:id', verifyToken, patchData);

// Deleting a user is destructive — admin only.
router.delete('/:id', verifyToken, requireRole(['ADMIN']), deleteUserById);

export default router;
