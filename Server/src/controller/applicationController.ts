import prisma from '../config/prisma';
import { notifyUsers, Note } from '../utils/notify';
import { isUsableResumeUrl } from '../utils/resume';

// applicationDeadline is stored as a date (midnight UTC of the chosen day),
// so "the deadline has passed" means the whole deadline day is over — not
// the instant that day began. Without this, applying on the deadline day
// itself would be wrongly rejected.
const DAY_MS = 24 * 60 * 60 * 1000;
export const isPastDeadline = (deadline: Date) => deadline.getTime() + DAY_MS < Date.now();

// POST /application { jobId } — the logged-in student applies to a job
export const applyToJob = async (req: any, res: any) => {
  try {
    const jobId = Number(req.body?.jobId);
    if (!Number.isInteger(jobId)) {
      return res.status(400).json({ message: 'A valid jobId is required.' });
    }

    const student = await prisma.student.findUnique({ where: { userId: req.user.id } });
    if (!student) {
      return res.status(404).json({ message: 'No student profile found for this account.' });
    }

    // Matches the "pending verification" banner promise: a student must be
    // verified by staff before they can apply to anything.
    if (student.verificationStatus !== 'VERIFIED') {
      return res.status(403).json({
        code: 'NOT_VERIFIED',
        message: 'Your account must be verified by a staff member before you can apply to jobs.',
      });
    }

    if (!isUsableResumeUrl(student.resumeUrl)) {
      return res.status(400).json({
        code: 'RESUME_REQUIRED',
        message: 'Upload your resume before applying.',
      });
    }

    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job) {
      return res.status(404).json({ message: 'Job not found.' });
    }

    if (isPastDeadline(job.applicationDeadline)) {
      return res.status(400).json({
        code: 'DEADLINE_PASSED',
        message: 'The application deadline for this job has passed.',
      });
    }

    const application = await prisma.application.create({
      data: { studentId: student.id, jobId, resumeUrl: student.resumeUrl },
    });
    if (job.companyId) {
      const co = await prisma.company.findUnique({ where: { id: job.companyId } });
      if (co) await notifyUsers(co.userId, { type: 'APPLICATION', title: 'New application', message: `${student.name} applied to "${job.title}".`, link: '/company-apply' });
    }
    res.status(201).json(application);
  } catch (error: any) {
    // Unique (studentId, jobId): the database itself guarantees one
    // application per student per job, even if two requests race.
    if (error?.code === 'P2002') {
      return res.status(409).json({
        code: 'ALREADY_APPLIED',
        message: 'You have already applied to this job.',
      });
    }
    console.error('Error applying to job:', error);
    res.status(500).json({ message: 'Failed to submit application' });
  }
};

// GET /application/mine — the logged-in student's own applications
export const getMyApplications = async (req: any, res: any) => {
  try {
    const student = await prisma.student.findUnique({ where: { userId: req.user.id } });
    if (!student) {
      return res.status(404).json({ message: 'No student profile found for this account.' });
    }

    const applications = await prisma.application.findMany({
      where: { studentId: student.id },
      orderBy: { appliedAt: 'desc' },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            company: true,
            location: true,
            employmentType: true,
            applicationDeadline: true,
          },
        },
      },
    });
    res.status(200).json(applications);
  } catch (error) {
    console.error('Error fetching applications:', error);
    res.status(500).json({ message: 'Failed to fetch applications' });
  }
};

// DELETE /application/:id — withdraw one of your own applications
export const withdrawApplication = async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid application ID' });

    const application = await prisma.application.findUnique({ where: { id } });
    if (!application) return res.status(404).json({ message: 'Application not found' });

    const student = await prisma.student.findUnique({ where: { userId: req.user.id } });
    if (!student || application.studentId !== student.id) {
      return res.status(403).json({ message: 'You can only withdraw your own applications.' });
    }

    // Once a company has acted on it (shortlisted/rejected/hired) it's part
    // of their records — only an application still awaiting review can be
    // pulled back.
    if (application.status !== 'APPLIED') {
      return res.status(400).json({ message: 'Only applications still awaiting review can be withdrawn.' });
    }

    await prisma.application.delete({ where: { id } });
    res.status(200).json({ message: 'Application withdrawn' });
  } catch (error) {
    console.error('Error withdrawing application:', error);
    res.status(500).json({ message: 'Failed to withdraw application' });
  }
};

const STUDENT_SELECT = { id: true, name: true, email: true, phone: true, registerNumber: true, department: true, batch: true, year: true, cgpa: true, skills: true } as const;

// GET /application/received: a company sees applications to its own jobs; Staff/Admin see all.
export const getReceivedApplications = async (req: any, res: any) => {
  try {
    let where: any = {};
    if (req.user.role === 'COMPANY') {
      const company = await prisma.company.findUnique({ where: { userId: req.user.id } });
      if (!company) return res.status(200).json([]);
      where = { job: { companyId: company.id } };
    }
    const applications = await prisma.application.findMany({
      where,
      orderBy: { appliedAt: 'desc' },
      include: { job: { select: { id: true, title: true, company: true, location: true } }, student: { select: STUDENT_SELECT } },
    });
    res.status(200).json(applications);
  } catch (error) {
    console.error('Error fetching received applications:', error);
    res.status(500).json({ message: 'Failed to fetch applications' });
  }
};

const ALLOWED = ['APPLIED', 'INTERVIEW', 'REJECTED', 'HIRED'];

function statusNote(status: string, job: { title: string; company: string }, when?: Date | null, place?: string | null): Note {
  const label = `${job.title} at ${job.company}`;
  if (status === 'INTERVIEW') {
    const at = when ? when.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) : 'a date to be confirmed';
    return { type: 'APPLICATION', title: 'Interview scheduled', message: `${label}: interview on ${at}${place ? ` (${place})` : ''}.`, link: '/application' };
  }
  if (status === 'HIRED') return { type: 'APPLICATION', title: 'You were hired!', message: `Congratulations! ${label} has selected you.`, link: '/application' };
  return { type: 'APPLICATION', title: 'Application update', message: `${label}: your application was not selected this time.`, link: '/application' };
}

// PATCH /application/:id/status { status, interviewAt?, interviewNote? }
export const updateApplicationStatus = async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid application ID' });
    const { status, interviewAt, interviewNote } = req.body;
    if (!ALLOWED.includes(status)) return res.status(400).json({ message: 'Status must be APPLIED, INTERVIEW, REJECTED or HIRED.' });

    const application = await prisma.application.findUnique({ where: { id }, include: { job: true, student: true } });
    if (!application) return res.status(404).json({ message: 'Application not found' });

    // A company may only act on applications to its own jobs.
    if (req.user.role === 'COMPANY') {
      const company = await prisma.company.findUnique({ where: { userId: req.user.id } });
      if (!company || application.job.companyId !== company.id) {
        return res.status(403).json({ message: 'You can only review applications to your own jobs.' });
      }
    }

    let when: Date | null = null;
    if (status === 'INTERVIEW') {
      when = new Date(interviewAt);
      if (!interviewAt || isNaN(when.getTime())) return res.status(400).json({ message: 'Choose a valid interview date and time.' });
    }
    const place = status === 'INTERVIEW' ? String(interviewNote || '').trim().slice(0, 500) || null : null;

    const updated = await prisma.application.update({
      where: { id },
      data: {
        status,
        interviewAt: status === 'INTERVIEW' ? when : status === 'APPLIED' ? null : undefined,
        interviewNote: status === 'INTERVIEW' ? place : status === 'APPLIED' ? null : undefined,
      },
    });

    // Hired => Placed. Recomputed from all of the student's applications, so undoing a
    // hire (or having several offers) always leaves the right value.
    const hired = await prisma.application.count({ where: { studentId: application.studentId, status: 'HIRED' } });
    await prisma.student.update({ where: { id: application.studentId }, data: { status: hired > 0 ? 'PLACED' : 'UNPLACED' } });

    if (status !== 'APPLIED' && status !== application.status) {
      await notifyUsers(application.student.userId, statusNote(status, application.job, when, place));
    }
    res.status(200).json(updated);
  } catch (error) {
    console.error('Error updating application status:', error);
    res.status(500).json({ message: 'Failed to update application' });
  }
};
