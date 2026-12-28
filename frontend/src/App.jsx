import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { DiagnosticProvider } from './context/DiagnosticContext';
import MainLayout from './components/layout/MainLayout';
import ErrorBoundary from './components/shared/ErrorBoundary';
import LoadingSpinner from './components/shared/LoadingSpinner';
import { ProtectedRoute, AdminRoute } from './components/shared/RouteGuards';

import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';

const NetworkDiagPage = lazy(() => import('./pages/NetworkDiagPage'));
const MouseDiagPage = lazy(() => import('./pages/MouseDiagPage'));
const KeyboardDiagPage = lazy(() => import('./pages/KeyboardDiagPage'));
const AudioDiagPage = lazy(() => import('./pages/AudioDiagPage'));
const MonitorDiagPage = lazy(() => import('./pages/MonitorDiagPage'));
const ComputeDiagPage = lazy(() => import('./pages/ComputeDiagPage'));
const PeripheralsDiagPage = lazy(() => import('./pages/PeripheralsDiagPage'));
const StorageDiagPage = lazy(() => import('./pages/StorageDiagPage'));
const SensorsDiagPage = lazy(() => import('./pages/SensorsDiagPage'));
const SystemDiagPage = lazy(() => import('./pages/SystemDiagPage'));

const ForumPage = lazy(() => import('./pages/ForumPage'));
const ForumPostPage = lazy(() => import('./pages/ForumPostPage'));
const SolutionsPage = lazy(() => import('./pages/SolutionsPage'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const DonatePage = lazy(() => import('./pages/DonatePage'));

const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));

const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminTicketsPage = lazy(() => import('./pages/admin/AdminTicketsPage'));
const AdminSolutionsPage = lazy(() => import('./pages/admin/AdminSolutionsPage'));
const AdminAuditLogsPage = lazy(() => import('./pages/admin/AdminAuditLogsPage'));

function PageFallback() {
  return (
    <div className="page" style={{ display: 'flex', justifyContent: 'center', padding: '5rem 0' }}>
      <LoadingSpinner label="Loading…" />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <DiagnosticProvider>
        <BrowserRouter>
          <ErrorBoundary>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route element={<MainLayout />}>
                  <Route path="/" element={<HomePage />} />

                  <Route path="/network" element={<NetworkDiagPage />} />
                  <Route path="/mouse" element={<MouseDiagPage />} />
                  <Route path="/keyboard" element={<KeyboardDiagPage />} />
                  <Route path="/audio" element={<AudioDiagPage />} />
                  <Route path="/monitor" element={<MonitorDiagPage />} />
                  <Route path="/compute" element={<ComputeDiagPage />} />
                  <Route path="/peripherals" element={<PeripheralsDiagPage />} />
                  <Route path="/storage" element={<StorageDiagPage />} />
                  <Route path="/sensors" element={<SensorsDiagPage />} />
                  <Route path="/system" element={<SystemDiagPage />} />

                  <Route path="/forum" element={<ForumPage />} />
                  <Route path="/forum/:postId" element={<ForumPostPage />} />
                  <Route path="/solutions" element={<SolutionsPage />} />
                  <Route path="/support" element={<SupportPage />} />
                  <Route path="/donate" element={<DonatePage />} />

                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route
                    path="/account"
                    element={
                      <ProtectedRoute>
                        <AccountPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/admin"
                    element={
                      <AdminRoute>
                        <AdminDashboard />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/tickets"
                    element={
                      <AdminRoute>
                        <AdminTicketsPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/solutions"
                    element={
                      <AdminRoute>
                        <AdminSolutionsPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/audit-logs"
                    element={
                      <AdminRoute>
                        <AdminAuditLogsPage />
                      </AdminRoute>
                    }
                  />

                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </BrowserRouter>
      </DiagnosticProvider>
    </AuthProvider>
  );
}
