import { jsPDF } from 'jspdf';
import {
  formatDisplayDate,
  formatHoursLabel,
  formatPercent,
  formatTimeRange,
  type PeriodReport,
  type SectionSummary,
} from './attendanceCalculator';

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
  reportType: 'Weekly' | 'Monthly',
  userName: string,
  report: PeriodReport
): string {
  const lines: string[] = [
    `*AttendTrack ${reportType} Report*`,
    ...(userName ? [`Student: ${userName}`] : []),
    `Period: ${report.title}`,
    `Days Logged: ${report.loggedDays} | Holidays: ${report.holidayDays}`,
    '',
  ];
  appendSectionLines(lines, 'College Lectures', report.lecturesSummary);
  lines.push('');
  appendSectionLines(lines, 'Fixed Tasks', report.fixedTasksSummary);

  if (report.dailyRows.length > 0) {
    lines.push('', '*Daily Breakdown*');
    for (const row of report.dailyRows) {
      const label = formatDisplayDate(row.dateKey);
      if (row.isWholeDayHoliday) {
        const note = row.holidayReason ? ` (${row.holidayReason})` : '';
        lines.push(`• ${label}: HOLIDAY${note}`);
      } else {
        lines.push(
          `• ${label}: Lectures ${row.lecturePresent}P/${row.lectureAbsent}A | Tasks ${row.taskPresent}P/${row.taskAbsent}A`
        );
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
  reportType: 'Weekly' | 'Monthly',
  report: PeriodReport
): void {
  const rows: (string | number)[][] = [
    ['AttendTrack Report', reportType, report.title],
    ['Days Logged', report.loggedDays, 'Holiday Days', report.holidayDays],
    [],
    ['Section', 'Item Name', 'Tag', 'Present', 'Present %', 'Absent', 'Absent %', 'Holidays'],
  ];

  for (const s of report.lecturesSummary.items) {
    rows.push([
      'College Lecture',
      s.item.name,
      s.item.code_or_tag,
      s.presentCount,
      formatPercent(s.presentPercent),
      s.absentCount,
      formatPercent(s.absentPercent),
      s.holidayDays,
    ]);
  }
  for (const s of report.fixedTasksSummary.items) {
    rows.push([
      'Fixed Task',
      s.item.name,
      s.item.code_or_tag,
      s.presentCount,
      formatPercent(s.presentPercent),
      s.absentCount,
      formatPercent(s.absentPercent),
      s.holidayDays,
    ]);
  }

  rows.push([], ['Date', 'Day', 'Holiday', 'Reason', 'Lectures Present', 'Lectures Absent', 'Tasks Present', 'Tasks Absent']);
  for (const d of report.dailyRows) {
    rows.push([
      d.dateKey,
      d.dayName,
      d.isWholeDayHoliday ? 'Yes' : 'No',
      d.holidayReason,
      d.lecturePresent,
      d.lectureAbsent,
      d.taskPresent,
      d.taskAbsent,
    ]);
  }

  const csvContent = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeTitle = report.title.replace(/[^A-Za-z0-9_-]+/g, '_');
  link.href = url;
  link.download = `AttendTrack_${reportType}_${safeTitle}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadPdfReport(
  reportType: 'Weekly' | 'Monthly',
  userName: string,
  report: PeriodReport
): void {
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
  doc.text(`AttendTrack — ${reportType} Report`, margin, y);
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
    `Days Logged: ${report.loggedDays}   |   Holiday Days: ${report.holidayDays}`,
    margin,
    y
  );
  y += 24;

  const drawSection = (title: string, summary: SectionSummary) => {
    ensureSpace(50);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(79, 70, 229);
    doc.text(title, margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Overall: Present ${summary.presentCount} (${formatPercent(summary.presentPercent)}) | Absent ${summary.absentCount} (${formatPercent(summary.absentPercent)})`,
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
          s.totalLearnedMinutes > 0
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
  };

  drawSection('College Lectures Section', report.lecturesSummary);
  drawSection('Fixed Tasks Section', report.fixedTasksSummary);

  if (report.dailyRows.length > 0) {
    ensureSpace(36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(79, 70, 229);
    doc.text('Daily Log', margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    for (const d of report.dailyRows) {
      ensureSpace(16);
      const label = formatDisplayDate(d.dateKey);
      const line = d.isWholeDayHoliday
        ? `${label} — HOLIDAY${d.holidayReason ? ` (${d.holidayReason})` : ''}`
        : `${label} — Lectures P:${d.lecturePresent} A:${d.lectureAbsent} | Tasks P:${d.taskPresent} A:${d.taskAbsent}`;
      doc.text(line, margin + 8, y);
      y += 14;
    }
  }

  const safeTitle = report.title.replace(/[^A-Za-z0-9_-]+/g, '_');
  doc.save(`AttendTrack_${reportType}_${safeTitle}.pdf`);
}
