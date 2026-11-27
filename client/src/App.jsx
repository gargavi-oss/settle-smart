import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import LandingPage from './pages/LandingPage.jsx';
import { LoginPage, RegisterPage, ForgotPasswordPage } from './pages/AuthPages.jsx';
import MatchFinderPage from './pages/MatchFinderPage.jsx';
import MapExplorePage from './pages/MapExplorePage.jsx';
import ComparePage from './pages/ComparePage.jsx';
import PropertiesPage from './pages/PropertiesPage.jsx';
import LandlordDashboardPage from './pages/LandlordDashboardPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import EmployerDashboardPage from './pages/EmployerDashboardPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';

function ProtectedRoute({ children, allowedRoles = null }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="p-10 text-center text-sm text-[#64748B]">Loading session...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="max-w-lg mx-auto mt-16 bg-white border border-[#E2E8F0] rounded-xl p-6 text-center space-y-2">
        <h2 className="text-lg font-bold text-[#0F172A]">Access Denied</h2>
        <p className="text-sm text-[#64748B]">
          Your account role ({user.role}) does not have permission to view this page.
        </p>
      </div>
    );
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
          <Navbar />
          <main>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/dashboard" element={<MatchFinderPage />} />
              <Route path="/map" element={<MapExplorePage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/properties" element={<PropertiesPage />} />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/landlord"
                element={
                  <ProtectedRoute allowedRoles={['landlord', 'admin']}>
                    <LandlordDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employer"
                element={
                  <ProtectedRoute allowedRoles={['employer', 'admin']}>
                    <EmployerDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
