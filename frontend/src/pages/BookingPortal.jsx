import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  MapPin,
  Monitor,
  Phone,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import {
  api,
  darkenHex,
  formatINR,
  getBrandColor,
  getLocalTodayISO,
  getUpcomingDates,
  hexToRgba,
} from '../api';
import TokenCard from '../components/TokenCard';

export default function BookingPortal({ onBusinessLoaded }) {
  const [business, setBusiness] = useState(null);
  const [services, setServices] = useState([]);
  const [liveBoard, setLiveBoard] = useState(null);
  const [loading, setLoading] = useState(true);

  const [step, setStep] = useState(1);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDate, setSelectedDate] = useState(getLocalTodayISO());
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const dates = getUpcomingDates(7);
  const brandColor = getBrandColor(business);
  const brandDark = darkenHex(brandColor, 0.58);

  const loadInitial = useCallback(async () => {
    try {
      const [pubData, queueData] = await Promise.all([
        api.getPublicBusiness(),
        api.getLiveQueue(),
      ]);
      setBusiness(pubData.business);
      const activeServices = pubData.services || [];
      setServices(activeServices);
      setLiveBoard(queueData);
      if (onBusinessLoaded) onBusinessLoaded(pubData.business);
      if (activeServices.length > 0) {
        setSelectedService((prev) =>
          prev && activeServices.some((s) => s.id === prev.id) ? prev : activeServices[0]
        );
      } else {
        setSelectedService(null);
      }
    } catch (err) {
      setError(err.message || 'Failed to load portal data');
    } finally {
      setLoading(false);
    }
  }, [onBusinessLoaded]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  // Live queue banner refresh every 5 seconds
  useEffect(() => {
    const id = setInterval(() => {
      api
        .getLiveQueue()
        .then((data) => setLiveBoard(data))
        .catch(() => {});
    }, 5000);
    return () => clearInterval(id);
  }, []);

  // Load slots when Step 2 or date/service changes
  useEffect(() => {
    if (!selectedService) return;
    setSlotsLoading(true);
    setSelectedSlot('');
    api
      .getPublicSlots(selectedDate, selectedService.id)
      .then((list) => setSlots(list))
      .catch(() => setSlots([]))
      .finally(() => setSlotsLoading(false));
  }, [selectedDate, selectedService]);

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!selectedService || !selectedSlot) return;
    setError('');
    setSubmitting(true);
    try {
      const booking = await api.createPublicBooking({
        customer_name: customerName,
        phone,
        service_id: selectedService.id,
        booking_date: selectedDate,
        time_slot: selectedSlot,
        source: 'Website',
        notes,
      });
      setConfirmedBooking(booking);
      api.getLiveQueue().then(setLiveBoard).catch(() => {});
    } catch (err) {
      setError(err.message || 'Could not confirm booking');
      api
        .getPublicSlots(selectedDate, selectedService.id)
        .then(setSlots)
        .catch(() => {});
    } finally {
      setSubmitting(false);
    }
  };

  const resetFlow = () => {
    setConfirmedBooking(null);
    setStep(1);
    setSelectedSlot('');
    setCustomerName('');
    setPhone('');
    setNotes('');
    setError('');
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="animate-pulse space-y-4">
          <div className="h-36 rounded-3xl bg-slate-200" />
          <div className="h-64 rounded-3xl bg-slate-200" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-5 sm:px-6">
      {/* Business Info & Live Banner */}
      <section
        className="overflow-hidden rounded-3xl p-5 text-white shadow-xl sm:p-7"
        style={{
          background: `linear-gradient(135deg, #0f172a 0%, ${brandDark} 55%, #0f172a 100%)`,
        }}
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-white/95 ring-1 ring-white/25"
              style={{ backgroundColor: hexToRgba(brandColor, 0.35) }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {business?.business_type_label}
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {business?.business_name}
            </h1>
            {business?.tagline && (
              <p className="text-sm text-slate-200/90">{business.tagline}</p>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-white/75" />
                {business?.address}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-white/75" />
                {business?.timings_display}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-white/75" />
                {business?.phone}
              </span>
            </div>
          </div>

          {/* Live Now Serving Banner */}
          <div className="shrink-0 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md sm:min-w-[230px]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                Now Serving
              </span>
              <Link
                to="/queue-display"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/80 hover:text-white"
              >
                <Monitor className="h-3 w-3" />
                Live TV
              </Link>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-3">
              <div className="whitespace-nowrap text-3xl font-black tracking-tight text-white">
                {liveBoard?.now_serving?.token_number || 'Ready'}
              </div>
              <div className="shrink-0 text-right">
                <div className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                  <Users className="h-3 w-3" />
                  {liveBoard?.waiting_count ?? 0} waiting
                </div>
              </div>
            </div>
            {liveBoard?.now_serving && (
              <p className="mt-1 truncate text-xs text-slate-200">
                {liveBoard.now_serving.room_name} · {liveBoard.now_serving.specialist_name}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Main Content: Token Confirmation or 3-Step Booking Wizard */}
      <div className="mt-6">
        {confirmedBooking ? (
          <TokenCard
            booking={confirmedBooking}
            business={business}
            onBookAnother={resetFlow}
          />
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            {/* Step Progress Indicator */}
            <div className="mb-6 flex items-center justify-between gap-2 border-b border-slate-100 pb-5">
              {[
                { num: 1, title: `Select ${business?.specialist_label || 'Service'}` },
                { num: 2, title: 'Date & Slot' },
                { num: 3, title: 'Your Details' },
              ].map((item, idx) => {
                const active = step === item.num;
                const done = step > item.num;
                return (
                  <React.Fragment key={item.num}>
                    <button
                      type="button"
                      disabled={item.num > step}
                      onClick={() => item.num < step && setStep(item.num)}
                      className={`flex items-center gap-2 text-left transition ${
                        item.num <= step ? 'cursor-pointer' : 'cursor-default opacity-60'
                      }`}
                    >
                      <span
                        style={
                          active
                            ? {
                                backgroundColor: brandColor,
                                boxShadow: `0 0 0 4px ${hexToRgba(brandColor, 0.14)}`,
                              }
                            : undefined
                        }
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          done
                            ? 'bg-emerald-600 text-white'
                            : active
                              ? 'text-white'
                              : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {done ? <Check className="h-4 w-4" /> : item.num}
                      </span>
                      <span
                        style={active ? { color: brandColor } : undefined}
                        className={`hidden text-xs font-bold sm:inline ${
                          active ? '' : 'text-slate-600'
                        }`}
                      >
                        {item.title}
                      </span>
                    </button>
                    {idx < 2 && (
                      <div
                        className={`h-0.5 flex-1 rounded ${
                          step > item.num ? 'bg-emerald-500' : 'bg-slate-100'
                        }`}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {error && (
              <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                {error}
              </div>
            )}

            {/* STEP 1: Select Service / Specialist */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Step 1: Choose Service &amp; {business?.specialist_label || 'Specialist'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tap an option below to view available time slots.
                  </p>
                </div>

                {services.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-12 text-center">
                    <p className="text-sm font-bold text-slate-700">
                      No active booking services right now
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Please contact {business?.phone || 'the front desk'} for assistance.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {services.map((svc) => {
                      const isSelected = selectedService?.id === svc.id;
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => {
                            setSelectedService(svc);
                            setError('');
                          }}
                          style={
                            isSelected
                              ? {
                                  borderColor: brandColor,
                                  backgroundColor: hexToRgba(brandColor, 0.06),
                                  boxShadow: `0 0 0 2px ${hexToRgba(brandColor, 0.16)}`,
                                }
                              : undefined
                          }
                          className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                            isSelected
                              ? ''
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="w-full">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-bold text-slate-900">
                                {svc.name}
                              </h3>
                              <span className="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                                {formatINR(svc.fee)}
                              </span>
                            </div>
                            <p
                              className="mt-1 text-xs font-semibold"
                              style={{ color: brandColor }}
                            >
                              {business?.specialist_label || 'Specialist'}: {svc.specialist_name} ·{' '}
                              {svc.room_name}
                            </p>
                            {svc.description && (
                              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                                {svc.description}
                              </p>
                            )}
                          </div>
                          <div className="mt-3 flex w-full items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] font-medium text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              {business?.duration_label || 'Duration'}: {svc.duration_minutes} mins
                            </span>
                            <span
                              style={isSelected ? { color: brandColor } : undefined}
                              className={`font-semibold ${
                                isSelected ? '' : 'text-slate-400 group-hover:text-slate-600'
                              }`}
                            >
                              {isSelected ? 'Selected' : 'Select'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={!selectedService}
                    onClick={() => setStep(2)}
                    style={{ backgroundColor: brandColor }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50 sm:w-auto"
                  >
                    Continue to Date &amp; Slots
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Select Date & Time Slot */}
            {step === 2 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Step 2: Select Date &amp; Available Slot
                    </h2>
                    <p className="text-xs text-slate-500">
                      {selectedService?.name} · {selectedService?.specialist_name} (
                      {business?.fee_label || 'Fee'}: {formatINR(selectedService?.fee)})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    style={{ color: brandColor }}
                    className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Change Service
                  </button>
                </div>

                {/* Date Picker Strip */}
                <div>
                  <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Calendar className="h-3.5 w-3.5" style={{ color: brandColor }} />
                    Choose Date
                  </label>
                  <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                    {dates.map((d) => {
                      const active = selectedDate === d.iso;
                      return (
                        <button
                          key={d.iso}
                          type="button"
                          onClick={() => setSelectedDate(d.iso)}
                          style={
                            active
                              ? { backgroundColor: brandColor, borderColor: brandColor }
                              : undefined
                          }
                          className={`shrink-0 rounded-2xl border px-4 py-2.5 text-left transition ${
                            active
                              ? 'text-white shadow-sm'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <div className="text-xs font-bold">{d.label}</div>
                          <div
                            className={`text-[11px] ${
                              active ? 'text-white/80' : 'text-slate-400'
                            }`}
                          >
                            {d.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time Slots Grid */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Clock className="h-3.5 w-3.5" style={{ color: brandColor }} />
                      Available Time Slots
                    </label>
                    <span className="text-[11px] text-slate-400">
                      Booked slots are automatically locked
                    </span>
                  </div>

                  {slotsLoading ? (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                      {Array.from({ length: 10 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="h-11 animate-pulse rounded-xl bg-slate-100"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                      {slots.map((slot) => {
                        const isPicked = selectedSlot === slot.time_slot;
                        return (
                          <button
                            key={slot.time_slot}
                            type="button"
                            disabled={!slot.available}
                            onClick={() => setSelectedSlot(slot.time_slot)}
                            style={
                              isPicked && slot.available
                                ? { backgroundColor: brandColor, borderColor: brandColor }
                                : undefined
                            }
                            className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-xs font-semibold transition ${
                              !slot.available
                                ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through'
                                : isPicked
                                  ? 'text-white shadow-sm'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <span>{slot.time_slot}</span>
                            {!slot.available && (
                              <span className="mt-0.5 text-[10px] font-medium text-rose-500 no-underline">
                                Full
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={!selectedSlot}
                    onClick={() => setStep(3)}
                    style={{ backgroundColor: brandColor }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
                  >
                    Continue to Details
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Patient / Student / Client / Customer Details */}
            {step === 3 && (
              <form onSubmit={handleConfirmBooking} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Step 3: Enter {business?.customer_label || 'Customer'} Details
                    </h2>
                    <p className="text-xs text-slate-500">
                      Get your instant digital queue token &amp; live wait estimate.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    style={{ color: brandColor }}
                    className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Change Slot
                  </button>
                </div>

                {/* Booking Summary Strip */}
                <div
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs"
                  style={{
                    borderColor: hexToRgba(brandColor, 0.25),
                    backgroundColor: hexToRgba(brandColor, 0.06),
                  }}
                >
                  <div>
                    <p className="font-bold text-slate-900">{selectedService?.name}</p>
                    <p style={{ color: brandColor }} className="font-medium">
                      {selectedService?.specialist_name} · {selectedDate} at {selectedSlot}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-slate-500">
                      {business?.fee_label || 'Fee'}
                    </p>
                    <p className="text-base font-extrabold text-slate-900">
                      {formatINR(selectedService?.fee)}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <User className="h-3.5 w-3.5" style={{ color: brandColor }} />
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={`Enter ${business?.customer_label?.toLowerCase() || 'full'} name`}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Phone className="h-3.5 w-3.5" style={{ color: brandColor }} />
                      WhatsApp / Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Booking Source
                    </label>
                    <input
                      type="text"
                      readOnly
                      value="Website"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Optional Note
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Any request or preference"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-7 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" />
                    {submitting ? 'Generating Token...' : 'Confirm & Get Live Token'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
