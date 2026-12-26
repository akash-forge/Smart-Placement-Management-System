import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Briefcase, FileText, ShieldCheck, UserPlus } from "lucide-react";
import { Dropdown } from "../ui/dropdown/Dropdown";
import apiClient from "../../api/client";

interface Notice { id: number; type: string; title: string; message: string; link: string | null; isRead: boolean; createdAt: string }
const ICONS: Record<string, typeof Bell> = { VERIFICATION: ShieldCheck, NEW_REGISTRATION: UserPlus, APPLICATION: FileText, JOB: Briefcase };

function timeAgo(iso: string) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return d < 7 ? `${d} d ago` : new Date(iso).toLocaleDateString();
}

export default function NotificationDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const res = await apiClient.get("/notification");
      setItems(res.data.notifications);
      setUnread(res.data.unreadCount);
    } catch {
      // keep showing the last known list
    }
  }, []);

  // Poll every 30 s, and refresh whenever the tab regains focus.
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    window.addEventListener("focus", load);
    return () => { clearInterval(t); window.removeEventListener("focus", load); };
  }, [load]);

  const openItem = (n: Notice) => {
    setIsOpen(false);
    if (!n.isRead) {
      setItems((p) => p.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      apiClient.patch(`/notification/${n.id}/read`).catch(() => {});
    }
    if (n.link) navigate(n.link);
  };

  const markAll = () => {
    setItems((p) => p.map((x) => ({ ...x, isRead: true })));
    setUnread(0);
    apiClient.patch("/notification/read-all").catch(() => {});
  };

  return (
    <div className="relative">
      <button
        aria-label="Notifications"
        className="relative dropdown-toggle flex items-center justify-center h-11 w-11 text-gray-500 transition-colors bg-white border border-gray-200 rounded-full hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
        onClick={() => { setIsOpen((o) => !o); if (!isOpen) load(); }}
      >
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
        <Bell size={20} />
      </button>

      <Dropdown
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        className="absolute -right-[240px] mt-[17px] flex max-h-[480px] w-[350px] flex-col rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900 sm:w-[361px] lg:right-0"
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-100 dark:border-gray-800">
          <h5 className="text-lg font-semibold text-gray-800 dark:text-gray-200">Notifications</h5>
          <button
            onClick={markAll}
            disabled={unread === 0}
            className="text-sm font-medium text-lime-800 hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:text-gray-500 dark:text-lime-400 dark:disabled:text-gray-400"
          >
            Mark all as read
          </button>
        </div>

        {items.length === 0 ? (
          <p className="py-10 text-sm text-center text-gray-500 dark:text-gray-400">No notifications yet.</p>
        ) : (
          <ul className="flex flex-col overflow-y-auto custom-scrollbar">
            {items.map((n) => {
              const Icon = ICONS[n.type] || Bell;
              return (
                <li key={n.id}>
                  <button
                    onClick={() => openItem(n)}
                    className={`flex w-full gap-3 rounded-lg px-3 py-3 text-left hover:bg-gray-100 dark:hover:bg-white/[0.06] ${n.isRead ? "" : "bg-gray-50 dark:bg-white/[0.04]"}`}
                  >
                    <span className="flex items-center justify-center w-9 h-9 rounded-full shrink-0 bg-gray-900 text-lime-400 dark:bg-lime-500 dark:text-gray-900">
                      <Icon size={16} />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className={`block text-sm text-gray-900 dark:text-white ${n.isRead ? "font-medium" : "font-semibold"}`}>{n.title}</span>
                      <span className="block text-sm text-gray-600 dark:text-gray-300">{n.message}</span>
                      <span className="block mt-1 text-xs text-gray-500 dark:text-gray-400">{timeAgo(n.createdAt)}</span>
                    </span>
                    {!n.isRead && <span className="w-2 h-2 mt-2 rounded-full shrink-0 bg-lime-500" aria-label="Unread" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Dropdown>
    </div>
  );
}
