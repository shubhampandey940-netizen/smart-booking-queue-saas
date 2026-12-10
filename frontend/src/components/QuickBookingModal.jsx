import React, { useEffect, useState } from 'react';
import { PhoneCall, UserPlus, X } from 'lucide-react';
import { api, formatINR, getBrandColor, getLocalTodayISO, hexToRgba } from '../api';

export default function QuickBookingModal({
  isOpen,
  onClose,
  services,
  business,
  defaultDate,
  onSuccess,
}) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [source, setSource] = useState('Phone Call');
  const [timeSlot, setTimeSlot] = useState('Walk-in Immediate');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const targetDate = defaultDate || getLocalTodayISO();
  const brandColor = getBrandColor(business);

  useEffect(() => {
    if (isOpen && services?.length > 0) {
      const stillValid = services.some((s) => String(s.id) === String(serviceId));
      if (!serviceId || !stillValid) {
        setServiceId(String(services[0].id));
      }
    }
  }, [isOpen, services, serviceId]);

  useEffect(() => {
    if (!isOpen || !serviceId) return;
    api
      .getPublicSlots(targetDate, Number(serviceId))
      .then((list) => setAvailableSlots(list.filter((s) => s.available)))
      .catch(() => setAvailableSlots([]));
  }, [isOpen, serviceId, targetDate]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await api.createQuickBooking({
        customer_name: customerName,
        phone,
        service_id: Number(serviceId),
        booking_date: targetDate,
        time_slot: timeSlot,
        source,
      });
      setCustomerName('');
      setPhone('');
      setTimeSlot('Walk-in Immediate');
      onSuccess(created);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not create quick booking');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick booking modal"
          className="absolute right-4 top-4 rounded-full bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: brandColor }}
          >
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Quick Walk-in / Phone Booking
            </h3>
            <p className="text-xs text-slate-500">
              Issuing token for <strong className="text-slate-700">{targetDate}</strong>
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Channel Source
            </label>
            <div className="grid grid-cols-2 gap-2">
              {['Phone Call', 'Walk-in'].map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSource(src)}
                  style={
                    source === src
                      ? {
                          borderColor: brandColor,
                          backgroundColor: hexToRgba(brandColor, 0.08),
                          color: brandColor,
                        }
                      : undefined
                  }
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                    source === src ? '' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {src === 'Phone Call' ? (
                    <PhoneCall className="h-3.5 w-3.5" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  {src}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {business?.customer_label || 'Customer'} Name *
            </label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g., Suresh Kulkarni"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mobile Number *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile (e.g., 9876543210)"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Select Service / {business?.specialist_label || 'Specialist'} *
            </label>
            <select
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {(services || []).map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.name} — {svc.specialist_name} ({formatINR(svc.fee)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Slot Assignment
            </label>
            <select
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="Walk-in Immediate">Walk-in Immediate (Next Available Token)</option>
              {availableSlots.slice(0, 14).map((slot) => (
                <option key={slot.time_slot} value={slot.time_slot}>
                  {slot.time_slot}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !serviceId}
              style={{ backgroundColor: brandColor }}
              className="rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
            >
              {submitting ? 'Issuing Token...' : 'Issue Token Now'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
