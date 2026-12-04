// Daily attendance engine. Pure functions with type-only imports, so the tests can run it directly in Node.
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

const factoryBreaks = [
  { start: '09:30', end: '09:45' },
  { start: '12:00', end: '13:00' },
  { start: '15:30', end: '15:45' },
];

const weekday = (): DayTemplate => ({ scheduled: true, start: '07:30', end: '18:00', breaks: factoryBreaks.map((b) => ({ ...b })) });

export const DEFAULT_WORK_TEMPLATE: WorkTemplate = {
  id: 'default',
  effectiveFrom: '2000-01-01',
  label: 'دوام المعمل',
  days: [
    { scheduled: false, start: '07:30', end: '18:00', breaks: factoryBreaks.map((b) => ({ ...b })) }, // Sunday
    weekday(),
    weekday(),
    weekday(),
    weekday(),
    weekday(),
    { scheduled: false, start: '07:30', end: '17:00', breaks: factoryBreaks.map((b) => ({ ...b })) }, // Saturday (optional)
  ],
};

export const DEFAULT_ATTENDANCE_CONFIG: AttendanceConfig = {
  startMonth: '2026-12',
  weeklyHours: 45,
  sundayRule: 'factory',
  eveningMealThresholdMinutes: 120,
  eveningMealMinutes: 30,
  dailyLimitHours: 11,
  templates: [DEFAULT_WORK_TEMPLATE],
};

/** Fills missing fields of a stored config with the defaults. */
export function normalizeAttendanceConfig(raw: Partial<AttendanceConfig> | null | undefined): AttendanceConfig {
  const c = { ...DEFAULT_ATTENDANCE_CONFIG, ...(raw || {}) };
  const templates = Array.isArray(c.templates) && c.templates.length > 0 ? c.templates : [DEFAULT_WORK_TEMPLATE];
  return {
    ...c,
    templates: templates
      .filter((t) => t && Array.isArray(t.days) && t.days.length === 7)
      .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom)),
  };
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

/** Interval in minutes; an end at or before the start is read as past midnight. */
function span(start: number, end: number): [number, number] {
  return [start, end <= start ? end + 1440 : end];
}

function overlap(a: [number, number], b: [number, number]): number {
  return Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
}

const round2 = (n: number) => Math.round(n * 100) / 100;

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
  holidays: Holiday[],
  today: string
): AttendanceDayResult {
  const dayOfWeek = fromDateStr(date).getDay();
  const template = templateForDate(config, date).days[dayOfWeek];
  const holiday = holidays.find((h) => h.date === date);
  const isHoliday = !!holiday;
  const scheduled = template.scheduled;
  const scheduledHours = scheduled ? templateNetHours(template) : 0;

  const base: AttendanceDayResult = {
    date,
    dayOfWeek,
    isHoliday,
    holidayName: holiday ? holiday.localName || holiday.name : undefined,
    scheduled,
    scheduledHours,
    template,
    record,
    status: 'off',
    assumed: false,
    future: false,
    breakMinutes: 0,
    mainHours: 0,
    eveningGrossHours: 0,
    eveningMealMinutes: 0,
    eveningHours: 0,
    creditedHours: 0,
    holidayWorkedHours: 0,
    lateMinutes: 0,
    earlyLeaveMinutes: 0,
    overDailyLimit: false,
  };

  // Paid leave and sick leave count as worked scheduled hours.
  if (record && (record.status === 'leave' || record.status === 'sick')) {
    return { ...base, status: isHoliday ? 'holiday' : record.status, creditedHours: scheduledHours };
  }
  if (record && record.status === 'absent') {
    if (isHoliday) return { ...base, status: 'holiday', creditedHours: scheduledHours };
    return { ...base, status: 'absent' };
  }

  // No record: a scheduled past day follows the template, anything else is off / not yet happened.
  let effective: AttendanceRecord | undefined = record;
  let assumed = false;
  if (!effective) {
    if (date >= today) {
      return { ...base, status: isHoliday ? 'holiday' : 'off', future: true };
    }
    if (isHoliday) return { ...base, status: 'holiday', creditedHours: scheduledHours };
    if (!scheduled) return base;
    effective = { id: '', date, status: 'work' };
    assumed = true;
  }

  // Worked day
  // Missing clock times follow the template, except an evening-only entry on a day off.
  const hasMainTimes = !!(effective.clockIn || effective.clockOut);
  const useTemplateShift = hasMainTimes || scheduled || !(effective.eveningIn || effective.eveningOut);
  const clockIn = effective.clockIn || (useTemplateShift ? template.start : undefined);
  const clockOut = effective.clockOut || (useTemplateShift ? template.end : undefined);
  const inMin = timeToMinutes(clockIn);
  const outMin = timeToMinutes(clockOut);

  let mainMinutes = 0;
  let breakMinutes = 0;
  if (inMin !== undefined && outMin !== undefined) {
    const [a, b] = span(inMin, outMin);
    breakMinutes = effective.breakMinutes !== undefined && effective.breakMinutes !== null
      ? effective.breakMinutes
      : breakMinutesInside(template, inMin, outMin);
    mainMinutes = Math.max(0, b - a - breakMinutes);
  }

  let eveningGross = 0;
  let meal = 0;
  const evIn = timeToMinutes(effective.eveningIn);
  const evOut = timeToMinutes(effective.eveningOut);
  if (evIn !== undefined && evOut !== undefined) {
    const [a, b] = span(evIn, evOut);
    eveningGross = b - a;
    if (eveningGross >= config.eveningMealThresholdMinutes) meal = config.eveningMealMinutes;
  }
  const eveningMinutes = Math.max(0, eveningGross - meal);

  const workedHours = (mainMinutes + eveningMinutes) / 60;
  const tStart = timeToMinutes(template.start);
  const tEnd = timeToMinutes(template.end);
  const lateMinutes = scheduled && inMin !== undefined && tStart !== undefined ? Math.max(0, inMin - tStart) : 0;
  const earlyLeaveMinutes =
    scheduled && outMin !== undefined && tEnd !== undefined && inMin !== undefined && outMin > inMin
      ? Math.max(0, tEnd - outMin)
      : 0;

  const result: AttendanceDayResult = {
    ...base,
    status: 'work',
    assumed,
    clockIn,
    clockOut,
    breakMinutes,
    mainHours: round2(mainMinutes / 60),
    eveningGrossHours: round2(eveningGross / 60),
    eveningMealMinutes: meal,
    eveningHours: round2(eveningMinutes / 60),
    lateMinutes,
    earlyLeaveMinutes,
    overDailyLimit: workedHours > config.dailyLimitHours + EPS,
  };

  if (isHoliday) {
    // Holiday: the scheduled day is paid anyway; hours actually worked earn an extra day's wage (Art. 47).
    return { ...result, creditedHours: scheduledHours, holidayWorkedHours: round2(workedHours) };
  }
  return { ...result, creditedHours: round2(workedHours) };
}

// ── Week ──────────────────────────────────────────────────────────────────────

export function computeWeek(
  monday: string,
  config: AttendanceConfig,
  records: Map<string, AttendanceRecord>,
  holidays: Holiday[],
  today: string
): AttendanceWeekResult {
  const days: AttendanceDayResult[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    days.push(computeDay(date, config, records.get(date), holidays, today));
  }
  const sunday = addDays(monday, 6);
  const sum = (f: (d: AttendanceDayResult) => number) => days.reduce((s, d) => s + f(d), 0);

  const targetHours = config.weeklyHours;
  const totalHours = round2(sum((d) => d.creditedHours));
  const pending = today < sunday;
  const absentDays = days.filter((d) => d.status === 'absent').length;
  const overtimeHours = round2(Math.max(0, totalHours - targetHours));
  const rawShort = round2(Math.max(0, targetHours - totalHours));
  const shortHours = pending ? 0 : rawShort;

  let sundayDeducted = false;
  if (!pending) {
    sundayDeducted = config.sundayRule === 'factory' ? rawShort > EPS : absentDays > 0;
  }

  const m = fromDateStr(monday);
  const s = fromDateStr(sunday);
  return {
    monday,
    sunday,
    label: `${m.getDate()}/${m.getMonth() + 1} - ${s.getDate()}/${s.getMonth() + 1}`,
    days,
    targetHours,
    totalHours,
    eveningHours: round2(sum((d) => d.eveningHours)),
    overtimeHours,
    shortHours,
    absentDays,
    holidayWorkedHours: round2(sum((d) => d.holidayWorkedHours)),
    sundayDeducted,
    pending,
    lateMinutes: sum((d) => d.lateMinutes),
  };
}

/** Mondays of the weeks whose Sunday falls in the month: a week belongs to the month of its Sunday. */
export function weekMondaysForMonth(year: number, month: number): string[] {
  const result: string[] = [];
  const last = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= last; d++) {
    const date = new Date(year, month, d);
    if (date.getDay() === 0) result.push(addDays(toDateStr(date), -6));
  }
  return result;
}

export function isAttendanceMonth(config: AttendanceConfig, year: number, month: number): boolean {
  return `${year}-${String(month + 1).padStart(2, '0')}` >= config.startMonth;
}

/** A date uses daily attendance when the Sunday of its week falls in or after the start month. */
export function isAttendanceDate(config: AttendanceConfig, date: string): boolean {
  return addDays(mondayOf(date), 6).slice(0, 7) >= config.startMonth;
}

// ── Month ─────────────────────────────────────────────────────────────────────

export interface AttendanceMonthResult {
  weeks: AttendanceWeekResult[];
  dailyWage: number;
  hourlyWage: number;
  sundaysDeducted: number;
  sundayDeduction: number;
  shortHours: number;
  shortDeduction: number;
  overtimeHours: number;
  overtimePay: number;
  holidayWorkedHours: number;
  holidayWorkedPay: number;
  absentDays: number;
  eveningHours: number;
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
  const map = new Map(records.map((r) => [r.date, r]));
  const weeks = weekMondaysForMonth(year, month).map((m) => computeWeek(m, config, map, holidays, today));
  const dailyWage = baseSalary / 30;
  const hourlyWage = baseSalary / 225;

  const sundaysDeducted = weeks.filter((w) => w.sundayDeducted).length;
  const shortHours = round2(weeks.reduce((s, w) => s + w.shortHours, 0));
  const overtimeHours = round2(weeks.reduce((s, w) => s + w.overtimeHours, 0));
  const holidayWorkedHours = round2(weeks.reduce((s, w) => s + w.holidayWorkedHours, 0));

  return {
    weeks,
    dailyWage,
    hourlyWage,
    sundaysDeducted,
    sundayDeduction: sundaysDeducted * dailyWage,
    shortHours,
    shortDeduction: shortHours * hourlyWage,
    overtimeHours,
    overtimePay: overtimeHours * hourlyWage * overtimeMultiplier,
    holidayWorkedHours,
    holidayWorkedPay: holidayWorkedHours * hourlyWage,
    absentDays: weeks.reduce((s, w) => s + (w.pending ? 0 : w.absentDays), 0),
    eveningHours: round2(weeks.reduce((s, w) => s + w.eveningHours, 0)),
    pendingWeeks: weeks.filter((w) => w.pending).length,
  };
}
