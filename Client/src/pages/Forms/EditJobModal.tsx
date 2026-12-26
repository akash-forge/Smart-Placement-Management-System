import { useEffect, useState } from "react";
import Input from "../../components/form/input/InputField";
import Button from "../../components/ui/button/Button";
import apiClient from "../../api/client";

interface Job {
  id: number;
  title: string;
  company: string;
  location: string;
  postedDate: string;
  description: string;
  employmentType: string;
  salaryMin?: number;
  salaryMax?: number;
  applicationDeadline: string;
}

interface EditJobModalProps {
  job: Job | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

export default function EditJobModal({
  job,
  isOpen,
  onClose,
  onUpdate,
}: EditJobModalProps) {
  const [formData, setFormData] = useState<Job | null>(job);

  useEffect(() => {
    setFormData(job);
  }, [job]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    if (!formData) return;
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev!,
      [name]:
        name === "salaryMin" || name === "salaryMax"
          ? value === "" ? undefined : Number(value)
          : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData) return;

    try {
      // Was a raw `fetch` with no auth header — PATCH /jobs/:id now
      // requires a valid token, so job edits silently failed.
      await apiClient.patch(`/jobs/${formData.id}`, formData);
      alert("Job updated successfully.");
      onUpdate(); // refetch jobs
      onClose();  // close modal
    } catch (err) {
      console.error("Update error:", err);
      alert("An error occurred.");
    }
  };

  if (!isOpen || !formData) return null;

  return (
    <div className="inset-0 z-50 bg-opacity-30 flex justify-center items-center">
      <div className="bg-white dark:bg-gray-900 dark:text-gray-100 w-full max-w-2xl p-6 border border-gray-900 dark:border-gray-700 overflow-y-auto max-h-screen">
        <h2 className="font-anton uppercase text-2xl mb-4">Edit Job</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            name="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="Job Title"
            className="w-full border px-4 py-2 rounded"
          />
          <Input
            name="company"
            value={formData.company}
            onChange={handleChange}
            placeholder="Company"
            className="w-full border px-4 py-2 rounded"
          />
          <Input
            name="location"
            value={formData.location}
            onChange={handleChange}
            placeholder="Location"
            className="w-full border px-4 py-2 rounded"
          />
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Description"
            className="w-full border px-4 py-2 rounded bg-white dark:bg-gray-900 text-gray-900 dark:text-white border-gray-300 dark:border-gray-700 dark:placeholder-gray-500"
          />
          <Input
            name="employmentType"
            value={formData.employmentType}
            onChange={handleChange}
            placeholder="Employment Type"
            className="w-full border px-4 py-2 rounded"
          />
          <Input
            name="salaryMin"
            value={formData.salaryMin ?? ""}
            onChange={handleChange}
            placeholder="Min Salary"
            type="number"
            className="w-full border px-4 py-2 rounded"
          />
          <Input
            name="salaryMax"
            value={formData.salaryMax ?? ""}
            onChange={handleChange}
            placeholder="Max Salary"
            type="number"
            className="w-full border px-4 py-2 rounded"
          />
          <Input
            type="date"
            name="applicationDeadline"
            value={formData.applicationDeadline.slice(0, 10)}
            onChange={handleChange}
            className="w-full border px-4 py-2 rounded"
          />
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border rounded hover:bg-gray-100 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-white/[0.06]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="!bg-gray-900 !text-white dark:!bg-lime-500 dark:!text-gray-900 !rounded-none hover:!bg-lime-500 hover:!text-gray-900 dark:hover:!bg-lime-400"
            >
              Update Job
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
