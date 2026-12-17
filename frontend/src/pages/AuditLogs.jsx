import { useState } from "react";
import { useAuditLogs } from "../hooks/useAuditLogs";
import useAuthStore from "../store/authStore";

const actionStyles = {
  CREATE: "bg-green-100 text-green-700",
  UPDATE: "bg-blue-100 text-blue-700",
  STAGE_CHANGE: "bg-purple-100 text-purple-700",
  ASSIGN: "bg-amber-100 text-amber-700",
  DELETE: "bg-red-100 text-red-700",
  ROLE_CHANGE: "bg-indigo-100 text-indigo-700",
  STATUS_CHANGE: "bg-slate-200 text-slate-700",
};

const formatValue = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return value.name || value.email || value._id || JSON.stringify(value);
  return String(value);
};

const formatTimestamp = (value) =>
  new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const FilterSelect = ({ label, value, onChange, children }) => (
  <label className="text-sm text-slate-600">
    <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">{label}</span>
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
    >
      {children}
    </select>
  </label>
);

export default function AuditLogs() {
  const user = useAuthStore((state) => state.user);
  const isManager = user?.role === "manager";
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const { data, isLoading, isError, error, isPlaceholderData } = useAuditLogs({
    page,
    limit: 20,
    entityType,
    action,
  });
  const logs = data?.logs || [];

  const updateFilter = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Audit Logs</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <p className="text-sm text-slate-500">Review changes made across your workspace.</p>
          {isManager && <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">Showing team lead activity</span>}
        </div>
      </div>

      <div className="grid gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        {!isManager && <FilterSelect label="Entity" value={entityType} onChange={updateFilter(setEntityType)}>
          <option value="">All entities</option>
          <option value="Lead">Lead</option>
          <option value="User">User</option>
          <option value="Team">Team</option>
        </FilterSelect>}
        <FilterSelect label="Action" value={action} onChange={updateFilter(setAction)}>
          <option value="">All actions</option>
          {Object.keys(actionStyles).map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
        </FilterSelect>
      </div>

      {isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {error.response?.data?.message || "Could not load audit logs. Please try again."}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">Actor</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Entity</th>
                  <th className="px-4 py-3 font-semibold">Changes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? Array.from({ length: 5 }, (_, index) => (
                  <tr key={index}>
                    {Array.from({ length: 5 }, (_, cell) => (
                      <td key={cell} className="px-4 py-4"><div className="h-4 w-28 animate-pulse rounded bg-slate-100" /></td>
                    ))}
                  </tr>
                )) : logs.map((log) => (
                  <tr key={log._id} className={isPlaceholderData ? "opacity-60" : ""}>
                    <td className="whitespace-nowrap px-4 py-4 text-slate-600">{formatTimestamp(log.createdAt)}</td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-slate-800">{log.performedBy?.name || "Unknown user"}</p>
                      <span className="mt-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs capitalize text-slate-600">
                        {log.performedBy?.role?.replaceAll("_", " ") || "unavailable"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${actionStyles[log.action] || "bg-slate-100 text-slate-700"}`}>
                        {log.action?.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-slate-700">{log.entityName || "Unnamed entity"}</p>
                      <p className="text-xs text-slate-400">{log.entityType}</p>
                    </td>
                    <td className="max-w-md px-4 py-4 text-slate-600">
                      {log.changes?.length ? (
                        <ul className="space-y-1">
                          {log.changes.map((change, index) => (
                            <li key={`${change.field}-${index}`} className="break-words">
                              <span className="font-medium text-slate-700">{change.field}:</span> {formatValue(change.oldValue)} <span className="text-slate-400">→</span> {formatValue(change.newValue)}
                            </li>
                          ))}
                        </ul>
                      ) : <span className="text-slate-400">No field details</span>}
                    </td>
                  </tr>
                ))}
                {!isLoading && logs.length === 0 && (
                  <tr><td colSpan="5" className="px-4 py-14 text-center">
                    <p className="font-medium text-slate-700">No audit activity found</p>
                    <p className="mt-1 text-sm text-slate-500">Try changing the filters or check back later.</p>
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
            <p className="text-sm text-slate-500">{data?.total ?? 0} events · Page {data?.page ?? page} of {Math.max(1, data?.totalPages ?? 1)}</p>
            <div className="flex gap-2">
              <button disabled={page <= 1 || isPlaceholderData} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
              <button disabled={isPlaceholderData || page >= (data?.totalPages || 1)} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Next</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
