// Daily attendance (clock in / clock out) model.

export type AttendanceStatus = 'work' | 'absent' | 'leave' | 'sick';

export interface BreakSlot {
  start: string; // HH:MM
  end: string; // HH:MM
}

export interface DayTemplate {
  /** Counts toward the weekly hours target (Mon–Fri at the factory). */
  scheduled: boolean;
  start: string; // HH:MM
  end: string; // HH:MM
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
 * factory: a week below the weekly target loses its Sunday (salary ÷ 30) plus the missing hours.
 * legal:   only the missing hours are deducted; Sunday is lost only after an unexcused full-day absence.
 */
export type SundayRule = 'factory' | 'legal';

export interface AttendanceConfig {
  /** First month (YYYY-MM) calculated from daily attendance; earlier months keep the old exceptions. */
  startMonth: string;
  weeklyHours: number;
  sundayRule: SundayRule;
  eveningMealThresholdMinutes: number;
  eveningMealMinutes: number;
  dailyLimitHours: number;
  templates: WorkTemplate[];
}

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  clockIn?: string; // HH:MM
  clockOut?: string; // HH:MM
  /** Manual break override in minutes; when empty the template breaks inside the shift are deducted. */
  breakMinutes?: number;
  eveningIn?: string;
  eveningOut?: string;
  note?: string;
}

export interface AttendanceDayResult {
  date: string;
  dayOfWeek: number;
  isHoliday: boolean;
  holidayName?: string;
  scheduled: boolean;
  scheduledHours: number;
  template: DayTemplate;
  record?: AttendanceRecord;
  status: AttendanceStatus | 'off' | 'holiday';
  /** No record: assumed to follow the template. */
  assumed: boolean;
  /** Day has not ended yet. */
  future: boolean;
  clockIn?: string;
  clockOut?: string;
  breakMinutes: number;
  mainHours: number;
  eveningGrossHours: number;
  eveningMealMinutes: number;
  eveningHours: number;
  /** Hours that count toward the weekly target (work + evening + paid leave / holiday credit). */
  creditedHours: number;
  /** Hours worked on a public holiday, paid as an extra day's wage (Art. 47), outside the weekly target. */
  holidayWorkedHours: number;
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
  totalHours: number;
  eveningHours: number;
  overtimeHours: number;
  shortHours: number;
  absentDays: number;
  holidayWorkedHours: number;
  sundayDeducted: boolean;
  /** Week not finished yet: no deductions are applied. */
  pending: boolean;
  lateMinutes: number;
}
