// Daily attendance engine, modelled on the factory's monthly timesheet:
//   pay = paid hours × (salary ÷ 225)
//   paid hours = hours worked (net of breaks)
//              + 7.5 h for a week's Sunday when the week reaches 45 h
//              + 0.5 h extra for every hour above 45 in a week (overtime × 1.5)
//              + 7.5 h for a public holiday on a workday (and for a paid leave day)
// Pure functions with type-only imports, so the tests can run it directly in Node.
import type {
  AttendanceConfig,
  AttendanceDayResult,
  AttendanceRecord,
  AttendanceWeekResult,
  DayTemplate,
  WorkTemplate,
} from '../types/attendance';
import type { Holiday } from '../types/salary';

const EPS = 0.001;

const factoryBreaks = () => [
  { start: '10:00', end: '10:15' },
  { start: '12:00', end: '13:00' },
  { start: '15:00', end: '15:15' },
  // Night breaks, only reached on long evening shifts
  { start: '22:00', end: '22:15' },
  { start: '02:00', end: '02:15' },
];

const weekday = (): DayTemplate => ({ scheduled: true, start: '07:30', end: '18:00', breaks: factoryBreaks() });

export const DEFAULT_WORK_TEMPLATE: WorkTemplate = {
  id: 'default',
  effectiveFrom: '2000-01-01',
  label: 'دوام المعمل',
  days: [
    { scheduled: false, start: '07:30', end: '18:00', breaks: factoryBreaks() }, // Sunday
    weekday(),
    weekday(),
    weekday(),
    weekday(),
    weekday(),
    { scheduled: false, start: '07:30', end: '17:00', breaks: factoryBreaks() }, // Saturday (optional)
  ],
};

export const DEFAULT_ATTENDANCE_CONFIG: AttendanceConfig = {
  startDate: '2026-09-01',
  weeklyHours: 45,
  sundayRule: 'factory',
  paidDayHours: 7.5,
  eveningMealThresholdMinutes: 120,
  eveningMealMinutes: 30,
  halfDayEnd: '12:30',
  dailyLimitHours: 11,
  templates: [DEFAULT_WORK_TEMPLATE],
};

/** Fills missing fields of a stored config with the defaults. */
export function normalizeAttendanceConfig(raw: Partial<AttendanceConfig> | null | undefined): AttendanceConfig {
  const c = { ...DEFAULT_ATTENDANCE_CONFIG, ...(raw || {}) };
  const templates = (Array.isArray(c.templates) ? c.templates : [])
    .filter((t) => t && Array.isArray(t.days) && t.days.length === 7)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  return { ...c, templates: templates.length > 0 ? templates : [DEFAULT_WORK_TEMPLATE] };
}

// ── Date / time helpers ───────────────────────────────────────────────────────

export function timeToMinutes(t: string | undefined): number | undefined {
  if (!t) return undefined;
  const m = /^(\d{1,2}):(\d{2})/.exec(t);
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return undefined;
  return h * 60 + min;
}

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function fromDateStr(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = fromDateStr(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

export function mondayOf(s: string): string {
  const dow = fromDateStr(s).getDay();
  return addDays(s, dow === 0 ? -6 : 1 - dow);
}

/** Interval in minutes; an end at or before the start is read as the next morning. */
function span(start: number, end: number): [number, number] {
  return [start, end <= start ? end + 1440 : end];
}

function overlap(a: [number, number], b: [number, number]): number {
  return Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
}

// Rounds away float noise while keeping exact eighths of an hour (premium hours can be x.125).
const round2 = (n: number) => Math.round(n * 10000) / 10000;

// ── Holidays ──────────────────────────────────────────────────────────────────

export interface DayHoliday {
  name: string;
  halfDay: boolean;
}

/**
 * Public holidays by date, plus the half-day eves: Oct 28 and the day before
 * the first day of Ramazan and Kurban Bayramı (holiday from 13:00).
 */
export function buildHolidayMap(holidays: Holiday[]): Map<string, DayHoliday> {
  const map = new Map<string, DayHoliday>();
  const years = new Set<number>();
  for (const h of holidays) {
    map.set(h.date, { name: h.localName || h.name, halfDay: false });
    years.add(Number(h.date.slice(0, 4)));
  }
  const addEve = (date: string, name: string) => {
    if (!map.has(date)) map.set(date, { name, halfDay: true });
  };
  for (const y of years) addEve(`${y}-10-28`, 'Cumhuriyet Bayramı arifesi');
  for (const h of holidays) {
    const n = `${h.localName} ${h.name}`.toLowerCase();
    const firstDay = /1\.\s*gün|first day/.test(n);
    if (firstDay && /ramazan|fitr/.test(n)) addEve(addDays(h.date, -1), 'Ramazan Bayramı arifesi');
    if (firstDay && /kurban|adha/.test(n)) addEve(addDays(h.date, -1), 'Kurban Bayramı arifesi');
  }
  return map;
}

// ── Template ──────────────────────────────────────────────────────────────────

export function templateForDate(config: AttendanceConfig, date: string): WorkTemplate {
  let active: WorkTemplate | undefined;
  for (const t of config.templates) {
    if (t.effectiveFrom <= date) active = t;
  }
  return active || config.templates[0] || DEFAULT_WORK_TEMPLATE;
}

/** Break minutes that fall inside the shift [start, end]. */
export function breakMinutesInside(day: DayTemplate, start: number, end: number): number {
  const shift = span(start, end);
  return day.breaks.reduce((sum, b) => {
    const bs = timeToMinutes(b.start);
    const be = timeToMinutes(b.end);
    if (bs === undefined || be === undefined || be <= bs) return sum;
    return sum + overlap(shift, [bs, be]) + overlap(shift, [bs + 1440, be + 1440]);
  }, 0);
}

/** Net hours of a full template day (shift minus its breaks). */
export function templateNetHours(day: DayTemplate): number {
  const s = timeToMinutes(day.start);
  const e = timeToMinutes(day.end);
  if (s === undefined || e === undefined) return 0;
  const [a, b] = span(s, e);
  return round2((b - a - breakMinutesInside(day, s, e)) / 60);
}

// ── Day ───────────────────────────────────────────────────────────────────────

export function computeDay(
  date: string,
  config: AttendanceConfig,
  record: AttendanceRecord | undefined,
  holidays: Map<string, DayHoliday>,
  today: string
): AttendanceDayResult {
  const dayOfWeek = fromDateStr(date).getDay();
  const normal = templateForDate(config, date).days[dayOfWeek];
  const hol = holidays.get(date);
  const isHoliday = !!hol && !hol.halfDay;
  const isHalfDay = !!hol && hol.halfDay && normal.scheduled;
  const scheduled = normal.scheduled;
  const scheduledHours = scheduled ? templateNetHours(normal) : 0;
  // On a holiday eve the shift ends at halfDayEnd and no breaks are deducted.
  const template: DayTemplate = isHalfDay ? { ...normal, end: config.halfDayEnd, breaks: [] } : normal;
  const halfDayHours = isHalfDay ? templateNetHours(template) : 0;

  const base: AttendanceDayResult = {
    date,
    dayOfWeek,
    isHoliday,
    isHalfDay,
    holidayName: hol?.name,
    scheduled,
    scheduledHours,
    template,
    record,
    status: 'off',
    assumed: false,
    future: false,
    breakMinutes: 0,
    eveningMealMinutes: 0,
    eveningHours: 0,
    workedHours: 0,
    creditHours: 0,
    paidCreditHours: 0,
    payHours: 0,
    overtimeHours: 0,
    lateMinutes: 0,
    earlyLeaveMinutes: 0,
    overDailyLimit: false,
  };

  // Before the start nothing is assumed; a day recorded there still counts toward its week (e.g. the Monday of the first week).
  if (date < config.startDate && !record) return { ...base, status: 'before' };

  // A public holiday on a workday is paid as a day and counts as worked toward the week.
  const holidayCredit = isHoliday && scheduled;
  const holidayBase: AttendanceDayResult = holidayCredit
    ? { ...base, status: 'holiday', creditHours: scheduledHours, paidCreditHours: config.paidDayHours, payHours: config.paidDayHours }
    : { ...base, status: isHoliday ? 'holiday' : 'off' };
  // The afternoon of a holiday eve counts toward the week (unpaid, as on the factory sheet).
  const halfDayCredit = isHalfDay ? Math.max(0, scheduledHours - halfDayHours) : 0;

  if (record && (record.status === 'leave' || record.status === 'sick')) {
    if (holidayCredit) return holidayBase;
    const paid = record.status === 'leave' && scheduled ? config.paidDayHours : 0;
    return { ...base, status: record.status, creditHours: scheduledHours, paidCreditHours: paid, payHours: paid };
  }
  if (record && record.status === 'absent') {
    if (holidayCredit) return holidayBase;
    return { ...base, status: scheduled ? 'absent' : 'off', creditHours: halfDayCredit };
  }

  // No record: a scheduled past day follows the template, anything else is off / not yet happened.
  let effective: AttendanceRecord | undefined = record;
  let assumed = false;
  if (!effective) {
    if (date >= today) return { ...holidayBase, future: true, payHours: 0, paidCreditHours: 0, creditHours: 0 };
    if (isHoliday || !scheduled) return holidayBase;
    effective = { id: '', date, status: 'work' };
    assumed = true;
  }

  // Worked day: one clock-in / clock-out span; missing times follow the template.
  const clockIn = effective.clockIn || template.start;
  const clockOut = effective.clockOut || template.end;
  const inMin = timeToMinutes(clockIn);
  const outMin = timeToMinutes(clockOut);
  let workedMinutes = 0;
  let breakMinutes = 0;
  let eveningGross = 0;
  let meal = 0;
  if (inMin !== undefined && outMin !== undefined) {
    const shift = span(inMin, outMin);
    // Breaks typed in by hand are the whole deduction for the day: no evening meal is added on top.
    const manualBreak = effective.breakMinutes !== undefined && effective.breakMinutes !== null;
    breakMinutes = manualBreak ? effective.breakMinutes! : breakMinutesInside(template, inMin, outMin);
    const tEnd = timeToMinutes(template.end);
    if (tEnd !== undefined) {
      // Evening = time after the normal end of the day (also on the next morning after midnight).
      const eveningStart = tEnd < inMin - 360 ? tEnd + 1440 : tEnd;
      eveningGross = overlap(shift, [eveningStart, shift[1] + 1440]);
      if (!manualBreak && eveningGross > 0 && eveningGross >= config.eveningMealThresholdMinutes) meal = config.eveningMealMinutes;
    }
    workedMinutes = Math.max(0, shift[1] - shift[0] - breakMinutes - meal);
  }

  const workedHours = round2(workedMinutes / 60);
  const tStart = timeToMinutes(template.start);
  const tEndMin = timeToMinutes(template.end);
  const lateMinutes = scheduled && inMin !== undefined && tStart !== undefined ? Math.max(0, inMin - tStart) : 0;
  const earlyLeaveMinutes =
    scheduled && inMin !== undefined && outMin !== undefined && tEndMin !== undefined && outMin > inMin
      ? Math.max(0, tEndMin - outMin)
      : 0;

  const worked: AttendanceDayResult = {
    ...base,
    status: 'work',
    assumed,
    clockIn,
    clockOut,
    breakMinutes,
    eveningMealMinutes: meal,
    eveningHours: round2(Math.max(0, eveningGross - meal) / 60),
    workedHours,
    lateMinutes,
    earlyLeaveMinutes,
    overDailyLimit: workedHours > config.dailyLimitHours + EPS,
  };

  if (holidayCredit) {
    // Worked on a public holiday: the day's pay plus the hours worked (Art. 47).
    return { ...worked, creditHours: scheduledHours, paidCreditHours: config.paidDayHours, payHours: round2(config.paidDayHours + workedHours), workedHours };
  }
  return { ...worked, creditHours: halfDayCredit, payHours: workedHours };
}

// ── Week ──────────────────────────────────────────────────────────────────────

export function computeWeek(
  monday: string,
  config: AttendanceConfig,
  records: Map<string, AttendanceRecord>,
  holidays: Map<string, DayHoliday>,
  today: string,
  overtimeMultiplier = 1.5
): AttendanceWeekResult {
  const days: AttendanceDayResult[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    days.push(computeDay(date, config, records.get(date), holidays, today));
  }
  const sunday = addDays(monday, 6);
  const sum = (f: (d: AttendanceDayResult) => number) => round2(days.reduce((s, d) => s + f(d), 0));

  const targetHours = config.weeklyHours;
  // Hours worked on a public holiday are paid with the holiday, not counted again toward the week.
  const workedHours = sum((d) => (d.isHoliday ? 0 : d.workedHours));
  const weekHours = round2(workedHours + sum((d) => d.creditHours));
  const pending = today < sunday;
  const absentDays = days.filter((d) => d.status === 'absent').length;
  const overtimeHours = round2(Math.max(0, weekHours - targetHours));

  // Like the accountant: hours first fill the week up to the target, what is left on a day is overtime.
  let running = 0;
  for (const d of days) {
    const counted = (d.isHoliday ? 0 : d.workedHours) + d.creditHours;
    const before = running;
    running += counted;
    d.overtimeHours = round2(Math.max(0, running - Math.max(before, targetHours)));
  }
  const shortHours = round2(Math.max(0, targetHours - weekHours));

  // Days still to come (today included) are expected to follow the schedule; what is missing even then has to be made up.
  const projectedHours = round2(weekHours + sum((d) => (d.future && !d.record && d.scheduled ? d.scheduledHours : 0)));
  const missingHours = pending ? round2(Math.max(0, targetHours - projectedHours)) : 0;

  const sundayEarned = config.sundayRule === 'factory' ? weekHours + EPS >= targetHours : absentDays === 0;
  // The Sunday is decided once the week is over; a week that starts before the first recorded day earns it only by hours.
  const sundayPaid = !pending && sundayEarned && sunday >= config.startDate;
  const sundayLost = !pending && !sundayPaid && sunday >= config.startDate;

  const m = fromDateStr(monday);
  const s = fromDateStr(sunday);
  return {
    monday,
    sunday,
    label: `${m.getDate()}/${m.getMonth() + 1} - ${s.getDate()}/${s.getMonth() + 1}`,
    days,
    targetHours,
    weekHours,
    workedHours,
    overtimeHours,
    overtimePayHours: round2(overtimeHours * overtimeMultiplier),
    premiumHours: round2(overtimeHours * (overtimeMultiplier - 1)),
    shortHours: pending ? 0 : shortHours,
    absentDays,
    sundayPaid,
    sundayLost,
    sundayPayHours: sundayPaid ? config.paidDayHours : 0,
    pending,
    projectedHours,
    missingHours,
    lateMinutes: days.reduce((t, d) => t + d.lateMinutes, 0),
  };
}

/** Mondays of every week that has at least one day in the month. */
export function weekMondaysForMonth(year: number, month: number): string[] {
  const first = toDateStr(new Date(year, month, 1));
  const last = toDateStr(new Date(year, month + 1, 0));
  const result: string[] = [];
  for (let m = mondayOf(first); m <= last; m = addDays(m, 7)) result.push(m);
  return result;
}

/** A date uses daily attendance once recording has started. */
export function isAttendanceDate(config: AttendanceConfig, date: string): boolean {
  return date >= config.startDate;
}

// ── Month ─────────────────────────────────────────────────────────────────────

export interface AttendanceMonthResult {
  /** Weeks touching the month; days outside the month are shown but not paid here. */
  weeks: AttendanceWeekResult[];
  monthPrefix: string; // YYYY-MM
  dailyWage: number;
  hourlyWage: number;
  /** Total paid hours of the month — the factory sheet's bottom line. */
  payHours: number;
  pay: number;
  workedHours: number;
  eveningHours: number;
  holidayPayHours: number;
  leavePayHours: number;
  sundaysPaid: number;
  sundayPayHours: number;
  sundaysLost: number;
  overtimeMultiplier: number;
  overtimeHours: number;
  /** Overtime × multiplier, the way the factory sheet lists it. */
  overtimePayHours: number;
  /** Paid hours that are neither Sunday, holiday/leave nor overtime: the regular hours of the sheet. */
  regularHours: number;
  premiumHours: number;
  shortHours: number;
  absentDays: number;
  pendingWeeks: number;
}

export function calculateAttendanceMonth(
  year: number,
  month: number,
  config: AttendanceConfig,
  records: AttendanceRecord[],
  holidays: Holiday[],
  baseSalary: number,
  overtimeMultiplier: number,
  today: string
): AttendanceMonthResult {
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const recordMap = new Map(records.map((r) => [r.date, r]));
  const holidayMap = buildHolidayMap(holidays);
  const weeks = weekMondaysForMonth(year, month).map((m) =>
    computeWeek(m, config, recordMap, holidayMap, today, overtimeMultiplier)
  );
  const hourlyWage = baseSalary / 225;

  const inMonth = (date: string) => date.startsWith(monthPrefix);
  const monthDays = weeks.flatMap((w) => w.days).filter((d) => inMonth(d.date));
  // Weekly extras (Sunday, overtime premium) belong to the month of the week's Sunday.
  const ownWeeks = weeks.filter((w) => inMonth(w.sunday));

  const daySum = (f: (d: AttendanceDayResult) => number) => round2(monthDays.reduce((s, d) => s + f(d), 0));
  const weekSum = (f: (w: AttendanceWeekResult) => number) => round2(ownWeeks.reduce((s, w) => s + f(w), 0));

  const sundayPayHours = weekSum((w) => w.sundayPayHours);
  const premiumHours = weekSum((w) => w.premiumHours);
  const payHours = round2(daySum((d) => d.payHours) + sundayPayHours + premiumHours);
  const holidayPayHours = daySum((d) => (d.status === 'holiday' || d.isHoliday ? d.paidCreditHours : 0));
  const leavePayHours = daySum((d) => (d.status === 'leave' ? d.paidCreditHours : 0));
  const overtimePayHours = weekSum((w) => w.overtimePayHours);

  return {
    weeks,
    monthPrefix,
    dailyWage: baseSalary / 30,
    hourlyWage,
    payHours,
    pay: payHours * hourlyWage,
    workedHours: daySum((d) => d.workedHours),
    eveningHours: daySum((d) => d.eveningHours),
    holidayPayHours,
    leavePayHours,
    sundaysPaid: ownWeeks.filter((w) => w.sundayPaid).length,
    sundayPayHours,
    sundaysLost: ownWeeks.filter((w) => w.sundayLost).length,
    overtimeMultiplier,
    overtimeHours: weekSum((w) => w.overtimeHours),
    overtimePayHours,
    // Whatever is left once Sundays, holidays/leave and overtime × multiplier are taken out; the parts add up to payHours.
    regularHours: round2(payHours - sundayPayHours - holidayPayHours - leavePayHours - overtimePayHours),
    premiumHours,
    shortHours: weekSum((w) => (w.sunday >= config.startDate ? w.shortHours : 0)),
    absentDays: monthDays.filter((d) => d.status === 'absent').length,
    pendingWeeks: ownWeeks.filter((w) => w.pending).length,
  };
}
