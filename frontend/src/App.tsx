import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { AuthPage } from './pages/AuthPage';
import { DailyPage } from './pages/DailyPage';
import { ManagePage } from './pages/ManagePage';
import { ReportsPage } from './pages/ReportsPage';
import { StatsPage } from './pages/StatsPage';

function AppRoutes() {
  const { user, isLoadingSession } = useApp();

  if (isLoadingSession) {
    return (
      <div className="min-h-dvh bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-3">
          <div className="h-14 rounded-2xl bg-white animate-pulse border border-slate-200/70" />
          <div className="h-32 rounded-2xl bg-white animate-pulse border border-slate-200/70" />
          <div className="h-32 rounded-2xl bg-white animate-pulse border border-slate-200/70" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<DailyPage />} />
        <Route path="/stats" element={<StatsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/manage" element={<ManagePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  );
}
