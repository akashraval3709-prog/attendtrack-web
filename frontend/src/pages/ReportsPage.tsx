import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Flame,
  GraduationCap,
  ListTodo,
  Palmtree,
  Share2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { TrackableCategory } from '../types';
import {
  addDays,
  formatDateKey,
  formatDisplayDate,
  formatHoursLabel,
  formatPercent,
  formatTimeRange,
  generateDailyReport,
  generateMonthlyReport,
  generateWeeklyReport,
  type SectionSummary,
} from '../utils/attendanceCalculator';
import {
  buildWhatsAppSummary,
  downloadCsvReport,
  downloadPdfReport,
  type ExportReportMode,
} from '../utils/reportExporter';

export function ReportsPage() {
  const { user, trackables, dailyLogs, todayKey, setSelectedDateKey, showToast } = useApp();
  const navigate = useNavigate();
  const [section, setSection] = useState<TrackableCategory>('LECTURE');
  const [mode, setMode] = useState<ExportReportMode>('Weekly');
  const [dayAnchor, setDayAnchor] = useState(() => formatDateKey(new Date()));
  const [weekAnchor, setWeekAnchor] = useState(() => formatDateKey(new Date()));
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), monthIndex: now.getMonth() };
  });

  const target = user?.target_percent ?? 75;
  const isLecture = section === 'LECTURE';

  const report = useMemo(() => {
    if (mode === 'Daily') {
      return generateDailyReport(dayAnchor, trackables, dailyLogs, target, todayKey);
    }
    if (mode === 'Weekly') {
      return generateWeeklyReport(weekAnchor, trackables, dailyLogs, target, todayKey);
    }
    return generateMonthlyReport(
      monthCursor.year,
      monthCursor.monthIndex,
      trackables,
      dailyLogs,
      target,
      todayKey
    );
  }, [mode, dayAnchor, weekAnchor, monthCursor, trackables, dailyLogs, target, todayKey]);

  const activeSummary = isLecture ? report.lecturesSummary : report.fixedTasksSummary;

  const sectionDailyRows = useMemo(
    () =>
      report.dailyRows
        .filter(
          (row) =>
            row.isWholeDayHoliday ||
            row.itemDetails.some((item) => item.category === section)
        )
        .map((row) => ({
          ...row,
          sectionItems: row.itemDetails.filter((item) => item.category === section),
        })),
    [report.dailyRows, section]
  );

  const sectionHolidayCount = useMemo(
    () => sectionDailyRows.filter((r) => r.isWholeDayHoliday).length,
    [sectionDailyRows]
  );

  const shiftPeriod = (dir: -1 | 1) => {
    if (mode === 'Daily') {
      setDayAnchor((prev) => addDays(prev, dir));
      return;
    }
    if (mode === 'Weekly') {
      setWeekAnchor((prev) => addDays(prev, dir * 7));
      return;
    }
    setMonthCursor((prev) => {
      const nextDate = new Date(prev.year, prev.monthIndex + dir, 1);
      return { year: nextDate.getFullYear(), monthIndex: nextDate.getMonth() };
    });
  };

  const handleWhatsAppShare = async () => {
    const text = buildWhatsAppSummary(mode, user?.display_name ?? '', report, section);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `AttendTrack ${mode} ${isLecture ? 'Lectures' : 'Fixed Tasks'} Report`,
          text,
        });
        return;
      } catch {
        // Fallback below
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('Report summary copied — paste on WhatsApp!', 'success');
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    }
  };

  return (
    <div className="space-y-4">
      {/* Section Switcher: College Lectures vs Fixed Tasks (Never Mixed) */}
      <div className="grid grid-cols-2 gap-2 bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-sm">
        <button
          type="button"
          onClick={() => setSection('LECTURE')}
          className={`min-h-[44px] px-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-1.5 transition ${
            isLecture
              ? 'bg-[#4F46E5] text-white shadow-xs'
              : 'text-[#475569] hover:bg-slate-50'
          }`}
        >
          <GraduationCap className="w-4 h-4 shrink-0" />
          <span className="truncate">College Lectures</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('FIXED_TASK')}
          className={`min-h-[44px] px-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-1.5 transition ${
            !isLecture
              ? 'bg-teal-600 text-white shadow-xs'
              : 'text-[#475569] hover:bg-slate-50'
          }`}
        >
          <ListTodo className="w-4 h-4 shrink-0" />
          <span className="truncate">Fixed Tasks</span>
        </button>
      </div>

      {/* Period Mode Switch: Daily / Weekly / Monthly */}
      <div className="grid grid-cols-3 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-sm">
        {(['Daily', 'Weekly', 'Monthly'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`min-h-[40px] rounded-xl font-semibold text-xs sm:text-sm transition ${
              mode === m
                ? isLecture
                  ? 'bg-indigo-100 text-[#4F46E5] font-bold'
                  : 'bg-teal-100 text-teal-800 font-bold'
                : 'text-[#475569] hover:bg-slate-50'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {/* Period Navigator + Isolated Section Stats + Export */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => shiftPeriod(-1)}
            aria-label="Previous period"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 text-[#475569] hover:bg-slate-100 shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="text-center min-w-0 flex-1">
            <h2 className="text-base sm:text-lg font-bold text-[#0F172A] truncate">
              {report.title}
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              {isLecture ? 'Lectures' : 'Fixed Tasks'}:{' '}
              <strong className={isLecture ? 'text-[#4F46E5]' : 'text-teal-700'}>
                {formatPercent(activeSummary.presentPercent)}
              </strong>
              {!isLecture && activeSummary.totalLearnedMinutes > 0 && (
                <span> • {formatHoursLabel(activeSummary.totalLearnedMinutes)} learned</span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => shiftPeriod(1)}
            aria-label="Next period"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 text-[#475569] hover:bg-slate-100 shrink-0"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {mode === 'Daily' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dayAnchor}
              onChange={(e) => {
                if (e.target.value) setDayAnchor(e.target.value);
              }}
              aria-label="Pick report date"
              className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-slate-200 px-3 py-1.5 text-base text-[#0F172A] bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            {dayAnchor !== todayKey && (
              <button
                type="button"
                onClick={() => setDayAnchor(todayKey)}
                className={`min-h-[42px] px-3.5 rounded-xl text-white font-semibold text-xs sm:text-sm shrink-0 ${
                  isLecture ? 'bg-[#4F46E5]' : 'bg-teal-600'
                }`}
              >
                Today
              </button>
            )}
          </div>
        )}

        {/* 4 Summary Tiles for Selected Section Only */}
        <div className="grid grid-cols-4 gap-1.5 text-center">
          <div className="rounded-xl bg-slate-50 border border-slate-100 py-2 px-1">
            <p className="text-[10px] font-medium text-[#475569]">Days</p>
            <p className="text-sm font-bold text-[#0F172A]">{sectionDailyRows.length}</p>
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-100 py-2 px-1">
            <p className="text-[10px] font-medium text-amber-700">Holidays</p>
            <p className="text-sm font-bold text-amber-700">{sectionHolidayCount}</p>
          </div>
          <div className="rounded-xl bg-green-50 border border-green-100 py-2 px-1">
            <p className="text-[10px] font-medium text-[#16A34A]">
              {isLecture ? 'Present' : 'Done'}
            </p>
            <p className="text-sm font-bold text-[#16A34A]">{activeSummary.presentCount}</p>
          </div>
          {isLecture ? (
            <div className="rounded-xl bg-red-50 border border-red-100 py-2 px-1">
              <p className="text-[10px] font-medium text-[#DC2626]">Absent</p>
              <p className="text-sm font-bold text-[#DC2626]">{activeSummary.absentCount}</p>
            </div>
          ) : (
            <div className="rounded-xl bg-teal-50 border border-teal-100 py-2 px-1">
              <p className="text-[10px] font-medium text-teal-700">Hours</p>
              <p className="text-sm font-bold text-teal-800 truncate">
                {formatHoursLabel(activeSummary.totalLearnedMinutes)}
              </p>
            </div>
          )}
        </div>

        {/* Export / Share Buttons (Section Specific) */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => void handleWhatsAppShare()}
            className="min-h-[44px] px-2 rounded-xl bg-green-50 text-[#16A34A] border border-green-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 hover:bg-green-100"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span className="truncate">WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadCsvReport(mode, report, section);
              showToast('CSV downloaded.', 'success');
            }}
            className="min-h-[44px] px-2 rounded-xl bg-slate-50 text-[#0F172A] border border-slate-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 hover:bg-slate-100"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span className="truncate">CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadPdfReport(mode, user?.display_name ?? '', report, section);
              showToast('PDF downloaded.', 'success');
            }}
            className={`min-h-[44px] px-2 rounded-xl text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 ${
              isLecture ? 'bg-[#4F46E5] hover:bg-indigo-700' : 'bg-teal-600 hover:bg-teal-700'
            }`}
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span className="truncate">PDF</span>
          </button>
        </div>
      </section>

      {/* Isolated Section Breakdown Card */}
      <ReportSectionCard
        title={isLecture ? 'College Lectures Breakdown' : 'Fixed Tasks Breakdown'}
        section={section}
        summary={activeSummary}
      />

      {/* Isolated Saved Daily Log for Selected Section */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarCheck2
              className={`w-4 h-4 shrink-0 ${isLecture ? 'text-[#4F46E5]' : 'text-teal-700'}`}
            />
            <h3 className="font-bold text-base text-[#0F172A] truncate">
              {isLecture ? 'Lectures Log' : 'Fixed Tasks Log'} ({sectionDailyRows.length})
            </h3>
          </div>
          <span className="text-xs text-[#475569] shrink-0">Tap a day to edit</span>
        </div>

        {sectionDailyRows.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-5 text-center text-sm text-[#475569]">
            No {isLecture ? 'college lecture' : 'fixed task'} logs in this {mode.toLowerCase()}{' '}
            period.
          </div>
        ) : (
          <div className="space-y-2.5">
            {sectionDailyRows.slice().reverse().map((row) => (
              <button
                key={row.dateKey}
                type="button"
                onClick={() => {
                  setSelectedDateKey(row.dateKey);
                  navigate('/');
                }}
                className={`w-full text-left rounded-2xl border p-4 transition active:scale-[0.99] ${
                  row.isWholeDayHoliday
                    ? 'bg-amber-50/90 border-amber-200'
                    : 'bg-white border-slate-200/80 shadow-sm hover:border-indigo-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#0F172A]">
                      {formatDisplayDate(row.dateKey)}
                    </p>
                    {row.isWholeDayHoliday && (
                      <p className="text-xs text-amber-800 mt-0.5">
                        {row.holidayReason || (row.isAutoSunday ? 'Sunday' : 'Holiday')}
                      </p>
                    )}
                  </div>

                  {row.isWholeDayHoliday ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-200/70 text-amber-900 text-xs font-bold shrink-0">
                      <Palmtree className="w-3.5 h-3.5" />
                      <span>HOLIDAY</span>
                    </span>
                  ) : isLecture ? (
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-xs font-semibold text-[#475569] shrink-0">
                      Lectures <strong className="text-[#16A34A]">{row.lecturePresent}P</strong> /{' '}
                      <strong className="text-[#DC2626]">{row.lectureAbsent}A</strong>
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-teal-50 text-xs font-semibold text-teal-900 shrink-0">
                      <strong className="text-[#16A34A]">{row.taskPresent} Done</strong>
                      {row.taskAbsent > 0 && (
                        <>
                          {' • '}
                          <strong className="text-[#DC2626]">{row.taskAbsent} Missed</strong>
                        </>
                      )}
                      {row.taskLearnedMinutes > 0 && (
                        <span className="text-teal-700 font-bold">
                          {' • '}
                          {formatHoursLabel(row.taskLearnedMinutes)}
                        </span>
                      )}
                    </span>
                  )}
                </div>

                {/* Only show items belonging to the currently selected section */}
                {!row.isWholeDayHoliday && row.sectionItems.length > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                    {row.sectionItems.map((item) => (
                      <span
                        key={`${row.dateKey}_${item.itemId}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border max-w-full ${
                          item.isItemHoliday
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : item.absentCount > 0 && item.presentCount === 0
                            ? 'bg-red-50 text-[#DC2626] border-red-200'
                            : 'bg-green-50 text-[#16A34A] border-green-200'
                        }`}
                      >
                        <span className="font-semibold break-words">{item.itemName}:</span>
                        <span className="shrink-0">
                          {item.isItemHoliday
                            ? 'Holiday'
                            : item.category === 'FIXED_TASK'
                            ? item.presentCount > 0
                              ? `Done${
                                  item.durationMinutes > 0
                                    ? ` (${formatHoursLabel(item.durationMinutes)})`
                                    : ''
                                }`
                              : 'Missed'
                            : `${item.presentCount}P/${item.absentCount}A`}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ReportSectionCard({
  title,
  section,
  summary,
}: {
  title: string;
  section: TrackableCategory;
  summary: SectionSummary;
}) {
  const isLecture = section === 'LECTURE';

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-base text-[#0F172A]">{title}</h3>
        <span className="text-xs font-semibold text-[#475569]">
          {!isLecture && summary.totalLearnedMinutes > 0
            ? `${formatHoursLabel(summary.totalLearnedMinutes)} learned • Total: ${summary.totalHeld}`
            : `Total: ${summary.totalHeld}`}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-green-50 border border-green-200 p-2.5">
          <p className="text-xs font-semibold text-[#16A34A]">
            {isLecture ? 'Present' : 'Done / Learned'}
          </p>
          <p className="text-base font-bold text-[#16A34A]">
            {summary.presentCount} ({formatPercent(summary.presentPercent)})
          </p>
        </div>
        <div className="rounded-xl bg-red-50 border border-red-200 p-2.5">
          <p className="text-xs font-semibold text-[#DC2626]">
            {isLecture ? 'Absent' : 'Missed'}
          </p>
          <p className="text-base font-bold text-[#DC2626]">
            {summary.absentCount} ({formatPercent(summary.absentPercent)})
          </p>
        </div>
      </div>

      {summary.items.length === 0 ? (
        <p className="text-xs text-[#475569]">
          No {isLecture ? 'subjects' : 'fixed tasks'} recorded in this period.
        </p>
      ) : (
        <div className="space-y-2 pt-1">
          {summary.items.map((stat) => (
            <div
              key={stat.item.id}
              className="rounded-xl bg-slate-50/80 border border-slate-100 p-3 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 text-sm">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-[#0F172A] break-words block">
                    {stat.item.name}
                  </span>
                  {!isLecture &&
                    (stat.durationMinutesPerDay > 0 || stat.currentStreak > 0) && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {stat.durationMinutesPerDay > 0 && (
                          <span className="text-[11px] text-teal-700 font-medium">
                            {formatTimeRange(stat.item.start_time, stat.item.end_time)} •{' '}
                            <strong>{formatHoursLabel(stat.totalLearnedMinutes)}</strong> learned
                          </span>
                        )}
                        {stat.currentStreak > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-orange-50 text-orange-700 text-[10px] font-bold">
                            <Flame className="w-3 h-3" />
                            <span>{stat.currentStreak}d</span>
                          </span>
                        )}
                      </div>
                    )}
                </div>
                <span className="text-xs shrink-0">
                  <strong className="text-[#16A34A]">
                    {isLecture ? 'P' : 'Done'}:{stat.presentCount} ({formatPercent(stat.presentPercent)})
                  </strong>{' '}
                  •{' '}
                  <strong className="text-[#DC2626]">
                    {isLecture ? 'A' : 'Missed'}:{stat.absentCount} ({formatPercent(stat.absentPercent)})
                  </strong>
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden flex">
                <div
                  className="h-full bg-[#16A34A]"
                  style={{ width: `${Math.min(100, Math.max(0, stat.presentPercent))}%` }}
                />
                <div
                  className="h-full bg-[#DC2626]"
                  style={{ width: `${Math.min(100, Math.max(0, stat.absentPercent))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
