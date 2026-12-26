import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import apiClient from "../../api/client";
import { useSelector } from "react-redux";
import { RootState } from "../../reduxStore/store";
import { fileUrl } from "../../utils/fileUrl";

interface UserInfoProps {
  profileId?: number;
  name: string;
  email: string;
  role: string;
  password?: string;
  phone?: string;
  phoneno?: string;
  registerNumber?: string;
  department?: string;
  batch?: string;
  year?: number | string;
  cgpa?: number | string;
  skills?: string;
  resumeUrl?: string;
  staffId?: string;
  designation?: string;
  website?: string;
  industry?: string;
  address?: string;
  description?: string;
}

export default function UserInfoCard() {
  const reduxUser = useSelector((state: RootState) => state.auth.user);
  const id = reduxUser?.id || localStorage.getItem("userId");
  const role = reduxUser?.role || localStorage.getItem("role");

  const [user, setUser] = useState<UserInfoProps | null>(null);
  const [formData, setFormData] = useState<UserInfoProps | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchUserInfo = async () => {
      if (!id || id === "null" || id === "undefined") {
        setError("User ID is invalid or missing.");
        setLoading(false);
        return;
      }

      try {
        const res = await apiClient.get(`/profile/${id}?role=${role}`);
        setUser(res.data);
        setFormData(res.data);
      } catch (err: any) {
        console.error("Failed to fetch user info:", err);
        setError(err?.response?.data?.message || "Failed to fetch user info.");
      } finally {
        setLoading(false);
      }
    };

    fetchUserInfo();
  }, [id, role]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (!formData) return;
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async () => {
    if (!id || !formData) return;

    const userRole = role?.toUpperCase();
    const targetId = userRole === "ADMIN" ? id : formData.profileId;
    if (!targetId) {
      setError("Profile ID is missing.");
      return;
    }

    let endpoint = "";
    let payload: Record<string, any> = {};

    switch (userRole) {
      case "STUDENT":
        endpoint = `/student/${targetId}`;
        payload = {
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          registerNumber: formData.registerNumber,
          department: formData.department,
          batch: formData.batch,
          year: formData.year !== "" && formData.year !== undefined ? Number(formData.year) : undefined,
          cgpa: formData.cgpa !== "" && formData.cgpa !== undefined ? Number(formData.cgpa) : undefined,
          skills: formData.skills,
        };
        break;
      case "STAFF":
        endpoint = `/staff/${targetId}`;
        payload = {
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          department: formData.department,
          designation: formData.designation,
        };
        break;
      case "COMPANY":
        endpoint = `/company/${targetId}`;
        payload = {
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          website: formData.website,
          industry: formData.industry,
          address: formData.address,
          description: formData.description,
        };
        break;
      default:
        endpoint = `/user/${id}`;
        payload = {
          name: formData.name,
          email: formData.email,
          phoneno: formData.phone || formData.phoneno,
          ...(formData.password ? { password: formData.password } : {}),
        };
    }

    setSaving(true);
    setError(null);
    try {
      await apiClient.patch(endpoint, payload);
      setUser({ ...formData, password: undefined });
      setFormData({ ...formData, password: undefined });
      setEditMode(false);
    } catch (err: any) {
      console.error("Failed to update user info:", err);
      setError(err?.response?.data?.message || "Failed to update user info.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-4">Loading user info...</div>;
  if (error && !user) return <div className="p-4 text-red-600 dark:text-red-400">{error}</div>;

  const userRole = (user?.role || role || "").toUpperCase();

  const editableFields: { label: string; name: keyof UserInfoProps; type?: string }[] = [
    { label: "Email", name: "email", type: "email" },
    { label: "Phone", name: "phone", type: "text" },
    ...(userRole === "ADMIN"
      ? [{ label: "New Password (leave blank to keep current)", name: "password" as const, type: "password" }]
      : []),
    ...(userRole === "STUDENT"
      ? [
          { label: "Register Number", name: "registerNumber" as const, type: "text" },
          { label: "Department", name: "department" as const, type: "text" },
          { label: "Batch", name: "batch" as const, type: "text" },
          { label: "Year", name: "year" as const, type: "number" },
          { label: "CGPA", name: "cgpa" as const, type: "number" },
        ]
      : []),
    ...(userRole === "STAFF"
      ? [
          { label: "Department", name: "department" as const, type: "text" },
          { label: "Designation", name: "designation" as const, type: "text" },
        ]
      : []),
    ...(userRole === "COMPANY"
      ? [
          { label: "Website", name: "website" as const, type: "text" },
          { label: "Industry", name: "industry" as const, type: "text" },
        ]
      : []),
  ];

  const textAreas: { label: string; name: keyof UserInfoProps }[] = [
    ...(userRole === "STUDENT" ? [{ label: "Skills", name: "skills" as const }] : []),
    ...(userRole === "COMPANY"
      ? [
          { label: "Address", name: "address" as const },
          { label: "Description", name: "description" as const },
        ]
      : []),
  ];

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-xl font-bold text-gray-700 dark:text-white">
          {user?.role} INFORMATION
        </h1>
        <button
          className="text-xl text-lime-800 hover:underline dark:text-lime-400"
          onClick={() => {
            setError(null);
            setFormData(user);
            setEditMode(!editMode);
          }}
        >
          {editMode ? "Cancel" : "Edit"}
        </button>
      </div>

      {error && <p className="px-4 text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="space-y-2 text-gray-600 dark:text-gray-300 p-4">
        {editMode ? (
          <div className="space-y-4 text-gray-700 dark:text-gray-300 p-4 text-base">
            {editableFields.map(({ label, name, type = "text" }) => (
              <div key={name} className="flex flex-col gap-1">
                <label htmlFor={name} className="font-medium">{label}</label>
                <input
                  id={name}
                  name={name}
                  type={type}
                  step={name === "cgpa" ? "0.01" : undefined}
                  value={formData?.[name] ?? ""}
                  onChange={handleChange}
                  className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-lime-500"
                />
              </div>
            ))}

            {textAreas.map(({ label, name }) => (
              <div key={name} className="flex flex-col gap-1">
                <label htmlFor={name} className="font-medium">{label}</label>
                <textarea
                  id={name}
                  name={name}
                  rows={3}
                  value={(formData?.[name] as string) || ""}
                  onChange={handleChange}
                  className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-lime-500 resize-none"
                />
              </div>
            ))}

            <div className="pt-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 bg-gray-900 hover:bg-lime-500 hover:text-gray-900 text-white dark:bg-lime-500 dark:text-gray-900 dark:hover:bg-lime-400 font-medium rounded-lg transition-colors disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        ) : (
          <div className="text-lg space-y-1.5">
            <p><strong>Email:</strong> {user?.email}</p>
            <p><strong>Phone:</strong> {user?.phone || user?.phoneno || "N/A"}</p>
            {user?.staffId && <p><strong>Staff ID:</strong> {user.staffId}</p>}
            {user?.registerNumber && <p><strong>Register Number:</strong> {user.registerNumber}</p>}
            {user?.department && <p><strong>Department:</strong> {user.department}</p>}
            {user?.designation && <p><strong>Designation:</strong> {user.designation}</p>}
            {user?.batch && <p><strong>Batch:</strong> {user.batch}</p>}
            {user?.year != null && <p><strong>Year:</strong> {user.year}</p>}
            {user?.cgpa != null && <p><strong>CGPA:</strong> {user.cgpa}</p>}
            {user?.skills && <p><strong>Skills:</strong> {user.skills}</p>}
            {user?.website && <p><strong>Website:</strong> {user.website}</p>}
            {user?.industry && <p><strong>Industry:</strong> {user.industry}</p>}
            {user?.address && <p><strong>Address:</strong> {user.address}</p>}
            {user?.description && <p><strong>Description:</strong> {user.description}</p>}
            {userRole === "STUDENT" && (
              <p>
                <strong>Resume:</strong>{" "}
                {user?.resumeUrl ? (
                  <a
                    href={fileUrl(user.resumeUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-lime-800 underline dark:text-lime-400"
                  >
                    View PDF
                  </a>
                ) : (
                  <Link to="/resume" className="text-lime-800 underline dark:text-lime-400">
                    Upload resume
                  </Link>
                )}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
