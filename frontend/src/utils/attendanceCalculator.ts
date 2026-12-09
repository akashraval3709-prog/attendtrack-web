import type { DailyEntry, DailyLog, TrackableCategory, TrackableItem } from '../types';

export interface ItemStats {
  item: TrackableItem;
  presentCount: number;
  absentCount: number;
  holidayDays: number;
  totalHeld: number;
  presentPercent: number;
  absentPercent: number;
  neededForTarget: number;
  canBunkCount: number;
  currentStreak: number;
  bestStreak: number;
  durationMinutesPerDay: number;
  totalLearnedMinutes: number;
}

export interface SectionSummary {
  category: TrackableCategory;
  presentCount: number;
  absentCount: number;
  holidayMarks: number;
  totalHeld: number;
  presentPercent: number;
  absentPercent: number;
  totalScheduledMinutesPerDay: number;
  totalLearnedMinutes: number;
  items: ItemStats[];
}

const TIME_HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeToMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const match = TIME_HHMM_RE.exec(timeStr.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function computeDurationMinutes(startTime?: string, endTime?: string): number {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start === null || end === null || start === end) return 0;
  return end > start ? end - start : 1440 - start + end;
}

export function formatHoursLabel(minutes: number): string {
  if (minutes <= 0) return '0 hr';
  const hrs = Number((minutes / 60).toFixed(2));
  return `${hrs} hr`;
}

export function formatTime12h(timeStr?: string): string {
  const mins = parseTimeToMinutes(timeStr);
  if (mins === null) return '';
  const h24 = Math.floor(mins / 60);
  const mm = String(mins % 60).padStart(2, '0');
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${period}`;
}

export function formatTimeRange(startTime?: string, endTime?: string): string {
  const s = formatTime12h(startTime);
  const e = formatTime12h(endTime);
  if (!s || !e) return '';
  return `${s} – ${e}`;
}

export function sortFixedTasksBySchedule(items: TrackableItem[]): TrackableItem[] {
  return [...items].sort((a, b) => {
    const aMin = parseTimeToMinutes(a.start_time);
    const bMin = parseTimeToMinutes(b.start_time);
    if (aMin !== null && bMin !== null && aMin !== bMin) return aMin - bMin;
    if (aMin !== null && bMin === null) return -1;
    if (aMin === null && bMin !== null) return 1;
    return a.id - b.id;
  });
}

export interface DailyReportItemDetail {
  itemId: string;
  itemName: string;
  category: TrackableCategory;
  presentCount: number;
  absentCount: number;
  isItemHoliday: boolean;
  durationMinutes: number;
}

export interface DailyReportRow {
  dateKey: string;
  dayName: string;
  isWholeDayHoliday: boolean;
  isAutoSunday: boolean;
  holidayReason: string;
  lecturePresent: number;
  lectureAbsent: number;
  taskPresent: number;
  taskAbsent: number;
  taskLearnedMinutes: number;
  itemDetails: DailyReportItemDetail[];
}

export interface PeriodReport {
  title: string;
  startDateKey: string;
  endDateKey: string;
  loggedDays: number;
  holidayDays: number;
  lecturesSummary: SectionSummary;
  fixedTasksSummary: SectionSummary;
  overallPresent: number;
  overallAbsent: number;
  overallTotal: number;
  overallPercent: number;
  dailyRows: DailyReportRow[];
}

const WEEKDAYS_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function isSundayDateKey(dateKey: string): boolean {
  const dt = parseDateKey(dateKey);
  return dt !== null && dt.getDay() === 0;
}

export function isEffectiveHolidayLog(dateKey: string, log: DailyLog | undefined): boolean {
  if (log) return log.is_holiday;
  return isSundayDateKey(dateKey);
}

export function addDays(dateKey: string, deltaDays: number): string {
  const dt = parseDateKey(dateKey);
  if (!dt) return dateKey;
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateKey(dt);
}

export function getDayName(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return dt ? WEEKDAYS_FULL[dt.getDay()] : '';
}

export function getShortDayName(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return dt ? WEEKDAYS_SHORT[dt.getDay()] : '';
}

export function formatDisplayDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  if (!dt) return dateKey;
  const shortDay = WEEKDAYS_SHORT[dt.getDay()];
  const dd = String(dt.getDate()).padStart(2, '0');
  const mmm = MONTHS_SHORT[dt.getMonth()];
  const yyyy = dt.getFullYear();
  return `${shortDay}, ${dd} ${mmm} ${yyyy}`;
}

export function getWeekRange(anchorDateKey: string): { start: string; end: string } {
  const dt = parseDateKey(anchorDateKey) ?? new Date();
  const day = dt.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + diffToMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return {
    start: formatDateKey(monday),
    end: formatDateKey(sunday),
  };
}

export function getMonthRange(year: number, monthIndex: number): { start: string; end: string } {
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  return {
    start: formatDateKey(first),
    end: formatDateKey(last),
  };
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function computeTargetMargins(
  present: number,
  absent: number,
  targetPercent: number
): { neededForTarget: number; canBunkCount: number } {
  const total = present + absent;
  if (total === 0 || targetPercent <= 0) {
    return { neededForTarget: 0, canBunkCount: 0 };
  }
  if (targetPercent >= 100) {
    return { neededForTarget: absent === 0 ? 0 : -1, canBunkCount: 0 };
  }
  const lhs = 100 * present;
  const rhs = targetPercent * total;
  if (lhs < rhs) {
    const num = rhs - lhs;
    const den = 100 - targetPercent;
    const needed = Math.max(1, Math.floor((num + den - 1) / den));
    return { neededForTarget: needed, canBunkCount: 0 };
  }
  const canBunk = Math.max(0, Math.floor((lhs - rhs) / targetPercent));
  return { neededForTarget: 0, canBunkCount: canBunk };
}

export function computeSectionSummary(
  category: TrackableCategory,
  items: TrackableItem[],
  logs: DailyLog[],
  targetPercent: number
): SectionSummary {
  const itemMap = new Map<string, TrackableItem>();
  for (const item of items) {
    if (item.category === category) {
      itemMap.set(String(item.id), item);
    }
  }

  for (const log of logs) {
    for (const entry of Object.values(log.entries)) {
      if (entry.category === category && !itemMap.has(entry.item_id)) {
        itemMap.set(entry.item_id, {
          id: Number(entry.item_id) || -1,
          name: entry.item_name || 'Removed Item',
          category,
          code_or_tag: '',
          is_active: false,
          created_at: '',
          updated_at: '',
        });
      }
    }
  }

  const sortedLogs = [...logs].sort((a, b) => a.date_key.localeCompare(b.date_key));

  const itemStatsList: ItemStats[] = [];
  for (const [key, item] of itemMap.entries()) {
    let present = 0;
    let absent = 0;
    let holidayDays = 0;
    let currentStreak = 0;
    let bestStreak = 0;

    for (const log of sortedLogs) {
      if (log.is_holiday) {
        holidayDays += 1;
        continue;
      }
      const entry = log.entries[key];
      if (!entry) continue;
      if (entry.is_item_holiday) {
        holidayDays += 1;
      } else {
        const p = Math.max(0, entry.present_count);
        const a = Math.max(0, entry.absent_count);
        present += p;
        absent += a;
        if (p > 0 && a === 0) {
          currentStreak += 1;
          if (currentStreak > bestStreak) bestStreak = currentStreak;
        } else if (a > 0) {
          currentStreak = 0;
        }
      }
    }

    const totalHeld = present + absent;
    const presentPercent = totalHeld === 0 ? 0 : (present * 100) / totalHeld;
    const absentPercent = totalHeld === 0 ? 0 : (absent * 100) / totalHeld;
    const { neededForTarget, canBunkCount } = computeTargetMargins(
      present,
      absent,
      targetPercent
    );
    const durationMinutesPerDay =
      category === 'FIXED_TASK'
        ? computeDurationMinutes(item.start_time, item.end_time)
        : 0;
    const totalLearnedMinutes = present * durationMinutesPerDay;

    itemStatsList.push({
      item,
      presentCount: present,
      absentCount: absent,
      holidayDays,
      totalHeld,
      presentPercent,
      absentPercent,
      neededForTarget,
      canBunkCount,
      currentStreak,
      bestStreak,
      durationMinutesPerDay,
      totalLearnedMinutes,
    });
  }

  const totalPresent = itemStatsList.reduce((acc, s) => acc + s.presentCount, 0);
  const totalAbsent = itemStatsList.reduce((acc, s) => acc + s.absentCount, 0);
  const totalHolidayMarks = itemStatsList.reduce((acc, s) => acc + s.holidayDays, 0);
  const totalScheduledMinutesPerDay = itemStatsList
    .filter((s) => s.item.is_active)
    .reduce((acc, s) => acc + s.durationMinutesPerDay, 0);
  const totalLearnedMinutes = itemStatsList.reduce((acc, s) => acc + s.totalLearnedMinutes, 0);
  const totalHeld = totalPresent + totalAbsent;

  return {
    category,
    presentCount: totalPresent,
    absentCount: totalAbsent,
    holidayMarks: totalHolidayMarks,
    totalHeld,
    presentPercent: totalHeld === 0 ? 0 : (totalPresent * 100) / totalHeld,
    absentPercent: totalHeld === 0 ? 0 : (totalAbsent * 100) / totalHeld,
    totalScheduledMinutesPerDay,
    totalLearnedMinutes,
    items: itemStatsList,
  };
}

function buildEntryDetails(
  entries: Record<string, DailyEntry>,
  itemDurationMap: Map<string, number>
): DailyReportItemDetail[] {
  return Object.values(entries)
    .filter((e) => e.present_count > 0 || e.absent_count > 0 || e.is_item_holiday)
    .map((e) => ({
      itemId: e.item_id,
      itemName: e.item_name,
      category: e.category,
      presentCount: e.present_count,
      absentCount: e.absent_count,
      isItemHoliday: e.is_item_holiday,
      durationMinutes:
        e.category === 'FIXED_TASK' ? itemDurationMap.get(e.item_id) ?? 0 : 0,
    }))
    .sort((a, b) => a.category.localeCompare(b.category) || a.itemName.localeCompare(b.itemName));
}

export function generatePeriodReport(
  title: string,
  startDateKey: string,
  endDateKey: string,
  items: TrackableItem[],
  allLogs: DailyLog[],
  targetPercent: number,
  todayKey: string = formatDateKey(new Date())
): PeriodReport {
  const periodLogsByDate = new Map<string, DailyLog>();
  for (const log of allLogs) {
    if (log.date_key >= startDateKey && log.date_key <= endDateKey) {
      periodLogsByDate.set(log.date_key, log);
    }
  }

  // Include unlogged Sundays in range (only up to today, and only if there is at least one logged day or it's current/past week)
  const effectiveLogs: DailyLog[] = [];
  const cursor = parseDateKey(startDateKey);
  const endDt = parseDateKey(endDateKey);
  if (cursor && endDt) {
    while (cursor <= endDt) {
      const key = formatDateKey(cursor);
      const existing = periodLogsByDate.get(key);
      if (existing) {
        effectiveLogs.push(existing);
      } else if (key <= todayKey && cursor.getDay() === 0 && periodLogsByDate.size > 0) {
        effectiveLogs.push({
          date_key: key,
          day_of_week: 'Sunday',
          is_holiday: true,
          holiday_reason: 'Sunday',
          entries: {},
          updated_at: '',
        });
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  effectiveLogs.sort((a, b) => a.date_key.localeCompare(b.date_key));

  const lecturesSummary = computeSectionSummary(
    'LECTURE',
    items,
    effectiveLogs,
    targetPercent
  );
  const fixedTasksSummary = computeSectionSummary(
    'FIXED_TASK',
    items,
    effectiveLogs,
    targetPercent
  );

  const itemDurationMap = new Map<string, number>();
  for (const item of items) {
    if (item.category === 'FIXED_TASK') {
      itemDurationMap.set(
        String(item.id),
        computeDurationMinutes(item.start_time, item.end_time)
      );
    }
  }

  const holidayDays = effectiveLogs.filter((l) => l.is_holiday).length;

  const dailyRows: DailyReportRow[] = effectiveLogs.map((log) => {
    let lecP = 0;
    let lecA = 0;
    let taskP = 0;
    let taskA = 0;
    let taskLearnedMinutes = 0;
    if (!log.is_holiday) {
      for (const entry of Object.values(log.entries)) {
        if (entry.is_item_holiday) continue;
        if (entry.category === 'LECTURE') {
          lecP += Math.max(0, entry.present_count);
          lecA += Math.max(0, entry.absent_count);
        } else {
          const p = Math.max(0, entry.present_count);
          taskP += p;
          taskA += Math.max(0, entry.absent_count);
          if (p > 0) {
            taskLearnedMinutes += itemDurationMap.get(entry.item_id) ?? 0;
          }
        }
      }
    }
    const isAutoSunday = !periodLogsByDate.has(log.date_key) && isSundayDateKey(log.date_key);
    return {
      dateKey: log.date_key,
      dayName: log.day_of_week || getDayName(log.date_key),
      isWholeDayHoliday: log.is_holiday,
      isAutoSunday,
      holidayReason: log.holiday_reason,
      lecturePresent: lecP,
      lectureAbsent: lecA,
      taskPresent: taskP,
      taskAbsent: taskA,
      taskLearnedMinutes,
      itemDetails: log.is_holiday ? [] : buildEntryDetails(log.entries, itemDurationMap),
    };
  });

  const overallPresent = lecturesSummary.presentCount + fixedTasksSummary.presentCount;
  const overallAbsent = lecturesSummary.absentCount + fixedTasksSummary.absentCount;
  const overallTotal = overallPresent + overallAbsent;

  return {
    title,
    startDateKey,
    endDateKey,
    loggedDays: effectiveLogs.length,
    holidayDays,
    lecturesSummary,
    fixedTasksSummary,
    overallPresent,
    overallAbsent,
    overallTotal,
    overallPercent: overallTotal === 0 ? 0 : (overallPresent * 100) / overallTotal,
    dailyRows,
  };
}

export function generateDailyReport(
  dateKey: string,
  items: TrackableItem[],
  allLogs: DailyLog[],
  targetPercent: number,
  todayKey: string = formatDateKey(new Date())
): PeriodReport {
  return generatePeriodReport(
    formatDisplayDate(dateKey),
    dateKey,
    dateKey,
    items,
    allLogs,
    targetPercent,
    todayKey
  );
}

export function generateWeeklyReport(
  anchorDateKey: string,
  items: TrackableItem[],
  allLogs: DailyLog[],
  targetPercent: number,
  todayKey: string = formatDateKey(new Date())
): PeriodReport {
  const { start, end } = getWeekRange(anchorDateKey);
  const startDt = parseDateKey(start);
  const endDt = parseDateKey(end);
  const title =
    startDt && endDt
      ? `${String(startDt.getDate()).padStart(2, '0')} ${MONTHS_SHORT[startDt.getMonth()]} – ${String(endDt.getDate()).padStart(2, '0')} ${MONTHS_SHORT[endDt.getMonth()]} ${endDt.getFullYear()}`
      : `${start} – ${end}`;
  return generatePeriodReport(title, start, end, items, allLogs, targetPercent, todayKey);
}

export function generateMonthlyReport(
  year: number,
  monthIndex: number,
  items: TrackableItem[],
  allLogs: DailyLog[],
  targetPercent: number,
  todayKey: string = formatDateKey(new Date())
): PeriodReport {
  const { start, end } = getMonthRange(year, monthIndex);
  const title = `${MONTHS_FULL[monthIndex]} ${year}`;
  return generatePeriodReport(title, start, end, items, allLogs, targetPercent, todayKey);
}
