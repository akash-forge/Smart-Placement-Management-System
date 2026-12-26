import { useEffect, useMemo, useState } from "react";
import EditJobModal from "../Forms/EditJobModal";
import Button from "../../components/ui/button/Button";
import { FaEdit, FaTrash } from "react-icons/fa";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { RootState } from "../../reduxStore/store";
import apiClient from "../../api/client";

interface Job {
    id: number;
    title: string;
    company: string;
    companyId?: number | null;
    location: string;
    postedDate: string;
    description: string;
    requirements?: string[];
    employmentType: string;
    salaryMin?: number;
    salaryMax?: number;
    applicationDeadline: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export default function JobsPage() {
    const [jobs, setJobs] = useState<Job[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedJob, setSelectedJob] = useState<Job | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [ownCompanyId, setOwnCompanyId] = useState<number | null>(null);

    const [search, setSearch] = useState("");
    const [employmentType, setEmploymentType] = useState("ALL");
    const [deadlineFilter, setDeadlineFilter] = useState<"ALL" | "ACTIVE" | "EXPIRED">("ALL");
    const [minSalary, setMinSalary] = useState("");

    const user = useSelector((state: RootState) => state.auth.user);
    const role = user?.role;

    const fetchJobs = async () => {
        setLoading(true);
        try {
            const res = await apiClient.get("/jobs");
            setJobs(res.data);
        } catch (error) {
            console.error("Error fetching jobs:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchJobs();
    }, []);

    useEffect(() => {
        if (role !== "COMPANY" || !user?.id) return;
        apiClient
            .get(`/profile/${user.id}?role=COMPANY`)
            .then((res) => setOwnCompanyId(res.data?.profileId ?? null))
            .catch(() => setOwnCompanyId(null));
    }, [role, user?.id]);

    const canManageJob = (job: Job) => {
        if (role === "ADMIN" || role === "STAFF") return true;
        if (role === "COMPANY" && ownCompanyId != null) {
            return job.companyId === ownCompanyId;
        }
        return false;
    };

    const filteredJobs = useMemo(() => {
        const q = search.trim().toLowerCase();
        const minSal = minSalary ? Number(minSalary) : null;
        const now = Date.now();

        return jobs.filter((job) => {
            if (q) {
                const reqs = Array.isArray(job.requirements) ? job.requirements.join(" ").toLowerCase() : "";
                const hay = `${job.title} ${job.company} ${job.location} ${reqs}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            if (employmentType !== "ALL" && job.employmentType !== employmentType) {
                return false;
            }
            const isExpired = new Date(job.applicationDeadline).getTime() + DAY_MS < now;
            if (deadlineFilter === "ACTIVE" && isExpired) return false;
            if (deadlineFilter === "EXPIRED" && !isExpired) return false;

            if (minSal !== null && !isNaN(minSal)) {
                const topSalary = job.salaryMax ?? job.salaryMin ?? 0;
                if (topSalary < minSal) return false;
            }
            return true;
        });
    }, [jobs, search, employmentType, deadlineFilter, minSalary]);

    const hasActiveFilters = search !== "" || employmentType !== "ALL" || deadlineFilter !== "ALL" || minSalary !== "";

    const resetFilters = () => {
        setSearch("");
        setEmploymentType("ALL");
        setDeadlineFilter("ALL");
        setMinSalary("");
    };

    const handleDelete = async (id: number) => {
        const confirmed = confirm("Are you sure you want to delete this job?");
        if (!confirmed) return;

        try {
            await apiClient.delete(`/jobs/${id}`);
            fetchJobs();
        } catch (error) {
            console.error("Error deleting job:", error);
            alert("Failed to delete job.");
        }
    };

    const inputClass =
        "border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500";

    return (
        <div className="max-w-5xl mx-auto px-4 py-10">
            <div className="mb-8">
                <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-gray-500 dark:text-gray-400 uppercase">
                    <span className="w-2 h-2 bg-lime-500" />
                    Open Roles
                </span>
                <h1 className="font-anton uppercase text-4xl sm:text-5xl leading-[0.95] text-gray-900 dark:text-white mt-2">
                    Available<br />
                    <span className="text-lime-700 dark:text-lime-400">Jobs.</span>
                </h1>
            </div>

            <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white dark:bg-gray-900 border border-gray-900 dark:border-gray-700 p-4">
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title, company, skill..."
                    className={inputClass}
                />
                <select
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value)}
                    className={inputClass}
                    aria-label="Filter by employment type"
                >
                    <option value="ALL">All types</option>
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Contract">Contract</option>
                    <option value="Temporary">Temporary</option>
                    <option value="Internship">Internship</option>
                </select>
                <select
                    value={deadlineFilter}
                    onChange={(e) => setDeadlineFilter(e.target.value as "ALL" | "ACTIVE" | "EXPIRED")}
                    className={inputClass}
                    aria-label="Filter by deadline status"
                >
                    <option value="ALL">All deadlines</option>
                    <option value="ACTIVE">Active only</option>
                    <option value="EXPIRED">Expired only</option>
                </select>
                <div className="flex gap-2">
                    <input
                        type="number"
                        min={0}
                        value={minSalary}
                        onChange={(e) => setMinSalary(e.target.value)}
                        placeholder="Min salary (₹)"
                        className={`${inputClass} w-full`}
                    />
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="px-3 py-2 text-xs font-semibold uppercase border border-gray-900 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-white/[0.06] shrink-0"
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {loading ? (
                <div className="space-y-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div
                            key={i}
                            className="relative border border-gray-900 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 sm:p-6 animate-pulse"
                        >
                            <div className="h-6 w-2/3 rounded bg-gray-200 dark:bg-white/[0.08]" />
                            <div className="h-4 w-1/3 rounded bg-gray-200 dark:bg-white/[0.06] mt-3" />
                            <div className="h-4 w-1/4 rounded bg-gray-200 dark:bg-white/[0.06] mt-2" />
                            <div className="h-4 w-full rounded bg-gray-200 dark:bg-white/[0.06] mt-4" />
                            <div className="h-4 w-5/6 rounded bg-gray-200 dark:bg-white/[0.06] mt-2" />
                        </div>
                    ))}
                </div>
            ) : filteredJobs.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400">
                    {jobs.length === 0 ? "No jobs found." : "No jobs match your filters."}
                </p>
            ) : (
                <div className="space-y-4">
                    {filteredJobs.map((job, index) => (
                        <div
                            key={job.id}
                            className="relative border border-gray-900 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 sm:p-6 hover:border-lime-500 transition-colors"
                        >
                            <span className="absolute top-0 right-0 bg-gray-900 text-lime-400 dark:bg-lime-500 dark:text-gray-900 font-anton text-xs px-2 py-1">
                                {String(index + 1).padStart(2, "0")}
                            </span>

                            <Link
                                to={`/job/${job.id}`}
                                className="font-anton uppercase text-xl sm:text-2xl text-gray-900 dark:text-white hover:text-lime-800 dark:hover:text-lime-400 transition-colors"
                            >
                                {job.title}
                            </Link>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                {job.company} · {job.location}
                            </p>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                {job.employmentType} · ₹{job.salaryMin ?? "-"} – ₹{job.salaryMax ?? "-"}
                            </p>
                            <p className="mt-3 text-gray-700 dark:text-gray-300">
                                {job.description.slice(0, 150)}...
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
                                Posted: {new Date(job.postedDate).toLocaleDateString()} · Apply by:{" "}
                                {new Date(job.applicationDeadline).toLocaleDateString()}
                            </p>

                            {canManageJob(job) && (
                                <div className="mt-4 flex gap-3">
                                    <Button
                                        size="sm"
                                        onClick={() => {
                                            setSelectedJob(job);
                                            setIsModalOpen(true);
                                        }}
                                        className="!bg-gray-900 !text-white dark:!bg-lime-500 dark:!text-gray-900 !rounded-none hover:!bg-lime-500 hover:!text-gray-900 dark:hover:!bg-lime-400"
                                    >
                                        <FaEdit />
                                    </Button>
                                    <Button
                                        size="sm"
                                        onClick={() => handleDelete(job.id)}
                                        className="!bg-white !text-gray-900 !rounded-none ring-1 ring-inset ring-gray-900 hover:!bg-red-600 hover:!text-white dark:!bg-gray-800 dark:!text-white dark:ring-gray-600"
                                    >
                                        <FaTrash />
                                    </Button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            <EditJobModal
                job={selectedJob}
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onUpdate={fetchJobs}
            />
        </div>
    );
}
