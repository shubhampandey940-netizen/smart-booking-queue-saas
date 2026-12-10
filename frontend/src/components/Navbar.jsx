import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarPlus,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { clearAuth, darkenHex, getAuthToken, getBrandColor, hexToRgba } from '../api';

export default function Navbar({ business }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isLoggedIn = Boolean(getAuthToken());

  const brandColor = getBrandColor(business);
  const brandDark = darkenHex(brandColor, 0.2);

  const handleLogout = () => {
    clearAuth();
    setMobileOpen(false);
    navigate('/admin/login');
  };

  const navItems = [
    { to: '/', label: 'Book Token', icon: CalendarPlus },
    { to: '/queue-display', label: 'Live TV Board', icon: Monitor },
    ...(isLoggedIn
      ? [
          { to: '/admin', label: 'Queue Desk', icon: LayoutDashboard },
          { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
          { to: '/admin/settings', label: 'Settings', icon: Settings },
        ]
      : [{ to: '/admin/login', label: 'Admin Login', icon: ShieldCheck }]),
  ];

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    if (path === '/admin') return location.pathname === '/admin';
    return location.pathname.startsWith(path);
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link to="/" className="flex min-w-0 flex-1 items-center gap-2.5 md:flex-initial">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
            style={{
              background: `linear-gradient(135deg, ${brandColor}, ${brandDark})`,
            }}
          >
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
                {business?.business_name || 'SmartQueue SaaS'}
              </span>
            </div>
            <p className="truncate text-[11px] font-medium text-slate-500">
              {business?.business_type_label || 'Smart Booking & Live Queue'}
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1.5 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                style={
                  active
                    ? { backgroundColor: hexToRgba(brandColor, 0.11), color: brandColor }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active ? '' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
          {isLoggedIn && (
            <button
              type="button"
              onClick={handleLogout}
              className="ml-1 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          )}
        </nav>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-slate-100 bg-white px-4 pb-4 pt-2 md:hidden">
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  style={
                    active
                      ? { backgroundColor: hexToRgba(brandColor, 0.11), color: brandColor }
                      : undefined
                  }
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                    active ? '' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
            {isLoggedIn && (
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
