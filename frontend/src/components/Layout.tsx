import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  BellRing,
  CalendarCheck2,
  CloudOff,
  Download,
  FileSpreadsheet,
  ListChecks,
  RefreshCw,
  UserCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isAndroidApp } from '../utils/nativeBridge';
import { AccountModal } from './Modals';

const NAV_ITEMS = [
  { to: '/', label: 'Daily', icon: CalendarCheck2 },
  { to: '/stats', label: 'Stats', icon: BarChart3 },
  { to: '/reports', label: 'Reports', icon: FileSpreadsheet },
  { to: '/manage', label: 'Manage', icon: ListChecks },
];

export function Layout() {
  const { user, isOnline, isSyncing, pendingSyncCount, syncNow, toast, clearToast } = useApp();
  const [accountOpen, setAccountOpen] = useState(false);

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-[#F8FAFC] text-[#0F172A] overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200/80 z-30">
        <div className="px-5 py-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center font-bold text-lg shrink-0">
            A
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-base text-[#0F172A] truncate">AttendTrack</h1>
            <p className="text-xs text-[#475569] truncate">{user?.display_name}</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl font-medium text-sm transition ${
                  isActive
                    ? 'bg-indigo-50 text-[#4F46E5] font-semibold'
                    : 'text-[#475569] hover:bg-slate-50 hover:text-[#0F172A]'
                }`
              }
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-100 space-y-2">
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            className="w-full flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl text-sm font-medium text-[#475569] hover:bg-slate-50"
          >
            <UserCircle2 className="w-5 h-5 shrink-0 text-[#4F46E5]" />
            <span className="truncate">Goal: {user?.target_percent ?? 75}% • Account</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200/80 safe-top">
          <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="md:hidden w-8 h-8 rounded-lg bg-[#4F46E5] text-white flex items-center justify-center font-bold text-sm shrink-0">
                A
              </div>
              <div className="min-w-0">
                <p className="font-bold text-base text-[#0F172A] leading-tight truncate">
                  AttendTrack
                </p>
                <p className="text-[11px] text-[#475569] truncate">
                  {user?.display_name} •{' '}
                  {!isOnline
                    ? `Offline${pendingSyncCount > 0 ? ` (${pendingSyncCount} pending)` : ''}`
                    : isSyncing
                    ? 'Syncing...'
                    : pendingSyncCount > 0
                    ? `${pendingSyncCount} pending sync`
                    : 'Synced'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {!isOnline ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-medium">
                  <CloudOff className="w-3.5 h-3.5" />
                  <span>Offline</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  aria-label="Sync now"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:bg-slate-100"
                >
                  <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-[#4F46E5]' : ''}`} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                aria-label={isAndroidApp() ? 'Reminder settings' : 'Install Android App'}
                className="min-h-[40px] px-2.5 rounded-xl bg-indigo-50 text-[#4F46E5] text-xs font-semibold flex items-center gap-1 hover:bg-indigo-100"
              >
                {isAndroidApp() ? (
                  <>
                    <BellRing className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden xs:inline">Alarm</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>APK</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                aria-label="Account and settings"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:bg-slate-100"
              >
                <UserCircle2 className="w-6 h-6 text-[#4F46E5]" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 pt-4 pb-24 md:pb-8 min-w-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200/90 safe-bottom"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition ${
                  isActive ? 'text-[#4F46E5] font-semibold' : 'text-[#475569]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`px-3 py-1 rounded-full transition ${
                      isActive ? 'bg-indigo-50' : ''
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-16 inset-x-4 md:left-auto md:right-6 md:max-w-sm z-40 flex justify-center md:justify-end pointer-events-none">
          <button
            type="button"
            onClick={clearToast}
            className={`pointer-events-auto max-w-full text-left px-4 py-2.5 rounded-2xl shadow-lg text-sm font-medium border flex items-center justify-between gap-2 ${
              toast.type === 'error'
                ? 'bg-red-50 text-[#DC2626] border-red-200'
                : toast.type === 'success'
                ? 'bg-green-50 text-[#16A34A] border-green-200'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            <span className="break-words min-w-0">{toast.text}</span>
          </button>
        </div>
      )}

      <AccountModal isOpen={accountOpen} onClose={() => setAccountOpen(false)} />
    </div>
  );
}
