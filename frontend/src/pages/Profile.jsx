import { useEffect, useState } from "react";
import { Eye, EyeOff, UserRound } from "lucide-react";
import api from "../services/api";
import useAuthStore from "../store/authStore";

const roleLabels = { admin: "Admin", manager: "Manager", sales_rep: "Sales Rep" };

const PasswordField = ({ label, value, onChange, visible, onToggle, autoComplete }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
    <div className="relative">
      <input
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 pr-20 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
      />
      <button type="button" onClick={onToggle} className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-indigo-600" aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}>
        <span className="sr-only">{visible ? "Hide" : "Show"} {label.toLowerCase()}</span>
        {visible ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5" />}
      </button>
    </div>
  </label>
);

const Notice = ({ type, children }) => (
  <div role={type === "error" ? "alert" : "status"} className={`mb-4 rounded-lg border px-4 py-3 text-sm ${type === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-700"}`}>
    {children}
  </div>
);

export default function Profile() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [profileMessage, setProfileMessage] = useState(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [visibility, setVisibility] = useState({ currentPassword: false, newPassword: false, confirmPassword: false });
  const [passwordMessage, setPasswordMessage] = useState(null);
  const [passwordSaving, setPasswordSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api.get("/auth/me").then(({ data }) => {
      if (!active) return;
      setUser(data);
      setName(data.name || "");
      setPhone(data.phone || "");
    }).catch((error) => {
      if (active) setProfileMessage({ type: "error", text: error.response?.data?.message || "Could not refresh profile details." });
    });
    return () => { active = false; };
  }, [setUser]);

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileMessage(null);
    if (!name.trim()) {
      setProfileMessage({ type: "error", text: "Full name is required." });
      return;
    }

    setProfileSaving(true);
    try {
      const { data } = await api.patch("/auth/profile", { name: name.trim(), phone: phone.trim() });
      setUser(data);
      setName(data.name || "");
      setPhone(data.phone || "");
      setProfileMessage({ type: "success", text: "Your profile has been updated." });
    } catch (error) {
      setProfileMessage({ type: "error", text: error.response?.data?.message || "Could not update your profile. Please try again." });
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setPasswordMessage(null);
    if (!passwords.currentPassword || !passwords.newPassword || !passwords.confirmPassword) {
      setPasswordMessage({ type: "error", text: "Complete all password fields." });
      return;
    }
    if (passwords.newPassword.length < 6) {
      setPasswordMessage({ type: "error", text: "New password must be at least 6 characters long." });
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordMessage({ type: "error", text: "New password and confirmation do not match." });
      return;
    }

    setPasswordSaving(true);
    try {
      const { data } = await api.patch("/auth/password", {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPasswordMessage({ type: "success", text: data.message || "Password updated successfully." });
    } catch (error) {
      setPasswordMessage({ type: "error", text: error.response?.data?.message || "Could not update your password. Please try again." });
    } finally {
      setPasswordSaving(false);
    }
  };

  const toggleVisibility = (field) => setVisibility((current) => ({ ...current, [field]: !current[field] }));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Profile &amp; Settings</h1>
        <p className="mt-1 text-sm text-slate-500">Manage your personal information and account security.</p>
      </div>

      <section className="rounded-xl bg-white p-5 shadow-sm sm:p-6" aria-labelledby="account-overview-title">
        <h2 id="account-overview-title" className="mb-5 text-base font-bold text-slate-800">Account overview</h2>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex shrink-0 flex-col items-center gap-1">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-50 ring-1 ring-indigo-100">
              <UserRound aria-label="User profile" className="h-8 w-8 text-indigo-600" strokeWidth={1.7} />
            </div>
            <span className="text-[11px] font-bold tracking-tight"><span className="text-indigo-600">Lead</span><span className="text-slate-800">Flow</span></span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xl font-bold text-slate-800">{user?.name}</h3>
              <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-semibold text-indigo-700">{roleLabels[user?.role] || user?.role}</span>
            </div>
            <p className="mt-1 text-sm text-slate-500">{user?.email}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-600">Workspace: <strong className="font-semibold text-slate-700">{user?.organization?.name || "—"}</strong></span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-600">Team: <strong className="font-semibold text-slate-700">{user?.team?.name || "Not assigned"}</strong></span>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl bg-white p-5 shadow-sm sm:p-6" aria-labelledby="personal-info-title">
        <div className="mb-5">
          <h2 id="personal-info-title" className="text-base font-bold text-slate-800">Personal information</h2>
          <p className="mt-1 text-sm text-slate-500">Your email address and workspace role can only be changed by an administrator.</p>
        </div>
        {profileMessage && <Notice type={profileMessage.type}>{profileMessage.text}</Notice>}
        <form onSubmit={handleProfileSubmit} className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Full name</span>
            <input required value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Email address</span>
            <input readOnly value={user?.email || ""} className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Phone number <span className="font-normal text-slate-400">(optional)</span></span>
            <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
          </label>
          <div className="flex items-end sm:col-span-2">
            <button type="submit" disabled={profileSaving} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60">
              {profileSaving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl bg-white p-5 shadow-sm sm:p-6" aria-labelledby="change-password-title">
        <div className="mb-5">
          <h2 id="change-password-title" className="text-base font-bold text-slate-800">Change password</h2>
          <p className="mt-1 text-sm text-slate-500">Choose a new password with at least 6 characters.</p>
        </div>
        {passwordMessage && <Notice type={passwordMessage.type}>{passwordMessage.text}</Notice>}
        <form onSubmit={handlePasswordSubmit} className="grid gap-4 sm:grid-cols-2">
          <PasswordField label="Current password" value={passwords.currentPassword} onChange={(value) => setPasswords((current) => ({ ...current, currentPassword: value }))} visible={visibility.currentPassword} onToggle={() => toggleVisibility("currentPassword")} autoComplete="current-password" />
          <div className="hidden sm:block" />
          <PasswordField label="New password" value={passwords.newPassword} onChange={(value) => setPasswords((current) => ({ ...current, newPassword: value }))} visible={visibility.newPassword} onToggle={() => toggleVisibility("newPassword")} autoComplete="new-password" />
          <PasswordField label="Confirm new password" value={passwords.confirmPassword} onChange={(value) => setPasswords((current) => ({ ...current, confirmPassword: value }))} visible={visibility.confirmPassword} onToggle={() => toggleVisibility("confirmPassword")} autoComplete="new-password" />
          <div className="sm:col-span-2">
            <button type="submit" disabled={passwordSaving} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60">
              {passwordSaving ? "Updating..." : "Update password"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
