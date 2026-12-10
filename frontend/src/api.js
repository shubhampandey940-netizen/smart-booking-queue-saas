const TOKEN_KEY = 'smartqueue_admin_token';
const USER_KEY = 'smartqueue_admin_user';
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function getLocalTodayISO() {
  return shiftLocalDateISO(0);
}

export function shiftLocalDateISO(offsetDays = 0) {
  const now = new Date();
  const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getBrandColor(business) {
  const c = business?.primary_color || '#4f46e5';
  return /^#[0-9A-Fa-f]{6}$/.test(c) ? c : '#4f46e5';
}

export function darkenHex(hex, amount = 0.22) {
  const clean = (hex || '#4f46e5').replace('#', '');
  if (clean.length !== 6) return '#312e81';
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.round(((num >> 16) & 255) * (1 - amount)));
  const g = Math.max(0, Math.round(((num >> 8) & 255) * (1 - amount)));
  const b = Math.max(0, Math.round((num & 255) * (1 - amount)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function hexToRgba(hex, alpha = 0.12) {
  const clean = (hex || '#4f46e5').replace('#', '');
  if (clean.length !== 6) return `rgba(79, 70, 229, ${alpha})`;
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getUpcomingDates(days = 7) {
  const result = [];
  const base = new Date();
  for (let i = 0; i < days; i++) {
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    const iso = `${y}-${m}-${d}`;
    const label =
      i === 0
        ? 'Today'
        : i === 1
          ? 'Tomorrow'
          : dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    const sub = dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    result.push({ iso, label, sub });
  }
  return result;
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getAuthUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuth(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }
  if (options.auth) {
    const token = getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 401 && options.auth) {
    clearAuth();
    if (window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login') {
      window.location.href = '/admin/login';
    }
  }

  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    if (contentType.includes('application/json')) {
      const errData = await response.json();
      if (typeof errData.detail === 'string') {
        message = errData.detail;
      } else if (Array.isArray(errData.detail) && errData.detail[0]?.msg) {
        message = errData.detail[0].msg;
      }
    }
    throw new Error(message);
  }

  if (contentType.includes('application/json')) {
    return response.json();
  }
  return response;
}

export const api = {
  getPublicBusiness: () => request('/api/public/business'),
  getPublicServices: () => request('/api/public/services'),
  getPublicSlots: (date, serviceId) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (serviceId) params.set('service_id', String(serviceId));
    return request(`/api/public/slots?${params.toString()}`);
  },
  createPublicBooking: (payload) =>
    request('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getLiveQueue: (date) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    return request(`/api/queue/live?${params.toString()}`);
  },
  lookupQueue: (query, date) => {
    const params = new URLSearchParams({ query });
    if (date) params.set('date', date);
    return request(`/api/queue/lookup?${params.toString()}`);
  },

  login: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  getAdminQueue: (date, status, search) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (status && status !== 'All') params.set('status', status);
    if (search) params.set('search', search);
    return request(`/api/admin/queue?${params.toString()}`, { auth: true });
  },
  callNextToken: (date) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    return request(`/api/admin/queue/call-next?${params.toString()}`, {
      method: 'POST',
      auth: true,
    });
  },
  updateBookingStatus: (bookingId, status) =>
    request(`/api/admin/bookings/${bookingId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
      auth: true,
    }),
  createQuickBooking: (payload) =>
    request('/api/admin/quick-booking', {
      method: 'POST',
      body: JSON.stringify(payload),
      auth: true,
    }),
  getAnalytics: (date) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    return request(`/api/admin/analytics?${params.toString()}`, { auth: true });
  },
  downloadDailyReport: async (date) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    const token = getAuthToken();
    const res = await fetch(`${API_BASE_URL}/api/admin/analytics/export?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Failed to export report');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smartqueue-daily-report-${date || getLocalTodayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
  getSettings: () => request('/api/admin/settings', { auth: true }),
  updateSettings: (payload) =>
    request('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
      auth: true,
    }),
  switchPreset: (business_type) =>
    request('/api/admin/settings/preset', {
      method: 'POST',
      body: JSON.stringify({ business_type }),
      auth: true,
    }),
  createService: (payload) =>
    request('/api/admin/services', {
      method: 'POST',
      body: JSON.stringify(payload),
      auth: true,
    }),
  updateService: (serviceId, payload) =>
    request(`/api/admin/services/${serviceId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
      auth: true,
    }),
  deleteService: (serviceId) =>
    request(`/api/admin/services/${serviceId}`, {
      method: 'DELETE',
      auth: true,
    }),
  simulateWebhookBooking: (apiToken, payload) =>
    request('/api/webhooks/external-booking', {
      method: 'POST',
      headers: { 'X-API-Key': apiToken },
      body: JSON.stringify(payload),
    }),
};

export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function buildWhatsAppTokenShareUrl(booking, business) {
  const trackUrl = `${window.location.origin}/queue-display?token=${encodeURIComponent(booking.token_number)}`;
  const msg = [
    `*${business?.business_name || 'SmartQueue'}* - Booking Confirmed`,
    `Token: *${booking.token_number}*`,
    `Ref ID: ${booking.booking_ref}`,
    `Service: ${booking.service_name}`,
    `${business?.specialist_label || 'Specialist'}: ${booking.specialist_name} (${booking.room_name})`,
    `Date & Slot: ${booking.booking_date} at ${booking.time_slot}`,
    `Est. Wait: ~${booking.estimated_wait_minutes} mins`,
    `Live Queue: ${trackUrl}`,
  ].join('\n');
  const digits = String(booking.phone || '').replace(/\D/g, '');
  const target = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
}

export function buildWhatsAppTurnAlertUrl(booking, business) {
  const trackUrl = `${window.location.origin}/queue-display?token=${encodeURIComponent(booking.token_number)}`;
  const msg = [
    `Hello ${booking.customer_name},`,
    `Your turn at *${business?.business_name || 'our center'}* for Token *${booking.token_number}* (${booking.service_name}) is coming up next!`,
    `Please proceed toward *${booking.room_name}* (${booking.specialist_name}).`,
    `Check live queue: ${trackUrl}`,
  ].join('\n');
  const digits = String(booking.phone || '').replace(/\D/g, '');
  const target = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
}
