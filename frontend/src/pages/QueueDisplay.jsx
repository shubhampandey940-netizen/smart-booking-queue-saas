import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  Clock,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { api, getBrandColor } from '../api';
import { StatusBadge } from '../components/StatusBadge';

export default function QueueDisplay() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lookupQuery, setLookupQuery] = useState(initialToken);
  const [lookupResults, setLookupResults] = useState(null);
  const [lookupError, setLookupError] = useState('');
  const [searching, setSearching] = useState(false);

  const fetchBoard = useCallback(async () => {
    try {
      const data = await api.getLiveQueue();
      setBoard(data);
    } catch {
      // silent refresh retry
    } finally {
      setLoading(false);
    }
  }, []);

  const runLookup = useCallback(async (q) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setLookupResults(null);
      setLookupError('');
      return;
    }
    setSearching(true);
    setLookupError('');
    try {
      const results = await api.lookupQueue(trimmed);
      setLookupResults(results);
    } catch (err) {
      setLookupResults(null);
      setLookupError(err.message || 'No matching token or phone found today.');
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    fetchBoard();
    const id = setInterval(() => {
      fetchBoard();
      if (lookupQuery.trim()) {
        api
          .lookupQueue(lookupQuery.trim())
          .then(setLookupResults)
          .catch(() => {});
      }
    }, 5000);
    return () => clearInterval(id);
  }, [fetchBoard, lookupQuery]);

  useEffect(() => {
    if (initialToken) {
      runLookup(initialToken);
    }
  }, [initialToken, runLookup]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    runLookup(lookupQuery);
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-slate-950 px-4 py-10 text-white">
        <div className="mx-auto max-w-6xl animate-pulse space-y-6">
          <div className="h-64 rounded-3xl bg-slate-800" />
          <div className="h-44 rounded-3xl bg-slate-800" />
        </div>
      </div>
    );
  }

  const business = board?.business;
  const brandColor = getBrandColor(business);
  const nowServing = board?.now_serving;
  const upNext = board?.up_next || [];

  return (
    <div className="min-h-[calc(100vh-64px)] bg-slate-950 px-4 py-6 text-white sm:px-6 lg:py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top TV Header Bar */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-800 bg-slate-900/90 p-5 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-400 ring-1 ring-emerald-500/30">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                LIVE QUEUE BOARD
              </span>
              {business?.business_type_label && (
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white/90"
                  style={{ backgroundColor: brandColor }}
                >
                  {business.business_type_label}
                </span>
              )}
              <span className="text-xs text-slate-400">Auto-refreshes every 5s</span>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {business?.business_name || 'Live Queue Board'}
            </h1>
            <p className="text-xs text-slate-400">
              {business?.address} · {business?.timings_display}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-center">
              <p className="text-[11px] font-medium text-slate-400">Waiting</p>
              <p className="text-xl font-black text-amber-400">{board?.waiting_count ?? 0}</p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-center">
              <p className="text-[11px] font-medium text-slate-400">Est. Next Wait</p>
              <p className="text-xl font-black text-indigo-400">
                {board?.estimated_avg_wait_minutes ?? 0}m
              </p>
            </div>
            <button
              type="button"
              onClick={fetchBoard}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-800 px-3.5 py-3 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
            >
              <RefreshCw className="h-4 w-4" />
              <span className="hidden sm:inline">Updated {board?.last_updated}</span>
            </button>
          </div>
        </div>

        {/* Main TV Grid: NOW SERVING + UP NEXT */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* NOW SERVING Card */}
          <div className="lg:col-span-5">
            <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border-2 border-emerald-500/50 bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-900 p-6 shadow-2xl shadow-emerald-950/30 sm:p-8">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-3.5 py-1 text-xs font-black uppercase tracking-widest text-slate-950">
                  <Activity className="h-4 w-4 animate-pulse" />
                  Now Serving
                </span>
                {nowServing && (
                  <span className="rounded-xl bg-white/10 px-3 py-1 text-xs font-bold text-emerald-200">
                    {nowServing.room_name}
                  </span>
                )}
              </div>

              {nowServing ? (
                <div className="my-8 text-center">
                  <div className="animate-pulse-slow text-7xl font-black tracking-tight text-white sm:text-8xl">
                    {nowServing.token_number}
                  </div>
                  <p className="mt-4 text-xl font-bold text-emerald-300">
                    {nowServing.customer_name}
                  </p>
                  <p className="mt-1 text-sm text-slate-300">
                    {nowServing.service_name}
                  </p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {nowServing.specialist_name} · {nowServing.room_name}
                  </p>
                </div>
              ) : (
                <div className="my-10 text-center">
                  <Sparkles className="mx-auto h-12 w-12 text-emerald-400/70" />
                  <p className="mt-3 text-2xl font-bold text-slate-200">
                    Counter Ready
                  </p>
                  <p className="mt-1 text-sm text-slate-400">
                    Waiting for next token to be called
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-white/10 pt-4 text-xs text-slate-400">
                <span>Completed Today: {board?.completed_count ?? 0}</span>
                <span>{business?.room_label || 'Counter'} Active</span>
              </div>
            </div>
          </div>

          {/* UP NEXT List */}
          <div className="lg:col-span-7">
            <div className="flex h-full flex-col rounded-3xl border border-slate-800 bg-slate-900 p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-amber-400" />
                  <h2 className="text-lg font-extrabold uppercase tracking-wide text-white">
                    Up Next in Queue
                  </h2>
                </div>
                <span className="text-xs font-semibold text-slate-400">
                  Next {upNext.length} Tokens
                </span>
              </div>

              {upNext.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 py-12 text-center">
                  <p className="text-base font-semibold text-slate-300">
                    No tokens waiting right now
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    New walk-in or mobile bookings will appear here instantly.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {upNext.map((item, idx) => (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-4 rounded-2xl border p-4 transition ${
                        idx === 0
                          ? 'border-amber-500/40 bg-amber-500/10'
                          : 'border-slate-800 bg-slate-950/70'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-4">
                        <div
                          className={`flex h-14 w-20 shrink-0 items-center justify-center rounded-xl text-xl font-black ${
                            idx === 0
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-white'
                          }`}
                        >
                          {item.token_number}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-base font-bold text-white">
                              {item.customer_name}
                            </p>
                            {idx === 0 && (
                              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                                Turn Next
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-slate-400">
                            {item.service_name} · {item.room_name}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="inline-flex items-center gap-1 text-sm font-bold text-indigo-300">
                          <Clock className="h-3.5 w-3.5" />
                          ~{item.estimated_wait_minutes}m
                        </p>
                        <p className="text-[11px] text-slate-500">{item.time_slot}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Check My Position in Line */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">
                Check Your Live Position in Line
              </h2>
              <p className="text-xs text-slate-400">
                Enter your Token Number (e.g., <span className="font-mono text-indigo-300">T-105</span>) or 10-digit Mobile Number
              </p>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="flex w-full gap-2 md:max-w-md"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="Enter Token (T-105) or Phone"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                style={{ backgroundColor: brandColor }}
                className="rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-95 disabled:opacity-60"
              >
                {searching ? 'Checking...' : 'Check Status'}
              </button>
            </form>
          </div>

          {lookupError && (
            <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300">
              {lookupError}
            </div>
          )}

          {lookupResults && lookupResults.length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {lookupResults.map((match) => (
                <div
                  key={match.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-indigo-500/40 bg-slate-950 p-4"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl font-black text-indigo-400">
                        {match.token_number}
                      </span>
                      <StatusBadge status={match.status} />
                    </div>
                    <p className="mt-1 text-sm font-bold text-white">
                      {match.customer_name}
                    </p>
                    <p className="text-xs text-slate-400">
                      {match.service_name} · {match.time_slot}
                    </p>
                  </div>
                  <div className="text-right">
                    {match.status === 'Waiting' ? (
                      <>
                        <p className="text-xs text-slate-400">Queue Position</p>
                        <p className="text-xl font-black text-amber-400">
                          #{match.queue_position}
                        </p>
                        <p className="text-xs font-semibold text-emerald-400">
                          Est. ~{match.estimated_wait_minutes} mins
                        </p>
                      </>
                    ) : match.status === 'In-Progress' ? (
                      <p className="text-sm font-extrabold text-emerald-400">
                        Your Turn Now! ({match.room_name})
                      </p>
                    ) : (
                      <p className="text-xs font-semibold text-slate-400">
                        Status: {match.status}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
