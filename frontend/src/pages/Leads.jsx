import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import useAuthStore from "../store/authStore";
import { SOURCES, STAGES, useBulkLeadAction, useDeleteLead, useExportLeads, useLeads } from "../hooks/useLeads";
import LeadForm from "../components/LeadForm";
import { useAssignLead, useUsers } from "../hooks/useTeam";
import ImportLeadsModal from "../components/ImportLeadsModal";

const stageColors = {
  Prospect: "bg-slate-100 text-slate-700",
  Qualification: "bg-blue-100 text-blue-700",
  Proposal: "bg-purple-100 text-purple-700",
  Negotiation: "bg-amber-100 text-amber-700",
  "Closed Won": "bg-green-100 text-green-700",
  "Closed Lost": "bg-red-100 text-red-700",
};

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(
    value || 0
  );

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";

export default function Leads() {
  const user = useAuthStore((state) => state.user);
  const canDelete = user?.role === "admin" || user?.role === "manager";

  const canAssign = canDelete; // admin aur manager
const { data: users = [] } = useUsers({ enabled: canAssign });
const assignLead = useAssignLead();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("");
  const [source, setSource] = useState("");

  // Form modal: undefined = band, null = naya lead, object = edit
  const [formLead, setFormLead] = useState(undefined);
  const [showImport, setShowImport] = useState(false);
  const [exportNotice, setExportNotice] = useState("");
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [bulkStage, setBulkStage] = useState("");
  const [bulkFollowUpDate, setBulkFollowUpDate] = useState("");
  const [bulkAssignee, setBulkAssignee] = useState("");
  const [bulkNotice, setBulkNotice] = useState("");

  // Typing rukne ke 400ms baad hi search chalao
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: leads = [], isLoading, isError, error } = useLeads({ search, stage, source });
  const deleteLead = useDeleteLead();
  const exportLeads = useExportLeads();
  const bulkAction = useBulkLeadAction();
  const allVisibleSelected = leads.length > 0 && leads.every((lead) => selectedLeadIds.includes(lead._id));

  const toggleLeadSelection = (leadId) => {
    setSelectedLeadIds((current) => current.includes(leadId)
      ? current.filter((id) => id !== leadId)
      : [...current, leadId]);
  };

  const toggleVisibleSelection = () => {
    setSelectedLeadIds((current) => allVisibleSelected
      ? current.filter((id) => !leads.some((lead) => lead._id === id))
      : [...new Set([...current, ...leads.map((lead) => lead._id)])]);
  };

  const runBulkAction = (action, value) => {
    setBulkNotice("");
    bulkAction.mutate({ leadIds: selectedLeadIds, action, value }, {
      onSuccess: () => {
        setSelectedLeadIds([]);
        setBulkStage("");
        setBulkFollowUpDate("");
        setBulkAssignee("");
      },
      onError: (err) => setBulkNotice(err.response?.data?.message || "Could not update selected leads"),
    });
  };

  const handleExport = async () => {
    setExportNotice("");
    try {
      await exportLeads.mutateAsync({ search, stage, source });
    } catch {
      setExportNotice("Could not export leads. Please try again.");
    }
  };

  const handleDelete = (lead) => {
    if (window.confirm(`Delete lead "${lead.name}"? This cannot be undone.`)) {
      deleteLead.mutate(lead._id);
    }
  };

  const selectClass =
    "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500";

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Leads</h1>
          <p className="text-sm text-slate-500">{leads.length} lead(s)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExport}
            disabled={exportLeads.isPending}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
          >
            {exportLeads.isPending ? "Exporting..." : "Export CSV"}
          </button>
          <button
            onClick={() => setShowImport(true)}
            className="rounded-lg border border-indigo-200 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
          >
            Import CSV
          </button>
          <button
            onClick={() => setFormLead(null)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            + Add Lead
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className="fixed right-4 top-20 z-40 flex max-w-sm items-start gap-3 rounded-lg border border-red-200 bg-white px-4 py-3 text-sm text-red-700 shadow-lg" role="alert">
          <span className="flex-1">{exportNotice}</span>
          <button onClick={() => setExportNotice("")} className="font-semibold text-red-500 hover:text-red-700" aria-label="Dismiss notification">×</button>
        </div>
      )}

      {bulkNotice && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{bulkNotice}</div>}

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search name, company, email, phone..."
          className="min-w-64 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
        />
        <select value={stage} onChange={(e) => setStage(e.target.value)} className={selectClass}>
          <option value="">All stages</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select value={source} onChange={(e) => setSource(e.target.value)} className={selectClass}>
          <option value="">All sources</option>
          {SOURCES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {selectedLeadIds.length > 0 && (
        <div className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-6xl flex-wrap items-center gap-3 rounded-xl border border-indigo-100 bg-white p-4 shadow-xl md:sticky md:bottom-4 md:mb-4">
          <span className="mr-auto whitespace-nowrap text-sm font-semibold text-slate-800">{selectedLeadIds.length} selected</span>
          <div className="flex flex-wrap items-center gap-2">
            <select value={bulkStage} onChange={(event) => setBulkStage(event.target.value)} className={selectClass} aria-label="Choose stage">
              <option value="">Change Stage</option>
              {STAGES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <button disabled={!bulkStage || bulkAction.isPending} onClick={() => runBulkAction("stage", bulkStage)} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">Apply</button>
            <input type="date" value={bulkFollowUpDate} onChange={(event) => setBulkFollowUpDate(event.target.value)} className={selectClass} aria-label="Follow-up date" />
            <button disabled={!bulkFollowUpDate || bulkAction.isPending} onClick={() => runBulkAction("followUpDate", bulkFollowUpDate)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Set Follow-Up</button>
            {canAssign && <>
              <select value={bulkAssignee} onChange={(event) => setBulkAssignee(event.target.value)} className={selectClass} aria-label="Assign selected leads">
                <option value="">Assign To</option>
                {users.filter((u) => u.isActive).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
              </select>
              <button disabled={!bulkAssignee || bulkAction.isPending} onClick={() => runBulkAction("assign", bulkAssignee)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Assign</button>
            </>}
          </div>
          <button onClick={() => { setSelectedLeadIds([]); setBulkNotice(""); }} className="rounded-lg px-2 py-1 text-sm font-medium text-slate-500 hover:bg-slate-100">Clear</button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        {isLoading ? (
          <p className="p-8 text-center text-slate-500">Loading leads...</p>
        ) : isError ? (
          <p className="p-8 text-center text-red-600">
            {error.response?.data?.message || "Could not load leads"}
          </p>
        ) : leads.length === 0 ? (
          <p className="p-8 text-center text-slate-500">
            No leads found. Click &quot;Add Lead&quot; to create your first one.
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input type="checkbox" checked={allVisibleSelected} onChange={toggleVisibleSelection} aria-label="Select all visible leads" className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                </th>
                <th className="px-4 py-3">Lead</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Deal value</th>
                <th className="px-4 py-3">Assigned to</th>
                <th className="px-4 py-3">Follow-up</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leads.map((lead) => (
                <tr key={lead._id} className={`hover:bg-slate-50 ${selectedLeadIds.includes(lead._id) ? "bg-indigo-50/50" : ""}`}>
                  <td className="px-4 py-3">
                    <input type="checkbox" checked={selectedLeadIds.includes(lead._id)} onChange={() => toggleLeadSelection(lead._id)} aria-label={`Select ${lead.name}`} className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                  </td>
                  <td className="px-4 py-3">
<Link to={`/leads/${lead._id}`} className="font-semibold text-indigo-600 hover:underline">
  {lead.name}
</Link>                    <p className="text-xs text-slate-500">{lead.company || "-"}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <p>{lead.email || "-"}</p>
                    <p className="text-xs text-slate-500">{lead.phone || ""}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{lead.source}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        stageColors[lead.stage] || "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {lead.stage}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-700">{formatCurrency(lead.dealValue)}</td>
                  <td className="px-4 py-3 text-slate-600">
  {canAssign ? (
    <select
      value={lead.assignedTo?._id || ""}
      onChange={(e) =>
        e.target.value &&
        assignLead.mutate(
          { id: lead._id, assignedTo: e.target.value },
          { onError: (err) => alert(err.response?.data?.message || "Could not assign lead") }
        )
      }
      className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-indigo-500"
    >
      <option value="" disabled>
        Unassigned
      </option>
      {users
        .filter((u) => u.isActive || u._id === lead.assignedTo?._id)
        .map((u) => (
          <option key={u._id} value={u._id}>
            {u.name}
          </option>
        ))}
    </select>
  ) : (
    lead.assignedTo?.name || "Unassigned"
  )}
</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(lead.followUpDate)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setFormLead(lead)}
                      className="mr-3 text-sm font-medium text-indigo-600 hover:underline"
                    >
                      Edit
                    </button>
                    {canDelete && (
                      <button
                        onClick={() => handleDelete(lead)}
                        className="text-sm font-medium text-red-600 hover:underline"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {formLead !== undefined && <LeadForm lead={formLead} onClose={() => setFormLead(undefined)} />}
      {showImport && <ImportLeadsModal onClose={() => setShowImport(false)} />}
    </div>
  );
}
