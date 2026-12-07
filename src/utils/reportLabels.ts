import { AttendanceDayResult } from '../types/attendance';

/** Wording and number formats shared by the PDF and CSV statements. */

// ── Labels ────────────────────────────────────────────────────────────────────

export const LABELS = {
  ar: {
    title: 'كشف الدوام والراتب',
    rangeTitle: 'كشف الرواتب لفترة',
    month: 'الشهر',
    range: 'الفترة',
    exported: 'تاريخ الاستخراج',
    summary: 'الملخص',
    due: 'المستحق عن الشهر',
    paidHours: 'الساعات المدفوعة',
    hourly: 'أجرة الساعة',
    receivedMonth: 'المقبوض بالشهر',
    balance: 'الرصيد الكلي',
    toYou: 'لك',
    fromYou: 'عليك',
    settled: 'مسدّد',
    worked: 'شغل',
    normalHours: 'ساعات عادية',
    sundays: 'أحد',
    holidays: 'عطل وإجازات',
    weeks: 'الأسابيع',
    week: 'الأسبوع',
    weekHours: 'ساعات الأسبوع',
    sunday: 'الأحد',
    overtime: 'إضافي',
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
      `الحساب: مجموع الساعات × (الراتب ÷ 225). الأحد ${p} ساعة إذا الأسبوع (إثنين لأحد) وصل ${w} ساعة، والساعات اللي فوق ${w} بالأسبوع (بعد ما تغطي الناقص) بتنكتب × ${m}. الأيام اللي ما انسجّلت محسوبة دوام عادي.`,
    dayNames: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  },
  en: {
    title: 'Attendance & Salary Statement',
    rangeTitle: 'Salary Statement for a Period',
    month: 'Month',
    range: 'Period',
    exported: 'Exported',
    summary: 'Summary',
    due: 'Due for the month',
    paidHours: 'Paid hours',
    hourly: 'Hourly rate',
    receivedMonth: 'Received this month',
    balance: 'Overall balance',
    toYou: 'owed to you',
    fromYou: 'owed by you',
    settled: 'settled',
    worked: 'Worked',
    normalHours: 'Regular hours',
    sundays: 'Sundays',
    holidays: 'Holidays & leave',
    weeks: 'Weeks',
    week: 'Week',
    weekHours: 'Week hours',
    sunday: 'Sunday',
    overtime: 'Overtime',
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
      `Pay = total hours × (salary ÷ 225). Sunday is ${p} h when the week (Mon–Sun) reaches ${w} h; hours above ${w} in the week (after any shortfall is covered) are written × ${m}. Unrecorded days count as regular days.`,
    dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  },
  tr: {
    title: 'Puantaj ve Maaş Dökümü',
    rangeTitle: 'Dönem Maaş Dökümü',
    month: 'Ay',
    range: 'Dönem',
    exported: 'Oluşturma tarihi',
    summary: 'Özet',
    due: 'Ay için hak ediş',
    paidHours: 'Ücretli saat',
    hourly: 'Saat ücreti',
    receivedMonth: 'Bu ay alınan',
    balance: 'Genel bakiye',
    toYou: 'alacak',
    fromYou: 'borç',
    settled: 'kapandı',
    worked: 'Çalışma',
    normalHours: 'Normal saat',
    sundays: 'Pazar',
    holidays: 'Tatil ve izin',
    weeks: 'Haftalar',
    week: 'Hafta',
    weekHours: 'Hafta saati',
    sunday: 'Pazar',
    overtime: 'Fazla mesai',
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
      `Hesap: toplam saat × (maaş ÷ 225). Hafta (Pzt–Paz) ${w} saate ulaşırsa Pazar ${p} saat ödenir; haftada ${w} saati aşan saatler (eksik kapandıktan sonra) × ${m} yazılır. Girilmeyen günler normal gün sayılır.`,
    dayNames: ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'],
  },
};

export type Labels = (typeof LABELS)['ar'];

// ── Helpers ───────────────────────────────────────────────────────────────────

export const money = (v: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(v);
export const num = (h: number) => (Math.round(h * 100) / 100).toString();
export const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d}/${m}/${y}`;
};

export function balanceText(L: Labels, balance: number) {
  if (balance > 0) return { text: `${money(balance)} (${L.toYou})`, color: '#15803d' };
  if (balance < 0) return { text: `${money(-balance)} (${L.fromYou})`, color: '#b91c1c' };
  return { text: `${money(0)} (${L.settled})`, color: '#0f172a' };
}

/** Plain-text status of a day (callers escape it for HTML). */
export function dayStatus(L: Labels, d: AttendanceDayResult): string {
  if (d.status === 'before') return L.before;
  if (d.future && !d.record) return d.isHoliday ? d.holidayName || L.off : L.future;
  switch (d.status) {
    case 'absent':
      return L.absent;
    case 'leave':
      return L.leave;
    case 'sick':
      return L.sick;
    case 'holiday':
      return d.holidayName || L.off;
    case 'off':
      return L.off;
    default:
      if (d.isHoliday) return d.holidayName || '';
      if (d.isHalfDay) return L.half;
      return d.assumed ? L.regular : '';
  }
}
