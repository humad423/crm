// Daily attendance (clock in / clock out) model, following the factory's monthly timesheet.

export type AttendanceStatus = 'work' | 'absent' | 'leave' | 'sick';

export interface BreakSlot {
  start: string; // HH:MM
  end: string; // HH:MM
}

export interface DayTemplate {
  /** Counts toward the weekly hours target (Mon–Fri at the factory). */
  scheduled: boolean;
  start: string; // HH:MM
  end: string; // HH:MM, work after this time is "evening"
  breaks: BreakSlot[];
}

export interface WorkTemplate {
  id: string;
  effectiveFrom: string; // YYYY-MM-DD
  label?: string;
  /** Index 0 = Sunday … 6 = Saturday (same as Date.getDay()). */
  days: DayTemplate[];
}

/**
 * factory: the Sunday (7.5 h) is paid only when the week reaches the weekly target.
 * legal:   the Sunday is paid unless there was an unexcused full-day absence.
 */
export type SundayRule = 'factory' | 'legal';

export interface AttendanceConfig {
  /** First recorded day; earlier days count nothing. */
  startDate: string; // YYYY-MM-DD
  weeklyHours: number;
  sundayRule: SundayRule;
  /** Paid hours for a Sunday, a public holiday or a paid leave day (salary ÷ 30 = 7.5 h of salary ÷ 225). */
  paidDayHours: number;
  eveningMealThresholdMinutes: number;
  eveningMealMinutes: number;
  /** Work ends at this time on the eve of a holiday (Oct 28 and the day before Ramazan / Kurban Bayramı). */
  halfDayEnd: string;
  dailyLimitHours: number;
  templates: WorkTemplate[];
}

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  clockIn?: string; // HH:MM
  clockOut?: string; // HH:MM (earlier than clockIn = next morning)
  /** Manual break override in minutes; when empty the template breaks inside the shift are deducted. */
  breakMinutes?: number;
  note?: string;
}

export type DayStatus = AttendanceStatus | 'off' | 'holiday' | 'before';

export interface AttendanceDayResult {
  date: string;
  dayOfWeek: number;
  isHoliday: boolean;
  /** Eve of a holiday: work until halfDayEnd, the afternoon is holiday. */
  isHalfDay: boolean;
  holidayName?: string;
  scheduled: boolean;
  /** Net hours of the normal (template) day. */
  scheduledHours: number;
  template: DayTemplate;
  record?: AttendanceRecord;
  status: DayStatus;
  /** No record: assumed to follow the template. */
  assumed: boolean;
  /** Day has not ended yet. */
  future: boolean;
  clockIn?: string;
  clockOut?: string;
  breakMinutes: number;
  eveningMealMinutes: number;
  /** Net hours after the template end time. */
  eveningHours: number;
  /** Net hours actually worked. */
  workedHours: number;
  /** Hours that count toward the weekly target without being worked (holiday, leave, sick, half-day afternoon). */
  creditHours: number;
  /** Paid without working: holiday / leave day. */
  paidCreditHours: number;
  /** Hours paid for this day itself (worked + paid credit); weekly extras are on the week. */
  payHours: number;
  /** Part of this day's hours above the weekly target (filled by the week, Monday first). */
  overtimeHours: number;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  overDailyLimit: boolean;
}

export interface AttendanceWeekResult {
  monday: string;
  sunday: string;
  label: string;
  days: AttendanceDayResult[];
  targetHours: number;
  /** Worked + credited hours of the week (Sunday included). */
  weekHours: number;
  workedHours: number;
  /** Hours over the weekly target, after the week's shortfall is covered. */
  overtimeHours: number;
  /** Overtime as the accountant writes it: overtime × multiplier. */
  overtimePayHours: number;
  /** Extra paid hours for overtime: overtime × (multiplier − 1). */
  premiumHours: number;
  shortHours: number;
  absentDays: number;
  sundayPaid: boolean;
  /** Week finished without earning its Sunday. */
  sundayLost: boolean;
  sundayPayHours: number;
  /** Week not finished yet: Sunday not decided. */
  pending: boolean;
  /** Unfinished week: hours so far plus the normal hours of the days still to come. */
  projectedHours: number;
  /** Unfinished week: hours already missing that must be made up before Sunday (0 when on track). */
  missingHours: number;
  lateMinutes: number;
}
