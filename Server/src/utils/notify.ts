import prisma from '../config/prisma';

export interface Note { type: string; title: string; message: string; link?: string }

// Never throws: a failed notification must not fail the action that triggered it.
export async function notifyUsers(ids: number | number[], n: Note): Promise<void> {
  const list = Array.from(new Set(Array.isArray(ids) ? ids : [ids]));
  if (!list.length) return;
  try {
    await prisma.notification.createMany({
      data: list.map((userId) => ({ userId, type: n.type, title: n.title.slice(0, 190), message: n.message.slice(0, 1000), link: n.link ?? null })),
    });
  } catch (e) { console.error('notify failed:', e); }
}

async function safe(fn: () => Promise<number[]>): Promise<number[]> { try { return await fn(); } catch { return []; } }
export const adminIds = () => safe(async () => (await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true } })).map((u) => u.id));
// Who can verify a student: every Admin plus Staff who are themselves verified.
export const studentReviewerIds = () => safe(async () => {
  const [a, s] = await Promise.all([adminIds(), prisma.staff.findMany({ where: { verificationStatus: 'VERIFIED' }, select: { userId: true } })]);
  return [...a, ...s.map((x) => x.userId)];
});
export const verifiedStudentIds = () => safe(async () => (await prisma.student.findMany({ where: { verificationStatus: 'VERIFIED' }, select: { userId: true } })).map((s) => s.userId));

export const verificationNote = (role: 'STUDENT' | 'STAFF' | 'COMPANY', status: string): Note =>
  status === 'VERIFIED'
    ? { type: 'VERIFICATION', title: 'Account verified',
        message: role === 'COMPANY' ? 'Your company is verified. You can now post jobs.' : role === 'STAFF' ? 'Your account is verified. You can now verify and manage students.' : 'Your account is verified. You can now apply to jobs.',
        link: role === 'COMPANY' ? '/jobpost' : role === 'STAFF' ? '/student-list' : '/job-page' }
    : { type: 'VERIFICATION', title: 'Registration rejected', message: 'Your registration was not approved. Please contact the placement cell.', link: '/' };
