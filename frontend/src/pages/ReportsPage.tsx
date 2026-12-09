import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Palmtree,
  Share2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  addDays,
  formatDateKey,
  formatDisplayDate,
  formatHoursLabel,
  formatPercent,
  formatTimeRange,
  generateMonthlyReport,
  generateWeeklyReport,
  type SectionSummary,
} from '../utils/attendanceCalculator';
import {
  buildWhatsAppSummary,
  downloadCsvReport,
  downloadPdfReport,
} from '../utils/reportExporter';

type ReportMode = 'Weekly' | 'Monthly';

export function ReportsPage() {
  const { user, trackables, dailyLogs, todayKey, setSelectedDateKey, showToast } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState<ReportMode>('Weekly');
  const [weekAnchor, setWeekAnchor] = useState(() => formatDateKey(new Date()));
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), monthIndex: now.getMonth() };
  });

  const target = user?.target_percent ?? 75;

  const report = useMemo(() => {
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
  }, [mode, weekAnchor, monthCursor, trackables, dailyLogs, target, todayKey]);

  const shiftPeriod = (dir: -1 | 1) => {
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
    const text = buildWhatsAppSummary(mode, user?.display_name ?? '', report);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `AttendTrack ${mode} Report`,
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
      {/* Mode Switch */}
      <div className="grid grid-cols-2 gap-2 bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-sm">
        {(['Weekly', 'Monthly'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`min-h-[44px] rounded-xl font-semibold text-sm transition ${
              mode === m
                ? 'bg-[#4F46E5] text-white shadow-xs'
                : 'text-[#475569] hover:bg-slate-50'
            }`}
          >
            {m} Report
          </button>
        ))}
      </div>

      {/* Period Navigator + Quick Stats + Export */}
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
              Overall <strong className="text-[#4F46E5]">{formatPercent(report.overallPercent)}</strong>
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

        {/* 4 Summary Tiles */}
        <div className="grid grid-cols-4 gap-1.5 text-center">
          <div className="rounded-xl bg-slate-50 border border-slate-100 py-2 px-1">
            <p className="text-[10px] font-medium text-[#475569]">Days</p>
            <p className="text-sm font-bold text-[#0F172A]">{report.loggedDays}</p>
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-100 py-2 px-1">
            <p className="text-[10px] font-medium text-amber-700">Holidays</p>
            <p className="text-sm font-bold text-amber-700">{report.holidayDays}</p>
          </div>
          <div className="rounded-xl bg-indigo-50 border border-indigo-100 py-2 px-1">
            <p className="text-[10px] font-medium text-[#4F46E5]">Lectures</p>
            <p className="text-sm font-bold text-[#4F46E5]">
              {Math.round(report.lecturesSummary.presentPercent)}%
            </p>
          </div>
          <div className="rounded-xl bg-teal-50 border border-teal-100 py-2 px-1">
            <p className="text-[10px] font-medium text-teal-700">Tasks</p>
            <p className="text-sm font-bold text-teal-700">
              {Math.round(report.fixedTasksSummary.presentPercent)}%
            </p>
          </div>
        </div>

        {/* Export / Share Buttons */}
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
              downloadCsvReport(mode, report);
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
              downloadPdfReport(mode, user?.display_name ?? '', report);
              showToast('PDF downloaded.', 'success');
            }}
            className="min-h-[44px] px-2 rounded-xl bg-[#4F46E5] text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 hover:bg-indigo-700"
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span className="truncate">PDF</span>
          </button>
        </div>
      </section>

      {/* Separated Section Cards */}
      <ReportSectionCard title="College Lectures Breakdown" summary={report.lecturesSummary} />
      <ReportSectionCard title="Fixed Tasks Breakdown" summary={report.fixedTasksSummary} />

      {/* Detailed Daily Log History */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="w-4 h-4 text-[#4F46E5]" />
            <h3 className="font-bold text-base text-[#0F172A]">
              Saved Daily Log ({report.dailyRows.length})
            </h3>
          </div>
          <span className="text-xs text-[#475569]">Tap a day to edit</span>
        </div>

        {report.dailyRows.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-5 text-center text-sm text-[#475569]">
            No daily entries recorded in this {mode.toLowerCase()} period.
          </div>
        ) : (
          <div className="space-y-2.5">
            {report.dailyRows.slice().reverse().map((row) => (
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
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#0F172A] truncate">
                      {formatDisplayDate(row.dateKey)}
                    </p>
                    {row.isWholeDayHoliday && (
                      <p className="text-xs text-amber-800 truncate mt-0.5">
                        {row.holidayReason || (row.isAutoSunday ? 'Sunday' : 'Holiday')}
                      </p>
                    )}
                  </div>

                  {row.isWholeDayHoliday ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-200/70 text-amber-900 text-xs font-bold shrink-0">
                      <Palmtree className="w-3.5 h-3.5" />
                      <span>HOLIDAY</span>
                    </span>
                  ) : (
                    <div className="text-right text-xs font-medium text-[#475569] shrink-0">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100">
                        Lec <strong className="text-[#16A34A]">{row.lecturePresent}P</strong>/
                        <strong className="text-[#DC2626]">{row.lectureAbsent}A</strong>
                        {' • '}
                        Task <strong className="text-[#16A34A]">{row.taskPresent}P</strong>/
                        <strong className="text-[#DC2626]">{row.taskAbsent}A</strong>
                        {row.taskLearnedMinutes > 0
                          ? ` • ${formatHoursLabel(row.taskLearnedMinutes)}`
                          : ''}
                      </span>
                    </div>
                  )}
                </div>

                {/* Per-subject and per-task details for that exact day */}
                {!row.isWholeDayHoliday && row.itemDetails.length > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                    {row.itemDetails.map((item) => (
                      <span
                        key={`${row.dateKey}_${item.itemId}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                          item.isItemHoliday
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : item.absentCount > 0 && item.presentCount === 0
                            ? 'bg-red-50 text-[#DC2626] border-red-200'
                            : 'bg-green-50 text-[#16A34A] border-green-200'
                        }`}
                      >
                        <span className="font-semibold">{item.itemName}:</span>
                        <span>
                          {item.isItemHoliday
                            ? 'Holiday'
                            : item.category === 'FIXED_TASK'
                            ? item.presentCount > 0
                              ? 'Done'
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
  summary,
}: {
  title: string;
  summary: SectionSummary;
}) {
  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-base text-[#0F172A] truncate">{title}</h3>
        <span className="text-xs font-semibold text-[#475569] shrink-0">
          {summary.totalLearnedMinutes > 0
            ? `${formatHoursLabel(summary.totalLearnedMinutes)} learned • Total: ${summary.totalHeld}`
            : `Total: ${summary.totalHeld}`}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-green-50 border border-green-200 p-2.5">
          <p className="text-xs font-semibold text-[#16A34A]">Present</p>
          <p className="text-base font-bold text-[#16A34A]">
            {summary.presentCount} ({formatPercent(summary.presentPercent)})
          </p>
        </div>
        <div className="rounded-xl bg-red-50 border border-red-200 p-2.5">
          <p className="text-xs font-semibold text-[#DC2626]">Absent</p>
          <p className="text-base font-bold text-[#DC2626]">
            {summary.absentCount} ({formatPercent(summary.absentPercent)})
          </p>
        </div>
      </div>

      {summary.items.length === 0 ? (
        <p className="text-xs text-[#475569]">No items recorded in this section.</p>
      ) : (
        <div className="space-y-2 pt-1">
          {summary.items.map((stat) => (
            <div
              key={stat.item.id}
              className="rounded-xl bg-slate-50/80 border border-slate-100 p-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-[#0F172A] truncate block">
                    {stat.item.name}
                  </span>
                  {stat.durationMinutesPerDay > 0 && (
                    <span className="text-[11px] text-teal-700 font-medium block truncate">
                      {formatTimeRange(stat.item.start_time, stat.item.end_time)} •{' '}
                      {formatHoursLabel(stat.totalLearnedMinutes)} learned
                    </span>
                  )}
                </div>
                <span className="text-xs shrink-0">
                  <strong className="text-[#16A34A]">
                    P:{stat.presentCount} ({formatPercent(stat.presentPercent)})
                  </strong>{' '}
                  •{' '}
                  <strong className="text-[#DC2626]">
                    A:{stat.absentCount} ({formatPercent(stat.absentPercent)})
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
