import { MonthlyCalculationResult, Payment } from '../types/salary';
import { AttendanceConfig, AttendanceDayResult } from '../types/attendance';
import { ReportLang } from './translations';
import { escapeHtml } from './escape';

// ── Labels ────────────────────────────────────────────────────────────────────

const LABELS = {
  ar: {
    title: 'كشف الدوام والراتب',
    rangeTitle: 'كشف الرواتب لفترة',
    month: 'الشهر',
    range: 'الفترة',
    exported: 'تاريخ الاستخراج',
    due: 'المستحق عن الشهر',
    paidHours: 'الساعات المدفوعة',
    hourly: 'أجرة الساعة',
    receivedMonth: 'المقبوض بالشهر',
    balance: 'الرصيد الكلي',
    toYou: 'لك',
    fromYou: 'عليك',
    settled: 'مسدّد',
    worked: 'شغل',
    sundays: 'أحد',
    premium: 'زيادة إضافي',
    holidays: 'عطل وإجازات',
    weeks: 'الأسابيع',
    week: 'الأسبوع',
    weekHours: 'ساعات الأسبوع',
    sunday: 'الأحد',
    overtime: 'زيادة الإضافي',
    sundayPaid: 'مدفوع',
    sundayLost: 'راح',
    pending: 'لسا',
    nextMonth: 'بالشهر الجاي',
    days: 'الأيام',
    date: 'التاريخ',
    day: 'اليوم',
    clockIn: 'دخول',
    clockOut: 'خروج',
    hours: 'الساعات',
    note: 'ملاحظة',
    regular: 'دوام عادي',
    off: 'عطلة',
    absent: 'غياب',
    leave: 'إجازة مدفوعة',
    sick: 'تقرير مرضي',
    half: 'نص يوم',
    future: 'لسا',
    before: 'قبل التسجيل',
    payments: 'الدفعات المقبوضة',
    amount: 'المبلغ',
    description: 'البيان',
    noPayments: 'ما في دفعات بهالفترة.',
    totalDue: 'مجموع المستحق',
    totalReceived: 'مجموع المقبوض',
    sundaysCol: 'الأحد (انحسب / راح)',
    rules: (p: number, w: number, m: number) =>
      `الحساب: مجموع الساعات × (الراتب ÷ 225). الأحد ${p} ساعة إذا الأسبوع (إثنين لأحد) وصل ${w} ساعة، وكل ساعة فوق ${w} إلها زيادة × ${m}. الأيام اللي ما انسجّلت محسوبة دوام عادي.`,
    dayNames: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  },
  en: {
    title: 'Attendance & Salary Statement',
    rangeTitle: 'Salary Statement for a Period',
    month: 'Month',
    range: 'Period',
    exported: 'Exported',
    due: 'Due for the month',
    paidHours: 'Paid hours',
    hourly: 'Hourly rate',
    receivedMonth: 'Received this month',
    balance: 'Overall balance',
    toYou: 'owed to you',
    fromYou: 'owed by you',
    settled: 'settled',
    worked: 'Worked',
    sundays: 'Sundays',
    premium: 'Overtime premium',
    holidays: 'Holidays & leave',
    weeks: 'Weeks',
    week: 'Week',
    weekHours: 'Week hours',
    sunday: 'Sunday',
    overtime: 'Overtime premium',
    sundayPaid: 'Paid',
    sundayLost: 'Lost',
    pending: 'In progress',
    nextMonth: 'Next month',
    days: 'Days',
    date: 'Date',
    day: 'Day',
    clockIn: 'In',
    clockOut: 'Out',
    hours: 'Hours',
    note: 'Note',
    regular: 'Regular day',
    off: 'Day off',
    absent: 'Absent',
    leave: 'Paid leave',
    sick: 'Sick leave',
    half: 'Half day',
    future: 'Upcoming',
    before: 'Before start',
    payments: 'Payments received',
    amount: 'Amount',
    description: 'Description',
    noPayments: 'No payments in this period.',
    totalDue: 'Total due',
    totalReceived: 'Total received',
    sundaysCol: 'Sundays (paid / lost)',
    rules: (p: number, w: number, m: number) =>
      `Pay = total hours × (salary ÷ 225). Sunday is ${p} h when the week (Mon–Sun) reaches ${w} h; each hour over ${w} gets a × ${m} premium. Unrecorded days count as regular days.`,
    dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  },
  tr: {
    title: 'Puantaj ve Maaş Dökümü',
    rangeTitle: 'Dönem Maaş Dökümü',
    month: 'Ay',
    range: 'Dönem',
    exported: 'Oluşturma tarihi',
    due: 'Ay için hak ediş',
    paidHours: 'Ücretli saat',
    hourly: 'Saat ücreti',
    receivedMonth: 'Bu ay alınan',
    balance: 'Genel bakiye',
    toYou: 'alacak',
    fromYou: 'borç',
    settled: 'kapandı',
    worked: 'Çalışma',
    sundays: 'Pazar',
    premium: 'Fazla mesai zammı',
    holidays: 'Tatil ve izin',
    weeks: 'Haftalar',
    week: 'Hafta',
    weekHours: 'Hafta saati',
    sunday: 'Pazar',
    overtime: 'Fazla mesai zammı',
    sundayPaid: 'Ödendi',
    sundayLost: 'Kesildi',
    pending: 'Devam ediyor',
    nextMonth: 'Sonraki ay',
    days: 'Günler',
    date: 'Tarih',
    day: 'Gün',
    clockIn: 'Giriş',
    clockOut: 'Çıkış',
    hours: 'Saat',
    note: 'Not',
    regular: 'Normal gün',
    off: 'Tatil',
    absent: 'Devamsız',
    leave: 'Ücretli izin',
    sick: 'Raporlu',
    half: 'Yarım gün',
    future: 'Gelecek',
    before: 'Başlangıçtan önce',
    payments: 'Alınan ödemeler',
    amount: 'Tutar',
    description: 'Açıklama',
    noPayments: 'Bu dönemde ödeme yok.',
    totalDue: 'Toplam hak ediş',
    totalReceived: 'Toplam alınan',
    sundaysCol: 'Pazar (ödenen / kesilen)',
    rules: (p: number, w: number, m: number) =>
      `Hesap: toplam saat × (maaş ÷ 225). Hafta (Pzt–Paz) ${w} saate ulaşırsa Pazar ${p} saat ödenir; ${w} saatin üstü × ${m} zamlıdır. Girilmeyen günler normal gün sayılır.`,
    dayNames: ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'],
  },
};

type Labels = (typeof LABELS)['ar'];

// ── Helpers ───────────────────────────────────────────────────────────────────

const money = (v: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(v);
const num = (h: number) => (Math.round(h * 100) / 100).toString();
const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d}/${m}/${y}`;
};

function balanceText(L: Labels, balance: number) {
  if (balance > 0) return { text: `${money(balance)} (${L.toYou})`, color: '#15803d' };
  if (balance < 0) return { text: `${money(-balance)} (${L.fromYou})`, color: '#b91c1c' };
  return { text: `${money(0)} (${L.settled})`, color: '#0f172a' };
}

function dayStatus(L: Labels, d: AttendanceDayResult): string {
  if (d.status === 'before') return L.before;
  if (d.future && !d.record) return d.isHoliday ? escapeHtml(d.holidayName || L.off) : L.future;
  switch (d.status) {
    case 'absent':
      return L.absent;
    case 'leave':
      return L.leave;
    case 'sick':
      return L.sick;
    case 'holiday':
      return escapeHtml(d.holidayName || L.off);
    case 'off':
      return L.off;
    default:
      if (d.isHoliday) return escapeHtml(d.holidayName || '');
      if (d.isHalfDay) return L.half;
      return d.assumed ? L.regular : '';
  }
}

function css(isRtl: boolean) {
  const start = isRtl ? 'right' : 'left';
  return `
    @page { size: A4; margin: 12mm; }
    body { font-family: ${isRtl ? "'Cairo', sans-serif" : "'Inter', sans-serif"}; margin: 0; padding: 16px; color: #0f172a; font-size: 11px; }
    @media print { body { padding: 0; } }
    h1 { font-size: 18px; margin: 0; color: #1e3a8a; }
    h2 { font-size: 12px; margin: 16px 0 6px; padding-${start}: 6px; border-${start}: 3px solid #6366f1; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #cbd5e1; padding-bottom: 8px; }
    .muted { color: #64748b; }
    .cards { display: flex; gap: 6px; margin-top: 12px; }
    .card { flex: 1; border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px 10px; background: #f8fafc; }
    .card .l { font-size: 9px; color: #64748b; font-weight: 600; }
    .card .v { font-size: 14px; font-weight: 700; }
    .card.main { background: #eef2ff; border-color: #a5b4fc; }
    .card.main .v { color: #3730a3; font-size: 16px; }
    .breakdown { margin-top: 6px; color: #475569; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #0f172a; color: #fff; padding: 5px; font-weight: 700; font-size: 10px; }
    td { padding: 4px 5px; border-bottom: 1px solid #e2e8f0; text-align: center; }
    td.s { text-align: ${start}; }
    tr.we td { background: #f8fafc; }
    tr.out td { color: #94a3b8; }
    .ok { color: #059669; font-weight: 700; }
    .bad { color: #dc2626; font-weight: 700; }
    .num { direction: ltr; unicode-bidi: embed; }
    .rules { margin-top: 14px; padding-top: 8px; border-top: 1px solid #e2e8f0; color: #64748b; font-size: 9.5px; }
    tr { page-break-inside: avoid; }
  `;
}

function printHtml(title: string, lang: ReportLang, body: string) {
  const isRtl = lang === 'ar';
  const iframe = document.createElement('iframe');
  Object.assign(iframe.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: 'none' });
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) return;

  doc.open();
  doc.write(`<!DOCTYPE html>
<html dir="${isRtl ? 'rtl' : 'ltr'}" lang="${lang}">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
<style>${css(isRtl)}</style>
</head>
<body>${body}</body>
</html>`);
  doc.close();

  const win = iframe.contentWindow;
  if (win) {
    iframe.onload = () => {
      setTimeout(() => {
        win.focus();
        win.print();
        setTimeout(() => document.body.removeChild(iframe), 1000);
      }, 500);
    };
  }
}

function paymentsTable(L: Labels, list: Payment[], isRtl: boolean) {
  if (list.length === 0) return `<p class="muted">${L.noPayments}</p>`;
  const rows = list
    .map(
      (p) => `<tr><td class="num">${fmtDate(p.date)}</td><td class="s">${escapeHtml(p.note || '-')}</td><td class="num ok">${money(p.amount)}</td></tr>`
    )
    .join('');
  return `<table><thead><tr><th style="width:22%">${L.date}</th><th style="text-align:${isRtl ? 'right' : 'left'}">${L.description}</th><th style="width:22%">${L.amount}</th></tr></thead><tbody>${rows}</tbody></table>`;
}

// ── Monthly statement ─────────────────────────────────────────────────────────

/** One month on (about) one A4 page: summary, weeks, days and payments. */
export function exportMonthToPDF(
  year: number,
  month: number,
  result: MonthlyCalculationResult,
  config: AttendanceConfig,
  lang: ReportLang = 'ar',
  overall: { earned: number; paid: number; balance: number },
  multiplier = 1.5
) {
  const att = result.attendance;
  if (!att) return;
  const L = LABELS[lang];
  const isRtl = lang === 'ar';
  const bal = balanceText(L, overall.balance);
  const holidayHours = att.holidayPayHours + att.leavePayHours;

  // Weeks
  const weekRows = att.weeks
    .map((w) => {
      const ownSunday = w.sunday.startsWith(att.monthPrefix);
      let sunday = L.pending;
      let cls = 'muted';
      if (!ownSunday) sunday = L.nextMonth;
      else if (w.sundayPaid) [sunday, cls] = [`${L.sundayPaid} +${num(w.sundayPayHours)}`, 'ok'];
      else if (w.sundayLost) [sunday, cls] = [L.sundayLost, 'bad'];
      else if (!w.pending) sunday = L.before;
      const full = w.weekHours + 0.001 >= w.targetHours;
      return `<tr>
        <td class="num">${w.label}</td>
        <td class="num ${full ? 'ok' : w.pending ? '' : 'bad'}">${num(w.weekHours)} / ${w.targetHours}</td>
        <td class="${cls}">${sunday}</td>
        <td class="num">${w.premiumHours > 0 && ownSunday ? `+${num(w.premiumHours)}` : '-'}</td>
      </tr>`;
    })
    .join('');

  // Days of the month
  const dayRows = att.weeks
    .flatMap((w) => w.days.map((d) => ({ d, w })))
    .filter(({ d }) => d.date.startsWith(att.monthPrefix))
    .map(({ d, w }) => {
      const worked = d.status === 'work';
      let hours = d.payHours > 0 ? num(d.payHours) : '-';
      let hoursCls = '';
      if (d.dayOfWeek === 0 && w.sundayPaid) {
        hours = `+${num(d.payHours + w.sundayPayHours)}`;
        hoursCls = 'ok';
      } else if (d.dayOfWeek === 0 && w.sundayLost) {
        hours = d.payHours > 0 ? num(d.payHours) : L.sundayLost;
        hoursCls = 'bad';
      } else if (d.status === 'absent') {
        hoursCls = 'bad';
      }
      const status = dayStatus(L, d);
      const note = [status, d.record?.note ? escapeHtml(d.record.note) : ''].filter(Boolean).join(' · ');
      const weekend = d.dayOfWeek === 0 || d.dayOfWeek === 6;
      return `<tr class="${weekend ? 'we' : ''} ${d.assumed ? 'out' : ''}">
        <td class="num">${fmtDate(d.date)}</td>
        <td class="s">${L.dayNames[d.dayOfWeek]}</td>
        <td class="num">${worked ? d.clockIn ?? '' : ''}</td>
        <td class="num">${worked ? d.clockOut ?? '' : ''}</td>
        <td class="num ${hoursCls}">${hours}</td>
        <td class="s ${d.status === 'absent' ? 'bad' : ''}">${note}</td>
      </tr>`;
    })
    .join('');

  const monthLabel = `${month + 1} / ${year}`;
  const body = `
    <div class="head">
      <div>
        <h1>${L.title}</h1>
        <div style="font-weight:700;margin-top:2px">${L.month}: <span class="num">${monthLabel}</span></div>
      </div>
      <div class="muted">${L.exported}: <span class="num">${fmtDate(new Date().toISOString().slice(0, 10))}</span></div>
    </div>

    <div class="cards">
      <div class="card main"><div class="l">${L.due}</div><div class="v num">${money(att.pay)}</div></div>
      <div class="card"><div class="l">${L.paidHours}</div><div class="v num">${num(att.payHours)}</div></div>
      <div class="card"><div class="l">${L.hourly}</div><div class="v num">${att.hourlyWage.toFixed(2)}</div></div>
      <div class="card"><div class="l">${L.receivedMonth}</div><div class="v num">${money(result.totalPaymentsReceived)}</div></div>
      <div class="card"><div class="l">${L.balance}</div><div class="v num" style="color:${bal.color}">${bal.text}</div></div>
    </div>
    <div class="breakdown">
      ${L.worked} <b class="num">${num(att.workedHours)}</b>
      + ${L.sundays} <b class="num">${att.sundaysPaid} × ${config.paidDayHours}</b>
      + ${L.premium} <b class="num">${num(att.premiumHours)}</b>
      + ${L.holidays} <b class="num">${num(holidayHours)}</b>
      = <b class="num">${num(att.payHours)}</b>
      ${att.sundaysLost > 0 ? ` · <span class="bad">${L.sundayLost}: ${att.sundaysLost} ${L.sundays}</span>` : ''}
    </div>

    <h2>${L.weeks}</h2>
    <table>
      <thead><tr><th>${L.week}</th><th>${L.weekHours}</th><th>${L.sunday}</th><th>${L.overtime}</th></tr></thead>
      <tbody>${weekRows}</tbody>
    </table>

    <h2>${L.days}</h2>
    <table>
      <thead><tr>
        <th style="width:13%">${L.date}</th><th style="width:13%">${L.day}</th>
        <th style="width:10%">${L.clockIn}</th><th style="width:10%">${L.clockOut}</th>
        <th style="width:10%">${L.hours}</th><th>${L.note}</th>
      </tr></thead>
      <tbody>${dayRows}</tbody>
    </table>

    ${result.currentMonthPayments.length > 0 ? `<h2>${L.payments}</h2>${paymentsTable(L, result.currentMonthPayments, isRtl)}` : ''}

    <div class="rules">${L.rules(config.paidDayHours, config.weeklyHours, multiplier)}</div>
  `;

  printHtml(`${L.title} - ${monthLabel}`, lang, body);
}

// ── Range statement ───────────────────────────────────────────────────────────

/** Several months: hours, Sundays and pay per month, then payments and the balance for the period. */
export function exportRangeToPDF(
  startDateStr: string,
  endDateStr: string,
  computeMonthFor: (year: number, month: number) => MonthlyCalculationResult,
  payments: Payment[],
  lang: ReportLang = 'ar'
) {
  const L = LABELS[lang];
  const isRtl = lang === 'ar';
  const [sy, sm] = startDateStr.split('-').map(Number);
  const [ey, em] = endDateStr.split('-').map(Number);

  let totalDue = 0;
  let rows = '';
  for (let i = (sy * 12 + sm - 1); i <= ey * 12 + em - 1; i++) {
    const y = Math.floor(i / 12);
    const m = i % 12;
    const res = computeMonthFor(y, m);
    const att = res.attendance;
    totalDue += res.netSalary;
    rows += `<tr>
      <td class="num">${m + 1} / ${y}</td>
      <td class="num">${att ? num(att.payHours) : '-'}</td>
      <td class="num">${att ? `<span class="ok">${att.sundaysPaid}</span> / <span class="${att.sundaysLost ? 'bad' : ''}">${att.sundaysLost}</span>` : '-'}</td>
      <td class="num" style="font-weight:700">${money(res.netSalary)}</td>
    </tr>`;
  }

  const inRange = payments
    .filter((p) => p.date >= startDateStr && p.date <= endDateStr)
    .sort((a, b) => a.date.localeCompare(b.date));
  const totalPaid = inRange.reduce((s, p) => s + p.amount, 0);
  const bal = balanceText(L, totalDue - totalPaid);

  const body = `
    <div class="head">
      <div>
        <h1>${L.rangeTitle}</h1>
        <div style="font-weight:700;margin-top:2px">${L.range}: <span class="num">${fmtDate(startDateStr)} – ${fmtDate(endDateStr)}</span></div>
      </div>
      <div class="muted">${L.exported}: <span class="num">${fmtDate(new Date().toISOString().slice(0, 10))}</span></div>
    </div>

    <div class="cards">
      <div class="card main"><div class="l">${L.totalDue}</div><div class="v num">${money(totalDue)}</div></div>
      <div class="card"><div class="l">${L.totalReceived}</div><div class="v num">${money(totalPaid)}</div></div>
      <div class="card"><div class="l">${L.balance}</div><div class="v num" style="color:${bal.color}">${bal.text}</div></div>
    </div>

    <h2>${L.month}</h2>
    <table>
      <thead><tr><th>${L.month}</th><th>${L.paidHours}</th><th>${L.sundaysCol}</th><th>${L.due}</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>

    <h2>${L.payments}</h2>
    ${paymentsTable(L, inRange, isRtl)}
  `;

  printHtml(`${L.rangeTitle} ${startDateStr} - ${endDateStr}`, lang, body);
}
