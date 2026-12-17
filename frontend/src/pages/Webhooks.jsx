import { useState } from "react";
import { useCreateWebhookKey, useDeleteWebhookKey, useUpdateWebhookKey, useWebhookKeys } from "../hooks/useWebhooks";
import { useUsers } from "../hooks/useTeam";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/$/, "");

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Never";

function CreateKeyModal({ users, onClose, onCreated }) {
  const createKey = useCreateWebhookKey();
  const [name, setName] = useState("");
  const [sourceTag, setSourceTag] = useState("Webhook");
  const [defaultAssignee, setDefaultAssignee] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const created = await createKey.mutateAsync({
        name: name.trim(),
        sourceTag: sourceTag.trim() || "Webhook",
        defaultAssignee: defaultAssignee || null,
      });
      onCreated(created);
    } catch (err) {
      setError(err.response?.data?.message || "Could not create the webhook key.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="new-webhook-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 id="new-webhook-title" className="text-xl font-bold text-slate-800">Create webhook key</h2>
            <p className="mt-1 text-sm text-slate-500">Use a separate key for each form or integration.</p>
          </div>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close dialog">×</button>
        </div>

        {error && <div className="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="webhook-name" className="mb-1 block text-sm font-medium text-slate-700">Name *</label>
            <input id="webhook-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} placeholder="Website Contact Form" className={inputClass} />
          </div>
          <div>
            <label htmlFor="webhook-source" className="mb-1 block text-sm font-medium text-slate-700">Lead source tag</label>
            <input id="webhook-source" value={sourceTag} onChange={(event) => setSourceTag(event.target.value)} placeholder="Webhook" className={inputClass} />
          </div>
          <div>
            <label htmlFor="webhook-assignee" className="mb-1 block text-sm font-medium text-slate-700">Default assignee</label>
            <select id="webhook-assignee" value={defaultAssignee} onChange={(event) => setDefaultAssignee(event.target.value)} className={inputClass}>
              <option value="">Unassigned</option>
              {users.filter((user) => user.isActive).map((user) => (
                <option key={user._id} value={user._id}>{user.name} ({user.email})</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Cancel</button>
            <button type="submit" disabled={createKey.isPending} className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
              {createKey.isPending ? "Creating..." : "Create key"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function OneTimeKeyBanner({ apiKey, onDismiss }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(apiKey);
      setCopied(true);
      setCopyError("");
    } catch {
      setCopied(false);
      setCopyError("Clipboard access was unavailable. Select and copy the key manually.");
    }
  };

  return (
    <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 sm:p-5" role="alert">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-amber-950">Copy your new API key now</h2>
          <p className="mt-1 text-sm text-amber-900">This key is shown only once and will never be displayed again. Store it somewhere secure.</p>
        </div>
        <button onClick={onDismiss} className="rounded px-2 py-1 text-sm font-medium text-amber-900 hover:bg-amber-100" aria-label="Dismiss API key">Dismiss</button>
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <code className="min-w-0 flex-1 break-all rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-sm text-slate-800">{apiKey}</code>
        <button onClick={copyKey} className="shrink-0 rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800">{copied ? "Copied" : "Copy to clipboard"}</button>
      </div>
      {copyError && <p className="mt-2 text-sm text-red-700">{copyError}</p>}
    </section>
  );
}

export default function Webhooks() {
  const { data: keys = [], isLoading, isError, error } = useWebhookKeys();
  const { data: users = [], isLoading: usersLoading, isError: usersError } = useUsers();
  const updateKey = useUpdateWebhookKey();
  const deleteKey = useDeleteWebhookKey();
  const [showCreate, setShowCreate] = useState(false);
  const [oneTimeKey, setOneTimeKey] = useState(null);
  const [message, setMessage] = useState("");
  const curlExample = [
    `curl -X POST "${API_BASE_URL}/webhooks/leads"`,
    `  -H "Content-Type: application/json"`,
    `  -H "x-api-key: YOUR_WEBHOOK_API_KEY"`,
    `  -d '{"name":"Jordan Lee","email":"jordan@example.com","phone":"+1 555 0100","company":"Acme Inc","value":25000}'`,
  ].join(" \\\n");

  const handleToggle = (key) => {
    setMessage("");
    updateKey.mutate(
      { id: key._id, isActive: !key.isActive },
      { onError: (err) => setMessage(err.response?.data?.message || "Could not update the webhook key.") }
    );
  };

  const handleDelete = (key) => {
    if (!window.confirm(`Delete the webhook key "${key.name}"? Integrations using it will stop working.`)) return;
    setMessage("");
    deleteKey.mutate(key._id, {
      onError: (err) => setMessage(err.response?.data?.message || "Could not delete the webhook key."),
    });
  };

  const copyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curlExample);
      setMessage("Example copied to clipboard.");
    } catch {
      setMessage("Clipboard access was unavailable. Select and copy the example manually.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Webhooks</h1>
          <p className="mt-1 text-sm text-slate-500">Capture leads automatically from forms and external tools.</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">+ Create key</button>
      </div>

      {oneTimeKey && <OneTimeKeyBanner apiKey={oneTimeKey} onDismiss={() => setOneTimeKey(null)} />}
      {message && <div className="rounded-lg bg-indigo-50 px-4 py-3 text-sm text-indigo-800" role="status">{message}</div>}

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Configured keys</h2>
          <p className="text-sm text-slate-500">Disable a key to block new submissions without deleting its history.</p>
        </div>

        {isError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error.response?.data?.message || "Could not load webhook keys."}</div>
        ) : isLoading ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {[1, 2].map((item) => <div key={item} className="h-48 animate-pulse rounded-xl bg-white shadow-sm" />)}
          </div>
        ) : keys.length === 0 ? (
          <div className="rounded-xl bg-white p-8 text-center shadow-sm">
            <p className="font-medium text-slate-700">No webhook keys yet</p>
            <p className="mt-1 text-sm text-slate-500">Create a key to start receiving leads from an external form.</p>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {keys.map((key) => (
              <article key={key._id} className={`rounded-xl bg-white p-5 shadow-sm ${key.isActive ? "" : "opacity-75"}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold text-slate-800">{key.name}</h3>
                    <code className="mt-1 block break-all font-mono text-xs text-slate-500">{key.keyPrefix}••••••••</code>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${key.isActive ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>
                    {key.isActive ? "Active" : "Inactive"}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <div><p className="text-xs uppercase tracking-wide text-slate-400">Source tag</p><span className="mt-1 inline-flex rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">{key.sourceTag}</span></div>
                  <div><p className="text-xs uppercase tracking-wide text-slate-400">Default assignee</p><p className="mt-1 font-medium text-slate-700">{key.defaultAssignee?.name || "Unassigned"}</p></div>
                  <div><p className="text-xs uppercase tracking-wide text-slate-400">Leads captured</p><p className="mt-1 font-semibold text-slate-800">{key.leadsCaptured ?? 0}</p></div>
                  <div><p className="text-xs uppercase tracking-wide text-slate-400">Last used</p><p className="mt-1 text-slate-700">{formatDate(key.lastUsedAt)}</p></div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                    <input type="checkbox" checked={Boolean(key.isActive)} onChange={() => handleToggle(key)} disabled={updateKey.isPending} className="peer sr-only" aria-label={`${key.isActive ? "Deactivate" : "Activate"} ${key.name}`} />
                    <span className={`relative h-5 w-9 rounded-full transition ${key.isActive ? "bg-indigo-600" : "bg-slate-300"} after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition after:content-[''] ${key.isActive ? "after:translate-x-4" : ""}`} />
                    {key.isActive ? "Enabled" : "Disabled"}
                  </label>
                  <button onClick={() => handleDelete(key)} disabled={deleteKey.isPending} className="rounded-lg px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">Delete</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">Developer quick start</h2>
            <p className="mt-1 text-sm text-slate-500">Send a JSON request from your form backend to create a lead.</p>
          </div>
          <button onClick={copyCurl} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Copy example</button>
        </div>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs leading-6 text-slate-100"><code>{curlExample}</code></pre>
        <p className="mt-3 text-xs text-slate-500">Keep API keys on your server. Do not expose them in browser-side code.</p>
      </section>

      {usersError && <p className="text-sm text-amber-700">Could not load users for assignee selection.</p>}
      {usersLoading && <span className="sr-only">Loading assignee options...</span>}
      {showCreate && <CreateKeyModal users={users} onClose={() => setShowCreate(false)} onCreated={(created) => { setShowCreate(false); setOneTimeKey(created.apiKey); setMessage(""); }} />}
    </div>
  );
}
