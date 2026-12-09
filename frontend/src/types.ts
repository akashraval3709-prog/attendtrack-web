export type TrackableCategory = 'LECTURE' | 'FIXED_TASK';

export interface UserProfile {
  id: number;
  display_name: string;
  email: string;
  target_percent: number;
  created_at: string;
}

export interface TrackableItem {
  id: number;
  name: string;
  category: TrackableCategory;
  code_or_tag: string;
  start_time?: string; // HH:MM 24h (e.g. "19:00")
  end_time?: string; // HH:MM 24h (e.g. "20:30")
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DailyEntry {
  item_id: string;
  item_name: string;
  category: TrackableCategory;
  present_count: number;
  absent_count: number;
  is_item_holiday: boolean;
}

export interface DailyLog {
  date_key: string; // YYYY-MM-DD
  day_of_week: string;
  is_holiday: boolean;
  holiday_reason: string;
  entries: Record<string, DailyEntry>;
  updated_at: string;
}

export type FixedTaskStatus = 'UNMARKED' | 'PRESENT' | 'ABSENT' | 'HOLIDAY';
