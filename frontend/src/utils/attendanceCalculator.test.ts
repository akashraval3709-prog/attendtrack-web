import { describe, expect, it } from 'vitest';
import type { DailyLog, TrackableItem } from '../types';
import {
  computeDurationMinutes,
  computeSectionSummary,
  computeTargetMargins,
  formatHoursLabel,
  formatTime12h,
  formatTimeRange,
  generateDailyReport,
  generateMonthlyReport,
  generateWeeklyReport,
  isEffectiveHolidayLog,
  isSundayDateKey,
  sortFixedTasksBySchedule,
} from './attendanceCalculator';

const mathSubject: TrackableItem = {
  id: 1,
  name: 'Mathematics',
  category: 'LECTURE',
  code_or_tag: 'MA101',
  is_active: true,
  created_at: '',
  updated_at: '',
};

const dbmsSubject: TrackableItem = {
  id: 2,
  name: 'DBMS',
  category: 'LECTURE',
  code_or_tag: 'CS301',
  is_active: true,
  created_at: '',
  updated_at: '',
};

const cmatTask: TrackableItem = {
  id: 10,
  name: 'CMAT Quant',
  category: 'FIXED_TASK',
  code_or_tag: 'CMAT',
  is_active: true,
  created_at: '',
  updated_at: '',
};

describe('attendanceCalculator', () => {
  it('starts empty with zero defaults and 0%', () => {
    const summary = computeSectionSummary('LECTURE', [], [], 75);
    expect(summary.items).toHaveLength(0);
    expect(summary.presentCount).toBe(0);
    expect(summary.absentCount).toBe(0);
    expect(summary.presentPercent).toBe(0);
  });

  it('excludes whole-day and item-level holidays and separates Lectures vs Fixed Tasks', () => {
    const items = [mathSubject, dbmsSubject, cmatTask];
    const logs: DailyLog[] = [
      {
        date_key: '2026-12-01',
        day_of_week: 'Tuesday',
        is_holiday: false,
        holiday_reason: '',
        updated_at: '',
        entries: {
          '1': {
            item_id: '1',
            item_name: 'Mathematics',
            category: 'LECTURE',
            present_count: 2,
            absent_count: 1,
            is_item_holiday: false,
          },
          '10': {
            item_id: '10',
            item_name: 'CMAT Quant',
            category: 'FIXED_TASK',
            present_count: 1,
            absent_count: 0,
            is_item_holiday: false,
          },
        },
      },
      {
        date_key: '2026-12-02',
        day_of_week: 'Wednesday',
        is_holiday: true,
        holiday_reason: 'College Holiday',
        updated_at: '',
        entries: {
          '1': {
            item_id: '1',
            item_name: 'Mathematics',
            category: 'LECTURE',
            present_count: 0,
            absent_count: 4,
            is_item_holiday: false,
          },
        },
      },
      {
        date_key: '2026-12-03',
        day_of_week: 'Thursday',
        is_holiday: false,
        holiday_reason: '',
        updated_at: '',
        entries: {
          '1': {
            item_id: '1',
            item_name: 'Mathematics',
            category: 'LECTURE',
            present_count: 1,
            absent_count: 0,
            is_item_holiday: false,
          },
          '2': {
            item_id: '2',
            item_name: 'DBMS',
            category: 'LECTURE',
            present_count: 0,
            absent_count: 0,
            is_item_holiday: true,
          },
          '10': {
            item_id: '10',
            item_name: 'CMAT Quant',
            category: 'FIXED_TASK',
            present_count: 0,
            absent_count: 1,
            is_item_holiday: false,
          },
        },
      },
    ];

    const lecSummary = computeSectionSummary('LECTURE', items, logs, 75);
    expect(lecSummary.presentCount).toBe(3);
    expect(lecSummary.absentCount).toBe(1);
    expect(lecSummary.presentPercent).toBeCloseTo(75, 2);
    expect(lecSummary.absentPercent).toBeCloseTo(25, 2);

    const mathStat = lecSummary.items.find((s) => s.item.id === 1)!;
    expect(mathStat.holidayDays).toBe(1);

    const dbmsStat = lecSummary.items.find((s) => s.item.id === 2)!;
    expect(dbmsStat.totalHeld).toBe(0);
    expect(dbmsStat.holidayDays).toBe(2);

    const taskSummary = computeSectionSummary('FIXED_TASK', items, logs, 75);
    expect(taskSummary.presentCount).toBe(1);
    expect(taskSummary.absentCount).toBe(1);
    expect(taskSummary.presentPercent).toBeCloseTo(50, 2);
    expect(taskSummary.absentPercent).toBeCloseTo(50, 2);
  });

  it('computes weekly and monthly reports accurately and includes past Sundays as holidays', () => {
    const items = [mathSubject, cmatTask];
    const logs: DailyLog[] = [
      {
        date_key: '2026-11-28',
        day_of_week: 'Saturday',
        is_holiday: false,
        holiday_reason: '',
        updated_at: '',
        entries: {
          '1': {
            item_id: '1',
            item_name: 'Mathematics',
            category: 'LECTURE',
            present_count: 3,
            absent_count: 0,
            is_item_holiday: false,
          },
        },
      },
      {
        date_key: '2026-12-08',
        day_of_week: 'Tuesday',
        is_holiday: false,
        holiday_reason: '',
        updated_at: '',
        entries: {
          '1': {
            item_id: '1',
            item_name: 'Mathematics',
            category: 'LECTURE',
            present_count: 2,
            absent_count: 1,
            is_item_holiday: false,
          },
          '10': {
            item_id: '10',
            item_name: 'CMAT Quant',
            category: 'FIXED_TASK',
            present_count: 1,
            absent_count: 0,
            is_item_holiday: false,
          },
        },
      },
      {
        date_key: '2026-12-09',
        day_of_week: 'Wednesday',
        is_holiday: true,
        holiday_reason: 'Holiday',
        updated_at: '',
        entries: {},
      },
    ];

    // Weekly report on 2026-12-09 (today = 2026-12-09 -> Sunday 2026-12-13 is future so not counted yet)
    const weekly = generateWeeklyReport('2026-12-08', items, logs, 75, '2026-12-09');
    expect(weekly.startDateKey).toBe('2026-12-07');
    expect(weekly.endDateKey).toBe('2026-12-13');
    expect(weekly.loggedDays).toBe(2);
    expect(weekly.holidayDays).toBe(1);
    expect(weekly.lecturesSummary.presentCount).toBe(2);
    expect(weekly.lecturesSummary.absentCount).toBe(1);
    expect(weekly.fixedTasksSummary.presentCount).toBe(1);
    expect(weekly.dailyRows[0].itemDetails).toHaveLength(2);

    // Monthly report with today = 2026-12-09 -> Dec 06 was a Sunday, auto-counted as Sunday holiday!
    const monthly = generateMonthlyReport(2026, 11, items, logs, 75, '2026-12-09');
    expect(monthly.title).toBe('December 2026');
    expect(monthly.loggedDays).toBe(3);
    expect(monthly.holidayDays).toBe(2); // Dec 06 (Sunday) + Dec 09 (Holiday)
    expect(monthly.lecturesSummary.presentCount).toBe(2);
  });

  it('treats Sundays as holiday by default unless explicitly overridden', () => {
    expect(isSundayDateKey('2026-12-06')).toBe(true);
    expect(isSundayDateKey('2026-12-09')).toBe(false);
    expect(isEffectiveHolidayLog('2026-12-06', undefined)).toBe(true);
    expect(
      isEffectiveHolidayLog('2026-12-06', {
        date_key: '2026-12-06',
        day_of_week: 'Sunday',
        is_holiday: false,
        holiday_reason: '',
        entries: {},
        updated_at: '',
      })
    ).toBe(false);
  });

  it('computes target recovery and bunk allowance with exact integer math', () => {
    expect(computeTargetMargins(3, 1, 75)).toEqual({ neededForTarget: 0, canBunkCount: 0 });
    expect(computeTargetMargins(2, 2, 75)).toEqual({ neededForTarget: 4, canBunkCount: 0 });
    expect(computeTargetMargins(2, 1, 80)).toEqual({ neededForTarget: 2, canBunkCount: 0 });
    expect(computeTargetMargins(8, 0, 75)).toEqual({ neededForTarget: 0, canBunkCount: 2 });
  });

  it('computes fixed task duration hours, schedule sorting, streaks, and total learned hours', () => {
    expect(computeDurationMinutes('19:00', '20:30')).toBe(90);
    expect(computeDurationMinutes('23:00', '00:00')).toBe(60);
    expect(computeDurationMinutes('22:30', '00:30')).toBe(120);
    expect(computeDurationMinutes('20:00', '20:00')).toBe(0);
    expect(formatHoursLabel(90)).toBe('1.5 hr');
    expect(formatHoursLabel(60)).toBe('1 hr');
    expect(formatTime12h('19:00')).toBe('7:00 PM');
    expect(formatTime12h('00:00')).toBe('12:00 AM');
    expect(formatTimeRange('07:00', '08:30')).toBe('7:00 AM – 8:30 AM');

    const eveningTask: TrackableItem = {
      ...cmatTask,
      id: 11,
      name: 'Learning Tracker',
      start_time: '19:00',
      end_time: '20:30',
    };
    const morningTask: TrackableItem = {
      ...cmatTask,
      id: 12,
      name: 'Morning Revision',
      start_time: '07:00',
      end_time: '08:00',
    };
    const untimedTask: TrackableItem = { ...cmatTask, id: 13, name: 'Untimed' };

    const sorted = sortFixedTasksBySchedule([untimedTask, eveningTask, morningTask]);
    expect(sorted.map((t) => t.id)).toEqual([12, 11, 13]);

    const logs: DailyLog[] = [
      {
        date_key: '2026-12-01',
        day_of_week: 'Tuesday',
        is_holiday: false,
        holiday_reason: '',
        updated_at: '',
        entries: {
          '11': {
            item_id: '11',
            item_name: 'Learning Tracker',
            category: 'FIXED_TASK',
            present_count: 1,
            absent_count: 0,
            is_item_holiday: false,
          },
          '12': {
            item_id: '12',
            item_name: 'Morning Revision',
            category: 'FIXED_TASK',
            present_count: 1,
            absent_count: 0,
            is_item_holiday: false,
          },
        },
      },
      {
        date_key: '2026-12-02',
        day_of_week: 'Wednesday',
        is_holiday: true,
        holiday_reason: 'Holiday',
        updated_at: '',
        entries: {},
      },
      {
        date_key: '2026-12-03',
        day_of_week: 'Thursday',
        is_holiday: false,
        holiday_reason: '',
        updated_at: '',
        entries: {
          '11': {
            item_id: '11',
            item_name: 'Learning Tracker',
            category: 'FIXED_TASK',
            present_count: 1,
            absent_count: 0,
            is_item_holiday: false,
          },
          '12': {
            item_id: '12',
            item_name: 'Morning Revision',
            category: 'FIXED_TASK',
            present_count: 0,
            absent_count: 1,
            is_item_holiday: false,
          },
        },
      },
    ];

    const summary = computeSectionSummary(
      'FIXED_TASK',
      [eveningTask, morningTask],
      logs,
      75
    );
    expect(summary.totalScheduledMinutesPerDay).toBe(150);
    expect(summary.totalLearnedMinutes).toBe(240); // 11: 2*90=180, 12: 1*60=60

    const eveningStat = summary.items.find((s) => s.item.id === 11)!;
    expect(eveningStat.currentStreak).toBe(2); // Holiday did not break streak
    expect(eveningStat.bestStreak).toBe(2);
    expect(eveningStat.totalLearnedMinutes).toBe(180);

    const morningStat = summary.items.find((s) => s.item.id === 12)!;
    expect(morningStat.currentStreak).toBe(0);
    expect(morningStat.bestStreak).toBe(1);
    expect(morningStat.totalLearnedMinutes).toBe(60);

    const daily = generateDailyReport('2026-12-03', [eveningTask, morningTask], logs, 75, '2026-12-09');
    expect(daily.loggedDays).toBe(1);
    expect(daily.fixedTasksSummary.presentCount).toBe(1);
    expect(daily.fixedTasksSummary.absentCount).toBe(1);
    expect(daily.dailyRows[0].taskLearnedMinutes).toBe(90);
    expect(daily.dailyRows[0].itemDetails.find((d) => d.itemId === '11')?.durationMinutes).toBe(90);
  });
});
