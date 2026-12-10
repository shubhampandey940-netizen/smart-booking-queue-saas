import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  GraduationCap,
  KeyRound,
  Palette,
  PauseCircle,
  PlayCircle,
  Plus,
  Scissors,
  Send,
  Sparkles,
  Stethoscope,
  Trash2,
  Webhook,
  X,
} from 'lucide-react';
import { api, formatINR, getLocalTodayISO, hexToRgba } from '../api';

const PRESET_ICONS = {
  clinic: Stethoscope,
  coaching: GraduationCap,
  salon: Scissors,
  custom: Building2,
};

const THEME_SWATCHES = [
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Rose', hex: '#e11d48' },
  { name: 'Amber', hex: '#d97706' },
  { name: 'Sky', hex: '#0284c7' },
  { name: 'Violet', hex: '#7c3aed' },
];

export default function SettingsPage({ onBusinessLoaded }) {
  const [settings, setSettings] = useState(null);
  const [services, setServices] = useState([]);
  const [presets, setPresets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState('');
  const [toast, setToast] = useState(null);

  // Service inline edit state
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [editSvcForm, setEditSvcForm] = useState(null);
  const [savingSvc, setSavingSvc] = useState(false);

  // Add service form
  const [newSvc, setNewSvc] = useState({
    name: '',
    specialist_name: '',
    room_name: '',
    fee: 500,
    duration_minutes: 30,
    description: '',
  });

  // Collapsible Advanced Integrations accordion (closed by default)
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Webhook simulator state
  const [simForm, setSimForm] = useState({
    name: 'Meera Krishnan',
    phone: '9845099112',
    service_id: '',
    date: getLocalTodayISO(),
    time_slot: '06:00 PM',
    source: 'WhatsApp',
  });
  const [simRunning, setSimRunning] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [simError, setSimError] = useState('');
  const [copiedCurl, setCopiedCurl] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadSettings = useCallback(async () => {
    try {
      const data = await api.getSettings();
      setSettings(data.settings);
      setServices(data.services || []);
      setPresets(data.presets || []);
      if (onBusinessLoaded) onBusinessLoaded(data.settings);
      if (data.services?.length > 0) {
        setSimForm((prev) => ({
          ...prev,
          service_id: prev.service_id || String(data.services[0].id),
        }));
      }
    } catch (err) {
      showToast(err.message || 'Failed to load settings', 'error');
    } finally {
      setLoading(false);
    }
  }, [onBusinessLoaded]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handlePresetSwitch = async (presetKey) => {
    setSwitching(presetKey);
    try {
      const res = await api.switchPreset(presetKey);
      setSettings(res.settings);
      setServices(res.services || []);
      setEditingServiceId(null);
      if (res.services?.length > 0) {
        setSimForm((prev) => ({ ...prev, service_id: String(res.services[0].id) }));
      }
      if (onBusinessLoaded) onBusinessLoaded(res.settings);
      showToast(res.message);
    } catch (err) {
      showToast(err.message || 'Failed to switch preset', 'error');
    } finally {
      setSwitching('');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateSettings({
        business_name: settings.business_name,
        business_type_label: settings.business_type_label,
        tagline: settings.tagline,
        address: settings.address,
        phone: settings.phone,
        timings_display: settings.timings_display,
        specialist_label: settings.specialist_label,
        fee_label: settings.fee_label,
        customer_label: settings.customer_label,
        default_slot_duration: Number(settings.default_slot_duration),
        slot_capacity: Number(settings.slot_capacity),
        primary_color: settings.primary_color,
        webhook_api_token: settings.webhook_api_token,
      });
      setSettings(updated);
      if (onBusinessLoaded) onBusinessLoaded(updated);
      showToast('Business branding & settings saved!');
    } catch (err) {
      showToast(err.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const startEditService = (svc) => {
    setEditingServiceId(svc.id);
    setEditSvcForm({
      name: svc.name,
      specialist_name: svc.specialist_name,
      room_name: svc.room_name,
      description: svc.description || '',
      fee: svc.fee,
      duration_minutes: svc.duration_minutes,
      is_active: svc.is_active,
    });
  };

  const handleSaveEditService = async (e) => {
    e.preventDefault();
    if (!editingServiceId || !editSvcForm) return;
    setSavingSvc(true);
    try {
      const updated = await api.updateService(editingServiceId, {
        ...editSvcForm,
        fee: Number(editSvcForm.fee),
        duration_minutes: Number(editSvcForm.duration_minutes),
      });
      setServices((prev) =>
        prev.map((s) => (s.id === editingServiceId ? updated : s))
      );
      setEditingServiceId(null);
      setEditSvcForm(null);
      showToast(`Saved "${updated.name}"`);
    } catch (err) {
      showToast(err.message || 'Failed to update service', 'error');
    } finally {
      setSavingSvc(false);
    }
  };

  const handleTogglePauseService = async (svc) => {
    try {
      const updated = await api.updateService(svc.id, {
        is_active: !svc.is_active,
      });
      setServices((prev) => prev.map((s) => (s.id === svc.id ? updated : s)));
      showToast(
        updated.is_active
          ? `"${updated.name}" resumed on Public Booking`
          : `"${updated.name}" paused on Public Booking`
      );
    } catch (err) {
      showToast(err.message || 'Could not change status', 'error');
    }
  };

  const handleDeleteService = async (svc) => {
    try {
      await api.deleteService(svc.id);
      setServices((prev) => prev.filter((s) => s.id !== svc.id));
      if (editingServiceId === svc.id) {
        setEditingServiceId(null);
        setEditSvcForm(null);
      }
      showToast(`Deleted "${svc.name}" (past analytics preserved)`);
    } catch (err) {
      showToast(err.message || 'Could not delete service', 'error');
    }
  };

  const handleAddService = async (e) => {
    e.preventDefault();
    try {
      const created = await api.createService({
        ...newSvc,
        fee: Number(newSvc.fee),
        duration_minutes: Number(newSvc.duration_minutes),
      });
      setServices((prev) => [...prev, created]);
      setNewSvc({
        name: '',
        specialist_name: '',
        room_name: '',
        fee: 500,
        duration_minutes: Number(settings?.default_slot_duration || 30),
        description: '',
      });
      showToast(`Added "${created.name}"!`);
    } catch (err) {
      showToast(err.message || 'Could not add service', 'error');
    }
  };

  const handleTestWebhook = async () => {
    setSimRunning(true);
    setSimError('');
    setSimResult(null);
    try {
      const targetSvcId = Number(simForm.service_id || services[0]?.id);
      const res = await api.simulateWebhookBooking(settings.webhook_api_token, {
        name: simForm.name,
        phone: simForm.phone,
        service_id: targetSvcId,
        date: simForm.date,
        time_slot: simForm.time_slot,
        source: simForm.source,
      });
      setSimResult(res);
      showToast(`Webhook booked ${res.token_number} via ${simForm.source}!`);
    } catch (err) {
      setSimError(err.message || 'Webhook simulation failed');
    } finally {
      setSimRunning(false);
    }
  };

  const webhookEndpoint = `${window.location.origin}/api/webhooks/external-booking`;
  const curlSnippet = `curl -X POST "${webhookEndpoint}" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${settings?.webhook_api_token || 'sq_live_webhook_2026_demo'}" \\
  -d '{
    "name": "${simForm.name}",
    "phone": "${simForm.phone}",
    "service_id": ${simForm.service_id || services[0]?.id || 1},
    "date": "${simForm.date}",
    "time_slot": "${simForm.time_slot}",
    "source": "${simForm.source}"
  }'`;

  const handleCopyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curlSnippet);
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 2000);
    } catch {
      // ignore
    }
  };

  if (loading || !settings) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="h-72 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  const brandColor = settings.primary_color || '#4f46e5';

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-16 pt-6 sm:px-6">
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

      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Business Branding, Services &amp; Settings
          </h1>
          <p className="text-xs text-slate-500">
            Customize your booking website, QR poster, labels, colors, and service catalog for any local business
          </p>
        </div>
        <Link
          to="/"
          style={{ color: brandColor }}
          className="text-xs font-bold hover:underline"
        >
          Preview Public Booking Page &rarr;
        </Link>
      </div>

      {/* 1. Universal Business Presets (Clinic, Coaching, Salon, Custom) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-5 w-5" style={{ color: brandColor }} />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Quick Business Presets
            </h2>
            <p className="text-xs text-slate-500">
              Pick an industry starter template or choose <strong>Custom / Any Business</strong>, then fine-tune every label below.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {presets.map((p) => {
            const Icon = PRESET_ICONS[p.key] || Building2;
            const active = settings.business_type === p.key;
            return (
              <button
                key={p.key}
                type="button"
                disabled={Boolean(switching)}
                onClick={() => handlePresetSwitch(p.key)}
                style={
                  active
                    ? {
                        borderColor: brandColor,
                        backgroundColor: hexToRgba(brandColor, 0.07),
                        boxShadow: `0 0 0 2px ${hexToRgba(brandColor, 0.16)}`,
                      }
                    : undefined
                }
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                  active
                    ? ''
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <div
                    style={
                      active
                        ? { backgroundColor: brandColor, color: '#fff' }
                        : undefined
                    }
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      active ? '' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  {active && (
                    <span
                      style={{ backgroundColor: brandColor }}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                    >
                      <Check className="h-3 w-3" /> Active
                    </span>
                  )}
                </div>
                <div className="mt-3">
                  <h3 className="text-sm font-bold text-slate-900">{p.label}</h3>
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                    {p.sample_business_name}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap gap-1 border-t border-slate-100 pt-2.5 text-[10px] font-semibold text-slate-600">
                  <span className="rounded bg-slate-100 px-2 py-0.5">{p.specialist_label}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5">{p.fee_label}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5">
                    {p.default_slot_duration}m
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. TOP WORKSPACE: Business Profile & Branding + Active Services Editor */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Business Profile & Branding */}
        <form
          onSubmit={handleSaveSettings}
          className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6 sm:p-6"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Business Profile &amp; Branding
            </h2>
            <p className="text-xs text-slate-500">
              Updates your Booking Page, Token Card, QR Poster, TV Display, and Admin Desk
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Business Name *
              </label>
              <input
                type="text"
                required
                value={settings.business_name}
                onChange={(e) =>
                  setSettings({ ...settings, business_name: e.target.value })
                }
                placeholder="e.g., IronPeak Fitness Studio"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Business Category *
              </label>
              <input
                type="text"
                required
                value={settings.business_type_label}
                onChange={(e) =>
                  setSettings({ ...settings, business_type_label: e.target.value })
                }
                placeholder="e.g., Fitness Gym, Unisex Salon, Repair Shop"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tagline
            </label>
            <input
              type="text"
              value={settings.tagline || ''}
              onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
              placeholder="Short description shown on your booking header"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Address *
            </label>
            <input
              type="text"
              required
              value={settings.address}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Contact Phone
              </label>
              <input
                type="text"
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Business Timings
              </label>
              <input
                type="text"
                value={settings.timings_display}
                onChange={(e) =>
                  setSettings({ ...settings, timings_display: e.target.value })
                }
                placeholder="09:00 AM - 08:00 PM"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Slot Mins
              </label>
              <input
                type="number"
                min={5}
                max={180}
                value={settings.default_slot_duration}
                onChange={(e) =>
                  setSettings({ ...settings, default_slot_duration: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Slot Capacity
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={settings.slot_capacity}
                onChange={(e) =>
                  setSettings({ ...settings, slot_capacity: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Specialist Label
              </label>
              <input
                type="text"
                required
                value={settings.specialist_label}
                onChange={(e) =>
                  setSettings({ ...settings, specialist_label: e.target.value })
                }
                placeholder="Trainer / Staff"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Fee Label
              </label>
              <input
                type="text"
                required
                value={settings.fee_label}
                onChange={(e) =>
                  setSettings({ ...settings, fee_label: e.target.value })
                }
                placeholder="Price / Fee"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Primary Brand Color Picker */}
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
            <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Palette className="h-3.5 w-3.5" style={{ color: brandColor }} />
              Primary Brand Color
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {THEME_SWATCHES.map((sw) => {
                const picked =
                  (settings.primary_color || '').toLowerCase() === sw.hex.toLowerCase();
                return (
                  <button
                    key={sw.hex}
                    type="button"
                    onClick={() => setSettings({ ...settings, primary_color: sw.hex })}
                    title={sw.name}
                    style={{ backgroundColor: sw.hex }}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-white transition ${
                      picked ? 'ring-2 ring-slate-900 ring-offset-2' : 'hover:scale-105'
                    }`}
                  >
                    {picked && <Check className="h-4 w-4" />}
                  </button>
                );
              })}

              <div className="ml-auto flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Custom brand color picker"
                  value={brandColor}
                  onChange={(e) =>
                    setSettings({ ...settings, primary_color: e.target.value })
                  }
                  className="h-8 w-9 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
                />
                <input
                  type="text"
                  aria-label="Primary Brand Color Hex"
                  pattern="^#[0-9A-Fa-f]{6}$"
                  value={settings.primary_color || '#4f46e5'}
                  onChange={(e) =>
                    setSettings({ ...settings, primary_color: e.target.value })
                  }
                  className="w-24 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            style={{ backgroundColor: brandColor }}
            className="w-full rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60 sm:w-auto"
          >
            {saving ? 'Saving Branding...' : 'Save Branding & Profile'}
          </button>
        </form>

        {/* Right: Full Service Editor (Add, Edit, Pause/Resume, Delete) */}
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Active Services &amp;{' '}
                {settings.specialist_label === 'Faculty' ||
                settings.specialist_label === 'Staff'
                  ? settings.specialist_label
                  : `${settings.specialist_label}s`}
              </h2>
              <p className="text-xs text-slate-500">
                Edit details, pause visibility on booking page, or delete unused services
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
              {services.filter((s) => s.is_active).length} active
            </span>
          </div>

          <div className="space-y-2.5">
            {services.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                No services configured yet. Add your first service below.
              </div>
            ) : (
              services.map((svc) => {
                const isEditing = editingServiceId === svc.id;

                if (isEditing && editSvcForm) {
                  return (
                    <form
                      key={svc.id}
                      onSubmit={handleSaveEditService}
                      className="space-y-2.5 rounded-2xl border-2 bg-slate-50 p-4 text-xs"
                      style={{ borderColor: brandColor }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">Edit Service</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingServiceId(null);
                            setEditSvcForm(null);
                          }}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          required
                          placeholder="Service Name"
                          value={editSvcForm.name}
                          onChange={(e) =>
                            setEditSvcForm({ ...editSvcForm, name: e.target.value })
                          }
                          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          placeholder={`${settings.specialist_label} Name`}
                          value={editSvcForm.specialist_name}
                          onChange={(e) =>
                            setEditSvcForm({
                              ...editSvcForm,
                              specialist_name: e.target.value,
                            })
                          }
                          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          placeholder="Room / Desk"
                          value={editSvcForm.room_name}
                          onChange={(e) =>
                            setEditSvcForm({ ...editSvcForm, room_name: e.target.value })
                          }
                          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            required
                            min={0}
                            placeholder="Fee ₹"
                            value={editSvcForm.fee}
                            onChange={(e) =>
                              setEditSvcForm({ ...editSvcForm, fee: e.target.value })
                            }
                            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                          />
                          <input
                            type="number"
                            required
                            min={5}
                            placeholder="Mins"
                            value={editSvcForm.duration_minutes}
                            onChange={(e) =>
                              setEditSvcForm({
                                ...editSvcForm,
                                duration_minutes: e.target.value,
                              })
                            }
                            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                          />
                        </div>
                      </div>
                      <input
                        type="text"
                        placeholder="Short service description"
                        value={editSvcForm.description}
                        onChange={(e) =>
                          setEditSvcForm({ ...editSvcForm, description: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      />
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingServiceId(null);
                            setEditSvcForm(null);
                          }}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingSvc}
                          style={{ backgroundColor: brandColor }}
                          className="rounded-xl px-4 py-1.5 font-bold text-white"
                        >
                          {savingSvc ? 'Saving...' : 'Save Service'}
                        </button>
                      </div>
                    </form>
                  );
                }

                return (
                  <div
                    key={svc.id}
                    className={`rounded-2xl border p-3.5 text-xs transition ${
                      svc.is_active
                        ? 'border-slate-200 bg-slate-50/70'
                        : 'border-amber-200 bg-amber-50/40 opacity-85'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-slate-900">{svc.name}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              svc.is_active
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {svc.is_active ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-slate-500">
                          {svc.specialist_name} · {svc.room_name} · {svc.duration_minutes} mins
                        </p>
                        {svc.description && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            {svc.description}
                          </p>
                        )}
                      </div>
                      <span
                        className="shrink-0 font-extrabold"
                        style={{ color: brandColor }}
                      >
                        {formatINR(svc.fee)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-2.5">
                      <button
                        type="button"
                        onClick={() => startEditService(svc)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTogglePauseService(svc)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                          svc.is_active
                            ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {svc.is_active ? (
                          <>
                            <PauseCircle className="h-3 w-3" />
                            Pause
                          </>
                        ) : (
                          <>
                            <PlayCircle className="h-3 w-3" />
                            Resume
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteService(svc)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Add New Service Form */}
          <form
            onSubmit={handleAddService}
            className="space-y-2.5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-4"
          >
            <p className="text-xs font-bold text-slate-800">
              + Add New Service / {settings.specialist_label}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Service name"
                value={newSvc.name}
                onChange={(e) => setNewSvc({ ...newSvc, name: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                placeholder={`${settings.specialist_label} name`}
                value={newSvc.specialist_name}
                onChange={(e) =>
                  setNewSvc({ ...newSvc, specialist_name: e.target.value })
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                placeholder={`${settings.room_label || 'Room / Desk'} (e.g. Desk 2)`}
                value={newSvc.room_name}
                onChange={(e) => setNewSvc({ ...newSvc, room_name: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Fee ₹"
                  value={newSvc.fee}
                  onChange={(e) => setNewSvc({ ...newSvc, fee: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                />
                <input
                  type="number"
                  required
                  min={5}
                  placeholder="Mins"
                  value={newSvc.duration_minutes}
                  onChange={(e) =>
                    setNewSvc({ ...newSvc, duration_minutes: e.target.value })
                  }
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                />
              </div>
            </div>
            <input
              type="text"
              placeholder="Short description (optional)"
              value={newSvc.description}
              onChange={(e) => setNewSvc({ ...newSvc, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            />
            <button
              type="submit"
              style={{ backgroundColor: brandColor }}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Service
            </button>
          </form>
        </div>
      </div>

      {/* 3. Collapsible Advanced / Optional Integrations Accordion */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-slate-50 sm:px-6"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Webhook className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Advanced / Optional Integrations
              </h2>
              <p className="text-xs text-slate-500">
                Optional REST Webhook API for WhatsApp Bots, n8n workflows &amp; AI Voice Agents
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600">
            {showAdvanced ? (
              <>
                Hide <ChevronUp className="h-4 w-4" />
              </>
            ) : (
              <>
                Configure <ChevronDown className="h-4 w-4" />
              </>
            )}
          </span>
        </button>

        {showAdvanced && (
          <div className="space-y-5 border-t border-slate-100 bg-slate-50/40 p-5 sm:p-6">
            {/* Webhook Token Row */}
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                  Webhook API Token (POST /api/webhooks/external-booking)
                </label>
                <input
                  type="text"
                  minLength={8}
                  value={settings.webhook_api_token || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, webhook_api_token: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-xs"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveSettings}
                disabled={saving}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                Save Token
              </button>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Simulator Controls */}
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-6">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                    <Bot className="h-4 w-4 text-emerald-600" />
                    Live Webhook Simulator
                  </h3>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                    Inserts into DB
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Channel Source
                    </label>
                    <select
                      value={simForm.source}
                      onChange={(e) =>
                        setSimForm({ ...simForm, source: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="AI_Call">AI_Call</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Time Slot
                    </label>
                    <input
                      type="text"
                      value={simForm.time_slot}
                      onChange={(e) =>
                        setSimForm({ ...simForm, time_slot: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Customer Name
                    </label>
                    <input
                      type="text"
                      value={simForm.name}
                      onChange={(e) =>
                        setSimForm({ ...simForm, name: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      value={simForm.phone}
                      onChange={(e) =>
                        setSimForm({ ...simForm, phone: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Service
                  </label>
                  <select
                    value={simForm.service_id}
                    onChange={(e) =>
                      setSimForm({ ...simForm, service_id: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.specialist_name})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={simRunning}
                  onClick={handleTestWebhook}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {simRunning ? 'Sending Webhook...' : 'Test Webhook Booking'}
                </button>

                {simError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                    {simError}
                  </div>
                )}

                {simResult && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                    <p className="font-bold">
                      201 Created — Token {simResult.token_number} ({simResult.booking_ref})
                    </p>
                    <p className="mt-1">
                      Source: <strong>{simResult.booking?.source}</strong> · Est. Wait:{' '}
                      <strong>~{simResult.estimated_wait_minutes} mins</strong>
                    </p>
                  </div>
                )}
              </div>

              {/* API Docs & cURL Snippet */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950 p-4 text-slate-200 lg:col-span-6">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-300">
                      cURL / n8n Webhook Example
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCurl}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedCurl ? 'Copied!' : 'Copy cURL'}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
                    {curlSnippet}
                  </pre>
                </div>
                <p className="mt-3 text-[11px] text-slate-400">
                  Send <code className="text-slate-200">X-API-Key</code> or{' '}
                  <code className="text-slate-200">Authorization: Bearer &lt;token&gt;</code>.
                  Returns <code className="text-slate-200">token_number</code> and{' '}
                  <code className="text-slate-200">estimated_wait_minutes</code>.
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
