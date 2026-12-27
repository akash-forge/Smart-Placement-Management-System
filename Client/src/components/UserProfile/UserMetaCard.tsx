import { useEffect, useMemo, useRef, useState } from "react";
import { Camera } from "lucide-react";
import apiClient from "../../api/client";
import { useDispatch, useSelector } from "react-redux";
import { mergeUser } from "../../reduxStore/authSlice";
import { RootState } from "../../reduxStore/store";
import { DEFAULT_AVATAR_URL } from "../../config/constants";

interface UserMetaProps {
  name: string;
  role: string;
  registerNumber?: string;
  designation?: string;
  department?: string;
  batch?: string;
  year?: number;
  avatarUrl?: string;
}

export default function UserMetaCard() {
  const reduxUser = useSelector((state: RootState) => state.auth.user);
  const id = reduxUser?.id || localStorage.getItem("userId");
  const role = reduxUser?.role || localStorage.getItem("role");

  const [user, setUser] = useState<UserMetaProps | null>(null);
  const [formData, setFormData] = useState<UserMetaProps | null>(null);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const dispatch = useDispatch();
  const preview = useMemo(() => (pendingFile ? URL.createObjectURL(pendingFile) : null), [pendingFile]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!formData) return;
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const resetPhoto = () => { setPendingFile(null); setRemovePhoto(false); setPhotoError(null); };
  const cancelEdit = () => { resetPhoto(); setFormData(user); setEditMode(false); };

  const handlePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allows picking the same file again
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setPhotoError("Use a JPG, PNG or WebP image."); return; }
    if (file.size > 2 * 1024 * 1024) { setPhotoError("Photo must be 2 MB or smaller."); return; }
    setPhotoError(null); setRemovePhoto(false); setPendingFile(file);
  };
  const handleRemove = () => { setPendingFile(null); setRemovePhoto(true); setPhotoError(null); };

  // Nothing is uploaded until Save: cancelling leaves no stray files on the server.
  const handleSave = async () => {
    if (!formData) return;
    const userId = id || reduxUser?.id || localStorage.getItem("userId");
    const userRole = role?.toLowerCase() || reduxUser?.role?.toLowerCase() || localStorage.getItem("role");
    if (!userId || !userRole) return;
    setSaving(true);
    try {
      let avatarUrl: string | undefined = formData.avatarUrl;
      if (pendingFile) {
        const form = new FormData();
        form.append("avatar", pendingFile);
        const up = await apiClient.post("/upload", form, { headers: { "Content-Type": "multipart/form-data" } });
        avatarUrl = up.data.avatarUrl;
      } else if (removePhoto) {
        avatarUrl = undefined;
      }
      if (pendingFile || removePhoto) {
        await apiClient.put(`/user/${userId}`, { avatarUrl: avatarUrl ?? "" });
        dispatch(mergeUser({ avatarUrl: avatarUrl ?? "" })); // header avatar updates right away
      }
      const saved = { ...formData, avatarUrl };
      await apiClient.put(`/profile/${userId}?role=${userRole}`, saved);
      if (formData.name) dispatch(mergeUser({ name: formData.name }));
      setUser(saved); setFormData(saved); resetPhoto(); setEditMode(false);
    } catch (err: any) {
      alert(err?.response?.data?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const shownAvatar = removePhoto ? DEFAULT_AVATAR_URL : preview || formData?.avatarUrl || DEFAULT_AVATAR_URL;

  if (loading) return <div className="p-4">Loading user meta...</div>;
  if (error) return <div className="p-4 text-red-600 dark:text-red-400">{error}</div>;

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xl font-bold text-gray-700 dark:text-white">
            {user?.role} PROFILE
          </h4>
          <button
            className="text-xl text-lime-800 hover:underline dark:text-lime-400"
            onClick={() => (editMode ? cancelEdit() : setEditMode(true))}
          >
            {editMode ? "Cancel" : "Edit"}
          </button>
        </div>

        <div className="flex items-center space-x-4">
          <div className="flex flex-col items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!editMode}
              onClick={() => fileRef.current?.click()}
              aria-label="Change photo"
              className={`group relative h-16 w-16 overflow-hidden rounded-full ${editMode ? "cursor-pointer ring-2 ring-lime-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-900" : "cursor-default"}`}
            >
              <img
                className="object-cover w-full h-full"
                src={shownAvatar}
                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = DEFAULT_AVATAR_URL; }}
                alt="Avatar"
              />
              {editMode && (
                <span className="absolute inset-0 flex items-center justify-center transition-opacity opacity-0 bg-black/45 group-hover:opacity-100 group-focus-visible:opacity-100">
                  <Camera size={20} className="text-white" />
                </span>
              )}
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePick} />
            {editMode && (
              <div className="flex flex-col items-center gap-0.5 text-xs">
                <button type="button" onClick={() => fileRef.current?.click()} className="font-medium text-lime-800 hover:underline dark:text-lime-400">Change photo</button>
                {shownAvatar !== DEFAULT_AVATAR_URL && (
                  <button type="button" onClick={handleRemove} className="text-gray-500 hover:underline dark:text-gray-400">Remove photo</button>
                )}
                <span className="max-w-[120px] text-center text-[11px] text-gray-500 dark:text-gray-400">JPG, PNG or WebP, up to 2 MB</span>
                {photoError && <span className="max-w-[140px] text-center text-red-600 dark:text-red-400">{photoError}</span>}
              </div>
            )}
          </div>

          <div className="space-y-2 text-xl text-gray-600 dark:text-gray-300 w-full">
            {editMode ? (
              <>
                

                {[
                  { label: "Name", name: "name" },
                  { label: "Designation", name: "designation" },
                  { label: "Department", name: "department" },
                  { label: "Register No", name: "registerNumber" },
                  { label: "Batch", name: "batch" },
                  { label: "Year", name: "year" },
                ].map(({ label, name }) => (
                  <div key={name} className="flex flex-col gap-1">
                    <label htmlFor={name} className="text-xl font-medium">{label}</label>
                    <input
                      type={name === "year" ? "number" : "text"}
                      id={name}
                      name={name}
                      value={formData?.[name as keyof UserMetaProps] ?? ""}
                      onChange={handleChange}
                      className="px-3 py-1.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-lime-500"
                    />
                  </div>
                ))}

                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="mt-3 px-4 py-2 rounded bg-gray-900 text-white hover:bg-lime-500 hover:text-gray-900 dark:bg-lime-500 dark:text-gray-900 dark:hover:bg-lime-400 disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </>
            ) : (
              <>
                <p><strong>Name:</strong> {user?.name}</p>
                <p className="capitalize"><strong>Role:</strong> {user?.role}</p>
                {user?.department && <p><strong>Department:</strong> {user.department}</p>}
                {user?.designation && <p><strong>Designation:</strong> {user.designation}</p>}
                {user?.registerNumber && <p><strong>Register No:</strong> {user.registerNumber}</p>}
                {user?.batch && <p><strong>Batch:</strong> {user.batch}</p>}
                {user?.year && <p><strong>Year:</strong> {user.year}</p>}
              </>
            )}
          </div>
        </div>
    </div>
  );
}

