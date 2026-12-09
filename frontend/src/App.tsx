import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CalendarCheck2, Loader2 } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { AuthPage } from './pages/AuthPage';
import { DailyPage } from './pages/DailyPage';
import { ManagePage } from './pages/ManagePage';
import { ReportsPage } from './pages/ReportsPage';
import { StatsPage } from './pages/StatsPage';

function SessionLoadingSplash() {
  const [slowWake, setSlowWake] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlowWake(true), 3000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-dvh bg-[#F8FAFC] flex items-center justify-center p-4 safe-top safe-bottom">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-sm border border-slate-200/80 p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-indigo-100 text-[#4F46E5] flex items-center justify-center mx-auto">
          <CalendarCheck2 className="w-7 h-7" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">AttendTrack</h1>
          <p className="text-xs text-[#475569] mt-1 flex items-center justify-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4F46E5]" />
            <span>
              {slowWake
                ? 'Waking up cloud server (~30s on first open)...'
                : 'Loading your attendance workspace...'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { user, isLoadingSession } = useApp();

  if (isLoadingSession) {
    return <SessionLoadingSplash />;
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
