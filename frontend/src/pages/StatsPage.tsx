import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  ListTodo,
  Minus,
  Plus,
  Target,
  Timer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { TrackableCategory } from '../types';
import {
  computeSectionSummary,
  computeTargetMargins,
  formatHoursLabel,
  formatPercent,
  formatTimeRange,
} from '../utils/attendanceCalculator';

type GoalFilter = 'ALL' | 'BELOW' | 'ON_TRACK';

const GOAL_PRESETS = [65, 70, 75, 80, 85];

export function StatsPage() {
  const { user, trackables, dailyLogs, updateTargetPercent } = useApp();
  const [section, setSection] = useState<TrackableCategory>('LECTURE');
  const [goalFilter, setGoalFilter] = useState<GoalFilter>('ALL');

  const savedTarget = user?.target_percent ?? 75;
  const [draftGoal, setDraftGoal] = useState(savedTarget);

  useEffect(() => {
    setDraftGoal(savedTarget);
  }, [savedTarget]);

  const commitGoal = (nextGoal: number) => {
    const clamped = Math.max(1, Math.min(99, Math.round(nextGoal)));
    setDraftGoal(clamped);
    void updateTargetPercent(clamped);
  };

  const lecSummary = useMemo(
    () => computeSectionSummary('LECTURE', trackables, dailyLogs, draftGoal),
    [trackables, dailyLogs, draftGoal]
  );
  const taskSummary = useMemo(
    () => computeSectionSummary('FIXED_TASK', trackables, dailyLogs, draftGoal),
    [trackables, dailyLogs, draftGoal]
  );

  const overallPresent = lecSummary.presentCount + taskSummary.presentCount;
  const overallAbsent = lecSummary.absentCount + taskSummary.absentCount;
  const overallHeld = overallPresent + overallAbsent;
  const overallPercent = overallHeld === 0 ? 0 : (overallPresent * 100) / overallHeld;

  const activeSummary = section === 'LECTURE' ? lecSummary : taskSummary;
  const isSectionLow = activeSummary.totalHeld > 0 && activeSummary.presentPercent < draftGoal;

  const trackedItems = useMemo(
    () => activeSummary.items.filter((s) => s.totalHeld > 0),
    [activeSummary.items]
  );
  const belowGoalItems = useMemo(
    () => trackedItems.filter((s) => s.presentPercent < draftGoal),
    [trackedItems, draftGoal]
  );
  const onTrackItems = useMemo(
    () => trackedItems.filter((s) => s.presentPercent >= draftGoal),
    [trackedItems, draftGoal]
  );

  // Show Below Goal items first when viewing All so slipped subjects stand out immediately
  const visibleItems = useMemo(() => {
    const base =
      goalFilter === 'BELOW'
        ? belowGoalItems
        : goalFilter === 'ON_TRACK'
        ? onTrackItems
        : activeSummary.items;

    return [...base].sort((a, b) => {
      const aLow = a.totalHeld > 0 && a.presentPercent < draftGoal ? 0 : 1;
      const bLow = b.totalHeld > 0 && b.presentPercent < draftGoal ? 0 : 1;
      if (aLow !== bLow) return aLow - bLow;
      return a.presentPercent - b.presentPercent;
    });
  }, [goalFilter, belowGoalItems, onTrackItems, activeSummary.items, draftGoal]);

  const unitWord = section === 'LECTURE' ? 'lecture' : 'day';
  const unitsWord = section === 'LECTURE' ? 'lectures' : 'days';

  return (
    <div className="space-y-4">
      {/* Overall Hero Card */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-[#4F46E5] text-[11px] font-bold uppercase tracking-wide">
              Overall Attendance
            </span>
            <h2 className="text-3xl font-extrabold text-[#0F172A] mt-1">
              {formatPercent(overallPercent)}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-1">
              Present <strong className="text-[#16A34A]">{overallPresent}</strong> • Absent{' '}
              <strong className="text-[#DC2626]">{overallAbsent}</strong> • Total {overallHeld}
            </p>
          </div>

          <ProgressRing
            percent={overallPercent}
            color={overallHeld === 0 || overallPercent >= draftGoal ? '#16A34A' : '#DC2626'}
          />
        </div>

        {/* Side-by-side quick glance for Lectures vs Fixed Tasks */}
        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
          <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 px-3 py-2">
            <p className="text-[11px] font-semibold text-[#4F46E5]">Lectures</p>
            <p className="text-sm font-bold text-[#0F172A] mt-0.5">
              {formatPercent(lecSummary.presentPercent)}{' '}
              <span className="text-xs font-normal text-[#475569]">
                ({lecSummary.presentCount}/{lecSummary.totalHeld})
              </span>
            </p>
          </div>
          <div className="rounded-xl bg-teal-50/70 border border-teal-100 px-3 py-2">
            <p className="text-[11px] font-semibold text-teal-700">Fixed Tasks</p>
            <p className="text-sm font-bold text-[#0F172A] mt-0.5">
              {formatPercent(taskSummary.presentPercent)}{' '}
              <span className="text-xs font-normal text-[#475569]">
                ({taskSummary.presentCount}/{taskSummary.totalHeld}
                {taskSummary.totalLearnedMinutes > 0
                  ? ` • ${formatHoursLabel(taskSummary.totalLearnedMinutes)}`
                  : ''}
                )
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Inline College Attendance Goal Setter */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-[#4F46E5] flex items-center justify-center shrink-0">
              <Target className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-[#0F172A] truncate">
                College Attendance Goal
              </h3>
              <p className="text-xs text-[#475569] truncate">
                Set minimum % required — alerts below-goal subjects
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => commitGoal(draftGoal - 1)}
              aria-label="Decrease goal percent"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-[#0F172A] hover:bg-slate-100"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="min-w-[50px] text-center text-base font-extrabold text-[#4F46E5]">
              {draftGoal}%
            </span>
            <button
              type="button"
              onClick={() => commitGoal(draftGoal + 1)}
              aria-label="Increase goal percent"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-[#0F172A] hover:bg-slate-100"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <input
          type="range"
          min={50}
          max={95}
          step={1}
          value={Math.min(95, Math.max(50, draftGoal))}
          onChange={(e) => setDraftGoal(Number(e.target.value))}
          onMouseUp={(e) => commitGoal(Number((e.target as HTMLInputElement).value))}
          onTouchEnd={(e) => commitGoal(Number((e.target as HTMLInputElement).value))}
          aria-label="Minimum attendance goal slider"
          className="w-full accent-[#4F46E5] h-2 cursor-pointer"
        />

        <div className="grid grid-cols-5 gap-1.5">
          {GOAL_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => commitGoal(preset)}
              className={`min-h-[38px] rounded-xl text-xs font-bold border transition ${
                draftGoal === preset
                  ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                  : 'bg-slate-50 text-[#475569] border-slate-200 hover:bg-slate-100'
              }`}
            >
              {preset}%
            </button>
          ))}
        </div>
      </section>

      {/* Section Switcher: Lectures vs Fixed Tasks */}
      <div className="grid grid-cols-2 gap-2 bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-sm">
        <button
          type="button"
          onClick={() => {
            setSection('LECTURE');
            setGoalFilter('ALL');
          }}
          className={`min-h-[44px] px-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition ${
            section === 'LECTURE'
              ? 'bg-[#4F46E5] text-white shadow-xs'
              : 'text-[#475569] hover:bg-slate-50'
          }`}
        >
          <GraduationCap className="w-4 h-4 shrink-0" />
          <span className="truncate">Lectures ({lecSummary.items.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSection('FIXED_TASK');
            setGoalFilter('ALL');
          }}
          className={`min-h-[44px] px-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition ${
            section === 'FIXED_TASK'
              ? 'bg-teal-600 text-white shadow-xs'
              : 'text-[#475569] hover:bg-slate-50'
          }`}
        >
          <ListTodo className="w-4 h-4 shrink-0" />
          <span className="truncate">Tasks ({taskSummary.items.length})</span>
        </button>
      </div>

      {/* Selected Section Overview + Goal Tracker Pills */}
      <section className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-base text-[#0F172A] truncate">
            {section === 'LECTURE' ? 'College Lectures Summary' : 'Fixed Tasks Summary'}
          </h3>
          {activeSummary.totalHeld > 0 && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${
                isSectionLow
                  ? 'bg-red-50 text-[#DC2626] border border-red-200'
                  : 'bg-green-100 text-[#16A34A]'
              }`}
            >
              {isSectionLow ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Below {draftGoal}%</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>On Track</span>
                </>
              )}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-green-50 border border-green-200 p-3">
            <p className="text-xs font-semibold text-[#16A34A]">Present</p>
            <p className="text-lg font-bold text-[#16A34A] mt-0.5">
              {activeSummary.presentCount} ({formatPercent(activeSummary.presentPercent)})
            </p>
          </div>
          <div className="rounded-xl bg-red-50 border border-red-200 p-3">
            <p className="text-xs font-semibold text-[#DC2626]">Absent</p>
            <p className="text-lg font-bold text-[#DC2626] mt-0.5">
              {activeSummary.absentCount} ({formatPercent(activeSummary.absentPercent)})
            </p>
          </div>
        </div>

        {/* Dual Present / Absent Bar */}
        <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex">
          <div
            className="h-full bg-[#16A34A] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, activeSummary.presentPercent))}%` }}
          />
          <div
            className="h-full bg-[#DC2626] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, activeSummary.absentPercent))}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs text-[#475569]">
          <span>Total Held: {activeSummary.totalHeld}</span>
          <span>Holiday Marks: {activeSummary.holidayMarks}</span>
        </div>

        {section === 'FIXED_TASK' &&
          (activeSummary.totalScheduledMinutesPerDay > 0 ||
            activeSummary.totalLearnedMinutes > 0) && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <div className="rounded-xl bg-teal-50/80 border border-teal-100 px-3 py-2">
                <p className="text-[11px] font-semibold text-teal-700 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>Daily Fixed Time</span>
                </p>
                <p className="text-sm font-bold text-teal-900 mt-0.5">
                  {formatHoursLabel(activeSummary.totalScheduledMinutesPerDay)} / day
                </p>
              </div>
              <div className="rounded-xl bg-indigo-50/80 border border-indigo-100 px-3 py-2">
                <p className="text-[11px] font-semibold text-[#4F46E5] flex items-center gap-1">
                  <Timer className="w-3 h-3" />
                  <span>Total Learned</span>
                </p>
                <p className="text-sm font-bold text-[#0F172A] mt-0.5">
                  {formatHoursLabel(activeSummary.totalLearnedMinutes)}
                </p>
              </div>
            </div>
          )}

        {/* Goal Status Filter Chips (Track Below-Goal vs On-Track subjects) */}
        {trackedItems.length > 0 && (
          <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setGoalFilter('ALL')}
              className={`min-h-[38px] px-2 rounded-xl text-xs font-semibold border transition truncate ${
                goalFilter === 'ALL'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-[#475569] border-slate-200'
              }`}
            >
              All ({activeSummary.items.length})
            </button>
            <button
              type="button"
              onClick={() => setGoalFilter('BELOW')}
              className={`min-h-[38px] px-2 rounded-xl text-xs font-semibold border transition truncate ${
                goalFilter === 'BELOW'
                  ? 'bg-[#DC2626] text-white border-[#DC2626]'
                  : belowGoalItems.length > 0
                  ? 'bg-red-50 text-[#DC2626] border-red-200'
                  : 'bg-slate-50 text-[#475569] border-slate-200'
              }`}
            >
              Below ({belowGoalItems.length})
            </button>
            <button
              type="button"
              onClick={() => setGoalFilter('ON_TRACK')}
              className={`min-h-[38px] px-2 rounded-xl text-xs font-semibold border transition truncate ${
                goalFilter === 'ON_TRACK'
                  ? 'bg-[#16A34A] text-white border-[#16A34A]'
                  : 'bg-green-50 text-[#16A34A] border-green-200'
              }`}
            >
              On Track ({onTrackItems.length})
            </button>
          </div>
        )}
      </section>

      {/* Per-Item Breakdown Cards */}
      {visibleItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-[#475569]">
          {activeSummary.items.length === 0
            ? `No ${section === 'LECTURE' ? 'subjects' : 'fixed tasks'} tracked yet. Add them in the Manage tab.`
            : goalFilter === 'BELOW'
            ? `Great! All ${section === 'LECTURE' ? 'subjects' : 'tasks'} are meeting your ${draftGoal}% goal.`
            : `No ${section === 'LECTURE' ? 'subjects' : 'tasks'} meet ${draftGoal}% yet.`}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((stat) => {
            const isLow = stat.totalHeld > 0 && stat.presentPercent < draftGoal;
            const afterOneMiss = computeTargetMargins(
              stat.presentCount,
              stat.absentCount + 1,
              draftGoal
            );

            return (
              <div
                key={stat.item.id}
                className={`bg-white rounded-2xl shadow-sm border p-4 space-y-3 ${
                  isLow ? 'border-red-300 ring-1 ring-red-100' : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <h4 className="font-bold text-base text-[#0F172A] break-words">
                        {stat.item.name}
                      </h4>
                      {stat.item.code_or_tag && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#475569] text-[11px] font-semibold">
                          {stat.item.code_or_tag}
                        </span>
                      )}
                      {isLow && (
                        <span className="px-2 py-0.5 rounded-md bg-red-50 text-[#DC2626] text-[11px] font-bold">
                          Below Goal
                        </span>
                      )}
                    </div>
                    {section === 'FIXED_TASK' &&
                      (stat.durationMinutesPerDay > 0 ||
                        stat.currentStreak > 0 ||
                        stat.bestStreak > 0 ||
                        stat.totalLearnedMinutes > 0) && (
                        <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
                          {stat.durationMinutesPerDay > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 text-[11px] font-semibold">
                              <Clock className="w-3 h-3" />
                              <span>
                                {formatTimeRange(stat.item.start_time, stat.item.end_time)} (
                                {formatHoursLabel(stat.durationMinutesPerDay)})
                              </span>
                            </span>
                          )}
                          {stat.totalLearnedMinutes > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-[#4F46E5] text-[11px] font-bold">
                              {formatHoursLabel(stat.totalLearnedMinutes)} learned
                            </span>
                          )}
                          {(stat.currentStreak > 0 || stat.bestStreak > 0) && (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-orange-50 text-orange-700 text-[11px] font-bold">
                              <Flame className="w-3 h-3" />
                              <span>
                                {stat.currentStreak}d streak (Best {stat.bestStreak}d)
                              </span>
                            </span>
                          )}
                        </div>
                      )}
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-xl text-sm font-bold shrink-0 ${
                      stat.totalHeld === 0
                        ? 'bg-slate-100 text-[#475569]'
                        : isLow
                        ? 'bg-red-50 text-[#DC2626]'
                        : 'bg-green-50 text-[#16A34A]'
                    }`}
                  >
                    {formatPercent(stat.presentPercent)}
                  </span>
                </div>

                {/* Dual-tone bar */}
                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden flex">
                  <div
                    className="h-full bg-[#16A34A] transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, stat.presentPercent))}%` }}
                  />
                  <div
                    className="h-full bg-[#DC2626] transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, stat.absentPercent))}%` }}
                  />
                </div>

                {/* 4 compact stat cells */}
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  <div className="rounded-xl bg-green-50/70 py-1.5 px-1">
                    <p className="text-[10px] font-medium text-[#16A34A]">Present</p>
                    <p className="text-xs font-bold text-[#16A34A]">{stat.presentCount}</p>
                  </div>
                  <div className="rounded-xl bg-red-50/70 py-1.5 px-1">
                    <p className="text-[10px] font-medium text-[#DC2626]">Absent</p>
                    <p className="text-xs font-bold text-[#DC2626]">{stat.absentCount}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50/80 py-1.5 px-1">
                    <p className="text-[10px] font-medium text-amber-700">Holiday</p>
                    <p className="text-xs font-bold text-amber-700">{stat.holidayDays}</p>
                  </div>
                  <div className="rounded-xl bg-slate-100 py-1.5 px-1">
                    <p className="text-[10px] font-medium text-[#475569]">Total</p>
                    <p className="text-xs font-bold text-[#0F172A]">{stat.totalHeld}</p>
                  </div>
                </div>

                {stat.totalHeld > 0 && (
                  <div
                    className={`rounded-xl px-3 py-2.5 text-xs font-medium space-y-1 ${
                      isLow
                        ? 'bg-red-50 text-[#DC2626] border border-red-200'
                        : stat.canBunkCount === 0
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'bg-green-50/70 text-[#16A34A] border border-green-200'
                    }`}
                  >
                    {isLow ? (
                      <>
                        <p className="flex items-center gap-1.5 font-bold">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {stat.neededForTarget > 0
                              ? `Attend next ${stat.neededForTarget} ${
                                  stat.neededForTarget === 1 ? unitWord : unitsWord
                                } continuously to reach ${draftGoal}%`
                              : `100% target cannot be met after an absence`}
                          </span>
                        </p>
                        {afterOneMiss.neededForTarget > 0 && (
                          <p className="text-[11px] font-medium">
                            Do not miss more — missing 1 more will require{' '}
                            {afterOneMiss.neededForTarget} {unitsWord} to recover.
                          </p>
                        )}
                      </>
                    ) : stat.canBunkCount === 0 ? (
                      <p className="flex items-center gap-1.5 font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Right at {draftGoal}% — do not miss the next {unitWord}
                          {afterOneMiss.neededForTarget > 0
                            ? ` (missing 1 needs ${afterOneMiss.neededForTarget} to recover)`
                            : ''}.
                        </span>
                      </p>
                    ) : (
                      <p className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Meeting {draftGoal}% goal — can miss up to {stat.canBunkCount}{' '}
                          {stat.canBunkCount === 1 ? unitWord : unitsWord} safely.
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ProgressRing({ percent, color }: { percent: number; color: string }) {
  const size = 82;
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-[82px] h-[82px] shrink-0 flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <span className="absolute text-sm font-extrabold text-[#0F172A]">
        {Math.round(clamped)}%
      </span>
    </div>
  );
}
