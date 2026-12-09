import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ApiError, api, getStoredToken, setStoredToken } from '../api/client';
import type {
  DailyEntry,
  DailyLog,
  FixedTaskStatus,
  TrackableCategory,
  TrackableItem,
  UserProfile,
} from '../types';
import { formatDateKey, getDayName, isSundayDateKey } from '../utils/attendanceCalculator';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

type OutboxMutation =
  | {
      type: 'UPSERT_LOG';
      dateKey: string;
      payload: {
        is_holiday: boolean;
        holiday_reason: string;
        entries: Record<string, DailyEntry>;
      };
    }
  | {
      type: 'UPDATE_TARGET';
      targetPercent: number;
    };

interface CachedState {
  user: UserProfile;
  trackables: TrackableItem[];
  dailyLogs: DailyLog[];
}

function cacheKey(userId: number) {
  return `attendtrack_cache_v1_${userId}`;
}

function outboxKey(userId: number) {
  return `attendtrack_outbox_v1_${userId}`;
}

function lastUserKey() {
  return 'attendtrack_last_user_id';
}

function loadOutbox(userId: number): OutboxMutation[] {
  try {
    const raw = localStorage.getItem(outboxKey(userId));
    return raw ? (JSON.parse(raw) as OutboxMutation[]) : [];
  } catch {
    return [];
  }
}

function saveOutbox(userId: number, queue: OutboxMutation[]) {
  localStorage.setItem(outboxKey(userId), JSON.stringify(queue));
}

function saveCache(userId: number, data: CachedState) {
  localStorage.setItem(cacheKey(userId), JSON.stringify(data));
  localStorage.setItem(lastUserKey(), String(userId));
}

function loadCache(userId: number): CachedState | null {
  try {
    const raw = localStorage.getItem(cacheKey(userId));
    return raw ? (JSON.parse(raw) as CachedState) : null;
  } catch {
    return null;
  }
}

interface AppContextValue {
  user: UserProfile | null;
  isLoadingSession: boolean;
  isLoadingData: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  trackables: TrackableItem[];
  dailyLogs: DailyLog[];
  todayKey: string;
  selectedDateKey: string;
  setSelectedDateKey: (dateKey: string) => void;
  toast: ToastMessage | null;
  showToast: (text: string, type?: ToastMessage['type']) => void;
  clearToast: () => void;
  login: (email: string, password: string) => Promise<void>;
  signup: (displayName: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  addTrackable: (
    name: string,
    category: TrackableCategory,
    codeOrTag: string,
    startTime?: string,
    endTime?: string
  ) => Promise<void>;
  editTrackable: (
    item: TrackableItem,
    name: string,
    codeOrTag: string,
    startTime?: string,
    endTime?: string
  ) => Promise<void>;
  toggleArchiveTrackable: (item: TrackableItem) => Promise<void>;
  deleteTrackable: (item: TrackableItem) => Promise<void>;
  toggleWholeDayHoliday: (isHoliday: boolean, reason?: string) => Promise<void>;
  updateHolidayReason: (reason: string) => Promise<void>;
  adjustLectureCount: (item: TrackableItem, deltaPresent: number, deltaAbsent: number) => Promise<void>;
  toggleItemHoliday: (item: TrackableItem) => Promise<void>;
  setFixedTaskStatus: (item: TrackableItem, status: FixedTaskStatus) => Promise<void>;
  updateTargetPercent: (percent: number) => Promise<void>;
  syncNow: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [trackables, setTrackables] = useState<TrackableItem[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [todayKey, setTodayKey] = useState(() => formatDateKey(new Date()));
  const [selectedDateKey, setSelectedDateKey] = useState(() => formatDateKey(new Date()));
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const todayKeyRef = useRef(todayKey);

  // Automatically advance date when day rolls over (midnight / waking PWA from background)
  useEffect(() => {
    const checkDateRollover = () => {
      const latestToday = formatDateKey(new Date());
      if (latestToday !== todayKeyRef.current) {
        const previousToday = todayKeyRef.current;
        todayKeyRef.current = latestToday;
        setTodayKey(latestToday);
        setSelectedDateKey((prev) => (prev === previousToday ? latestToday : prev));
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkDateRollover();
    };
    window.addEventListener('focus', checkDateRollover);
    document.addEventListener('visibilitychange', onVisibility);
    const intervalId = window.setInterval(checkDateRollover, 30_000);
    return () => {
      window.removeEventListener('focus', checkDateRollover);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(intervalId);
    };
  }, []);

  const toastIdRef = useRef(0);
  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, text, type });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const flushOutboxForUser = useCallback(async (uid: number): Promise<boolean> => {
    const queue = loadOutbox(uid);
    if (queue.length === 0) {
      setPendingSyncCount(0);
      return true;
    }
    setIsSyncing(true);
    const remaining = [...queue];
    try {
      while (remaining.length > 0) {
        const next = remaining[0];
        if (next.type === 'UPSERT_LOG') {
          await api.upsertDailyLog(next.dateKey, next.payload);
        } else if (next.type === 'UPDATE_TARGET') {
          await api.updateMe({ target_percent: next.targetPercent });
        }
        remaining.shift();
        saveOutbox(uid, remaining);
        setPendingSyncCount(remaining.length);
      }
      return true;
    } catch {
      saveOutbox(uid, remaining);
      setPendingSyncCount(remaining.length);
      return false;
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const refreshFromServer = useCallback(async (activeUser: UserProfile) => {
    setIsLoadingData(true);
    try {
      await flushOutboxForUser(activeUser.id);
      const [freshItems, freshLogs] = await Promise.all([
        api.listTrackables(),
        api.listDailyLogs(),
      ]);
      setTrackables(freshItems);
      setDailyLogs(freshLogs);
      saveCache(activeUser.id, {
        user: activeUser,
        trackables: freshItems,
        dailyLogs: freshLogs,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setStoredToken(null);
        setUser(null);
        showToast('Session expired. Please log in again.', 'error');
      } else {
        const cached = loadCache(activeUser.id);
        if (cached) {
          setTrackables(cached.trackables);
          setDailyLogs(cached.dailyLogs);
        }
      }
    } finally {
      setIsLoadingData(false);
    }
  }, [flushOutboxForUser, showToast]);

  // Initial session restore (works offline from cache when JWT exists!)
  useEffect(() => {
    const init = async () => {
      const token = getStoredToken();
      if (!token) {
        setIsLoadingSession(false);
        return;
      }
      const lastUid = Number(localStorage.getItem(lastUserKey()) || '0');
      const cached = lastUid ? loadCache(lastUid) : null;
      if (cached) {
        setUser(cached.user);
        setTrackables(cached.trackables);
        setDailyLogs(cached.dailyLogs);
        setPendingSyncCount(loadOutbox(cached.user.id).length);
        // Render cached UI immediately instead of blocking behind Render cold-start wake-up
        setIsLoadingSession(false);
      }

      if (!navigator.onLine) {
        setIsLoadingSession(false);
        return;
      }

      try {
        if (cached) setIsSyncing(true);
        const me = await api.getMe();
        setUser(me);
        setPendingSyncCount(loadOutbox(me.id).length);
        await refreshFromServer(me);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setStoredToken(null);
          setUser(null);
          setTrackables([]);
          setDailyLogs([]);
          if (cached) {
            showToast('Session expired. Please log in again.', 'error');
          }
        }
      } finally {
        setIsSyncing(false);
        setIsLoadingSession(false);
      }
    };
    void init();
  }, [refreshFromServer]);

  // Sync automatically when back online
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (user) {
        void (async () => {
          const ok = await flushOutboxForUser(user.id);
          if (ok) {
            await refreshFromServer(user);
            showToast('Back online — data synced with cloud.', 'success');
          }
        })();
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast('Offline mode — changes saved locally and will sync later.', 'info');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user, flushOutboxForUser, refreshFromServer, showToast]);

  const login = async (email: string, password: string) => {
    const res = await api.login(email, password);
    setStoredToken(res.access_token);
    setUser(res.user);
    setPendingSyncCount(loadOutbox(res.user.id).length);
    await refreshFromServer(res.user);
    showToast(`Welcome back, ${res.user.display_name}!`, 'success');
  };

  const signup = async (displayName: string, email: string, password: string) => {
    const res = await api.signup(displayName, email, password);
    setStoredToken(res.access_token);
    setUser(res.user);
    setTrackables([]);
    setDailyLogs([]);
    saveCache(res.user.id, { user: res.user, trackables: [], dailyLogs: [] });
    showToast(`Account created for ${res.user.display_name}!`, 'success');
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setTrackables([]);
    setDailyLogs([]);
    setPendingSyncCount(0);
    showToast('Logged out.', 'info');
  };

  const addTrackable = async (
    name: string,
    category: TrackableCategory,
    codeOrTag: string,
    startTime = '',
    endTime = ''
  ) => {
    if (!user) return;
    if (!navigator.onLine) {
      showToast('Connect to internet to add a new subject or fixed task.', 'error');
      return;
    }
    const created = await api.createTrackable(
      name,
      category,
      codeOrTag,
      category === 'FIXED_TASK' ? startTime : '',
      category === 'FIXED_TASK' ? endTime : ''
    );
    const next = [...trackables, created];
    setTrackables(next);
    saveCache(user.id, { user, trackables: next, dailyLogs });
    showToast(`${category === 'LECTURE' ? 'Subject' : 'Fixed Task'} added.`, 'success');
  };

  const editTrackable = async (
    item: TrackableItem,
    name: string,
    codeOrTag: string,
    startTime = '',
    endTime = ''
  ) => {
    if (!user) return;
    const payload: {
      name: string;
      code_or_tag: string;
      start_time?: string;
      end_time?: string;
    } = {
      name,
      code_or_tag: codeOrTag,
    };
    if (item.category === 'FIXED_TASK') {
      payload.start_time = startTime;
      payload.end_time = endTime;
    }
    const updated = await api.updateTrackable(item.id, payload);
    const next = trackables.map((t) => (t.id === item.id ? updated : t));
    setTrackables(next);
    saveCache(user.id, { user, trackables: next, dailyLogs });
    showToast(`Updated "${updated.name}".`, 'success');
  };

  const toggleArchiveTrackable = async (item: TrackableItem) => {
    if (!user) return;
    const updated = await api.updateTrackable(item.id, {
      is_active: !item.is_active,
    });
    const next = trackables.map((t) => (t.id === item.id ? updated : t));
    setTrackables(next);
    saveCache(user.id, { user, trackables: next, dailyLogs });
    showToast(
      updated.is_active ? `Restored "${updated.name}".` : `Archived "${updated.name}".`,
      'info'
    );
  };

  const deleteTrackable = async (item: TrackableItem) => {
    if (!user) return;
    await api.deleteTrackable(item.id);
    const next = trackables.filter((t) => t.id !== item.id);
    setTrackables(next);
    saveCache(user.id, { user, trackables: next, dailyLogs });
    showToast(`Deleted "${item.name}".`, 'info');
  };

  const persistDailyLog = async (dateKey: string, nextLog: DailyLog) => {
    if (!user) return;

    const cleanEntries: Record<string, DailyEntry> = {};
    for (const [k, entry] of Object.entries(nextLog.entries)) {
      if (entry.present_count > 0 || entry.absent_count > 0 || entry.is_item_holiday) {
        cleanEntries[k] = entry;
      }
    }

    const normalized: DailyLog = {
      ...nextLog,
      entries: cleanEntries,
      updated_at: new Date().toISOString(),
    };

    const nextLogs = [
      normalized,
      ...dailyLogs.filter((l) => l.date_key !== dateKey),
    ].sort((a, b) => b.date_key.localeCompare(a.date_key));

    setDailyLogs(nextLogs);
    saveCache(user.id, { user, trackables, dailyLogs: nextLogs });

    const payload = {
      is_holiday: normalized.is_holiday,
      holiday_reason: normalized.holiday_reason,
      entries: normalized.entries,
    };

    if (!navigator.onLine) {
      const queue = loadOutbox(user.id).filter(
        (m) => !(m.type === 'UPSERT_LOG' && m.dateKey === dateKey)
      );
      queue.push({ type: 'UPSERT_LOG', dateKey, payload });
      saveOutbox(user.id, queue);
      setPendingSyncCount(queue.length);
      return;
    }

    setIsSyncing(true);
    try {
      const saved = await api.upsertDailyLog(dateKey, payload);
      const syncedLogs = [
        saved,
        ...nextLogs.filter((l) => l.date_key !== dateKey),
      ].sort((a, b) => b.date_key.localeCompare(a.date_key));
      setDailyLogs(syncedLogs);
      saveCache(user.id, { user, trackables, dailyLogs: syncedLogs });
    } catch (err) {
      if (err instanceof ApiError) {
        showToast(err.message, 'error');
      } else {
        const queue = loadOutbox(user.id).filter(
          (m) => !(m.type === 'UPSERT_LOG' && m.dateKey === dateKey)
        );
        queue.push({ type: 'UPSERT_LOG', dateKey, payload });
        saveOutbox(user.id, queue);
        setPendingSyncCount(queue.length);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const getOrCreateLog = (dateKey: string): DailyLog => {
    const existing = dailyLogs.find((l) => l.date_key === dateKey);
    if (existing) return existing;
    const isSun = isSundayDateKey(dateKey);
    return {
      date_key: dateKey,
      day_of_week: getDayName(dateKey),
      is_holiday: isSun,
      holiday_reason: isSun ? 'Sunday' : '',
      entries: {},
      updated_at: '',
    };
  };

  const toggleWholeDayHoliday = async (isHoliday: boolean, reason = '') => {
    const current = getOrCreateLog(selectedDateKey);
    await persistDailyLog(selectedDateKey, {
      ...current,
      is_holiday: isHoliday,
      holiday_reason: isHoliday ? reason || current.holiday_reason : '',
    });
  };

  const updateHolidayReason = async (reason: string) => {
    const current = getOrCreateLog(selectedDateKey);
    await persistDailyLog(selectedDateKey, {
      ...current,
      is_holiday: true,
      holiday_reason: reason,
    });
  };

  const adjustLectureCount = async (
    item: TrackableItem,
    deltaPresent: number,
    deltaAbsent: number
  ) => {
    const current = getOrCreateLog(selectedDateKey);
    const key = String(item.id);
    const existing = current.entries[key] ?? {
      item_id: key,
      item_name: item.name,
      category: item.category,
      present_count: 0,
      absent_count: 0,
      is_item_holiday: false,
    };

    const nextPresent = Math.max(0, Math.min(20, existing.present_count + deltaPresent));
    const nextAbsent = Math.max(0, Math.min(20, existing.absent_count + deltaAbsent));
    const nextEntries = { ...current.entries };

    if (nextPresent === 0 && nextAbsent === 0) {
      delete nextEntries[key];
    } else {
      nextEntries[key] = {
        ...existing,
        item_name: item.name,
        present_count: nextPresent,
        absent_count: nextAbsent,
        is_item_holiday: false,
      };
    }

    await persistDailyLog(selectedDateKey, {
      ...current,
      is_holiday: false,
      entries: nextEntries,
    });
  };

  const toggleItemHoliday = async (item: TrackableItem) => {
    const current = getOrCreateLog(selectedDateKey);
    const key = String(item.id);
    const existing = current.entries[key];
    const nextHoliday = !existing?.is_item_holiday;
    const nextEntries = { ...current.entries };

    if (nextHoliday) {
      nextEntries[key] = {
        item_id: key,
        item_name: item.name,
        category: item.category,
        present_count: 0,
        absent_count: 0,
        is_item_holiday: true,
      };
    } else {
      delete nextEntries[key];
    }

    await persistDailyLog(selectedDateKey, {
      ...current,
      is_holiday: false,
      entries: nextEntries,
    });
  };

  const setFixedTaskStatus = async (item: TrackableItem, status: FixedTaskStatus) => {
    const current = getOrCreateLog(selectedDateKey);
    const key = String(item.id);
    const nextEntries = { ...current.entries };

    if (status === 'UNMARKED') {
      delete nextEntries[key];
    } else if (status === 'PRESENT') {
      nextEntries[key] = {
        item_id: key,
        item_name: item.name,
        category: 'FIXED_TASK',
        present_count: 1,
        absent_count: 0,
        is_item_holiday: false,
      };
    } else if (status === 'ABSENT') {
      nextEntries[key] = {
        item_id: key,
        item_name: item.name,
        category: 'FIXED_TASK',
        present_count: 0,
        absent_count: 1,
        is_item_holiday: false,
      };
    } else {
      nextEntries[key] = {
        item_id: key,
        item_name: item.name,
        category: 'FIXED_TASK',
        present_count: 0,
        absent_count: 0,
        is_item_holiday: true,
      };
    }

    await persistDailyLog(selectedDateKey, {
      ...current,
      is_holiday: false,
      entries: nextEntries,
    });
  };

  const updateTargetPercent = async (percent: number) => {
    if (!user) return;
    const clamped = Math.max(1, Math.min(100, Math.round(percent)));
    const nextUser = { ...user, target_percent: clamped };
    setUser(nextUser);
    saveCache(user.id, { user: nextUser, trackables, dailyLogs });

    if (!navigator.onLine) {
      const queue: OutboxMutation[] = loadOutbox(user.id).filter(
        (m) => m.type !== 'UPDATE_TARGET'
      );
      queue.push({ type: 'UPDATE_TARGET', targetPercent: clamped });
      saveOutbox(user.id, queue);
      setPendingSyncCount(queue.length);
      showToast(`Goal set to ${clamped}% (will sync when online).`, 'info');
      return;
    }

    try {
      const saved = await api.updateMe({ target_percent: clamped });
      setUser(saved);
      saveCache(user.id, { user: saved, trackables, dailyLogs });
      showToast(`Minimum target updated to ${clamped}%.`, 'success');
    } catch {
      const queue: OutboxMutation[] = loadOutbox(user.id).filter(
        (m) => m.type !== 'UPDATE_TARGET'
      );
      queue.push({ type: 'UPDATE_TARGET', targetPercent: clamped });
      saveOutbox(user.id, queue);
      setPendingSyncCount(queue.length);
    }
  };

  const syncNow = async () => {
    if (!user) return;
    await refreshFromServer(user);
    showToast('Synced with server.', 'success');
  };

  return (
    <AppContext.Provider
      value={{
        user,
        isLoadingSession,
        isLoadingData,
        isOnline,
        isSyncing,
        pendingSyncCount,
        trackables,
        dailyLogs,
        todayKey,
        selectedDateKey,
        setSelectedDateKey,
        toast,
        showToast,
        clearToast,
        login,
        signup,
        logout,
        addTrackable,
        editTrackable,
        toggleArchiveTrackable,
        deleteTrackable,
        toggleWholeDayHoliday,
        updateHolidayReason,
        adjustLectureCount,
        toggleItemHoliday,
        setFixedTaskStatus,
        updateTargetPercent,
        syncNow,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
