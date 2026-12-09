import { jsPDF } from 'jspdf';
import type { TrackableCategory } from '../types';
import {
  formatDisplayDate,
  formatHoursLabel,
  formatPercent,
  formatTimeRange,
  type DailyReportRow,
  type PeriodReport,
  type SectionSummary,
} from './attendanceCalculator';

export type ExportReportMode = 'Daily' | 'Weekly' | 'Monthly';

function filterSectionRows(rows: DailyReportRow[], section: TrackableCategory): DailyReportRow[] {
  return rows.filter((row) => {
    if (row.isWholeDayHoliday) return true;
    return row.itemDetails.some((d) => d.category === section);
  });
}

function appendSectionLines(lines: string[], heading: string, summary: SectionSummary): void {
  lines.push(`*${heading}*`);
  const hoursSuffix =
    summary.totalLearnedMinutes > 0
      ? ` | Learned: ${formatHoursLabel(summary.totalLearnedMinutes)}`
      : '';
  lines.push(
    `Overall: Present ${summary.presentCount} (${formatPercent(summary.presentPercent)}) | Absent ${summary.absentCount} (${formatPercent(summary.absentPercent)})${hoursSuffix}`
  );
  if (summary.items.length === 0) {
    lines.push('- No items recorded.');
  } else {
    for (const s of summary.items) {
      const timeInfo =
        s.durationMinutesPerDay > 0
          ? ` [${formatTimeRange(s.item.start_time, s.item.end_time)}, ${formatHoursLabel(s.totalLearnedMinutes)}]`
          : '';
      lines.push(
        `- ${s.item.name}${timeInfo}: P=${s.presentCount} (${formatPercent(s.presentPercent)}), A=${s.absentCount} (${formatPercent(s.absentPercent)}), Holidays=${s.holidayDays}`
      );
    }
  }
}

export function buildWhatsAppSummary(
  reportType: ExportReportMode,
  userName: string,
  report: PeriodReport,
  section: TrackableCategory
): string {
  const isLecture = section === 'LECTURE';
  const sectionLabel = isLecture ? 'College Lectures' : 'Fixed Tasks';
  const summary = isLecture ? report.lecturesSummary : report.fixedTasksSummary;
  const rows = filterSectionRows(report.dailyRows, section);

  const lines: string[] = [
    `*AttendTrack ${reportType} ${sectionLabel} Report*`,
    ...(userName ? [`Student: ${userName}`] : []),
    `Period: ${report.title}`,
    `Days: ${rows.length} | Holidays: ${rows.filter((r) => r.isWholeDayHoliday).length}`,
    '',
  ];
  appendSectionLines(lines, sectionLabel, summary);

  if (rows.length > 0) {
    lines.push('', `*${sectionLabel} Daily Log*`);
    for (const row of rows) {
      const label = formatDisplayDate(row.dateKey);
      if (row.isWholeDayHoliday) {
        const note = row.holidayReason ? ` (${row.holidayReason})` : '';
        lines.push(`• ${label}: HOLIDAY${note}`);
      } else if (isLecture) {
        lines.push(`• ${label}: ${row.lecturePresent}P / ${row.lectureAbsent}A`);
      } else {
        const hrs =
          row.taskLearnedMinutes > 0 ? ` (${formatHoursLabel(row.taskLearnedMinutes)})` : '';
        lines.push(`• ${label}: ${row.taskPresent} Done / ${row.taskAbsent} Missed${hrs}`);
      }
    }
  }
  return lines.join('\n');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsvReport(
  reportType: ExportReportMode,
  report: PeriodReport,
  section: TrackableCategory
): void {
  const isLecture = section === 'LECTURE';
  const sectionLabel = isLecture ? 'Lectures' : 'Fixed_Tasks';
  const summary = isLecture ? report.lecturesSummary : report.fixedTasksSummary;
  const sectionRows = filterSectionRows(report.dailyRows, section);

  const rows: (string | number)[][] = [
    ['AttendTrack Report', reportType, isLecture ? 'College Lectures' : 'Fixed Tasks', report.title],
    ['Days', sectionRows.length, 'Holiday Days', sectionRows.filter((r) => r.isWholeDayHoliday).length],
    [],
    isLecture
      ? ['Subject', 'Code', 'Present', 'Present %', 'Absent', 'Absent %', 'Holidays']
      : ['Fixed Task', 'Tag', 'Schedule', 'Hours Learned', 'Done', 'Done %', 'Missed', 'Missed %', 'Holidays'],
  ];

  for (const s of summary.items) {
    if (isLecture) {
      rows.push([
        s.item.name,
        s.item.code_or_tag,
        s.presentCount,
        formatPercent(s.presentPercent),
        s.absentCount,
        formatPercent(s.absentPercent),
        s.holidayDays,
      ]);
    } else {
      rows.push([
        s.item.name,
        s.item.code_or_tag,
        formatTimeRange(s.item.start_time, s.item.end_time),
        formatHoursLabel(s.totalLearnedMinutes),
        s.presentCount,
        formatPercent(s.presentPercent),
        s.absentCount,
        formatPercent(s.absentPercent),
        s.holidayDays,
      ]);
    }
  }

  rows.push(
    [],
    isLecture
      ? ['Date', 'Day', 'Holiday', 'Reason', 'Lectures Present', 'Lectures Absent']
      : ['Date', 'Day', 'Holiday', 'Reason', 'Tasks Done', 'Tasks Missed', 'Hours Learned']
  );
  for (const d of sectionRows) {
    if (isLecture) {
      rows.push([
        d.dateKey,
        d.dayName,
        d.isWholeDayHoliday ? 'Yes' : 'No',
        d.holidayReason,
        d.lecturePresent,
        d.lectureAbsent,
      ]);
    } else {
      rows.push([
        d.dateKey,
        d.dayName,
        d.isWholeDayHoliday ? 'Yes' : 'No',
        d.holidayReason,
        d.taskPresent,
        d.taskAbsent,
        formatHoursLabel(d.taskLearnedMinutes),
      ]);
    }
  }

  const csvContent = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeTitle = report.title.replace(/[^A-Za-z0-9_-]+/g, '_');
  link.href = url;
  link.download = `AttendTrack_${sectionLabel}_${reportType}_${safeTitle}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadPdfReport(
  reportType: ExportReportMode,
  userName: string,
  report: PeriodReport,
  section: TrackableCategory
): void {
  const isLecture = section === 'LECTURE';
  const sectionLabel = isLecture ? 'College Lectures' : 'Fixed Tasks';
  const summary = isLecture ? report.lecturesSummary : report.fixedTasksSummary;
  const sectionRows = filterSectionRows(report.dailyRows, section);

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 40;
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = 48;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = 48;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(30, 27, 75);
  doc.text(`AttendTrack — ${reportType} ${sectionLabel} Report`, margin, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  if (userName) {
    doc.text(`Student: ${userName}`, margin, y);
    y += 16;
  }
  doc.text(`Period: ${report.title}`, margin, y);
  y += 16;
  doc.text(
    `Days: ${sectionRows.length}   |   Holidays: ${sectionRows.filter((r) => r.isWholeDayHoliday).length}`,
    margin,
    y
  );
  y += 24;

  ensureSpace(50);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(79, 70, 229);
  doc.text(`${sectionLabel} Breakdown`, margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  const hoursSummary =
    !isLecture && summary.totalLearnedMinutes > 0
      ? ` | Learned: ${formatHoursLabel(summary.totalLearnedMinutes)}`
      : '';
  doc.text(
    `Overall: Present ${summary.presentCount} (${formatPercent(summary.presentPercent)}) | Absent ${summary.absentCount} (${formatPercent(summary.absentPercent)})${hoursSummary}`,
    margin,
    y
  );
  y += 16;

  if (summary.items.length === 0) {
    doc.setTextColor(100, 116, 139);
    doc.text('No items recorded in this section.', margin + 8, y);
    y += 16;
  } else {
    for (const s of summary.items) {
      ensureSpace(18);
      doc.setTextColor(15, 23, 42);
      const learnedText =
        !isLecture && s.totalLearnedMinutes > 0
          ? ` | ${formatHoursLabel(s.totalLearnedMinutes)}`
          : '';
      doc.text(
        `${s.item.name} — P: ${s.presentCount} (${formatPercent(s.presentPercent)}) | A: ${s.absentCount} (${formatPercent(s.absentPercent)}) | H: ${s.holidayDays}${learnedText}`,
        margin + 8,
        y
      );
      y += 15;
    }
  }
  y += 12;

  if (sectionRows.length > 0) {
    ensureSpace(36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(79, 70, 229);
    doc.text(`${sectionLabel} Daily Log`, margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    for (const d of sectionRows) {
      ensureSpace(16);
      const label = formatDisplayDate(d.dateKey);
      const line = d.isWholeDayHoliday
        ? `${label} — HOLIDAY${d.holidayReason ? ` (${d.holidayReason})` : ''}`
        : isLecture
        ? `${label} — P:${d.lecturePresent} A:${d.lectureAbsent}`
        : `${label} — Done:${d.taskPresent} Missed:${d.taskAbsent}${
            d.taskLearnedMinutes > 0 ? ` (${formatHoursLabel(d.taskLearnedMinutes)})` : ''
          }`;
      doc.text(line, margin + 8, y);
      y += 14;
    }
  }

  const safeTitle = report.title.replace(/[^A-Za-z0-9_-]+/g, '_');
  doc.save(`AttendTrack_${isLecture ? 'Lectures' : 'Fixed_Tasks'}_${reportType}_${safeTitle}.pdf`);
}
