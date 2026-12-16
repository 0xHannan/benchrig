import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { DiagnosticProvider } from './context/DiagnosticContext';
import MainLayout from './components/layout/MainLayout';

import HomePage from './pages/HomePage';
import NetworkDiagPage from './pages/NetworkDiagPage';
import MouseDiagPage from './pages/MouseDiagPage';
import KeyboardDiagPage from './pages/KeyboardDiagPage';
import AudioDiagPage from './pages/AudioDiagPage';
import MonitorDiagPage from './pages/MonitorDiagPage';
import ComputeDiagPage from './pages/ComputeDiagPage';
import ReportPage from './pages/ReportPage';

import ForumPage from './pages/ForumPage';
import ForumPostPage from './pages/ForumPostPage';
import SolutionsPage from './pages/SolutionsPage';
import SupportPage from './pages/SupportPage';
import DonatePage from './pages/DonatePage';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import AccountPage from './pages/AccountPage';

import AdminDashboard from './pages/admin/AdminDashboard';
import AdminTicketsPage from './pages/admin/AdminTicketsPage';
import AdminSolutionsPage from './pages/admin/AdminSolutionsPage';
import AdminAuditLogsPage from './pages/admin/AdminAuditLogsPage';

import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <AuthProvider>
      <DiagnosticProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />

              <Route path="/network" element={<NetworkDiagPage />} />
              <Route path="/mouse" element={<MouseDiagPage />} />
              <Route path="/keyboard" element={<KeyboardDiagPage />} />
              <Route path="/audio" element={<AudioDiagPage />} />
              <Route path="/monitor" element={<MonitorDiagPage />} />
              <Route path="/compute" element={<ComputeDiagPage />} />

              <Route path="/report" element={<ReportPage />} />
              <Route path="/forum" element={<ForumPage />} />
              <Route path="/forum/:postId" element={<ForumPostPage />} />
              <Route path="/solutions" element={<SolutionsPage />} />
              <Route path="/support" element={<SupportPage />} />
              <Route path="/donate" element={<DonatePage />} />

              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/account" element={<AccountPage />} />

              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/tickets" element={<AdminTicketsPage />} />
              <Route path="/admin/solutions" element={<AdminSolutionsPage />} />
              <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />

              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </DiagnosticProvider>
    </AuthProvider>
  );
}
