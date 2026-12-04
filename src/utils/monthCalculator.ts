import { DayBreakdown, ExceptionEvent, Holiday, MonthlyCalculationResult, UserSettings, WeeklyBreakdown } from '../types/salary';
import { AttendanceConfig, AttendanceRecord } from '../types/attendance';
import { calculateMonthlySalary, generateMonthlyBreakdown, getMonthAccrual, getScheduleForMonth } from './salaryCalculator';
import { calculateAttendanceMonth, isAttendanceMonth, toDateStr } from './attendanceCalculator';

export interface MonthInputs {
  settings: UserSettings;
  exceptions: ExceptionEvent[];
  holidays: Holiday[];
  monthlySalaries: { [key: string]: number };
  attendanceConfig: AttendanceConfig;
  attendanceRecords: AttendanceRecord[];
}

/** Salary result for one month, from daily attendance or (before the start month) the old exceptions. */
export function computeMonth(year: number, month: number, input: MonthInputs, now: Date = new Date()): MonthlyCalculationResult {
  const customSalary = input.monthlySalaries[`${year}-${month}`];

  if (!isAttendanceMonth(input.attendanceConfig, year, month)) {
    const monthExceptions = input.exceptions.filter((e) => {
      const [ey, em] = e.date.split('-').map(Number);
      return ey === year && em - 1 === month;
    });
    return { ...calculateMonthlySalary(year, month, input.settings, monthExceptions, input.holidays, customSalary), mode: 'legacy' };
  }

  const baseSalary = customSalary !== undefined ? customSalary : input.settings.baseSalary;
  const att = calculateAttendanceMonth(
    year,
    month,
    input.attendanceConfig,
    input.attendanceRecords,
    input.holidays,
    baseSalary,
    input.settings.multiplierWeekdaySat,
    toDateStr(now)
  );
  const { isCurrentMonth, isFutureMonth, completedDays, earnedBaseSalary } = getMonthAccrual(year, month, baseSalary, now);

  const totalOvertimePay = att.overtimePay + att.holidayWorkedPay;
  const netSalary = isFutureMonth
    ? 0
    : Math.max(0, earnedBaseSalary - att.sundayDeduction - att.shortDeduction + totalOvertimePay);

  const weeklyBreakdowns: WeeklyBreakdown[] = att.weeks.map((w, idx) => ({
    weekIndex: idx + 1,
    weekLabel: `الأسبوع ${idx + 1} (${w.label})`,
    dates: w.days.map((d) => d.date),
    expectedHours: w.targetHours,
    actualWeekdayHours: w.totalHours,
    absenceDeductions: w.absentDays,
    delayHours: w.shortHours,
    weekdayOvertimeHours: w.eveningHours,
    saturdayOvertimeHours: 0,
    sundayHolidayOvertimeHours: w.holidayWorkedHours,
    deficitHours: w.shortHours,
    overtimeHours1x: w.holidayWorkedHours,
    overtimeHours1_5x: w.overtimeHours,
    overtimeHours2x: 0,
  }));

  return {
    baseSalary,
    dailyWage: att.dailyWage,
    regularHourlyWage: att.hourlyWage,
    // In attendance mode "absence" is the Sunday deduction and "delay" is the missing hours.
    totalAbsenceDays: att.sundaysDeducted,
    totalAbsenceDeduction: att.sundayDeduction,
    totalDelayHours: att.shortHours,
    totalDelayDeduction: att.shortDeduction,
    overtime1xHours: att.holidayWorkedHours,
    overtime1xPay: att.holidayWorkedPay,
    overtime1_5xHours: att.overtimeHours,
    overtime1_5xPay: att.overtimePay,
    overtime2xHours: 0,
    overtime2xPay: 0,
    totalOvertimePay,
    netSalary,
    weeklyBreakdowns,
    customMonthSalary: customSalary,
    totalPaymentsReceived: 0,
    remainingBalance: netSalary,
    currentMonthPayments: [],
    completedDays,
    earnedBaseSalary,
    isCurrentMonth,
    isFutureMonth,
    mode: 'attendance',
    attendance: att,
  };
}

/** Per-day rows for the CSV / PDF exports, in the old DayBreakdown shape. */
export function dayBreakdownsForMonth(year: number, month: number, input: MonthInputs, result: MonthlyCalculationResult): DayBreakdown[] {
  if (result.mode !== 'attendance' || !result.attendance) {
    const { dailyHours } = getScheduleForMonth(year, month, input.settings);
    const monthExceptions = input.exceptions.filter((e) => {
      const [ey, em] = e.date.split('-').map(Number);
      return ey === year && em - 1 === month;
    });
    return generateMonthlyBreakdown(year, month, input.settings, monthExceptions, input.holidays, dailyHours);
  }
  return result.attendance.weeks.flatMap((w) =>
    w.days.map((d) => ({
      date: d.date,
      dayOfWeek: d.dayOfWeek,
      isHoliday: d.isHoliday,
      holidayName: d.holidayName,
      defaultScheduledHours: d.scheduledHours,
      actualWeekdayHoursWorked: d.mainHours,
      delayHours: d.status === 'work' && d.scheduled ? Math.max(0, Math.round((d.scheduledHours - d.mainHours) * 100) / 100) : 0,
      absenceDays: d.status === 'absent' ? 1 : 0,
      weekdayOvertimeHours: d.dayOfWeek !== 6 ? d.eveningHours : 0,
      saturdayOvertimeHours: d.dayOfWeek === 6 && !d.isHoliday ? d.creditedHours : 0,
      sundayHolidayOvertimeHours: 0,
      flatOvertimeHours: d.holidayWorkedHours,
    }))
  );
}
