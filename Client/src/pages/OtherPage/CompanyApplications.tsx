import { useEffect, useMemo, useState } from "react";
import apiClient from "../../api/client";
import { fileUrl } from "../../utils/fileUrl";

type Status = "APPLIED" | "INTERVIEW" | "REJECTED" | "HIRED";
interface Received {
  id: number;
  status: Status;
  resumeUrl: string | null;
  appliedAt: string;
  interviewAt: string | null;
  interviewNote: string | null;
  job: { id: number; title: string; company: string; location: string };
  student: { id: number; name: string; email: string; phone: string; registerNumber: string; department: string; batch: string; year: number; cgpa: number | null; skills: string | null };
}

const BADGE: Record<Status, { label: string; cls: string }> = {
  APPLIED: { label: "Applied", cls: "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300" },
  INTERVIEW: { label: "Interview", cls: "bg-lime-100 text-lime-800 dark:bg-lime-500/15 dark:text-lime-300" },
  HIRED: { label: "Hired", cls: "bg-gray-900 text-lime-400 dark:bg-lime-500 dark:text-gray-900" },
  REJECTED: { label: "Rejected", cls: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300" },
};
const TABS: { key: "ALL" | Status; label: string }[] = [
  { key: "ALL", label: "All" }, { key: "APPLIED", label: "Applied" }, { key: "INTERVIEW", label: "Interview" }, { key: "HIRED", label: "Hired" }, { key: "REJECTED", label: "Rejected" },
];
const btn = "px-3 py-1.5 text-sm font-semibold transition disabled:opacity-50";
const PRIMARY = `${btn} bg-gray-900 text-white hover:bg-lime-500 hover:text-gray-900 dark:bg-lime-500 dark:text-gray-900 dark:hover:bg-lime-400`;
const OUTLINE = `${btn} border border-gray-900 text-gray-900 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-100 dark:hover:bg-white/[0.06]`;
const DANGER = `${btn} border border-red-600 text-red-700 hover:bg-red-50 dark:border-red-400 dark:text-red-300 dark:hover:bg-red-500/10`;
const field = "w-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white px-3 py-2 rounded";

export default function CompanyApplications() {
  const [apps, setApps] = useState<Received[]>([]);
  const [loading, setLoading] = useState(true);
  const [jobFilter, setJobFilter] = useState("all");
  const [tab, setTab] = useState<"ALL" | Status>("ALL");
  const [busy, setBusy] = useState<number | null>(null);
  const [modal, setModal] = useState<Received | null>(null);
  const [when, setWhen] = useState("");
  const [note, setNote] = useState("");

  const load = async () => {
    try { setApps((await apiClient.get("/application/received")).data); }
    catch (err) { console.error("Failed to load applications:", err); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const jobs = useMemo(() => {
    const m = new Map<number, string>();
    apps.forEach((a) => m.set(a.job.id, a.job.title));
    return [...m.entries()];
  }, [apps]);
  const inJob = apps.filter((a) => jobFilter === "all" || String(a.job.id) === jobFilter);
  const shown = inJob.filter((a) => tab === "ALL" || a.status === tab);
  const count = (k: "ALL" | Status) => (k === "ALL" ? inJob.length : inJob.filter((a) => a.status === k).length);

  const setStatus = async (a: Received, status: Status, extra: Record<string, string> = {}) => {
    setBusy(a.id);
    try {
      await apiClient.patch(`/application/${a.id}/status`, { status, ...extra });
      setModal(null);
      await load();
    } catch (err: any) {
      alert(err?.response?.data?.message || "Failed to update the application.");
    } finally { setBusy(null); }
  };
  const decide = (a: Received, status: "HIRED" | "REJECTED") => {
    const verb = status === "HIRED" ? "Hire" : "Reject";
    if (confirm(`${verb} ${a.student.name} for ${a.job.title}?`)) setStatus(a, status);
  };
  const openInterview = (a: Received) => {
    setModal(a); setNote(a.interviewNote || "");
    setWhen(a.interviewAt ? new Date(new Date(a.interviewAt).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
  };
  const minNow = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="mb-6 flex items-end justify-between flex-wrap gap-4">
        <div>
          <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-gray-500 dark:text-gray-400 uppercase">
            <span className="w-2 h-2 bg-lime-500" />Company
          </span>
          <h1 className="font-anton uppercase text-4xl leading-[0.95] text-gray-900 dark:text-white mt-2">Applications</h1>
        </div>
        {jobs.length > 1 && (
          <select value={jobFilter} onChange={(e) => setJobFilter(e.target.value)} className={`${field} !w-auto`} aria-label="Filter by job">
            <option value="all">All jobs</option>
            {jobs.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
        )}
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 text-sm font-semibold border ${tab === t.key ? "bg-gray-900 text-white border-gray-900 dark:bg-lime-500 dark:text-gray-900 dark:border-lime-500" : "border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.06]"}`}>
            {t.label} ({count(t.key)})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">{[0, 1].map((i) => (
          <div key={i} className="border border-gray-900 dark:border-gray-700 p-5 animate-pulse">
            <div className="h-5 w-1/2 rounded bg-gray-200 dark:bg-white/[0.08]" /><div className="h-4 w-2/3 rounded bg-gray-200 dark:bg-white/[0.06] mt-3" />
          </div>))}
        </div>
      ) : shown.length === 0 ? (
        <p className="text-gray-500 dark:text-gray-400">
          {apps.length === 0 ? "No applications yet. They appear here when students apply to your jobs." : "No applications in this view."}
        </p>
      ) : (
        <div className="space-y-4">
          {shown.map((a) => (
            <div key={a.id} className="border border-gray-900 dark:border-gray-700 bg-white dark:bg-gray-900 p-5">
              <div className="flex justify-between items-start gap-4">
                <div>
                  <h3 className="font-anton uppercase text-lg text-gray-900 dark:text-white">{a.student.name}</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    Applied for <strong>{a.job.title}</strong> · {new Date(a.appliedAt).toLocaleDateString()}
                  </p>
                </div>
                <span className={`shrink-0 inline-block px-2 py-1 text-xs font-semibold rounded ${BADGE[a.status].cls}`}>{BADGE[a.status].label}</span>
              </div>

              <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
                {a.student.registerNumber} · {a.student.department} · {a.student.batch}{a.student.cgpa != null ? ` · CGPA ${a.student.cgpa}` : ""}
              </p>
              {a.student.skills && <p className="text-sm text-gray-600 dark:text-gray-300">Skills: {a.student.skills}</p>}
              <p className="text-sm text-gray-600 dark:text-gray-300">{a.student.email} · {a.student.phone}</p>
              {a.status === "INTERVIEW" && a.interviewAt && (
                <p className="mt-2 text-sm font-medium text-lime-800 dark:text-lime-300">
                  Interview: {new Date(a.interviewAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}{a.interviewNote ? ` · ${a.interviewNote}` : ""}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                {a.resumeUrl && (
                  <a href={fileUrl(a.resumeUrl)} target="_blank" rel="noreferrer" className="text-sm text-lime-800 dark:text-lime-400 underline mr-1">View resume</a>
                )}
                {a.status === "APPLIED" && (<>
                  <button disabled={busy === a.id} onClick={() => openInterview(a)} className={PRIMARY}>Schedule interview</button>
                  <button disabled={busy === a.id} onClick={() => decide(a, "REJECTED")} className={DANGER}>Reject</button>
                </>)}
                {a.status === "INTERVIEW" && (<>
                  <button disabled={busy === a.id} onClick={() => decide(a, "HIRED")} className={PRIMARY}>Hire</button>
                  <button disabled={busy === a.id} onClick={() => openInterview(a)} className={OUTLINE}>Reschedule</button>
                  <button disabled={busy === a.id} onClick={() => decide(a, "REJECTED")} className={DANGER}>Reject</button>
                </>)}
                {(a.status === "HIRED" || a.status === "REJECTED") && (
                  <button disabled={busy === a.id} onClick={() => { if (confirm("Move this application back to Applied?")) setStatus(a, "APPLIED"); }} className={OUTLINE}>Reopen</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/50 p-4" onClick={() => setModal(null)}>
          <form onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => { e.preventDefault(); setStatus(modal, "INTERVIEW", { interviewAt: new Date(when).toISOString(), interviewNote: note }); }}
            className="w-full max-w-md bg-white dark:bg-gray-900 dark:text-gray-100 border border-gray-900 dark:border-gray-700 p-6 space-y-4">
            <h2 className="font-anton uppercase text-2xl">Interview for {modal.student.name}</h2>
            <label className="block text-sm font-medium">Date and time
              <input type="datetime-local" required min={minNow} value={when} onChange={(e) => setWhen(e.target.value)} className={`${field} mt-1`} />
            </label>
            <label className="block text-sm font-medium">Venue or meeting link (optional)
              <textarea value={note} maxLength={500} rows={3} onChange={(e) => setNote(e.target.value)} className={`${field} mt-1`} placeholder="e.g. Room 204, or a video-call link" />
            </label>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setModal(null)} className={OUTLINE}>Cancel</button>
              <button type="submit" disabled={busy === modal.id} className={PRIMARY}>{busy === modal.id ? "Saving..." : "Confirm interview"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
