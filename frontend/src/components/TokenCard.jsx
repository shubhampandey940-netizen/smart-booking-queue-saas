import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, MapPin, MessageCircle, Monitor, Ticket } from 'lucide-react';
import {
  buildWhatsAppTokenShareUrl,
  darkenHex,
  formatINR,
  getBrandColor,
  hexToRgba,
} from '../api';

export default function TokenCard({ booking, business, onBookAnother }) {
  const waUrl = buildWhatsAppTokenShareUrl(booking, business);
  const brandColor = getBrandColor(business);
  const brandDark = darkenHex(brandColor, 0.28);

  return (
    <div className="mx-auto max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-950/5">
      <div
        className="px-6 py-6 text-white"
        style={{
          background: `linear-gradient(135deg, ${brandColor}, ${brandDark})`,
        }}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
            Booking Confirmed
          </span>
          <span className="text-xs font-mono text-white/85">
            Ref: {booking.booking_ref}
          </span>
        </div>

        <p className="mt-3 text-xs font-semibold text-white/80">
          {business?.business_name}
        </p>

        <div className="mt-3 flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/75">
              Your Live Token
            </p>
            <div className="mt-1 text-5xl font-black tracking-tight">
              {booking.token_number}
            </div>
          </div>
          <div className="rounded-2xl bg-white/15 px-4 py-2.5 text-right backdrop-blur-sm">
            <p className="text-[11px] font-medium text-white/80">Est. Wait</p>
            <p className="text-lg font-bold">
              ~{booking.estimated_wait_minutes} min
            </p>
          </div>
        </div>
      </div>

      {/* Perforated ticket divider */}
      <div className="relative flex items-center justify-between bg-white px-4">
        <div className="-ml-6 h-5 w-5 rounded-full border-r border-slate-200 bg-slate-50" />
        <div className="w-full border-t-2 border-dashed border-slate-200" />
        <div className="-mr-6 h-5 w-5 rounded-full border-l border-slate-200 bg-slate-50" />
      </div>

      <div className="space-y-4 px-6 py-5">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-medium text-slate-500">
              {business?.customer_label || 'Customer'}
            </p>
            <p className="mt-0.5 truncate font-semibold text-slate-900">
              {booking.customer_name}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-medium text-slate-500">Queue Position</p>
            <p className="mt-0.5 font-semibold" style={{ color: brandColor }}>
              #{booking.queue_position || 1} in line
            </p>
          </div>
        </div>

        <div className="space-y-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-900">{booking.service_name}</p>
              <p className="text-xs text-slate-500">
                {business?.specialist_label || 'Specialist'}: {booking.specialist_name} ·{' '}
                {booking.room_name}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-medium text-slate-400">
                {business?.fee_label || 'Fee'}
              </p>
              <span className="font-bold text-slate-900">{formatINR(booking.fee)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" style={{ color: brandColor }} />
              {booking.booking_date}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" style={{ color: brandColor }} />
              {booking.time_slot}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Ticket className="h-3.5 w-3.5" style={{ color: brandColor }} />
              {booking.source}
            </span>
          </div>

          {business?.address && (
            <p className="flex items-start gap-1.5 pt-1 text-xs text-slate-500">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{business.address}</span>
            </p>
          )}
        </div>

        <div className="space-y-2.5 pt-1">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99]"
          >
            <MessageCircle className="h-4 w-4" />
            Share / Save Token on WhatsApp
          </a>

          <div className="grid grid-cols-2 gap-2.5">
            <Link
              to={`/queue-display?token=${encodeURIComponent(booking.token_number)}`}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Monitor className="h-4 w-4" style={{ color: brandColor }} />
              Track Live Queue
            </Link>
            <button
              type="button"
              onClick={onBookAnother}
              style={{
                backgroundColor: hexToRgba(brandColor, 0.1),
                color: brandColor,
                borderColor: hexToRgba(brandColor, 0.25),
              }}
              className="flex items-center justify-center rounded-xl border px-3 py-2.5 text-xs font-semibold transition hover:opacity-90"
            >
              + Book Another
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
