import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  GraduationCap,
  ListTodo,
  Loader2,
  Minus,
  Palmtree,
  Plus,
  Timer,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { FixedTaskStatus, TrackableItem } from '../types';
import {
  addDays,
  computeDurationMinutes,
  computeSectionSummary,
  formatDisplayDate,
  formatHoursLabel,
  formatPercent,
  formatTimeRange,
  getDayName,
  isSundayDateKey,
  sortFixedTasksBySchedule,
} from '../utils/attendanceCalculator';

type SectionFilter = 'ALL' | 'LECTURE' | 'FIXED_TASK';

export function DailyPage() {
  const {
    user,
    isLoadingData,
    trackables,
    dailyLogs,
    todayKey,
    selectedDateKey,
    setSelectedDateKey,
    toggleWholeDayHoliday,
    updateHolidayReason,
    adjustLectureCount,
    toggleItemHoliday,
    setFixedTaskStatus,
  } = useApp();

  const [filter, setFilter] = useState<SectionFilter>('ALL');

  const isToday = selectedDateKey === todayKey;
  const isSunday = isSundayDateKey(selectedDateKey);

  const savedLog = useMemo(
    () => dailyLogs.find((l) => l.date_key === selectedDateKey),
    [dailyLogs, selectedDateKey]
  );

  const effectiveIsHoliday = savedLog ? savedLog.is_holiday : isSunday;
  const effectiveHolidayReason = savedLog
    ? savedLog.holiday_reason
    : isSunday
    ? 'Sunday'
    : '';
  const entries = savedLog?.entries ?? {};

  const activeLectures = useMemo(
    () => trackables.filter((t) => t.category === 'LECTURE' && t.is_active),
    [trackables]
  );
  const activeFixedTasks = useMemo(
    () =>
      sortFixedTasksBySchedule(
        trackables.filter((t) => t.category === 'FIXED_TASK' && t.is_active)
      ),
    [trackables]
  );

  const taskSummary = useMemo(
    () => computeSectionSummary('FIXED_TASK', trackables, dailyLogs, user?.target_percent ?? 75),
    [trackables, dailyLogs, user?.target_percent]
  );

  const statsMap = useMemo(() => {
    const target = user?.target_percent ?? 75;
    const lecSummary = computeSectionSummary('LECTURE', trackables, dailyLogs, target);
    const map = new Map<
      number,
      {
        presentPercent: number;
        presentCount: number;
        totalHeld: number;
        currentStreak: number;
        totalLearnedMinutes: number;
      }
    >();
    for (const s of [...lecSummary.items, ...taskSummary.items]) {
      map.set(s.item.id, {
        presentPercent: s.presentPercent,
        presentCount: s.presentCount,
        totalHeld: s.totalHeld,
        currentStreak: s.currentStreak,
        totalLearnedMinutes: s.totalLearnedMinutes,
      });
    }
    return map;
  }, [trackables, dailyLogs, taskSummary.items, user?.target_percent]);

  const fixedDayHours = useMemo(() => {
    let scheduledMinutes = 0;
    let learnedMinutes = 0;
    let doneCount = 0;
    for (const task of activeFixedTasks) {
      const mins = computeDurationMinutes(task.start_time, task.end_time);
      scheduledMinutes += mins;
      if (!effectiveIsHoliday) {
        const entry = entries[String(task.id)];
        if (entry && !entry.is_item_holiday && entry.present_count > 0) {
          doneCount += 1;
          learnedMinutes += mins;
        }
      }
    }
    return { scheduledMinutes, learnedMinutes, doneCount };
  }, [activeFixedTasks, entries, effectiveIsHoliday]);

  const dayTotals = useMemo(() => {
    if (effectiveIsHoliday) {
      return { present: 0, absent: 0, hasAnyEntry: false };
    }
    let present = 0;
    let absent = 0;
    let hasAnyEntry = false;
    for (const entry of Object.values(entries)) {
      if (entry.present_count > 0 || entry.absent_count > 0 || entry.is_item_holiday) {
        hasAnyEntry = true;
      }
      if (!entry.is_item_holiday) {
        present += entry.present_count;
        absent += entry.absent_count;
      }
    }
    return { present, absent, hasAnyEntry };
  }, [entries, effectiveIsHoliday]);

  if (isLoadingData && trackables.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-6 text-center space-y-2.5">
        <Loader2 className="w-6 h-6 animate-spin text-[#4F46E5] mx-auto" />
        <p className="font-semibold text-sm text-[#0F172A]">Syncing your subjects &amp; tasks...</p>
        <p className="text-xs text-[#475569]">
          First load after idle may take ~30s while the cloud server wakes up.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Date & Day Card */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedDateKey(addDays(selectedDateKey, -1))}
            aria-label="Previous day"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 text-[#475569] hover:bg-slate-100 shrink-0 active:scale-95 transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="text-center min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-[#4F46E5] text-[11px] font-semibold mb-1">
              <CalendarDays className="w-3 h-3" />
              <span>
                {isToday ? 'Today • Evening Check-In' : getDayName(selectedDateKey)}
              </span>
            </div>
            <h2 className="text-lg font-bold text-[#0F172A] truncate">
              {formatDisplayDate(selectedDateKey)}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setSelectedDateKey(addDays(selectedDateKey, 1))}
            aria-label="Next day"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 text-[#475569] hover:bg-slate-100 shrink-0 active:scale-95 transition"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={selectedDateKey}
            onChange={(e) => {
              if (e.target.value) setSelectedDateKey(e.target.value);
            }}
            aria-label="Pick date"
            className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base text-[#0F172A] bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
          />
          {!isToday && (
            <button
              type="button"
              onClick={() => setSelectedDateKey(todayKey)}
              className="min-h-[44px] px-4 rounded-xl bg-[#4F46E5] text-white font-semibold text-sm hover:bg-indigo-700 shrink-0"
            >
              Today
            </button>
          )}
        </div>

        {/* Daily Check-In Status Strip */}
        <div
          className={`rounded-xl px-3 py-2 text-xs font-medium flex items-center justify-between gap-2 ${
            effectiveIsHoliday
              ? 'bg-amber-50 text-amber-800 border border-amber-200/80'
              : dayTotals.hasAnyEntry
              ? 'bg-green-50 text-[#16A34A] border border-green-200/80'
              : 'bg-slate-50 text-[#475569] border border-slate-200/70'
          }`}
        >
          <span className="truncate">
            {effectiveIsHoliday
              ? isSunday && !savedLog
                ? 'Sunday Auto-Holiday — 0 lectures counted'
                : 'Holiday marked — 0 lectures counted'
              : dayTotals.hasAnyEntry
              ? `Saved for ${formatDisplayDate(selectedDateKey)}`
              : 'Not logged yet for this date — counts start at 0'}
          </span>
          {!effectiveIsHoliday && (
            <span className="font-bold shrink-0">
              {dayTotals.present}P / {dayTotals.absent}A
            </span>
          )}
        </div>
      </section>

      {/* Whole Day Holiday Card */}
      <section
        className={`rounded-2xl border p-4 transition ${
          effectiveIsHoliday
            ? 'bg-amber-50 border-amber-300 shadow-sm'
            : 'bg-white border-slate-200/80 shadow-sm'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                effectiveIsHoliday
                  ? 'bg-amber-200/80 text-amber-800'
                  : 'bg-slate-100 text-[#475569]'
              }`}
            >
              <Palmtree className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm sm:text-base text-[#0F172A] truncate">
                {isSunday ? 'Sunday Holiday' : 'Mark Day as Holiday'}
              </p>
              <p className="text-xs text-[#475569] truncate">
                {effectiveIsHoliday
                  ? 'All lectures & tasks excluded from %'
                  : 'Sunday / festival / college off'}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={effectiveIsHoliday}
            aria-label="Toggle day holiday"
            onClick={() =>
              void toggleWholeDayHoliday(
                !effectiveIsHoliday,
                !effectiveIsHoliday && isSunday && !effectiveHolidayReason
                  ? 'Sunday'
                  : effectiveHolidayReason
              )
            }
            className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
              effectiveIsHoliday ? 'bg-amber-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                effectiveIsHoliday ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {effectiveIsHoliday && (
          <div className="mt-3">
            <input
              type="text"
              maxLength={100}
              value={effectiveHolidayReason}
              onChange={(e) => void updateHolidayReason(e.target.value)}
              placeholder="Holiday note (e.g., Sunday / Diwali)"
              className="w-full min-h-[44px] rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        )}
      </section>

      {/* Compact Single-Row Section Filter Pills */}
      <div className="grid grid-cols-3 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-sm">
        {(
          [
            ['ALL', 'All'],
            ['LECTURE', `Lectures (${activeLectures.length})`],
            ['FIXED_TASK', `Tasks (${activeFixedTasks.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`min-h-[40px] px-2 rounded-xl text-xs sm:text-sm font-semibold transition truncate ${
              filter === key
                ? 'bg-[#4F46E5] text-white shadow-sm'
                : 'text-[#475569] hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* SECTION 1: COLLEGE LECTURES (Tick Only — Add in Manage) */}
      {(filter === 'ALL' || filter === 'LECTURE') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 text-[#4F46E5] flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-base text-[#0F172A] truncate">
                  College Lectures
                </h3>
                <p className="text-xs text-[#475569] truncate">
                  Mark today&apos;s Present &amp; Absent lectures
                </p>
              </div>
            </div>
          </div>

          {activeLectures.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-5 text-center space-y-2.5">
              <p className="text-sm text-[#475569]">
                No subjects added yet. Add your college subjects in the{' '}
                <strong className="text-[#0F172A]">Manage</strong> tab.
              </p>
              <Link
                to="/manage"
                className="min-h-[44px] px-4 rounded-xl bg-indigo-50 text-[#4F46E5] font-semibold text-sm inline-flex items-center gap-1.5 hover:bg-indigo-100"
              >
                <span>Go to Manage</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {activeLectures.map((subject) => {
                const entry = entries[String(subject.id)];
                const stat = statsMap.get(subject.id);
                const isItemHoliday = Boolean(entry?.is_item_holiday);
                const isOff = effectiveIsHoliday || isItemHoliday;
                const presentToday = isOff ? 0 : entry?.present_count ?? 0;
                const absentToday = isOff ? 0 : entry?.absent_count ?? 0;
                const target = user?.target_percent ?? 75;
                const isLowOverall =
                  stat && stat.totalHeld > 0 && stat.presentPercent < target;

                return (
                  <div
                    key={subject.id}
                    className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <h4 className="font-bold text-base text-[#0F172A] break-words">
                            {subject.name}
                          </h4>
                          {subject.code_or_tag && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#475569] text-[11px] font-semibold">
                              {subject.code_or_tag}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center flex-wrap gap-2 mt-1">
                          {stat && stat.totalHeld > 0 ? (
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
                                isLowOverall
                                  ? 'bg-red-50 text-[#DC2626]'
                                  : 'bg-green-50 text-[#16A34A]'
                              }`}
                            >
                              Overall {formatPercent(stat.presentPercent)} ({stat.presentCount}/
                              {stat.totalHeld})
                            </span>
                          ) : (
                            <span className="text-xs text-[#475569]">No lectures yet</span>
                          )}
                          {!isOff && (presentToday > 0 || absentToday > 0) && (
                            <span className="text-xs font-medium text-[#4F46E5]">
                              • Today: {presentToday}P / {absentToday}A
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={effectiveIsHoliday}
                        onClick={() => void toggleItemHoliday(subject)}
                        className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border transition shrink-0 ${
                          isOff
                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                            : 'bg-slate-50 text-[#475569] border-slate-200 hover:bg-slate-100'
                        } disabled:opacity-60`}
                      >
                        {isOff ? 'Holiday' : 'No Lecture'}
                      </button>
                    </div>

                    {isOff ? (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-800">
                        {effectiveIsHoliday
                          ? isSunday
                            ? 'Sunday Holiday — not counted'
                            : 'Whole day marked as Holiday — not counted'
                          : 'Marked as No Lecture / Holiday today'}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        <CounterTile
                          label="Present"
                          count={presentToday}
                          variant="present"
                          onDecrement={() => void adjustLectureCount(subject, -1, 0)}
                          onIncrement={() => void adjustLectureCount(subject, 1, 0)}
                        />
                        <CounterTile
                          label="Absent"
                          count={absentToday}
                          variant="absent"
                          onDecrement={() => void adjustLectureCount(subject, 0, -1)}
                          onIncrement={() => void adjustLectureCount(subject, 0, 1)}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: FIXED TASKS (Tick Only — Add in Manage) */}
      {(filter === 'ALL' || filter === 'FIXED_TASK') && (
        <section className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                <ListTodo className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-base text-[#0F172A] truncate">Fixed Tasks</h3>
                <p className="text-xs text-[#475569] truncate">
                  Tick mark tasks learned today to build consistency
                </p>
              </div>
            </div>
            {activeFixedTasks.length > 0 && !effectiveIsHoliday && (
              <span className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold shrink-0">
                {fixedDayHours.doneCount}/{activeFixedTasks.length} ticked
              </span>
            )}
          </div>

          {activeFixedTasks.length > 0 && (
            <div className="rounded-2xl bg-teal-50/80 border border-teal-200/80 p-3.5 grid grid-cols-2 gap-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-teal-800 flex items-center gap-1">
                  <Timer className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Today&apos;s Learning</span>
                </p>
                <p className="text-sm sm:text-base font-extrabold text-teal-950 mt-0.5 truncate">
                  {fixedDayHours.scheduledMinutes > 0
                    ? `${formatHoursLabel(fixedDayHours.learnedMinutes)} / ${formatHoursLabel(
                        fixedDayHours.scheduledMinutes
                      )}`
                    : `${fixedDayHours.doneCount}/${activeFixedTasks.length} completed`}
                </p>
              </div>
              <div className="min-w-0 text-right">
                <p className="text-[11px] font-semibold text-teal-800 truncate">
                  Total Learned Overall
                </p>
                <p className="text-sm sm:text-base font-extrabold text-teal-950 mt-0.5 truncate">
                  {taskSummary.totalLearnedMinutes > 0
                    ? formatHoursLabel(taskSummary.totalLearnedMinutes)
                    : `${formatPercent(taskSummary.presentPercent)} (${taskSummary.presentCount}/${taskSummary.totalHeld})`}
                </p>
              </div>
            </div>
          )}

          {activeFixedTasks.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-5 text-center space-y-2.5">
              <p className="text-sm text-[#475569]">
                No fixed tasks added yet. Add your fixed daily tasks in the{' '}
                <strong className="text-[#0F172A]">Manage</strong> tab.
              </p>
              <Link
                to="/manage"
                className="min-h-[44px] px-4 rounded-xl bg-teal-50 text-teal-700 font-semibold text-sm inline-flex items-center gap-1.5 hover:bg-teal-100"
              >
                <span>Go to Manage</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {activeFixedTasks.map((task) => {
                const entry = entries[String(task.id)];
                const stat = statsMap.get(task.id);
                const status: FixedTaskStatus = effectiveIsHoliday
                  ? 'HOLIDAY'
                  : entry?.is_item_holiday
                  ? 'HOLIDAY'
                  : (entry?.present_count ?? 0) > 0
                  ? 'PRESENT'
                  : (entry?.absent_count ?? 0) > 0
                  ? 'ABSENT'
                  : 'UNMARKED';

                return (
                  <FixedTaskRowCard
                    key={task.id}
                    task={task}
                    status={status}
                    isWholeDayHoliday={effectiveIsHoliday}
                    isSunday={isSunday}
                    stat={stat}
                    onSelect={(next) =>
                      void setFixedTaskStatus(task, status === next ? 'UNMARKED' : next)
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function CounterTile({
  label,
  count,
  variant,
  onDecrement,
  onIncrement,
}: {
  label: string;
  count: number;
  variant: 'present' | 'absent';
  onDecrement: () => void;
  onIncrement: () => void;
}) {
  const isPresent = variant === 'present';
  const active = count > 0;
  const boxClass = isPresent
    ? active
      ? 'bg-green-50 border-green-300 text-[#16A34A]'
      : 'bg-green-50/40 border-green-100 text-[#16A34A]'
    : active
    ? 'bg-red-50 border-red-300 text-[#DC2626]'
    : 'bg-red-50/40 border-red-100 text-[#DC2626]';

  return (
    <div className={`rounded-2xl border p-2.5 flex flex-col items-center ${boxClass}`}>
      <span className="text-xs font-bold uppercase tracking-wide mb-1.5">{label}</span>
      <div className="flex items-center justify-between w-full max-w-[144px] gap-1">
        <button
          type="button"
          onClick={onDecrement}
          disabled={count <= 0}
          aria-label={`Decrease ${label}`}
          className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-center text-[#0F172A] disabled:opacity-40 active:scale-95 transition"
        >
          <Minus className="w-4 h-4" />
        </button>
        <span className="text-xl font-extrabold tabular-nums">{count}</span>
        <button
          type="button"
          onClick={onIncrement}
          aria-label={`Increase ${label}`}
          className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-center text-[#0F172A] active:scale-95 transition"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function FixedTaskRowCard({
  task,
  status,
  isWholeDayHoliday,
  isSunday,
  stat,
  onSelect,
}: {
  task: TrackableItem;
  status: FixedTaskStatus;
  isWholeDayHoliday: boolean;
  isSunday: boolean;
  stat:
    | {
        presentPercent: number;
        presentCount: number;
        totalHeld: number;
        currentStreak: number;
        totalLearnedMinutes: number;
      }
    | undefined;
  onSelect: (next: FixedTaskStatus) => void;
}) {
  const durationMins = computeDurationMinutes(task.start_time, task.end_time);
  const timeRangeLabel = formatTimeRange(task.start_time, task.end_time);

  return (
    <div
      className={`bg-white rounded-2xl shadow-sm border p-4 space-y-3 transition ${
        status === 'PRESENT'
          ? 'border-green-300 ring-1 ring-green-100'
          : 'border-slate-200/80'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center flex-wrap gap-1.5">
            <h4 className="font-bold text-base text-[#0F172A] break-words">{task.name}</h4>
            {task.code_or_tag && (
              <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 text-[11px] font-semibold">
                {task.code_or_tag}
              </span>
            )}
          </div>

          {durationMins > 0 && (
            <div className="flex items-center flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 text-xs font-semibold">
                <Clock className="w-3 h-3 shrink-0" />
                <span>{timeRangeLabel}</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-teal-600 text-white text-xs font-bold">
                {formatHoursLabel(durationMins)}
              </span>
            </div>
          )}

          <div className="flex items-center flex-wrap gap-1.5 text-xs">
            <span className="text-[#475569] font-medium">
              {stat && stat.totalHeld > 0
                ? `Consistency ${formatPercent(stat.presentPercent)} (${stat.presentCount}/${stat.totalHeld})`
                : 'Not logged yet'}
            </span>
            {stat && stat.currentStreak > 0 && (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-orange-50 text-orange-700 font-bold">
                <Flame className="w-3 h-3" />
                <span>{stat.currentStreak}d streak</span>
              </span>
            )}
            {stat && stat.totalLearnedMinutes > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-[#4F46E5] font-semibold">
                {formatHoursLabel(stat.totalLearnedMinutes)} total
              </span>
            )}
          </div>
        </div>
      </div>

      {isWholeDayHoliday ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-800">
          {isSunday ? 'Sunday Holiday — not counted' : 'Whole day marked as Holiday'}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onSelect('PRESENT')}
            className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 border transition ${
              status === 'PRESENT'
                ? 'bg-[#16A34A] text-white border-[#16A34A] shadow-xs'
                : 'bg-green-50 text-[#16A34A] border-green-200 hover:bg-green-100'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="truncate">{status === 'PRESENT' ? 'Learned ✓' : 'Learned'}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelect('ABSENT')}
            className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 border transition ${
              status === 'ABSENT'
                ? 'bg-[#DC2626] text-white border-[#DC2626] shadow-xs'
                : 'bg-red-50 text-[#DC2626] border-red-200 hover:bg-red-100'
            }`}
          >
            <XCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">Missed</span>
          </button>
          <button
            type="button"
            onClick={() => onSelect('HOLIDAY')}
            className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 border transition ${
              status === 'HOLIDAY'
                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
            }`}
          >
            <Palmtree className="w-4 h-4 shrink-0" />
            <span className="truncate">Holiday</span>
          </button>
        </div>
      )}
    </div>
  );
}
