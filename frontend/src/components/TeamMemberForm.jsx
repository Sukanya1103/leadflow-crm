import { useState } from "react";
import { useCreateTeamMember } from "../hooks/useTeam";

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200";

const generatePassword = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
};

export default function TeamMemberForm({ teams, onClose }) {
  const createMember = useCreateTeamMember();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "sales_rep", team: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    try {
      await createMember.mutateAsync({ ...form, team: form.team || null });
      onClose();
    } catch (err) {
      const serverMessage = err.response?.data?.message;
      setError(serverMessage || "Could not add this team member. Please check the details and try again.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="add-member-title">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 id="add-member-title" className="text-xl font-bold text-slate-800">Add team member</h2>
            <p className="mt-1 text-sm text-slate-500">Create an account in your workspace.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-2xl text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close">×</button>
        </div>

        {error && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="member-name" className="mb-1 block text-sm font-medium text-slate-700">Name *</label>
            <input id="member-name" name="name" value={form.name} onChange={handleChange} required autoComplete="name" className={inputClass} />
          </div>
          <div>
            <label htmlFor="member-email" className="mb-1 block text-sm font-medium text-slate-700">Email *</label>
            <input id="member-email" name="email" type="email" value={form.email} onChange={handleChange} required autoComplete="email" placeholder="name@company.com" className={inputClass} />
          </div>
          <div>
            <label htmlFor="member-password" className="mb-1 block text-sm font-medium text-slate-700">Temporary password *</label>
            <div className="flex gap-2">
              <input id="member-password" name="password" type={showPassword ? "text" : "password"} value={form.password} onChange={handleChange} required minLength={6} autoComplete="new-password" className={inputClass} />
              <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="shrink-0 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-600 hover:bg-slate-50">
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <button type="button" onClick={() => setForm((current) => ({ ...current, password: generatePassword() }))} className="mt-2 text-sm font-medium text-indigo-600 hover:underline">Generate password</button>
            <p className="mt-1 text-xs text-slate-400">Use at least 6 characters. Share the temporary password securely.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="member-role" className="mb-1 block text-sm font-medium text-slate-700">Role *</label>
              <select id="member-role" name="role" value={form.role} onChange={handleChange} className={inputClass}>
                <option value="sales_rep">Sales Rep</option>
                <option value="manager">Manager</option>
              </select>
            </div>
            <div>
              <label htmlFor="member-team" className="mb-1 block text-sm font-medium text-slate-700">Team</label>
              <select id="member-team" name="team" value={form.team} onChange={handleChange} className={inputClass}>
                <option value="">No team</option>
                {teams.map((team) => <option key={team._id} value={team._id}>{team.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Cancel</button>
            <button type="submit" disabled={createMember.isPending} className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
              {createMember.isPending ? "Adding..." : "Add member"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
