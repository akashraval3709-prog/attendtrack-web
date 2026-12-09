import type {
  DailyLog,
  TrackableCategory,
  TrackableItem,
  UserProfile,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const TOKEN_KEY = 'attendtrack_jwt_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  auth = true
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const detail =
      (typeof data?.detail === 'string' && data.detail) ||
      `Request failed (${res.status})`;
    throw new ApiError(detail, res.status);
  }

  return data as unknown as T;
}

export interface AuthPayload {
  access_token: string;
  token_type: string;
  user: UserProfile;
}

export const api = {
  signup(displayName: string, email: string, password: string) {
    return apiFetch<AuthPayload>(
      '/api/auth/signup',
      {
        method: 'POST',
        body: JSON.stringify({ display_name: displayName, email, password }),
      },
      false
    );
  },

  login(email: string, password: string) {
    return apiFetch<AuthPayload>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      false
    );
  },

  forgotPassword(email: string) {
    return apiFetch<{ message: string; reset_code?: string }>(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      },
      false
    );
  },

  resetPassword(email: string, resetCode: string, newPassword: string) {
    return apiFetch<{ message: string }>(
      '/api/auth/reset-password',
      {
        method: 'POST',
        body: JSON.stringify({
          email,
          reset_code: resetCode,
          new_password: newPassword,
        }),
      },
      false
    );
  },

  getMe() {
    return apiFetch<UserProfile>('/api/auth/me');
  },

  updateMe(payload: { display_name?: string; target_percent?: number }) {
    return apiFetch<UserProfile>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  listTrackables() {
    return apiFetch<TrackableItem[]>('/api/trackables');
  },

  health() {
    return apiFetch<{ status: string }>('/api/health', {}, false);
  },

  createTrackable(
    name: string,
    category: TrackableCategory,
    codeOrTag: string,
    startTime = '',
    endTime = ''
  ) {
    return apiFetch<TrackableItem>('/api/trackables', {
      method: 'POST',
      body: JSON.stringify({
        name,
        category,
        code_or_tag: codeOrTag,
        start_time: startTime,
        end_time: endTime,
      }),
    });
  },

  updateTrackable(
    id: number,
    payload: {
      name?: string;
      code_or_tag?: string;
      start_time?: string;
      end_time?: string;
      is_active?: boolean;
    }
  ) {
    return apiFetch<TrackableItem>(`/api/trackables/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteTrackable(id: number) {
    return apiFetch<void>(`/api/trackables/${id}`, {
      method: 'DELETE',
    });
  },

  listDailyLogs() {
    return apiFetch<DailyLog[]>('/api/daily-logs');
  },

  upsertDailyLog(
    dateKey: string,
    payload: {
      is_holiday: boolean;
      holiday_reason: string;
      entries: DailyLog['entries'];
    }
  ) {
    return apiFetch<DailyLog>(`/api/daily-logs/${dateKey}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
};
