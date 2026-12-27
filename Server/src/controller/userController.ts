import prisma from '../config/prisma';
import { GOOGLE_CLIENT_ID, JWT_SECRET } from '../config/env';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';

const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID || undefined);

// Delete the previous avatar file once replaced. Only files this server named (avatar-...) are touched.
function removeOldAvatar(oldUrl?: string | null, newUrl?: string) {
  if (!oldUrl || oldUrl === newUrl) return;
  const m = oldUrl.match(/\/uploads\/(avatar-[\w.-]+)$/);
  if (m) fs.unlink(path.join(__dirname, '../../public/uploads', m[1]), () => {});
}

// GET all users
export const getAllUsers = async (req: any, res: any) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      phoneno: true,
      role: true,
      avatarUrl: true,
      // password intentionally omitted
    },
  });
  res.json(users);
};

// GET user by ID
export const getUserById = async (req: any, res: any) => {
  const userId = parseInt(req.params.id, 10);
  if (isNaN(userId)) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  // A user's own record, or Admin/Staff: nobody else may read another account by id.
  if (req.user?.id !== userId && req.user?.role !== 'ADMIN' && req.user?.role !== 'STAFF') {
    return res.status(403).json({ message: 'You can only view your own account.' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phoneno: true,
        role: true,
        avatarUrl: true,
        // password intentionally omitted
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json(user);
  } catch (error) {
    console.error("Error fetching user:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const ALLOWED_ROLES = ['ADMIN', 'STAFF', 'STUDENT', 'COMPANY'] as const;

//Create new user (ADMIN only — enforced at route level)
export const createUser = async (req: any, res: any) => {
  const { name, email, phoneno, password, role, avatarUrl } = req.body;

  if (!name || !email || !phoneno || !password) {
    return res.status(400).json({ message: 'Name, email, phone number, and password are required.' });
  }

  if (role !== undefined && !ALLOWED_ROLES.includes(role)) {
    return res.status(400).json({ message: 'Invalid role.' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        phoneno,
        password: hashedPassword,
        role,
        avatarUrl,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phoneno: true,
        role: true,
        avatarUrl: true,
        // password intentionally omitted
      },
    });
    res.status(201).json(user);
  } catch (err) {
    res.status(400).json({ message: 'Error creating user', error: err });
  }
};

async function buildAuthResponse(user: {
  id: number;
  name: string;
  email: string;
  role: 'ADMIN' | 'STAFF' | 'STUDENT' | 'COMPANY';
  avatarUrl: string | null;
}) {
  const token = jwt.sign(
    { id: user.id, email: user.email, name: user.name, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  let verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' = 'VERIFIED';
  if (user.role === 'STUDENT') {
    const student = await prisma.student.findUnique({ where: { userId: user.id } });
    verificationStatus = student?.verificationStatus ?? 'PENDING';
  } else if (user.role === 'STAFF') {
    const staff = await prisma.staff.findUnique({ where: { userId: user.id } });
    verificationStatus = staff?.verificationStatus ?? 'PENDING';
  } else if (user.role === 'COMPANY') {
    const company = await prisma.company.findUnique({ where: { userId: user.id } });
    verificationStatus = company?.verificationStatus ?? 'PENDING';
  }

  return {
    message: 'Login successful',
    token,
    userData: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      verificationStatus,
    },
  };
}

//Check user details on Login
export const loginUser = async (req: any, res: any) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid password' });
    }

    return res.status(200).json(await buildAuthResponse(user));
  } catch (error) {
    return res.status(500).json({ message: 'Login failed', error });
  }
};

// POST /user/google — verify Google ID token and sign in or return profile for signup
export const googleLogin = async (req: any, res: any) => {
  try {
    if (!GOOGLE_CLIENT_ID) {
      return res.status(503).json({
        message: 'Google Sign-In is not configured on the server. Add GOOGLE_CLIENT_ID to Server/.env.',
      });
    }

    const { credential } = req.body;
    if (!credential || typeof credential !== 'string') {
      return res.status(400).json({ message: 'Google credential is required.' });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload?.email || !payload.email_verified) {
      return res.status(401).json({ message: 'Google account email could not be verified.' });
    }

    const user = await prisma.user.findUnique({ where: { email: payload.email } });
    if (!user) {
      return res.status(200).json({
        needsRegistration: true,
        googleProfile: {
          name: payload.name || '',
          email: payload.email,
          avatarUrl: payload.picture || '',
        },
      });
    }

    return res.status(200).json(await buildAuthResponse(user));
  } catch (error) {
    console.error('Google login error:', error);
    return res.status(401).json({ message: 'Invalid or expired Google credential.' });
  }
};

// Update Profile picture
export const putData = async (req: any, res: any) => {
  const userId = parseInt(req.params.id);

  if (req.user?.id !== userId && req.user?.role !== 'ADMIN') {
    return res.status(403).json({ message: 'You can only update your own account.' });
  }

  const { avatarUrl } = req.body;

  if (avatarUrl === undefined) {
    return res.status(400).json({ message: "avatarUrl is required" });
  }

  try {
    const before = await prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: avatarUrl || null },
      select: {
        id: true,
        name: true,
        email: true,
        phoneno: true,
        role: true,
        avatarUrl: true,
      },
    });

    removeOldAvatar(before?.avatarUrl, avatarUrl);
    return res.json(updatedUser);
  } catch (error) {
    console.error("Failed to update user avatar:", error);
    return res.status(500).json({ message: "Failed to update user", error });
  }
}

//Update user data
export const patchData = async (req: any, res: any) => {
  const userId = parseInt(req.params.id);
  if (isNaN(userId)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }

  // Previously missing entirely: any authenticated user (any role) could
  // PATCH any other user's id here and overwrite their name, email, or
  // password — a full account-takeover vector, including against Admin,
  // just by guessing/iterating ids. Only the account's own owner or an
  // Admin may update it now.
  if (req.user?.id !== userId && req.user?.role !== 'ADMIN') {
    return res.status(403).json({ message: 'You can only update your own account.' });
  }

  const { name, email, phoneno, password, avatarUrl } = req.body;
  const updateData: any = {};

  if (name) updateData.name = name;
  if (email) updateData.email = email;
  if (phoneno) updateData.phoneno = phoneno;
  if (password) updateData.password = await bcrypt.hash(password, 10);
  if (avatarUrl) updateData.avatarUrl = avatarUrl;

  try {
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        phoneno: true,
        role: true,
        avatarUrl: true,
      },
    });

    return res.status(200).json({ message: "User updated", user: updatedUser });
  } catch (error: any) {
    console.error("Update error:", error);
    return res.status(500).json({ message: "Something went wrong", error });
  }
};

//Delete user by ID
export const deleteUserById = async (req: any, res: any) => {
  const userId = Number(req.params.id);
  if (isNaN(userId)) {
    return res.status(400).json({ error: "Invalid user ID" });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    await prisma.$transaction([
      prisma.student.deleteMany({ where: { userId } }),
      prisma.staff.deleteMany({ where: { userId } }),
      prisma.company.deleteMany({ where: { userId } }),
      prisma.user.delete({ where: { id: userId } }),
    ]);

    res.json({ message: "User deleted successfully" });
  } catch (error) {
    console.error("Error deleting user:", error);
    res.status(500).json({ error: "Failed to delete user" });
  }
};