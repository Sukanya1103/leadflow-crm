export default function StatCard({ label, value, sub, icon, accent = "bg-indigo-100 text-indigo-600" }) {
  return (
    <div className="group relative flex items-start justify-between overflow-hidden rounded-xl bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg">
      <div aria-hidden="true" className="absolute inset-x-5 top-0 h-1 rounded-b-full bg-gradient-to-r from-blue-400 via-indigo-400 to-violet-400 opacity-70 transition group-hover:opacity-100" />
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="mt-1 truncate text-2xl font-bold text-slate-800">{value}</p>
        {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
      </div>
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl ${accent}`}>
        {icon}
      </div>
    </div>
  );
}
