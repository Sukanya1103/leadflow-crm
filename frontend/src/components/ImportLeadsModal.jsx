import { useRef, useState } from "react";
import { useImportLeads } from "../hooks/useLeads";

const MAX_FILE_SIZE = 2 * 1024 * 1024;

const formatFileSize = (size) => (size < 1024 * 1024 ? `${(size / 1024).toFixed(1)} KB` : `${(size / (1024 * 1024)).toFixed(2)} MB`);

const downloadTemplate = () => {
  const csv = [
    "Name,Email,Phone,Company,Stage,Source,Value,Notes",
    'Jordan Lee,jordan@example.com,+1 555 0100,Acme Inc,Qualification,Referral,25000,"Asked for pricing, follow up Friday"',
    'Priya Shah,priya@example.com,+1 555 0125,Northwind,Prospect,Website,12000,"Interested in the team plan"',
  ].join("\r\n") + "\r\n";
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "leads-import-template.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export default function ImportLeadsModal({ onClose }) {
  const inputRef = useRef(null);
  const importLeads = useImportLeads();
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [dragging, setDragging] = useState(false);

  const setSelectedFile = (candidate) => {
    setError("");
    setResult(null);
    if (!candidate) {
      setFile(null);
      return;
    }
    if (!candidate.name.toLowerCase().endsWith(".csv")) {
      setFile(null);
      setError("Choose a .csv file to continue.");
      return;
    }
    if (candidate.size > MAX_FILE_SIZE) {
      setFile(null);
      setError("The file is too large. Choose a CSV file that is 2 MB or smaller.");
      return;
    }
    setFile(candidate);
  };

  const handleImport = async (event) => {
    event.preventDefault();
    if (!file || importLeads.isPending) return;
    setError("");
    try {
      setResult(await importLeads.mutateAsync(file));
    } catch (err) {
      setError(err.response?.data?.message || "Could not import this CSV file. Check its format and try again.");
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    setSelectedFile(event.dataTransfer.files?.[0]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="import-leads-title" className="my-6 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 id="import-leads-title" className="text-xl font-bold text-slate-800">Import leads from CSV</h2>
            <p className="mt-1 text-sm text-slate-500">Upload a CSV with lead names and email addresses. Files may be up to 2 MB.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-2xl text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close import dialog">×</button>
        </div>

        <button type="button" onClick={downloadTemplate} className="mb-4 inline-flex items-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50">
          Download Sample CSV Template
        </button>

        <form onSubmit={handleImport} className="space-y-4">
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(event) => setSelectedFile(event.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`flex min-h-36 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${dragging ? "border-indigo-500 bg-indigo-50" : "border-slate-300 bg-slate-50 hover:border-indigo-400 hover:bg-indigo-50/50"}`}
          >
            <span className="text-sm font-semibold text-slate-700">{file ? file.name : "Choose a CSV file or drop it here"}</span>
            <span className="mt-1 text-xs text-slate-500">{file ? `${formatFileSize(file.size)} · .csv` : "CSV format · maximum size 2 MB"}</span>
          </button>

          {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Close</button>
            <button type="submit" disabled={!file || importLeads.isPending} className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
              {importLeads.isPending ? "Importing..." : "Import CSV"}
            </button>
          </div>
        </form>

        {result && (
          <section className="mt-6 border-t border-slate-100 pt-5" aria-live="polite">
            <h3 className="font-semibold text-slate-800">Import results</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-700">Imported: {result.importedCount}</span>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">Skipped: {result.skippedCount}</span>
            </div>
            {result.errors?.length ? (
              <div className="mt-4 max-h-56 overflow-y-auto rounded-lg border border-slate-200">
                <ul className="divide-y divide-slate-100">
                  {result.errors.map((item, index) => (
                    <li key={`${item.row}-${item.email}-${index}`} className="px-4 py-3 text-sm">
                      <p className="font-medium text-slate-800">Row {item.row}{item.email ? ` · ${item.email}` : ""}</p>
                      <p className="mt-0.5 text-slate-600">{item.reason}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">All rows were imported successfully.</p>
            )}
          </section>
        )}
      </section>
    </div>
  );
}
