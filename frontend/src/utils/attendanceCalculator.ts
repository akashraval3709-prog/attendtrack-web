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
}

export interface SectionSummary {
  category: TrackableCategory;
  presentCount: number;
  absentCount: number;
  holidayMarks: number;
  totalHeld: number;
  presentPercent: number;
  absentPercent: number;
  items: ItemStats[];
}

export interface DailyReportItemDetail {
  itemId: string;
  itemName: string;
  category: TrackableCategory;
  presentCount: number;
  absentCount: number;
  isItemHoliday: boolean;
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

  const itemStatsList: ItemStats[] = [];
  for (const [key, item] of itemMap.entries()) {
    let present = 0;
    let absent = 0;
    let holidayDays = 0;

    for (const log of logs) {
      if (log.is_holiday) {
        holidayDays += 1;
        continue;
      }
      const entry = log.entries[key];
      if (!entry) continue;
      if (entry.is_item_holiday) {
        holidayDays += 1;
      } else {
        present += Math.max(0, entry.present_count);
        absent += Math.max(0, entry.absent_count);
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
    });
  }

  const totalPresent = itemStatsList.reduce((acc, s) => acc + s.presentCount, 0);
  const totalAbsent = itemStatsList.reduce((acc, s) => acc + s.absentCount, 0);
  const totalHolidayMarks = itemStatsList.reduce((acc, s) => acc + s.holidayDays, 0);
  const totalHeld = totalPresent + totalAbsent;

  return {
    category,
    presentCount: totalPresent,
    absentCount: totalAbsent,
    holidayMarks: totalHolidayMarks,
    totalHeld,
    presentPercent: totalHeld === 0 ? 0 : (totalPresent * 100) / totalHeld,
    absentPercent: totalHeld === 0 ? 0 : (totalAbsent * 100) / totalHeld,
    items: itemStatsList,
  };
}

function buildEntryDetails(entries: Record<string, DailyEntry>): DailyReportItemDetail[] {
  return Object.values(entries)
    .filter((e) => e.present_count > 0 || e.absent_count > 0 || e.is_item_holiday)
    .map((e) => ({
      itemId: e.item_id,
      itemName: e.item_name,
      category: e.category,
      presentCount: e.present_count,
      absentCount: e.absent_count,
      isItemHoliday: e.is_item_holiday,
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

  const holidayDays = effectiveLogs.filter((l) => l.is_holiday).length;

  const dailyRows: DailyReportRow[] = effectiveLogs.map((log) => {
    let lecP = 0;
    let lecA = 0;
    let taskP = 0;
    let taskA = 0;
    if (!log.is_holiday) {
      for (const entry of Object.values(log.entries)) {
        if (entry.is_item_holiday) continue;
        if (entry.category === 'LECTURE') {
          lecP += Math.max(0, entry.present_count);
          lecA += Math.max(0, entry.absent_count);
        } else {
          taskP += Math.max(0, entry.present_count);
          taskA += Math.max(0, entry.absent_count);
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
      itemDetails: log.is_holiday ? [] : buildEntryDetails(log.entries),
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
