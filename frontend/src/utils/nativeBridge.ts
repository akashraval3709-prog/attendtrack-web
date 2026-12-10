export interface NativeAppVersion {
  versionCode: number;
  versionName: string;
}

export interface NativeReminderConfig {
  enabled: boolean;
  hour: number;
  minute: number;
  soundId: string;
  hasNotificationPermission: boolean;
  canScheduleExactAlarms: boolean;
}

export interface SaveReminderResult {
  ok: boolean;
  message?: string;
  needsPermission?: boolean;
  needsExactAlarm?: boolean;
}

export const REMINDER_SOUNDS = [
  { id: 'bell', label: 'Classic Bell' },
  { id: 'chime', label: 'Warm Chime' },
  { id: 'alert', label: 'Loud Alert' },
  { id: 'soft', label: 'Soft Tone' },
  { id: 'twinkle', label: 'Twinkle' },
  { id: 'splashes', label: 'Splashes' },
  { id: 'ingenious', label: 'Ingenious' },
  { id: 'granules', label: 'Granules' },
] as const;

export const APK_DOWNLOAD_URL = '/downloads/AttendTrack.apk';

interface AttendTrackNativeBridge {
  getAppVersionJson?: () => string;
  getReminderConfigJson?: () => string;
  saveReminderConfig?: (
    enabled: boolean,
    hour: number,
    minute: number,
    soundId: string
  ) => string;
  previewSound?: (soundId: string) => void;
  sendTestNotification?: (soundId: string) => string;
  requestNotificationPermission?: () => void;
  openExactAlarmSettings?: () => void;
  checkForUpdates?: () => void;
  openExternalUrl?: (url: string) => void;
}

declare global {
  interface Window {
    AttendTrackNative?: AttendTrackNativeBridge;
  }
}

export function isAndroidApp(): boolean {
  return typeof window !== 'undefined' && Boolean(window.AttendTrackNative);
}

export function getNativeAppVersion(): NativeAppVersion | null {
  try {
    const raw = window.AttendTrackNative?.getAppVersionJson?.();
    if (!raw) return null;
    return JSON.parse(raw) as NativeAppVersion;
  } catch {
    return null;
  }
}

export function getNativeReminderConfig(): NativeReminderConfig {
  try {
    const raw = window.AttendTrackNative?.getReminderConfigJson?.();
    if (raw) {
      return JSON.parse(raw) as NativeReminderConfig;
    }
  } catch {
    // Fallback below
  }
  return {
    enabled: false,
    hour: 20,
    minute: 30,
    soundId: 'bell',
    hasNotificationPermission: true,
    canScheduleExactAlarms: true,
  };
}

export function saveNativeReminderConfig(
  enabled: boolean,
  hour: number,
  minute: number,
  soundId: string
): SaveReminderResult {
  try {
    const raw = window.AttendTrackNative?.saveReminderConfig?.(
      enabled,
      hour,
      minute,
      soundId
    );
    if (raw) return JSON.parse(raw) as SaveReminderResult;
  } catch {
    // Fall through
  }
  return { ok: false, message: 'Unable to update Android reminder.' };
}

export function previewNativeSound(soundId: string): void {
  window.AttendTrackNative?.previewSound?.(soundId);
}

export function sendNativeTestNotification(soundId: string): SaveReminderResult {
  try {
    const raw = window.AttendTrackNative?.sendTestNotification?.(soundId);
    if (raw) return JSON.parse(raw) as SaveReminderResult;
  } catch {
    // Fall through
  }
  return { ok: false, message: 'Unable to send test notification.' };
}

export function requestNativeNotificationPermission(): void {
  window.AttendTrackNative?.requestNotificationPermission?.();
}

export function openNativeExactAlarmSettings(): void {
  window.AttendTrackNative?.openExactAlarmSettings?.();
}

export function triggerNativeUpdateCheck(): void {
  window.AttendTrackNative?.checkForUpdates?.();
}
