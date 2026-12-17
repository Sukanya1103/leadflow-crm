import { Link } from "react-router-dom";
import { BriefcaseBusiness, CircleDollarSign, Target, Users } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import useAuthStore from "../store/authStore";
import { useDashboardStats } from "../hooks/useDashboard";
import StatCard from "../components/StatCard";

const STAGE_COLORS = {
  Prospect: "#93a9cf",
  Qualification: "#5f83cf",
  Proposal: "#9275c9",
  Negotiation: "#d49d5b",
  "Closed Won": "#4f9a9a",
  "Closed Lost": "#c87983",
};

const chartTooltipStyle = {
  border: "1px solid rgba(87, 119, 163, 0.2)",
  borderRadius: 12,
  background: "rgba(255, 255, 255, 0.96)",
  boxShadow: "0 12px 30px rgba(48, 76, 121, 0.14)",
  color: "#243650",
};

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(
    value || 0
  );

const formatCompact = (value) =>
  new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value || 0);

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const ChartCard = ({ title, children }) => (
  <div className="rounded-xl bg-white p-5 shadow-sm">
    <h2 className="mb-4 text-base font-bold text-slate-800">{title}</h2>
    <div className="h-72">{children}</div>
  </div>
);

export default function Dashboard() {
  const user = useAuthStore((state) => state.user);
  const { data, isLoading, isError, error } = useDashboardStats();

  if (isLoading) return <p className="text-slate-500">Loading dashboard...</p>;
  if (isError) {
    return <p className="text-red-600">{error.response?.data?.message || "Could not load dashboard"}</p>;
  }

  const { summary, funnel, sources, monthlySales, upcomingFollowUps } = data;
  const isRep = user?.role === "sales_rep";

  return (
    <div className="space-y-6">
      <div className="relative isolate overflow-hidden rounded-2xl border border-white/70 bg-white p-6 shadow-lg shadow-blue-900/5 sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 z-0 h-64 w-64 rounded-full bg-blue-200/40 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-1/3 z-0 h-56 w-56 rounded-full bg-violet-200/40 blur-3xl" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">Sales overview</p>
            <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl">Welcome back, {user?.name?.split(" ")[0]}</h1>
            <p className="mt-1 text-sm text-slate-500">{isRep ? "Here’s your personal pipeline at a glance." : "Here’s what’s happening across your workspace."}</p>
          </div>
          <Link to="/leads" className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-900/10 transition hover:-translate-y-0.5 hover:bg-indigo-700">
            View leads <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>

      {summary.overdueFollowUps > 0 && (
        <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          ⚠️ You have {summary.overdueFollowUps} overdue follow-up(s).{" "}
          <Link to="/leads" className="font-semibold underline">
            View leads
          </Link>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total leads"
          value={summary.totalLeads}
          sub={`${summary.activeLeads} active`}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Pipeline value"
          value={formatCurrency(summary.activePipelineValue)}
          sub="Open deals only"
          icon={<BriefcaseBusiness className="h-5 w-5" />}
          accent="bg-blue-100 text-blue-600"
        />
        <StatCard
          label="Revenue this month"
          value={formatCurrency(summary.thisMonthRevenue)}
          sub={`${formatCurrency(summary.wonRevenue)} total won`}
          icon={<CircleDollarSign className="h-5 w-5" />}
          accent="bg-green-100 text-green-600"
        />
        <StatCard
          label="Conversion rate"
          value={`${summary.conversionRate}%`}
          sub={`${summary.wonDeals} won · ${summary.lostDeals} lost`}
          icon={<Target className="h-5 w-5" />}
          accent="bg-amber-100 text-amber-600"
        />
      </div>

      {isRep && (
        <section aria-label="Your performance" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">My Open Pipeline</p>
            <p className="mt-2 text-2xl font-bold text-slate-800">{formatCurrency(summary.myPipelineValue)}</p>
            <p className="mt-1 text-xs text-slate-500">Across your open deals</p>
          </div>
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">My Win Rate</p>
            <p className="mt-2 text-2xl font-bold text-slate-800">{summary.myWinRate ?? 0}%</p>
            <p className="mt-1 text-xs text-slate-500">Closed won deals / all closed deals</p>
          </div>
          <div className={`rounded-xl p-5 shadow-sm ${summary.staleLeadsCount > 0 ? "bg-amber-50 ring-1 ring-amber-200" : "bg-white"}`}>
            <p className={`text-sm font-medium ${summary.staleLeadsCount > 0 ? "text-amber-800" : "text-slate-500"}`}>Stale Leads (7d+)</p>
            <p className={`mt-2 text-2xl font-bold ${summary.staleLeadsCount > 0 ? "text-amber-900" : "text-slate-800"}`}>{summary.staleLeadsCount ?? 0}</p>
            <Link to="/leads" className={`mt-1 inline-block text-xs font-semibold hover:underline ${summary.staleLeadsCount > 0 ? "text-amber-800" : "text-indigo-600"}`}>
              Follow up on leads
            </Link>
          </div>
        </section>
      )}

      {summary.totalLeads === 0 && (
        <div className="rounded-xl bg-white p-8 text-center shadow-sm">
          <p className="text-slate-600">No data yet. Add your first lead to see the charts.</p>
          <Link
            to="/leads"
            className="mt-3 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Go to Leads
          </Link>
        </div>
      )}

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Lead mix by stage">
          {summary.totalLeads === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">Add leads to see your pipeline mix.</div>
          ) : (
            <div className="relative h-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={funnel.filter((entry) => entry.count > 0)} dataKey="count" nameKey="stage" innerRadius={66} outerRadius={96} paddingAngle={3} stroke="rgba(255,255,255,.9)" strokeWidth={3}>
                    {funnel.filter((entry) => entry.count > 0).map((entry) => <Cell key={entry.stage} fill={STAGE_COLORS[entry.stage]} />)}
                  </Pie>
                  <Tooltip contentStyle={chartTooltipStyle} formatter={(value, name) => [`${value} lead(s)`, name]} />
                  <Legend verticalAlign="bottom" height={34} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: "#536a88" }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-x-0 top-[39%] -translate-y-1/2 text-center">
                <p className="text-3xl font-bold tracking-tight text-slate-800">{summary.totalLeads}</p>
                <p className="text-xs font-medium text-slate-500">total leads</p>
              </div>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Sales pipeline (leads per stage)">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnel} layout="vertical" margin={{ left: 10, right: 20 }}>
              <CartesianGrid stroke="#dce5f0" strokeDasharray="4 5" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fill: "#647a97", fontSize: 12 }} axisLine={{ stroke: "#d5e0ed" }} tickLine={false} />
              <YAxis type="category" dataKey="stage" width={95} tick={{ fill: "#647a97", fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={chartTooltipStyle}
                formatter={(value, _name, item) => [
                  `${value} lead(s) · ${formatCurrency(item.payload.value)}`,
                  "Stage",
                ]}
              />
              <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                {funnel.map((entry) => (
                  <Cell key={entry.stage} fill={STAGE_COLORS[entry.stage]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Monthly sales (Closed Won revenue)">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlySales} margin={{ left: 0, right: 20 }}>
              <CartesianGrid stroke="#dce5f0" strokeDasharray="4 5" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: "#647a97", fontSize: 12 }} axisLine={{ stroke: "#d5e0ed" }} tickLine={false} />
              <YAxis tickFormatter={(v) => `₹${formatCompact(v)}`} width={70} tick={{ fill: "#647a97", fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={chartTooltipStyle} formatter={(value, name) => [formatCurrency(value), name]} />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke="#5b7fca"
                fill="#8ea8df"
                fillOpacity={0.28}
                strokeWidth={3}
                dot={{ r: 3, fill: "#5b7fca", strokeWidth: 0 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Lead sources">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sources} margin={{ right: 20 }}>
              <CartesianGrid stroke="#dce5f0" strokeDasharray="4 5" vertical={false} />
              <XAxis dataKey="source" interval={0} tick={{ fill: "#647a97", fontSize: 11 }} axisLine={{ stroke: "#d5e0ed" }} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: "#647a97", fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => [`${value} lead(s)`, "Leads"]} />
              <Bar dataKey="count" fill="#829bd4" radius={[8, 8, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Upcoming follow-ups */}
        <div className="rounded-xl bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-slate-800">Upcoming follow-ups</h2>

          {upcomingFollowUps.length === 0 ? (
            <p className="text-sm text-slate-500">No upcoming follow-ups. Set a follow-up date on a lead.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingFollowUps.map((lead) => (
                <li key={lead._id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link
                      to={`/leads/${lead._id}`}
                      className="block truncate text-sm font-semibold text-indigo-600 hover:underline"
                    >
                      {lead.name}
                    </Link>
                    <p className="truncate text-xs text-slate-500">
                      {lead.company || "No company"} · {lead.stage}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                    📅 {formatDate(lead.followUpDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
