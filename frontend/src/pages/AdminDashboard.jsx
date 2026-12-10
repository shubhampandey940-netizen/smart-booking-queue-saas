import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRightCircle,
  BarChart3,
  Calendar,
  CheckCircle2,
  MessageCircle,
  Monitor,
  PhoneCall,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  UserX,
} from 'lucide-react';
import {
  api,
  buildWhatsAppTurnAlertUrl,
  formatINR,
  getBrandColor,
  getLocalTodayISO,
  shiftLocalDateISO,
} from '../api';
import QRModal from '../components/QRModal';
import QuickBookingModal from '../components/QuickBookingModal';
import { SourceBadge, StatusBadge } from '../components/StatusBadge';

export default function AdminDashboard({ onBusinessLoaded }) {
  const today = getLocalTodayISO();
  const tomorrow = shiftLocalDateISO(1);

  const [selectedDate, setSelectedDate] = useState(today);
  const [queue, setQueue] = useState([]);
  const [business, setBusiness] = useState(null);
  const [services, setServices] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [callingNext, setCallingNext] = useState(false);
  const [toast, setToast] = useState(null);

  const [qrOpen, setQrOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  const brandColor = getBrandColor(business);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    try {
      const [queueRows, pubData] = await Promise.all([
        api.getAdminQueue(selectedDate, statusFilter, search),
        api.getPublicBusiness(),
      ]);
      setQueue(queueRows);
      setBusiness(pubData.business);
      setServices(pubData.services || []);
      if (onBusinessLoaded) onBusinessLoaded(pubData.business);
    } catch (err) {
      showToast(err.message || 'Failed to load queue', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, statusFilter, search, onBusinessLoaded]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-refresh queue every 5 seconds for the selected date
  useEffect(() => {
    const id = setInterval(() => {
      api
        .getAdminQueue(selectedDate, statusFilter, search)
        .then(setQueue)
        .catch(() => {});
    }, 5000);
    return () => clearInterval(id);
  }, [selectedDate, statusFilter, search]);

  const handleCallNext = async () => {
    setCallingNext(true);
    try {
      const res = await api.callNextToken(selectedDate);
      showToast(res.message);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Failed to call next token', 'error');
    } finally {
      setCallingNext(false);
    }
  };

  const handleStatusChange = async (bookingId, nextStatus, tokenNumber) => {
    try {
      await api.updateBookingStatus(bookingId, nextStatus);
      showToast(`${tokenNumber} marked as ${nextStatus}`);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Could not update status', 'error');
    }
  };

  const waitingCount = queue.filter((b) => b.status === 'Waiting').length;
  const inProgressItem = queue.find((b) => b.status === 'In-Progress');
  const completedCount = queue.filter((b) => b.status === 'Completed').length;
  const completedRev = queue
    .filter((b) => b.status === 'Completed')
    .reduce((sum, b) => sum + (b.fee || 0), 0);

  const dateLabel =
    selectedDate === today
      ? "Today's Queue Operations"
      : selectedDate === tomorrow
        ? "Tomorrow's Scheduled Queue"
        : `Queue for ${selectedDate}`;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-2xl border px-4 py-3 text-xs font-bold shadow-xl ${
            toast.type === 'error'
              ? 'border-rose-200 bg-rose-600 text-white'
              : 'border-emerald-200 bg-slate-900 text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Header & Primary Action Buttons */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
              Live Reception Desk
            </span>
            <span className="text-xs font-semibold text-slate-500">{selectedDate}</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
            {dateLabel}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCallNext}
            disabled={callingNext}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <ArrowRightCircle className="h-4 w-4" />
            {callingNext ? 'Calling...' : 'Call Next Token'}
          </button>

          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            style={{ backgroundColor: brandColor }}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Phone Call / Walk-in
          </button>

          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4" style={{ color: brandColor }} />
            Booking QR Code
          </button>

          <Link
            to="/queue-display"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <Monitor className="h-4 w-4 text-slate-500" />
            TV Board
          </Link>

          <Link
            to="/admin/analytics"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <BarChart3 className="h-4 w-4 text-slate-500" />
            Analytics
          </Link>
        </div>
      </div>

      {/* Quick Live Metrics Strip */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            Now Serving
          </p>
          <p className="mt-1 text-2xl font-black text-emerald-950">
            {inProgressItem ? inProgressItem.token_number : 'None'}
          </p>
          <p className="truncate text-xs text-emerald-700">
            {inProgressItem ? inProgressItem.customer_name : 'Click Call Next'}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
            Waiting in Line
          </p>
          <p className="mt-1 text-2xl font-black text-amber-950">{waitingCount}</p>
          <p className="text-xs text-amber-700">Active queue tokens</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Completed ({selectedDate === today ? 'Today' : selectedDate})
          </p>
          <p className="mt-1 text-2xl font-black text-slate-900">{completedCount}</p>
          <p className="text-xs text-slate-500">Served visits</p>
        </div>

        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
            Collected
          </p>
          <p className="mt-1 text-2xl font-black text-indigo-950">
            {formatINR(completedRev)}
          </p>
          <p className="text-xs text-indigo-700">From completed visits</p>
        </div>
      </div>

      {/* Filters, Date Picker & Search */}
      <div className="mt-5 flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {['All', 'Waiting', 'In-Progress', 'Completed', 'No-Show'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Picker Controls */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              style={
                selectedDate === today
                  ? { backgroundColor: brandColor, color: '#fff' }
                  : undefined
              }
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                selectedDate === today ? '' : 'text-slate-600 hover:bg-white'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(tomorrow)}
              style={
                selectedDate === tomorrow
                  ? { backgroundColor: brandColor, color: '#fff' }
                  : undefined
              }
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                selectedDate === tomorrow ? '' : 'text-slate-600 hover:bg-white'
              }`}
            >
              Tomorrow
            </button>
            <div className="relative flex items-center pl-1">
              <Calendar className="pointer-events-none h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                aria-label="Queue date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="bg-transparent px-1.5 py-1 text-xs font-semibold text-slate-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search token, name, phone..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={loadData}
            className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            title="Refresh queue"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Queue List: Mobile Cards + Desktop Table */}
      <div className="mt-4">
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : queue.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-14 text-center">
            <p className="text-sm font-bold text-slate-700">
              No bookings for {selectedDate} matching this filter
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Add a phone/walk-in booking or pick another date above.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile View (< md) */}
            <div className="space-y-3 md:hidden">
              {queue.map((item) => {
                const waUrl = buildWhatsAppTurnAlertUrl(item, business);
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border bg-white p-4 shadow-sm ${
                      item.status === 'In-Progress'
                        ? 'border-emerald-400 ring-2 ring-emerald-500/15'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="rounded-xl bg-slate-900 px-3 py-1.5 text-sm font-black text-white">
                          {item.token_number}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {item.customer_name}
                          </p>
                          <p className="flex items-center gap-1 text-xs text-slate-500">
                            <PhoneCall className="h-3 w-3" />
                            {item.phone}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">{item.service_name}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.specialist_name} · {item.time_slot}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <SourceBadge source={item.source} />
                        <span className="font-bold text-slate-900">
                          {formatINR(item.fee)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {item.status !== 'Completed' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleStatusChange(item.id, 'Completed', item.token_number)
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Completed
                        </button>
                      )}
                      {(item.status === 'Waiting' || item.status === 'In-Progress') && (
                        <button
                          type="button"
                          onClick={() =>
                            handleStatusChange(item.id, 'No-Show', item.token_number)
                          }
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-700"
                        >
                          <UserX className="h-3.5 w-3.5" />
                          No-Show
                        </button>
                      )}
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Turn Alert
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3.5">Token</th>
                      <th className="px-4 py-3.5">{business?.customer_label || 'Customer'}</th>
                      <th className="px-4 py-3.5">
                        Service &amp; {business?.specialist_label || 'Specialist'}
                      </th>
                      <th className="px-4 py-3.5">Slot &amp; Source</th>
                      <th className="px-4 py-3.5">{business?.fee_label || 'Fee'}</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">1-Click Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {queue.map((item) => {
                      const waUrl = buildWhatsAppTurnAlertUrl(item, business);
                      return (
                        <tr
                          key={item.id}
                          className={`transition hover:bg-slate-50/80 ${
                            item.status === 'In-Progress' ? 'bg-emerald-50/35' : ''
                          }`}
                        >
                          <td className="px-4 py-3.5">
                            <span className="inline-flex rounded-xl bg-slate-900 px-2.5 py-1 text-xs font-black text-white">
                              {item.token_number}
                            </span>
                            <div className="mt-1 font-mono text-[10px] text-slate-400">
                              {item.booking_ref}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-bold text-slate-900">
                              {item.customer_name}
                            </div>
                            <div className="text-xs text-slate-500">{item.phone}</div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-slate-800">
                              {item.service_name}
                            </div>
                            <div className="text-xs text-slate-500">
                              {item.specialist_name} · {item.room_name}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="text-xs font-semibold text-slate-800">
                              {item.time_slot}
                            </div>
                            <div className="mt-1">
                              <SourceBadge source={item.source} />
                            </div>
                          </td>
                          <td className="px-4 py-3.5 font-bold text-slate-900">
                            {formatINR(item.fee)}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={item.status} />
                            {item.status === 'Waiting' && (
                              <div className="mt-1 text-[11px] text-slate-400">
                                ~{item.estimated_wait_minutes}m wait
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              {item.status !== 'Completed' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleStatusChange(
                                      item.id,
                                      'Completed',
                                      item.token_number
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-emerald-700"
                                  title="Mark Completed"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Complete
                                </button>
                              )}
                              {(item.status === 'Waiting' ||
                                item.status === 'In-Progress') && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleStatusChange(
                                      item.id,
                                      'No-Show',
                                      item.token_number
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 transition hover:bg-rose-100"
                                  title="Mark No-Show"
                                >
                                  <UserX className="h-3.5 w-3.5" />
                                  No-Show
                                </button>
                              )}
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100"
                                title="Send WhatsApp Turn Alert"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                WhatsApp Alert
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      <QRModal
        isOpen={qrOpen}
        onClose={() => setQrOpen(false)}
        business={business}
      />

      <QuickBookingModal
        isOpen={quickOpen}
        onClose={() => setQuickOpen(false)}
        services={services}
        business={business}
        defaultDate={selectedDate}
        onSuccess={(created) => {
          showToast(
            `Issued ${created.token_number} for ${created.customer_name} (${created.source})`
          );
          loadData();
        }}
      />
    </div>
  );
}
