import { useEffect, useState } from 'react';
import {
  BellRing,
  Clock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Volume2,
  X,
} from 'lucide-react';
import type { TrackableCategory, TrackableItem } from '../types';
import { useApp } from '../context/AppContext';
import {
  computeDurationMinutes,
  formatHoursLabel,
  formatTimeRange,
} from '../utils/attendanceCalculator';
import {
  REMINDER_SOUNDS,
  getNativeAppVersion,
  getNativeReminderConfig,
  isAndroidApp,
  openNativeExactAlarmSettings,
  previewNativeSound,
  requestNativeNotificationPermission,
  saveNativeReminderConfig,
  sendNativeTestNotification,
  triggerNativeUpdateCheck,
} from '../utils/nativeBridge';
import { ApkDownloadCard } from './ApkDownloadCard';

interface TrackableModalProps {
  isOpen: boolean;
  initialCategory: TrackableCategory;
  editingItem: TrackableItem | null;
  onClose: () => void;
}

export function TrackableModal({
  isOpen,
  initialCategory,
  editingItem,
  onClose,
}: TrackableModalProps) {
  const { addTrackable, editTrackable, showToast } = useApp();
  const [name, setName] = useState('');
  const [codeOrTag, setCodeOrTag] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [category, setCategory] = useState<TrackableCategory>(initialCategory);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setName(editingItem.name);
      setCodeOrTag(editingItem.code_or_tag);
      setStartTime(editingItem.start_time ?? '');
      setEndTime(editingItem.end_time ?? '');
      setCategory(editingItem.category);
    } else {
      setName('');
      setCodeOrTag('');
      setStartTime('');
      setEndTime('');
      setCategory(initialCategory);
    }
  }, [isOpen, editingItem, initialCategory]);

  if (!isOpen) return null;

  const isFixedTask = category === 'FIXED_TASK';
  const hasPartialTime = isFixedTask && (Boolean(startTime) !== Boolean(endTime));
  const durationMinutes =
    isFixedTask && startTime && endTime
      ? computeDurationMinutes(startTime, endTime)
      : 0;
  const hasSameTime =
    isFixedTask && Boolean(startTime) && Boolean(endTime) && durationMinutes <= 0;
  const isOvernight =
    isFixedTask && Boolean(startTime) && Boolean(endTime) && endTime < startTime;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (hasPartialTime) {
      showToast('Please select both Start Time and End Time (or clear both).', 'error');
      return;
    }
    if (hasSameTime) {
      showToast('Start time and End time cannot be the same.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const nextStart = isFixedTask ? startTime : '';
      const nextEnd = isFixedTask ? endTime : '';
      if (editingItem) {
        await editTrackable(editingItem, trimmed, codeOrTag.trim(), nextStart, nextEnd);
      } else {
        await addTrackable(trimmed, category, codeOrTag.trim(), nextStart, nextEnd);
      }
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save item.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-xl p-5 safe-bottom">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-bold text-[#0F172A] truncate">
            {editingItem
              ? `Edit ${editingItem.category === 'LECTURE' ? 'Subject' : 'Fixed Task'}`
              : `Add ${category === 'LECTURE' ? 'Subject' : 'Fixed Task'}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!editingItem && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCategory('LECTURE')}
                className={`min-h-[44px] rounded-xl font-semibold text-sm border transition ${
                  category === 'LECTURE'
                    ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                    : 'bg-slate-50 text-[#475569] border-slate-200 hover:bg-slate-100'
                }`}
              >
                College Lecture
              </button>
              <button
                type="button"
                onClick={() => setCategory('FIXED_TASK')}
                className={`min-h-[44px] rounded-xl font-semibold text-sm border transition ${
                  category === 'FIXED_TASK'
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 text-[#475569] border-slate-200 hover:bg-slate-100'
                }`}
              >
                Fixed Task
              </button>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#475569] mb-1">
              {category === 'LECTURE' ? 'Subject Name' : 'Fixed Task Name'}
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                category === 'LECTURE'
                  ? 'e.g., Data Structures'
                  : 'e.g., CMAT Quant / Learning Tracker'
              }
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#475569] mb-1">
              Short Code / Tag (optional)
            </label>
            <input
              type="text"
              maxLength={30}
              value={codeOrTag}
              onChange={(e) => setCodeOrTag(e.target.value)}
              placeholder={category === 'LECTURE' ? 'e.g., CS-301' : 'e.g., CMAT / Daily'}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>

          {isFixedTask && (
            <div className="rounded-2xl bg-teal-50/70 border border-teal-200/80 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-teal-800 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Daily Fixed Schedule (Start &amp; End Time)</span>
                </span>
                {(startTime || endTime) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartTime('');
                      setEndTime('');
                    }}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-teal-200 bg-white px-2.5 py-2 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-teal-200 bg-white px-2.5 py-2 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              {durationMinutes > 0 && (
                <p className="text-xs font-semibold text-teal-800 bg-white/80 rounded-xl px-3 py-1.5 border border-teal-200/70">
                  {formatTimeRange(startTime, endTime)}
                  {isOvernight ? ' (next day)' : ''} •{' '}
                  <strong>{formatHoursLabel(durationMinutes)}</strong> / day
                </p>
              )}
              {hasSameTime && (
                <p className="text-xs font-semibold text-[#DC2626]">
                  Start time and End time cannot be the same.
                </p>
              )}
              {hasPartialTime && (
                <p className="text-xs font-medium text-amber-800">
                  Select both Start and End time to calculate hours.
                </p>
              )}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 font-medium text-[#475569] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !name.trim() || hasPartialTime || hasSameTime}
              className={`flex-1 min-h-[44px] rounded-xl text-white font-semibold disabled:opacity-50 ${
                isFixedTask
                  ? 'bg-teal-600 hover:bg-teal-700'
                  : 'bg-[#4F46E5] hover:bg-indigo-700'
              }`}
            >
              {submitting ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AccountModal({ isOpen, onClose }: AccountModalProps) {
  const { user, updateTargetPercent, logout, showToast } = useApp();
  const [goal, setGoal] = useState(user?.target_percent ?? 75);
  const inAndroidApp = isAndroidApp();
  const appVersion = inAndroidApp ? getNativeAppVersion() : null;

  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('20:30');
  const [soundId, setSoundId] = useState('bell');
  const [hasNotifPerm, setHasNotifPerm] = useState(true);
  const [canExactAlarm, setCanExactAlarm] = useState(true);

  const syncNativeConfig = () => {
    if (!inAndroidApp) return;
    const cfg = getNativeReminderConfig();
    setReminderEnabled(cfg.enabled);
    setReminderTime(
      `${String(cfg.hour).padStart(2, '0')}:${String(cfg.minute).padStart(2, '0')}`
    );
    setSoundId(cfg.soundId || 'bell');
    setHasNotifPerm(cfg.hasNotificationPermission);
    setCanExactAlarm(cfg.canScheduleExactAlarms);
  };

  useEffect(() => {
    if (isOpen && user) {
      setGoal(user.target_percent);
      syncNativeConfig();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const handleSave = async () => {
    await updateTargetPercent(goal);
    if (inAndroidApp) {
      const [hh, mm] = reminderTime.split(':').map(Number);
      const res = saveNativeReminderConfig(
        reminderEnabled,
        Number.isFinite(hh) ? hh : 20,
        Number.isFinite(mm) ? mm : 30,
        soundId
      );
      if (!res.ok) {
        if (res.needsPermission) {
          requestNativeNotificationPermission();
        } else if (res.needsExactAlarm) {
          openNativeExactAlarmSettings();
        }
        showToast(res.message || 'Please allow notification permission.', 'error');
        syncNativeConfig();
        return;
      }
      if (reminderEnabled) {
        showToast(`Offline alarm set for ${reminderTime} (${soundId}).`, 'success');
      }
    }
    onClose();
  };

  const handleTestNotification = () => {
    const res = sendNativeTestNotification(soundId);
    if (!res.ok) {
      if (res.needsPermission) requestNativeNotificationPermission();
      showToast(res.message || 'Allow notification permission first.', 'error');
      syncNativeConfig();
      return;
    }
    showToast('Test notification sent!', 'success');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl shadow-xl p-5 safe-bottom space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#0F172A]">Account, Goal &amp; App</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
          <p className="font-semibold text-[#0F172A] truncate">{user.display_name}</p>
          <p className="text-sm text-[#475569] truncate">{user.email}</p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="goal-range" className="text-sm font-medium text-[#475569]">
              Minimum Attendance Goal
            </label>
            <span className="text-sm font-bold text-[#4F46E5]">{goal}%</span>
          </div>
          <input
            id="goal-range"
            type="range"
            min={50}
            max={95}
            step={5}
            value={goal}
            onChange={(e) => setGoal(Number(e.target.value))}
            className="w-full accent-[#4F46E5] min-h-[44px]"
          />
          <div className="flex justify-between text-xs text-[#475569]">
            <span>50%</span>
            <span>75% (Default)</span>
            <span>95%</span>
          </div>
        </div>

        {inAndroidApp ? (
          <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/80 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-sm text-[#0F172A] flex items-center gap-1.5">
                  <BellRing className="w-4 h-4 text-[#4F46E5] shrink-0" />
                  <span>Daily Attendance Reminder</span>
                </p>
                <p className="text-[11px] text-[#475569]">
                  Works 100% offline &amp; when app is closed
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reminderEnabled}
                onClick={() => setReminderEnabled((prev) => !prev)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                  reminderEnabled ? 'bg-[#4F46E5]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    reminderEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {(!hasNotifPerm || !canExactAlarm) && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 space-y-2">
                <p className="text-[11px] font-medium text-amber-900 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>Permission needed for exact offline alarms.</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {!hasNotifPerm && (
                    <button
                      type="button"
                      onClick={() => {
                        requestNativeNotificationPermission();
                        window.setTimeout(syncNativeConfig, 800);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                    >
                      Allow Notifications
                    </button>
                  )}
                  {!canExactAlarm && (
                    <button
                      type="button"
                      onClick={() => openNativeExactAlarmSettings()}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                    >
                      Allow Exact Alarm
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Reminder Time
                </label>
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-indigo-200 bg-white px-2.5 py-1.5 text-base text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Alarm Sound
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={soundId}
                    onChange={(e) => setSoundId(e.target.value)}
                    className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-indigo-200 bg-white px-2 text-sm text-[#0F172A]"
                  >
                    {REMINDER_SOUNDS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => previewNativeSound(soundId)}
                    aria-label="Preview sound"
                    className="min-h-[42px] min-w-[42px] rounded-xl bg-white border border-indigo-200 flex items-center justify-center text-[#4F46E5]"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleTestNotification}
                className="text-xs font-semibold text-[#4F46E5] hover:underline py-1"
              >
                Send Test Notification
              </button>
              <button
                type="button"
                onClick={() => triggerNativeUpdateCheck()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569] hover:text-[#0F172A] py-1"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Check Update{appVersion ? ` (v${appVersion.versionName})` : ''}</span>
              </button>
            </div>
          </div>
        ) : (
          <ApkDownloadCard compact />
        )}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleSave}
            className="w-full min-h-[44px] rounded-xl bg-[#4F46E5] text-white font-semibold hover:bg-indigo-700"
          >
            {inAndroidApp ? 'Save Goal & Reminder' : 'Save Goal'}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              logout();
            }}
            className="w-full min-h-[44px] rounded-xl border border-red-200 bg-red-50 text-[#DC2626] font-semibold flex items-center justify-center gap-2 hover:bg-red-100"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
