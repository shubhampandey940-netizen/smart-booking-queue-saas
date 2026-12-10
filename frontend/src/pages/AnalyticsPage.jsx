import React, { useEffect, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarCheck,
  Download,
  IndianRupee,
  Share2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api, formatINR, getLocalTodayISO } from '../api';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [chartMode, setChartMode] = useState('both');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getAnalytics(getLocalTodayISO())
      .then(setData)
      .catch((err) => setError(err.message || 'Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  const handleExport = async () => {
    setExporting(true);
    try {
      await api.downloadDailyReport(getLocalTodayISO());
    } catch (err) {
      setError(err.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="animate-pulse space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-32 rounded-3xl bg-slate-200" />
            ))}
          </div>
          <div className="h-80 rounded-3xl bg-slate-200" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Analytics &amp; Revenue Dashboard
          </h1>
          <p className="text-xs text-slate-500">
            Live today metrics, 14-day revenue trends, and multi-channel booking split
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Exporting CSV...' : 'Export Daily Report (CSV/Excel)'}
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Today&apos;s Total Bookings
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <CalendarCheck className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-black text-slate-900">
            {data?.today_total_bookings ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            14-Day Total: <strong className="text-slate-700">{data?.total_14_days_bookings ?? 0}</strong> visits
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Completed vs Waiting
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-black text-slate-900">
            {data?.today_completed ?? 0}{' '}
            <span className="text-lg font-bold text-slate-400">/</span>{' '}
            <span className="text-amber-600">{data?.today_waiting ?? 0}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            In-Progress: <strong>{data?.today_in_progress ?? 0}</strong> · No-Show:{' '}
            <strong>{data?.today_no_show ?? 0}</strong>
          </p>
        </div>

        <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700">
              Today&apos;s Revenue (₹)
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <IndianRupee className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-black text-emerald-950">
            {formatINR(data?.today_revenue ?? 0)}
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            Projected today: <strong>{formatINR(data?.today_projected_revenue ?? 0)}</strong>
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              14-Day Realized Revenue
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-black text-slate-900">
            {formatINR(data?.total_14_days_revenue ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across all active booking channels
          </p>
        </div>
      </div>

      {/* Main Chart + Channel Split */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* 14-Day Trend Chart */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Last 14 Days Daily Bookings &amp; Revenue (₹)
              </h2>
              <p className="text-xs text-slate-500">
                Hover over any day to inspect realized revenue and visit volume
              </p>
            </div>
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              {[
                { id: 'both', label: 'Combined' },
                { id: 'revenue', label: 'Revenue' },
                { id: 'bookings', label: 'Bookings' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChartMode(m.id)}
                  className={`rounded-lg px-3 py-1 transition ${
                    chartMode === m.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={data?.daily_trend || []}
                margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                {(chartMode === 'both' || chartMode === 'revenue') && (
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v}`}
                  />
                )}
                {(chartMode === 'both' || chartMode === 'bookings') && (
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                )}
                <Tooltip
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) =>
                    name.includes('Revenue') ? [formatINR(value), name] : [value, name]
                  }
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {(chartMode === 'both' || chartMode === 'revenue') && (
                  <Bar
                    yAxisId="left"
                    dataKey="revenue"
                    name="Revenue (₹)"
                    fill="#4f46e5"
                    radius={[6, 6, 0, 0]}
                    barSize={24}
                  />
                )}
                {(chartMode === 'both' || chartMode === 'bookings') && (
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="total_bookings"
                    name="Total Bookings"
                    stroke="#10b981"
                    strokeWidth={3}
                    dot={{ r: 3.5, fill: '#10b981' }}
                    activeDot={{ r: 5 }}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Channel Split Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Share2 className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">
              Booking Channel Split
            </h2>
          </div>
          <p className="mb-5 text-xs text-slate-500">
            Today&apos;s bookings grouped by acquisition channel
          </p>

          <div className="space-y-4">
            {(data?.channel_split || []).map((ch) => (
              <div key={ch.source} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    {ch.source === 'AI_Call' ? 'AI Voice Call' : ch.source}
                  </span>
                  <span className="font-semibold text-slate-600">
                    {ch.count} ({ch.percentage}%) · {formatINR(ch.revenue)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${Math.min(100, Math.max(4, ch.percentage))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <p className="text-xs font-bold text-slate-800">Top Services (14 Days)</p>
            <div className="mt-3 space-y-2.5">
              {(data?.service_breakdown || []).slice(0, 4).map((svc) => (
                <div
                  key={svc.service_name}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="truncate text-slate-600">{svc.service_name}</span>
                  <span className="shrink-0 font-bold text-slate-900">
                    {formatINR(svc.revenue)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
