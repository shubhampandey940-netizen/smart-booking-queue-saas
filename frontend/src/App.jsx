import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api, getAuthToken } from './api';
import Navbar from './components/Navbar';
import AdminDashboard from './pages/AdminDashboard';
import AdminLogin from './pages/AdminLogin';
import AnalyticsPage from './pages/AnalyticsPage';
import BookingPortal from './pages/BookingPortal';
import QueueDisplay from './pages/QueueDisplay';
import SettingsPage from './pages/SettingsPage';

function ProtectedRoute({ children }) {
  if (!getAuthToken()) {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
}

export default function App() {
  const [business, setBusiness] = useState(null);

  useEffect(() => {
    api
      .getPublicBusiness()
      .then((res) => setBusiness(res.business))
      .catch(() => {});
  }, []);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50">
        <Navbar business={business} />
        <Routes>
          <Route
            path="/"
            element={<BookingPortal onBusinessLoaded={setBusiness} />}
          />
          <Route path="/queue-display" element={<QueueDisplay />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminDashboard onBusinessLoaded={setBusiness} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <ProtectedRoute>
                <AnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <ProtectedRoute>
                <SettingsPage onBusinessLoaded={setBusiness} />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
