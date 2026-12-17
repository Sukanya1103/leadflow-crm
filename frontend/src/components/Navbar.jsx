import { Link, useNavigate } from "react-router-dom";
import useAuthStore from "../store/authStore";
import NotificationBell from "./NotificationBell";

const roleLabel = {
  admin: "Admin",
  manager: "Manager",
  sales_rep: "Sales Rep",
};

export default function Navbar({ onMenuClick }) {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="relative z-50 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-6">
      <button
        onClick={onMenuClick}
        className="rounded-lg p-2 text-2xl text-slate-600 hover:bg-slate-100 md:hidden"
        aria-label="Open menu"
      >
        ☰
      </button>

      <div className="ml-2 min-w-0 flex-1 md:ml-0">
        {user?.organization?.name && (
          <span
            className="inline-flex max-w-full items-center gap-2 truncate rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600"
            title={user.organization.name}
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
            <span className="truncate">{user.organization.name}</span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 md:gap-4">
        <NotificationBell />

        <Link to="/profile" className="rounded-lg px-1 text-right hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-300">
          <p className="text-sm font-semibold text-slate-800">{user?.name}</p>
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">
            {roleLabel[user?.role] || user?.role}
          </span>
        </Link>

        <button
          onClick={handleLogout}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
