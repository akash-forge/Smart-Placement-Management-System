import prisma from "../config/prisma";

export const getUserProfile = async (req: any, res: any) => {
  if (req.user?.id !== parseInt(req.params.id) && req.user?.role !== 'ADMIN') {
    return res.status(403).json({ message: 'You can only view your own profile.' });
  }
  let id = req.params.id;
  const { role } = req.query;

  if (!id || !role || typeof role !== "string") {
    return res.status(400).json({ message: "Missing or invalid id/role" });
  }

  id = Number(id);
  if (isNaN(id)) {
    return res.status(400).json({ message: "Invalid user id" });
  }

  try {
    let profile;

    switch (role) {
      case "ADMIN":
        // Admin has no linked profile table (unlike Staff/Student/Company) —
        // this previously queried prisma.staff.findUnique, which returned
        // null for every admin (no admin has a Staff row), so viewing an
        // admin's own profile always 404'd with "Profile not found."
        profile = await prisma.user.findUnique({
          where: { id },
          select: { name: true, email: true, role: true, avatarUrl: true, phoneno: true },
        });
        if (profile) {
          profile = {
            name: profile.name,
            email: profile.email,
            avatarUrl: profile.avatarUrl,
            role: profile.role,
            phone: profile.phoneno,
          };
        }
        break;

      case "STAFF":
        profile = await prisma.staff.findUnique({
          where: { userId: id },
          include: {
            user: {
              select: { name: true, email: true, role: true, avatarUrl: true },
            },
          },
        });
        if (profile) {
          profile = {
            profileId: profile.id,
            staffId: profile.staffId,
            name: profile.user.name,
            email: profile.user.email,
            avatarUrl: profile.user.avatarUrl,
            role: profile.user.role,
            phone: profile.phone,
            department: profile.department,
            designation: profile.designation,
            // Previously missing — this is the field the frontend needs to
            // refresh a logged-in staff member's stale, login-time
            // verification snapshot once an admin approves them.
            verificationStatus: profile.verificationStatus,
          };
        }
        break;

      case "STUDENT":
        profile = await prisma.student.findUnique({
          where: { userId: id },
          include: {
            user: {
              select: { name: true, email: true, role: true, avatarUrl: true },
            },
          },
        });
        if (profile) {
          profile = {
            profileId: profile.id,
            name: profile.user.name,
            email: profile.user.email,
            avatarUrl: profile.user.avatarUrl,
            role: profile.user.role,
            phone: profile.phone,
            registerNumber: profile.registerNumber,
            department: profile.department,
            batch: profile.batch,
            year: profile.year,
            resumeUrl: profile.resumeUrl,
            cgpa: profile.cgpa,
            skills: profile.skills,
            verificationStatus: profile.verificationStatus,
          };
        }
        break;

      case "COMPANY":
        profile = await prisma.company.findUnique({
          where: { userId: id },
          include: {
            user: {
              select: { role: true, avatarUrl: true, },
            },
          },
        });
        if (profile) {
          profile = {
            profileId: profile.id,
            name: profile.name,
            email: profile.email,
            avatarUrl: profile.user.avatarUrl,
            role: profile.user.role,
            phone: profile.phone,
            website: profile.website || undefined,
            address: profile.address,
            industry: profile.industry,
            description: profile.description,
            verificationStatus: profile.verificationStatus,
          };
        }
        break;

      default:
        return res.status(400).json({ message: "Invalid user role" });
    }

    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    return res.json(profile);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error", error });
  }
};

export const updateUserProfile = async (req: any, res: any) => {
  const id = Number(req.params.id);
  const role = typeof req.query.role === "string" ? req.query.role.toUpperCase() : "";

  if (isNaN(id)) {
    return res.status(400).json({ message: "Invalid user id" });
  }
  if (req.user?.id !== id && req.user?.role !== "ADMIN") {
    return res.status(403).json({ message: "You can only update your own profile." });
  }

  const { name, department, designation, registerNumber, batch, year } = req.body;

  try {
    await prisma.$transaction(async (tx) => {
      if (name) {
        await tx.user.update({ where: { id }, data: { name } });
      }

      if (role === "STUDENT") {
        const parsedYear = year !== undefined && year !== "" ? Number(year) : undefined;
        await tx.student.update({
          where: { userId: id },
          data: {
            ...(name ? { name } : {}),
            ...(department !== undefined ? { department } : {}),
            ...(registerNumber !== undefined ? { registerNumber } : {}),
            ...(batch !== undefined ? { batch } : {}),
            ...(parsedYear !== undefined && !isNaN(parsedYear) ? { year: parsedYear } : {}),
          },
        });
      } else if (role === "STAFF") {
        await tx.staff.update({
          where: { userId: id },
          data: {
            ...(name ? { name } : {}),
            ...(department !== undefined ? { department } : {}),
            ...(designation !== undefined ? { designation } : {}),
          },
        });
      } else if (role === "COMPANY") {
        await tx.company.update({
          where: { userId: id },
          data: { ...(name ? { name } : {}) },
        });
      }
    });

    return res.status(200).json({ message: "Profile updated" });
  } catch (error: any) {
    console.error("Failed to update profile:", error);
    if (error?.code === "P2002") {
      return res.status(409).json({ message: "Register number already exists." });
    }
    return res.status(500).json({ message: "Failed to update profile" });
  }
};

