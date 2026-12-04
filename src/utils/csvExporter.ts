import { MonthlyCalculationResult, Payment } from '../types/salary';
import { AttendanceConfig } from '../types/attendance';
import { ReportLang } from './translations';
import { csvCell } from './escape';
import { LABELS, Labels, dayStatus, fmtDate, num } from './reportLabels';

// Amounts and hours are written as plain numbers so Excel can add them up.
const amount = (v: number) => (Math.round(v * 100) / 100).toFixed(2);
const line = (cells: unknown[]) => cells.map(csvCell).join(',') + '\n';

function download(content: string, fileName: string) {
  // UTF-8 BOM so Excel opens Arabic and Turkish text correctly.
  const blob = new Blob(['﻿' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function balanceLabel(L: Labels, balance: number) {
  return `${L.balance} (${balance > 0 ? L.toYou : balance < 0 ? L.fromYou : L.settled})`;
}

function paymentRows(L: Labels, list: Payment[]) {
  let out = line([L.payments]);
  out += line([L.date, L.description, L.amount]);
  if (list.length === 0) return out + line([L.noPayments]);
  for (const p of list) out += line([p.date, p.note || '', amount(p.amount)]);
  return out;
}

/** One month: summary, weeks with the Sunday result, every day, and the month's payments. */
export function exportMonthToCSV(
  year: number,
  month: number,
  result: MonthlyCalculationResult,
  config: AttendanceConfig,
  lang: ReportLang = 'ar',
  overall: { balance: number }
) {
  const att = result.attendance;
  if (!att) return;
  const L = LABELS[lang];
  const m = att.overtimeMultiplier;
  const monthLabel = `${month + 1}/${year}`;

  let csv = line([L.title, `${L.month}: ${monthLabel}`]);
  csv += line([L.due, amount(att.pay)]);
  csv += line([L.paidHours, num(att.payHours)]);
  csv += line([L.hourly, amount(att.hourlyWage)]);
  // The paid hours split as on the factory sheet: regular + Sundays + overtime × multiplier + holidays.
  csv += line([L.normalHours, num(att.regularHours)]);
  csv += line([`${L.sundays} (${L.sundayPaid})`, `${att.sundaysPaid} × ${config.paidDayHours}`, num(att.sundayPayHours)]);
  csv += line([`${L.sundays} (${L.sundayLost})`, att.sundaysLost]);
  csv += line([`${L.overtime} (× ${m})`, `${num(att.overtimeHours)} × ${m}`, num(att.overtimePayHours)]);
  csv += line([L.holidays, num(att.holidayPayHours + att.leavePayHours)]);
  csv += line([L.receivedMonth, amount(result.totalPaymentsReceived)]);
  csv += line([balanceLabel(L, overall.balance), amount(Math.abs(overall.balance))]);
  csv += '\n';

  csv += line([L.weeks]);
  csv += line([L.week, L.weekHours, L.sunday, `${L.overtime} (× ${m})`]);
  for (const w of att.weeks) {
    const ownSunday = w.sunday.startsWith(att.monthPrefix);
    const sunday = !ownSunday
      ? L.nextMonth
      : w.sundayPaid
      ? L.sundayPaid
      : w.sundayLost
      ? L.sundayLost
      : w.pending
      ? L.pending
      : L.before;
    csv += line([w.label, `${num(w.weekHours)} / ${w.targetHours}`, sunday, w.overtimeHours > 0 && ownSunday ? `${num(w.overtimeHours)} × ${m} = ${num(w.overtimePayHours)}` : '']);
  }
  csv += '\n';

  csv += line([L.days]);
  csv += line([L.date, L.day, L.clockIn, L.clockOut, L.hours, L.note]);
  for (const w of att.weeks) {
    for (const d of w.days) {
      if (!d.date.startsWith(att.monthPrefix)) continue;
      const worked = d.status === 'work';
      // Hours above the week's target are written × multiplier, as on the factory sheet.
      let hours = d.payHours + d.overtimeHours * (m - 1);
      if (d.dayOfWeek === 0 && w.sundayPaid) hours += w.sundayPayHours;
      const overtime = d.overtimeHours > 0 ? `${L.overtime} ${num(d.overtimeHours)} × ${m}` : '';
      const note = [d.dayOfWeek === 0 && w.sundayLost ? L.sundayLost : '', dayStatus(L, d), overtime, d.record?.note ?? '']
        .filter(Boolean)
        .join(' · ');
      csv += line([d.date, L.dayNames[d.dayOfWeek], worked ? d.clockIn ?? '' : '', worked ? d.clockOut ?? '' : '', num(hours), note]);
    }
  }

  if (result.currentMonthPayments.length > 0) csv += '\n' + paymentRows(L, result.currentMonthPayments);

  download(csv, `salary_${year}_${String(month + 1).padStart(2, '0')}_${lang}.csv`);
}

/** Several months: hours, Sundays and pay per month, then the payments and balance of the period. */
export function exportRangeToCSV(
  startDateStr: string,
  endDateStr: string,
  computeMonthFor: (year: number, month: number) => MonthlyCalculationResult,
  payments: Payment[],
  lang: ReportLang = 'ar'
) {
  const L = LABELS[lang];
  const [sy, sm] = startDateStr.split('-').map(Number);
  const [ey, em] = endDateStr.split('-').map(Number);

  let totalDue = 0;
  let rows = line([L.month, L.paidHours, `${L.sundays} (${L.sundayPaid})`, `${L.sundays} (${L.sundayLost})`, L.due]);
  for (let i = sy * 12 + sm - 1; i <= ey * 12 + em - 1; i++) {
    const y = Math.floor(i / 12);
    const m = i % 12;
    const res = computeMonthFor(y, m);
    const att = res.attendance;
    totalDue += res.netSalary;
    rows += line([`${m + 1}/${y}`, att ? num(att.payHours) : '', att?.sundaysPaid ?? '', att?.sundaysLost ?? '', amount(res.netSalary)]);
  }

  const inRange = payments
    .filter((p) => p.date >= startDateStr && p.date <= endDateStr)
    .sort((a, b) => a.date.localeCompare(b.date));
  const totalPaid = inRange.reduce((s, p) => s + p.amount, 0);
  const balance = totalDue - totalPaid;

  let csv = line([L.rangeTitle, `${L.range}: ${fmtDate(startDateStr)} - ${fmtDate(endDateStr)}`]);
  csv += line([L.totalDue, amount(totalDue)]);
  csv += line([L.totalReceived, amount(totalPaid)]);
  csv += line([balanceLabel(L, balance), amount(Math.abs(balance))]);
  csv += '\n' + rows + '\n' + paymentRows(L, inRange);

  download(csv, `salary_${startDateStr}_to_${endDateStr}_${lang}.csv`);
}
