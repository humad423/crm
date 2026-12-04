// Run with: npm test   (Node's built-in test runner with type stripping)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ATTENDANCE_CONFIG,
  DEFAULT_WORK_TEMPLATE,
  calculateAttendanceMonth,
  computeDay,
  computeWeek,
  isAttendanceMonth,
  templateNetHours,
  weekMondaysForMonth,
} from '../src/utils/attendanceCalculator.ts';
import type { AttendanceConfig, AttendanceRecord } from '../src/types/attendance.ts';
import type { Holiday } from '../src/types/salary.ts';

const MON = '2026-12-07'; // week Mon 7 – Sun 13 December 2026
const AFTER = '2026-12-14';
const factory: AttendanceConfig = DEFAULT_ATTENDANCE_CONFIG;
const legal: AttendanceConfig = { ...DEFAULT_ATTENDANCE_CONFIG, sundayRule: 'legal' };

const rec = (date: string, r: Partial<AttendanceRecord>): AttendanceRecord => ({ id: date, date, status: 'work', ...r });
const week = (records: AttendanceRecord[], config = factory, holidays: Holiday[] = [], today = AFTER) =>
  computeWeek(MON, config, new Map(records.map((r) => [r.date, r])), holidays, today);

test('template: weekday 07:30–18:00 is 9 net hours, Saturday until 17:00 is 8', () => {
  assert.equal(templateNetHours(DEFAULT_WORK_TEMPLATE.days[1]), 9);
  assert.equal(templateNetHours(DEFAULT_WORK_TEMPLATE.days[6]), 8);
});

test('a normal week without records is 45 hours, nothing deducted', () => {
  const w = week([]);
  assert.equal(w.totalHours, 45);
  assert.equal(w.shortHours, 0);
  assert.equal(w.overtimeHours, 0);
  assert.equal(w.sundayDeducted, false);
  assert.ok(w.days.slice(0, 5).every((d) => d.assumed));
});

test('2 hours late, not made up: factory rule deducts Sunday plus 2 hours', () => {
  const w = week([rec('2026-12-08', { clockIn: '09:30', clockOut: '18:00' })]);
  assert.equal(w.days[1].mainHours, 7);
  assert.equal(w.days[1].lateMinutes, 120);
  assert.equal(w.totalHours, 43);
  assert.equal(w.shortHours, 2);
  assert.equal(w.sundayDeducted, true);
});

test('2 hours late under the legal rule: only the hours are deducted', () => {
  const w = week([rec('2026-12-08', { clockIn: '09:30', clockOut: '18:00' })], legal);
  assert.equal(w.shortHours, 2);
  assert.equal(w.sundayDeducted, false);
});

test('late hours made up on Saturday: no deduction, the rest is overtime', () => {
  const w = week([rec('2026-12-08', { clockIn: '09:30' }), rec('2026-12-12', {})]);
  assert.equal(w.days[5].creditedHours, 8);
  assert.equal(w.totalHours, 51);
  assert.equal(w.sundayDeducted, false);
  assert.equal(w.overtimeHours, 6);
});

test('evening of 2 hours or more loses 30 minutes, shorter evening does not', () => {
  const long = computeDay('2026-12-08', factory, rec('2026-12-08', { eveningIn: '18:30', eveningOut: '21:00' }), [], AFTER);
  assert.equal(long.eveningMealMinutes, 30);
  assert.equal(long.eveningHours, 2);
  assert.equal(long.creditedHours, 11);
  const short = computeDay('2026-12-08', factory, rec('2026-12-08', { eveningIn: '18:30', eveningOut: '20:00' }), [], AFTER);
  assert.equal(short.eveningMealMinutes, 0);
  assert.equal(short.eveningHours, 1.5);
});

test('evenings on a full week are overtime above 45', () => {
  const days = ['2026-12-07', '2026-12-08', '2026-12-09'].map((d) => rec(d, { eveningIn: '18:30', eveningOut: '21:00' }));
  const w = week(days);
  assert.equal(w.totalHours, 51);
  assert.equal(w.overtimeHours, 6);
});

test('more than 11 hours in a day is flagged', () => {
  const d = computeDay('2026-12-08', factory, rec('2026-12-08', { eveningIn: '18:30', eveningOut: '21:30' }), [], AFTER);
  assert.equal(d.creditedHours, 11.5);
  assert.equal(d.overDailyLimit, true);
});

test('full-day absence: 9 hours short and Sunday deducted under both rules', () => {
  const r = [rec('2026-12-09', { status: 'absent' })];
  const f = week(r);
  assert.equal(f.shortHours, 9);
  assert.equal(f.sundayDeducted, true);
  assert.equal(week(r, legal).sundayDeducted, true);
});

test('paid leave and sick leave count as worked hours', () => {
  const w = week([rec('2026-12-09', { status: 'leave' }), rec('2026-12-10', { status: 'sick' })]);
  assert.equal(w.totalHours, 45);
  assert.equal(w.sundayDeducted, false);
});

test('public holiday on a workday counts as worked; working it earns extra hours', () => {
  const hol: Holiday[] = [{ date: '2026-12-09', name: 'Test', localName: 'Test' }];
  const off = week([], factory, hol);
  assert.equal(off.totalHours, 45);
  assert.equal(off.holidayWorkedHours, 0);
  const worked = week([rec('2026-12-09', {})], factory, hol);
  assert.equal(worked.totalHours, 45);
  assert.equal(worked.holidayWorkedHours, 9);
});

test('a manual break overrides the template breaks', () => {
  const d = computeDay('2026-12-08', factory, rec('2026-12-08', { breakMinutes: 60 }), [], AFTER);
  assert.equal(d.mainHours, 9.5);
});

test('a week that has not ended is pending and deducts nothing', () => {
  const w = week([rec('2026-12-07', { status: 'absent' })], factory, [], '2026-12-10');
  assert.equal(w.pending, true);
  assert.equal(w.sundayDeducted, false);
  assert.equal(w.shortHours, 0);
  assert.ok(w.days[3].future);
});

test('a week belongs to the month of its Sunday', () => {
  assert.deepEqual(weekMondaysForMonth(2026, 11), ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21']);
  assert.deepEqual(weekMondaysForMonth(2027, 0).slice(0, 1), ['2026-12-28']);
});

test('month money: one week 2 hours short on a 45,000 salary deducts 1,500 + 400', () => {
  const m = calculateAttendanceMonth(2026, 11, factory, [rec('2026-12-08', { clockIn: '09:30' })], [], 45000, 1.5, '2027-01-01');
  assert.equal(m.sundaysDeducted, 1);
  assert.equal(m.sundayDeduction, 1500);
  assert.equal(m.shortHours, 2);
  assert.equal(m.shortDeduction, 400);
  assert.equal(m.overtimePay, 0);
});

test('month money: Saturday overtime is paid at 1.5 × salary/225', () => {
  const m = calculateAttendanceMonth(2026, 11, factory, [rec('2026-12-12', { clockIn: '07:30', clockOut: '15:00' })], [], 45000, 1.5, '2027-01-01');
  // Saturday 07:30–15:00 minus the two breaks inside it (15 + 60 min) = 6.25h overtime
  assert.equal(m.overtimeHours, 6.25);
  assert.equal(m.overtimePay, 6.25 * 200 * 1.5);
});

test('attendance starts from the configured month', () => {
  assert.equal(isAttendanceMonth(factory, 2026, 10), false);
  assert.equal(isAttendanceMonth(factory, 2026, 11), true);
  assert.equal(isAttendanceMonth(factory, 2027, 0), true);
});
