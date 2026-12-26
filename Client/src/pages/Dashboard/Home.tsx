import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { RootState } from "../../reduxStore/store";
import apiClient from "../../api/client";
import StatisticsChart from "../../components/placements/StatisticsChart";

const fmt = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
const day = (iso: string) => new Date(iso).toLocaleDateString();
const link = "text-lime-800 dark:text-lime-400 underline";
const btn = "px-3 py-1 text-xs font-semibold transition disabled:opacity-50";
const OK = `${btn} bg-gray-900 text-white hover:bg-lime-500 hover:text-gray-900 dark:bg-lime-500 dark:text-gray-900 dark:hover:bg-lime-400`;
const NO = `${btn} border border-red-600 text-red-700 hover:bg-red-50 dark:border-red-400 dark:text-red-300 dark:hover:bg-red-500/10`;

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-gray-900 dark:border-gray-700 bg-white dark:bg-gray-900 p-5">
      <h4 className="font-anton text-4xl text-gray-900 dark:text-white">{value}</h4>
      <span className="text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">{label}</span>
    </div>
  );
}
function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5">
      <h3 className="flex items-center gap-2 mb-4 text-sm font-bold uppercase tracking-wide text-gray-800 dark:text-white/90">
        <span className="w-1.5 h-1.5 bg-lime-500" />{title}
      </h3>
      {children}
    </section>
  );
}
const Empty = ({ text }: { text: string }) => <p className="text-sm text-gray-500 dark:text-gray-400">{text}</p>;
const Row = ({ children }: { children: React.ReactNode }) => (
  <li className="flex items-start justify-between gap-3 py-2 text-sm text-gray-700 dark:text-gray-300 border-b border-gray-100 dark:border-gray-800 last:border-0">{children}</li>
);

function Departments({ rows }: { rows: { department: string; total: number; placed: number }[] }) {
  if (!rows.length) return <Empty text="No student records yet." />;
  const max = Math.max(...rows.map((r) => r.total));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.department}>
          <div className="flex justify-between text-sm text-gray-700 dark:text-gray-300">
            <span>{r.department}</span><span>{r.placed} placed of {r.total}</span>
          </div>
          <div className="h-3 mt-1 bg-gray-100 dark:bg-white/[0.06]" style={{ width: `${Math.max(8, (r.total / max) * 100)}%` }}>
            <div className="h-full bg-lime-500" style={{ width: `${r.total ? (r.placed / r.total) * 100 : 0}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  const user = useSelector((s: RootState) => s.auth.user);
  const [d, setD] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setD((await apiClient.get("/dashboard")).data); }
    catch (err) { console.error("Failed to load dashboard:", err); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const verify = async (kind: "student" | "staff" | "company", id: number, verificationStatus: "VERIFIED" | "REJECTED") => {
    setBusy(`${kind}${id}`);
    try { await apiClient.patch(`/${kind}/${id}/verify`, { verificationStatus }); await load(); }
    catch (err: any) { alert(err?.response?.data?.message || "Failed to update."); }
    finally { setBusy(null); }
  };
  const queueButtons = (kind: "student" | "staff" | "company", id: number) => (
    <span className="flex gap-2 shrink-0">
      <button disabled={busy === `${kind}${id}`} onClick={() => verify(kind, id, "VERIFIED")} className={OK}>Approve</button>
      <button disabled={busy === `${kind}${id}`} onClick={() => verify(kind, id, "REJECTED")} className={NO}>Reject</button>
    </span>
  );

  const header = (
    <div className="mb-6">
      <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-gray-500 dark:text-gray-400 uppercase">
        <span className="w-2 h-2 bg-lime-500" />{user?.role}
      </span>
      <h1 className="font-anton uppercase text-4xl leading-[0.95] text-gray-900 dark:text-white mt-2">Hello, {user?.name}</h1>
    </div>
  );

  if (loading) return (
    <div className="p-4 md:p-6">{header}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 border border-gray-200 dark:border-gray-800 animate-pulse" />)}</div>
    </div>
  );
  if (!d) return <div className="p-4 md:p-6">{header}<Empty text="Could not load your dashboard. Please refresh." /></div>;

  return (
    <div className="p-4 md:p-6 space-y-6">
      {header}

      {d.role === "STUDENT" && (<>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Applications" value={d.applications.total} /><Stat label="Interviews" value={d.applications.interview} />
          <Stat label="Hired" value={d.applications.hired} /><Stat label="Placement" value={d.placementStatus === "PLACED" ? "Placed" : "Open"} />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Profile checklist">
            <ul>
              <Row><span>Resume uploaded</span>{d.checklist.resume ? <span>Done</span> : <Link to="/resume" className={link}>Add</Link>}</Row>
              <Row><span>At least one certification</span>{d.checklist.certifications ? <span>Done</span> : <Link to="/certificate" className={link}>Add</Link>}</Row>
              <Row><span>At least one project</span>{d.checklist.projects ? <span>Done</span> : <Link to="/project" className={link}>Add</Link>}</Row>
            </ul>
          </Panel>
          <Panel title="Upcoming interviews">
            {d.interviews.length === 0 ? <Empty text="No interviews scheduled." /> : (
              <ul>{d.interviews.map((i: any) => (
                <Row key={i.id}><span><strong>{i.jobTitle}</strong> · {i.company}{i.note ? ` · ${i.note}` : ""}</span><span className="shrink-0">{fmt(i.at)}</span></Row>
              ))}</ul>)}
          </Panel>
        </div>
        <Panel title="Jobs closing soon">
          {d.closingSoon.length === 0 ? <Empty text="Nothing closing in the next 7 days that you haven't applied to." /> : (
            <ul>{d.closingSoon.map((j: any) => (
              <Row key={j.id}><Link to={`/job/${j.id}`} className={link}>{j.title} · {j.company}</Link><span className="shrink-0">Closes {day(j.applicationDeadline)}</span></Row>
            ))}</ul>)}
        </Panel>
      </>)}

      {d.role === "COMPANY" && (<>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Open jobs" value={d.totals.openJobs} /><Stat label="Applicants" value={d.totals.applicants} />
          <Stat label="Awaiting review" value={d.totals.awaitingReview} /><Stat label="Hired" value={d.totals.hired} />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Upcoming interviews">
            {d.upcomingInterviews.length === 0 ? <Empty text="No interviews scheduled." /> : (
              <ul>{d.upcomingInterviews.map((i: any) => (
                <Row key={i.id}><span><strong>{i.student}</strong> · {i.jobTitle}{i.note ? ` · ${i.note}` : ""}</span><span className="shrink-0">{fmt(i.at)}</span></Row>
              ))}</ul>)}
          </Panel>
          <Panel title="Your jobs">
            {d.jobs.length === 0 ? <Empty text="You haven't posted a job yet." /> : (
              <ul>{d.jobs.map((j: any) => (
                <Row key={j.id}><span><strong>{j.title}</strong> · {j.open ? "Open" : "Closed"}</span><span className="shrink-0">{j.applicants} applicants ({j.awaitingReview} new)</span></Row>
              ))}</ul>)}
            <Link to="/company-apply" className={`${link} text-sm inline-block mt-3`}>Review applications</Link>
          </Panel>
        </div>
      </>)}

      {d.role === "STAFF" && (<>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Students" value={d.totals.students} /><Stat label="Verified" value={d.totals.verified} />
          <Stat label="Pending" value={d.totals.pending} /><Stat label="Placed" value={`${d.totals.placementRate}%`} />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Verification queue">
            {d.pendingStudents.length === 0 ? <Empty text="No students are waiting for verification." /> : (
              <ul>{d.pendingStudents.map((s: any) => (
                <Row key={s.id}><span><strong>{s.name}</strong> · {s.registerNumber} · {s.department}</span>{queueButtons("student", s.id)}</Row>
              ))}</ul>)}
          </Panel>
          <Panel title="Placements by department"><Departments rows={d.byDepartment} /></Panel>
        </div>
        <StatisticsChart />
      </>)}

      {d.role === "ADMIN" && (<>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Students" value={d.totals.students} /><Stat label="Staff" value={d.totals.staff} />
          <Stat label="Companies" value={d.totals.companies} /><Stat label="Placement rate" value={`${d.totals.placementRate}%`} />
          <Stat label="Jobs" value={d.totals.jobs} /><Stat label="Applications" value={d.totals.applications} />
          <Stat label="Students pending" value={d.totals.pending} /><Stat label="Placed" value={d.totals.placed} />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Companies awaiting approval">
            {d.pendingCompanies.length === 0 ? <Empty text="No companies are waiting." /> : (
              <ul>{d.pendingCompanies.map((c: any) => (
                <Row key={c.id}><span><strong>{c.name}</strong>{c.industry ? ` · ${c.industry}` : ""}</span>{queueButtons("company", c.id)}</Row>
              ))}</ul>)}
          </Panel>
          <Panel title="Staff awaiting approval">
            {d.pendingStaff.length === 0 ? <Empty text="No staff are waiting." /> : (
              <ul>{d.pendingStaff.map((s: any) => (
                <Row key={s.id}><span><strong>{s.name}</strong>{s.designation ? ` · ${s.designation}` : ""}</span>{queueButtons("staff", s.id)}</Row>
              ))}</ul>)}
          </Panel>
        </div>
        <Panel title="Placements by department"><Departments rows={d.byDepartment} /></Panel>
        <StatisticsChart />
      </>)}
    </div>
  );
}
