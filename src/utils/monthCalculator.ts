import { Holiday, MonthlyCalculationResult, UserSettings, WeeklyBreakdown } from '../types/salary';
import { AttendanceConfig, AttendanceRecord } from '../types/attendance';
import { calculateAttendanceMonth, toDateStr } from './attendanceCalculator';

export interface MonthInputs {
  settings: UserSettings;
  holidays: Holiday[];
  monthlySalaries: { [key: string]: number };
  attendanceConfig: AttendanceConfig;
  attendanceRecords: AttendanceRecord[];
}

/** Salary result for one month from daily attendance (paid hours × salary ÷ 225). */
export function computeMonth(year: number, month: number, input: MonthInputs, now: Date = new Date()): MonthlyCalculationResult {
  const customSalary = input.monthlySalaries[`${year}-${month}`];
  const baseSalary = customSalary !== undefined ? customSalary : input.settings.baseSalary;
  const multiplier = input.settings.multiplierWeekdaySat;
  const att = calculateAttendanceMonth(
    year,
    month,
    input.attendanceConfig,
    input.attendanceRecords,
    input.holidays,
    baseSalary,
    multiplier,
    toDateStr(now)
  );

  const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
  const isFutureMonth = year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth());
  const hourly = att.hourlyWage;

  const weeklyBreakdowns: WeeklyBreakdown[] = att.weeks.map((w, idx) => ({
    weekIndex: idx + 1,
    weekLabel: `الأسبوع ${idx + 1} (${w.label})`,
    dates: w.days.map((d) => d.date),
    expectedHours: w.targetHours,
    actualWeekdayHours: w.weekHours,
    absenceDeductions: w.absentDays,
    delayHours: w.shortHours,
    weekdayOvertimeHours: 0,
    saturdayOvertimeHours: 0,
    sundayHolidayOvertimeHours: 0,
    deficitHours: w.shortHours,
    overtimeHours1x: 0,
    overtimeHours1_5x: w.overtimeHours,
    overtimeHours2x: 0,
  }));

  return {
    baseSalary,
    dailyWage: att.dailyWage,
    regularHourlyWage: hourly,
    // "Absence" = Sundays lost, "delay" = hours missing from the 45 (what the shortfall cost).
    totalAbsenceDays: att.sundaysLost,
    totalAbsenceDeduction: att.sundaysLost * input.attendanceConfig.paidDayHours * hourly,
    totalDelayHours: att.shortHours,
    totalDelayDeduction: att.shortHours * hourly,
    overtime1xHours: 0,
    overtime1xPay: 0,
    overtime1_5xHours: att.overtimeHours,
    overtime1_5xPay: att.overtimeHours * multiplier * hourly,
    overtime2xHours: 0,
    overtime2xPay: 0,
    totalOvertimePay: att.overtimeHours * multiplier * hourly,
    netSalary: att.pay,
    weeklyBreakdowns,
    customMonthSalary: customSalary,
    totalPaymentsReceived: 0,
    remainingBalance: att.pay,
    currentMonthPayments: [],
    isCurrentMonth,
    isFutureMonth,
    mode: 'attendance',
    attendance: att,
  };
}
