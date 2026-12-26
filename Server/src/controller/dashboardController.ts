import prisma from '../config/prisma';
import { isUsableResumeUrl } from '../utils/resume';
const DAY = 24 * 60 * 60 * 1000;

async function byDepartment() {
  const rows = await prisma.student.findMany({ select: { department: true, status: true } });
  const map = new Map<string, { department: string; total: number; placed: number }>();
  rows.forEach((r) => {
    const e = map.get(r.department) || { department: r.department, total: 0, placed: 0 };
    e.total++;
    if (r.status === 'PLACED') e.placed++;
    map.set(r.department, e);
  });
  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}

async function studentTotals() {
  const [students, verified, pending, placed] = await Promise.all([
    prisma.student.count(),
    prisma.student.count({ where: { verificationStatus: 'VERIFIED' } }),
    prisma.student.count({ where: { verificationStatus: 'PENDING' } }),
    prisma.student.count({ where: { status: 'PLACED' } }),
  ]);
  return { students, verified, pending, placed, placementRate: students ? Math.round((placed / students) * 100) : 0 };
}

// GET /dashboard: the server decides what each role may see, so nothing private reaches the wrong browser.
export const getDashboard = async (req: any, res: any) => {
  try {
    const userId: number = req.user.id;
    const role: string = req.user.role;
    const now = Date.now();

    if (role === 'STUDENT') {
      const student = await prisma.student.findUnique({ where: { userId }, include: { _count: { select: { certifications: true, projects: true } } } });
      if (!student) return res.status(404).json({ message: 'No student profile found for this account.' });
      const apps = await prisma.application.findMany({ where: { studentId: student.id }, include: { job: { select: { id: true, title: true, company: true } } } });
      const by = (s: string) => apps.filter((a) => a.status === s).length;
      const interviews = apps
        .filter((a) => a.status === 'INTERVIEW' && a.interviewAt && a.interviewAt.getTime() >= now - 3600000)
        .sort((a, b) => a.interviewAt!.getTime() - b.interviewAt!.getTime())
        .map((a) => ({ id: a.id, jobId: a.job.id, jobTitle: a.job.title, company: a.job.company, at: a.interviewAt, note: a.interviewNote }));
      const applied = new Set(apps.map((a) => a.job.id));
      const closing = await prisma.job.findMany({
        where: { applicationDeadline: { gte: new Date(now - DAY), lte: new Date(now + 7 * DAY) } },
        orderBy: { applicationDeadline: 'asc' }, take: 10,
        select: { id: true, title: true, company: true, applicationDeadline: true },
      });
      return res.status(200).json({
        role, verificationStatus: student.verificationStatus, placementStatus: student.status,
        checklist: { resume: isUsableResumeUrl(student.resumeUrl), certifications: student._count.certifications > 0, projects: student._count.projects > 0 },
        applications: { total: apps.length, applied: by('APPLIED'), interview: by('INTERVIEW'), hired: by('HIRED'), rejected: by('REJECTED') },
        interviews,
        closingSoon: closing.filter((j) => !applied.has(j.id)).slice(0, 5),
      });
    }

    if (role === 'COMPANY') {
      const company = await prisma.company.findUnique({ where: { userId } });
      if (!company) return res.status(404).json({ message: 'No company profile found for this account.' });
      const jobs = await prisma.job.findMany({ where: { companyId: company.id }, orderBy: { postedDate: 'desc' }, include: { applications: { select: { status: true } } } });
      const rows = jobs.map((j) => ({
        id: j.id, title: j.title, deadline: j.applicationDeadline, open: j.applicationDeadline.getTime() + DAY >= now,
        applicants: j.applications.length, awaitingReview: j.applications.filter((a) => a.status === 'APPLIED').length,
      }));
      const all = jobs.flatMap((j) => j.applications);
      const interviews = await prisma.application.findMany({
        where: { job: { companyId: company.id }, status: 'INTERVIEW' },
        include: { student: { select: { name: true } }, job: { select: { title: true } } },
      });
      return res.status(200).json({
        role, verificationStatus: company.verificationStatus,
        totals: { jobs: jobs.length, openJobs: rows.filter((r) => r.open).length, applicants: all.length, awaitingReview: all.filter((a) => a.status === 'APPLIED').length, interviews: all.filter((a) => a.status === 'INTERVIEW').length, hired: all.filter((a) => a.status === 'HIRED').length },
        upcomingInterviews: interviews
          .filter((a) => a.interviewAt && a.interviewAt.getTime() >= now - 3600000)
          .sort((a, b) => a.interviewAt!.getTime() - b.interviewAt!.getTime())
          .map((a) => ({ id: a.id, student: a.student.name, jobTitle: a.job.title, at: a.interviewAt, note: a.interviewNote })),
        jobs: rows.slice(0, 8),
      });
    }

    if (role === 'STAFF') {
      const [totals, departments, pendingStudents] = await Promise.all([
        studentTotals(), byDepartment(),
        prisma.student.findMany({ where: { verificationStatus: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 8, select: { id: true, name: true, registerNumber: true, department: true, batch: true } }),
      ]);
      return res.status(200).json({ role, totals, byDepartment: departments, pendingStudents });
    }

    if (role === 'ADMIN') {
      const [totals, departments, staff, companies, jobs, applications, pendingStaff, pendingCompanies] = await Promise.all([
        studentTotals(), byDepartment(), prisma.staff.count(), prisma.company.count(), prisma.job.count(), prisma.application.count(),
        prisma.staff.findMany({ where: { verificationStatus: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 6, select: { id: true, name: true, designation: true } }),
        prisma.company.findMany({ where: { verificationStatus: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 6, select: { id: true, name: true, industry: true } }),
      ]);
      return res.status(200).json({ role, totals: { ...totals, staff, companies, jobs, applications }, byDepartment: departments, pendingStaff, pendingCompanies });
    }

    res.status(403).json({ message: 'No dashboard for this role.' });
  } catch (error) {
    console.error('Error building dashboard:', error);
    res.status(500).json({ message: 'Failed to load the dashboard' });
  }
};
