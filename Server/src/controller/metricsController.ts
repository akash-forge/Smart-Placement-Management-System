import prisma from "../config/prisma";

export const getMetrics = async (req: any, res: any): Promise<void> => {
  try {
    const staffsCount = await prisma.staff.count();
    const studentsCount = await prisma.student.count();
    const companiesCount = await prisma.company.count();
    const placedStudentsCount = await prisma.student.count({ where: { status: 'PLACED' } });
    res.status(200).json({
      staffs: staffsCount,
      students: studentsCount,
      companies: companiesCount,
      placedStudents: placedStudentsCount,
    });
  } catch (error: unknown) {
    console.error("Error fetching metrics:", error);
    res.status(500).json({
      error: "Internal Server Error",
      details: error instanceof Error ? error.message : String(error),
    });
  }
};

// GET /metrics/trends — real placement counts by batch & department, plus application funnel
export const getPlacementTrends = async (req: any, res: any): Promise<void> => {
  try {
    const [students, applications] = await Promise.all([
      prisma.student.findMany({
        select: { batch: true, department: true, status: true },
      }),
      prisma.application.groupBy({
        by: ['status'],
        _count: { status: true },
      }),
    ]);

    const batchMap = new Map<string, { batch: string; total: number; placed: number }>();
    const deptMap = new Map<string, { department: string; total: number; placed: number }>();

    for (const s of students) {
      const bKey = s.batch || 'Unknown';
      const bEntry = batchMap.get(bKey) || { batch: bKey, total: 0, placed: 0 };
      bEntry.total++;
      if (s.status === 'PLACED') bEntry.placed++;
      batchMap.set(bKey, bEntry);

      const dKey = s.department || 'Unknown';
      const dEntry = deptMap.get(dKey) || { department: dKey, total: 0, placed: 0 };
      dEntry.total++;
      if (s.status === 'PLACED') dEntry.placed++;
      deptMap.set(dKey, dEntry);
    }

    const byBatch = Array.from(batchMap.values()).sort((a, b) => a.batch.localeCompare(b.batch));
    const byDepartment = Array.from(deptMap.values()).sort((a, b) => b.total - a.total);

    const funnel = { applied: 0, interview: 0, hired: 0, rejected: 0 };
    for (const row of applications) {
      if (row.status === 'APPLIED') funnel.applied = row._count.status;
      else if (row.status === 'INTERVIEW') funnel.interview = row._count.status;
      else if (row.status === 'HIRED') funnel.hired = row._count.status;
      else if (row.status === 'REJECTED') funnel.rejected = row._count.status;
    }

    res.status(200).json({ byBatch, byDepartment, funnel });
  } catch (error: unknown) {
    console.error("Error fetching placement trends:", error);
    res.status(500).json({
      error: "Internal Server Error",
      details: error instanceof Error ? error.message : String(error),
    });
  }
};

function formatPackage(min?: number | null, max?: number | null): string | null {
  const fmt = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  if (min && max) return `${fmt(min)} – ${fmt(max)}`;
  if (min) return `From ${fmt(min)}`;
  if (max) return `Up to ${fmt(max)}`;
  return null;
}

// GET /metrics/report — student placement report with hired company, job role, and package
export const getPlacementReport = async (req: any, res: any): Promise<void> => {
  try {
    const students = await prisma.student.findMany({
      orderBy: [{ batch: 'desc' }, { name: 'asc' }],
      include: {
        applications: {
          where: { status: 'HIRED' },
          orderBy: { updatedAt: 'desc' },
          take: 1,
          include: {
            job: {
              select: {
                title: true,
                company: true,
                salaryMin: true,
                salaryMax: true,
              },
            },
          },
        },
      },
    });

    const report = students.map((s) => {
      const hiredApp = s.applications[0];
      return {
        id: s.id,
        name: s.name,
        registerNumber: s.registerNumber,
        department: s.department,
        batch: s.batch,
        year: s.year,
        status: s.status,
        placedCompany: hiredApp?.job.company ?? null,
        jobRole: hiredApp?.job.title ?? null,
        packageRange: hiredApp ? formatPackage(hiredApp.job.salaryMin, hiredApp.job.salaryMax) : null,
      };
    });

    res.status(200).json(report);
  } catch (error: unknown) {
    console.error("Error fetching placement report:", error);
    res.status(500).json({
      error: "Internal Server Error",
      details: error instanceof Error ? error.message : String(error),
    });
  }
};
