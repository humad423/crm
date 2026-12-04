// Run with: npm test   (Node's built-in test runner with type stripping)
// The September and October 2026 cases replay the factory's own timesheets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ATTENDANCE_CONFIG,
  DEFAULT_WORK_TEMPLATE,
  buildHolidayMap,
  calculateAttendanceMonth,
  computeDay,
  computeWeek,
  templateNetHours,
  weekMondaysForMonth,
} from '../src/utils/attendanceCalculator.ts';
import type { AttendanceConfig, AttendanceRecord } from '../src/types/attendance.ts';
import type { Holiday } from '../src/types/salary.ts';

const cfg: AttendanceConfig = DEFAULT_ATTENDANCE_CONFIG;
const legal: AttendanceConfig = { ...DEFAULT_ATTENDANCE_CONFIG, sundayRule: 'legal' };
const HOLIDAYS_2026: Holiday[] = [
  { date: '2026-08-30', name: 'Victory Day', localName: 'Zafer Bayramı' },
  { date: '2026-10-29', name: 'Republic Day', localName: 'Cumhuriyet Bayramı' },
  { date: '2027-03-10', name: 'Eid al-Fitr First Day', localName: 'Ramazan Bayramı 1. Gün' },
];
const holidayMap = buildHolidayMap(HOLIDAYS_2026);
const LATER = '2027-01-15';

const work = (date: string, clockIn: string, clockOut: string): AttendanceRecord => ({ id: date, date, status: 'work', clockIn, clockOut });
const day = (r: AttendanceRecord) => computeDay(r.date, cfg, r, holidayMap, LATER);

// Factory timesheet, September 2026 (weekends not worked unless listed)
const SEPTEMBER: AttendanceRecord[] = [
  work('2026-09-01', '07:30', '18:00'), work('2026-09-02', '08:00', '18:30'), work('2026-09-03', '07:30', '18:00'),
  work('2026-09-04', '07:30', '21:30'), work('2026-09-07', '07:30', '18:00'), work('2026-09-08', '10:00', '18:00'),
  work('2026-09-09', '08:00', '18:00'), work('2026-09-10', '07:30', '18:00'), work('2026-09-11', '07:30', '18:00'),
  work('2026-09-14', '10:00', '18:00'), work('2026-09-15', '07:30', '18:00'), work('2026-09-16', '07:30', '18:00'),
  work('2026-09-17', '08:00', '18:00'), work('2026-09-18', '14:00', '00:00'), work('2026-09-19', '08:30', '21:00'),
  work('2026-09-21', '07:30', '18:00'), work('2026-09-22', '09:30', '04:00'), work('2026-09-23', '07:30', '18:00'),
  work('2026-09-24', '07:30', '18:00'), work('2026-09-25', '07:30', '18:00'), work('2026-09-26', '12:00', '19:00'),
  work('2026-09-28', '11:00', '19:00'), work('2026-09-29', '09:30', '18:00'), work('2026-09-30', '07:30', '19:00'),
];

// Factory timesheet, October 2026 (Oct 1 not visible on the photo: a normal day)
const OCTOBER: AttendanceRecord[] = [
  work('2026-10-02', '08:00', '18:00'), work('2026-10-05', '08:30', '18:00'), work('2026-10-06', '12:00', '18:30'),
  work('2026-10-07', '08:00', '18:00'), work('2026-10-08', '08:00', '18:00'), work('2026-10-09', '08:00', '18:00'),
  work('2026-10-12', '07:30', '18:00'), work('2026-10-13', '08:00', '18:00'), work('2026-10-14', '08:00', '18:00'),
  work('2026-10-15', '10:30', '18:00'), work('2026-10-16', '08:30', '18:00'), work('2026-10-17', '10:00', '17:00'),
  work('2026-10-19', '10:30', '18:00'), work('2026-10-20', '07:30', '18:00'), work('2026-10-21', '10:00', '18:00'),
  work('2026-10-22', '07:30', '18:00'), work('2026-10-23', '08:30', '18:00'), work('2026-10-26', '09:00', '18:00'),
  work('2026-10-27', '08:00', '18:00'), work('2026-10-28', '07:30', '12:30'), work('2026-10-30', '07:30', '18:00'),
];

test('template: weekday 07:30–18:00 is 9 net hours, Saturday until 17:00 is 8', () => {
  assert.equal(templateNetHours(DEFAULT_WORK_TEMPLATE.days[1]), 9);
  assert.equal(templateNetHours(DEFAULT_WORK_TEMPLATE.days[6]), 8);
});

test('daily hours match the factory sheet', () => {
  const expected: [AttendanceRecord, number][] = [
    [work('2026-09-02', '08:00', '18:30'), 9],
    [work('2026-09-04', '07:30', '21:30'), 12], // evening 3.5 h − 30 min meal
    [work('2026-09-08', '10:00', '18:00'), 6.5],
    [work('2026-09-18', '14:00', '00:00'), 9], // until midnight
    [work('2026-09-19', '08:30', '21:00'), 10.5], // Saturday with evening
    [work('2026-09-22', '09:30', '04:00'), 16], // until 4 in the morning
    [work('2026-09-28', '11:00', '19:00'), 6.75],
    [work('2026-09-29', '09:30', '18:00'), 7],
    [work('2026-09-30', '07:30', '19:00'), 10], // 1 h evening, no meal deduction
    [work('2026-10-05', '08:30', '18:00'), 8],
    [work('2026-10-26', '09:00', '18:00'), 7.5],
    [work('2026-10-28', '07:30', '12:30'), 5], // holiday eve, no breaks
  ];
  for (const [r, hours] of expected) assert.equal(day(r).workedHours, hours, r.date);
});

test('September: paid hours replay the factory sheet (239.75 there, see 26.09)', () => {
  const m = calculateAttendanceMonth(2026, 8, cfg, SEPTEMBER, HOLIDAYS_2026, 70000, 1.5, LATER);
  // Sundays 6 and 13 lost (39 h and 42 h), 20 and 27 paid.
  assert.equal(m.sundaysPaid, 2);
  assert.equal(m.sundaysLost, 2);
  // Saturday 19.09 on the sheet: 14.25 = 10.5 worked + (52.5 − 45) × 0.5
  const w3 = m.weeks.find((w) => w.monday === '2026-09-14')!;
  assert.equal(w3.weekHours, 52.5);
  assert.equal(w3.premiumHours, 3.75);
  // The accountant's way: Saturday first covers the 3 missing hours, the other 7.5 are written × 1.5.
  const sat = w3.days.find((d) => d.date === '2026-09-19')!;
  assert.equal(sat.overtimeHours, 7.5);
  assert.equal(w3.overtimeHours, 7.5);
  assert.equal(w3.overtimePayHours, 11.25);
  assert.equal(w3.days.reduce((s, d) => s + d.overtimeHours, 0), w3.overtimeHours);
  // The parts of the month add up to the paid hours.
  assert.equal(m.regularHours + m.sundayPayHours + m.overtimePayHours + m.holidayPayHours + m.leavePayHours, m.payHours);
  // The only difference from the sheet: Saturday 26.09 (12:00–19:00) is 5.25 h here, the sheet implies 5.5.
  assert.equal(m.payHours, 239.375);
  assert.equal(Math.round(m.pay), Math.round(239.375 * 70000 / 225));
});

test('October: holiday paid 7.5 h, eve worked 5 h; Sunday 18 earned by Saturday', () => {
  const m = calculateAttendanceMonth(2026, 9, cfg, OCTOBER, HOLIDAYS_2026, 70000, 1.5, LATER);
  const hol = m.weeks.flatMap((w) => w.days).find((d) => d.date === '2026-10-29')!;
  assert.equal(hol.status, 'holiday');
  assert.equal(hol.payHours, 7.5);
  const w = m.weeks.find((x) => x.monday === '2026-10-12')!;
  assert.equal(w.sundayPaid, true);
  assert.equal(m.sundaysPaid, 1);
  // Sheet: 188.25. The factory deducted only 1 h of breaks for late arrivals in October (2.125 h difference).
  assert.equal(m.payHours, 186.125);
});

test('a short week loses its Sunday under the factory rule, keeps it under the legal rule', () => {
  const r = new Map([['2026-12-08', work('2026-12-08', '09:30', '18:00')]]);
  const f = computeWeek('2026-12-07', cfg, r, holidayMap, LATER);
  assert.equal(f.weekHours, 43);
  assert.equal(f.shortHours, 2);
  assert.equal(f.sundayPaid, false);
  assert.equal(f.sundayLost, true);
  const l = computeWeek('2026-12-07', legal, r, holidayMap, LATER);
  assert.equal(l.sundayPaid, true);
});

test('no records at all: a full week of 45 h with its Sunday paid', () => {
  const w = computeWeek('2026-12-07', cfg, new Map(), holidayMap, LATER);
  assert.equal(w.weekHours, 45);
  assert.equal(w.sundayPaid, true);
  assert.ok(w.days.slice(0, 5).every((d) => d.assumed));
});

test('absence, leave and sick leave', () => {
  const abs = computeWeek('2026-12-07', cfg, new Map([['2026-12-09', { id: 'a', date: '2026-12-09', status: 'absent' as const }]]), holidayMap, LATER);
  assert.equal(abs.weekHours, 36);
  assert.equal(abs.sundayPaid, false);
  const leave = computeWeek('2026-12-07', cfg, new Map([['2026-12-09', { id: 'l', date: '2026-12-09', status: 'leave' as const }]]), holidayMap, LATER);
  assert.equal(leave.weekHours, 45);
  assert.equal(leave.sundayPaid, true);
  assert.equal(leave.days[2].payHours, 7.5);
});

test('overnight shift and the 11-hour warning', () => {
  const d = day(work('2026-11-11', '07:30', '07:00'));
  assert.equal(d.workedHours, 21);
  assert.equal(d.overDailyLimit, true);
});

test('holiday eves are found automatically', () => {
  assert.equal(holidayMap.get('2026-10-28')?.halfDay, true);
  assert.equal(holidayMap.get('2027-03-09')?.halfDay, true);
  assert.equal(holidayMap.get('2026-10-29')?.halfDay, false);
});

test('days before the first recorded day count nothing', () => {
  const w = computeWeek('2026-08-31', cfg, new Map(), holidayMap, LATER);
  assert.equal(w.days[0].status, 'before');
  assert.equal(w.days[0].payHours, 0);
});

test('a recorded day before the start counts toward its week', () => {
  const rec = { id: 'x', date: '2026-08-31', status: 'work' as const, clockIn: '07:30', clockOut: '18:00' };
  const w = computeWeek('2026-08-31', cfg, new Map([[rec.date, rec]]), holidayMap, LATER);
  assert.equal(w.days[0].status, 'work');
  assert.equal(w.days[0].workedHours, 9);
  assert.equal(w.days[1].assumed, true);
  assert.equal(w.weekHours, 45);
  assert.equal(w.sundayPaid, true);
});

test('a week that has not ended is pending', () => {
  const w = computeWeek('2026-11-30', cfg, new Map(), holidayMap, '2026-12-04');
  assert.equal(w.pending, true);
  assert.equal(w.sundayPaid, false);
  assert.equal(w.sundayLost, false);
  assert.ok(w.days[4].future);
});

test('weeks of a month include the partial first and last weeks', () => {
  assert.deepEqual(weekMondaysForMonth(2026, 8), ['2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28']);
});

test('breaks typed by hand replace the automatic evening meal', () => {
  // Saturday 12:00–19:00: 2 h after 17:00 would normally lose 30 min for the meal (5.25 h).
  assert.equal(day({ id: 'z', date: '2026-09-26', status: 'work', clockIn: '12:00', clockOut: '19:00' }).workedHours, 5.25);
  const short = day({ id: 'a', date: '2026-09-26', status: 'work', clockIn: '12:00', clockOut: '19:00', breakMinutes: 45 });
  const manual = day({ id: 'b', date: '2026-09-26', status: 'work', clockIn: '12:00', clockOut: '19:00', breakMinutes: 75 });
  assert.equal(manual.eveningMealMinutes, 0);
  assert.equal(manual.workedHours, 5.75); // 7 h − 75 min, nothing more
  assert.equal(short.workedHours, 6.25); // only the typed 45 min
  const none = day({ id: 'c', date: '2026-09-26', status: 'work', clockIn: '12:00', clockOut: '19:00', breakMinutes: 0 });
  assert.equal(none.workedHours, 7);
});

test('an unfinished week warns about hours already missing', () => {
  const recs = new Map<string, AttendanceRecord>([
    ['2026-12-01', { id: 't', date: '2026-12-01', status: 'work', clockIn: '07:30', clockOut: '16:00' }], // left early
    ['2026-12-02', { id: 'w', date: '2026-12-02', status: 'work', clockIn: '09:30', clockOut: '18:00' }], // came late
  ]);
  const tue = day(recs.get('2026-12-01')!).workedHours;
  const wed = day(recs.get('2026-12-02')!).workedHours;
  // Thursday 3 December: Monday assumed 9 h, Thursday and Friday still to come at 9 h each.
  const w = computeWeek('2026-11-30', cfg, recs, holidayMap, '2026-12-03');
  assert.equal(w.pending, true);
  assert.equal(w.projectedHours, 9 + tue + wed + 9 + 9);
  assert.equal(w.missingHours, 18 - tue - wed);
  assert.ok(w.missingHours > 0);
  // Working the Saturday makes it up.
  recs.set('2026-12-05', { id: 's', date: '2026-12-05', status: 'work', clockIn: '08:00', clockOut: '18:00' });
  assert.equal(computeWeek('2026-11-30', cfg, recs, holidayMap, '2026-12-03').missingHours, 0);
  // A finished week has nothing left to make up.
  assert.equal(computeWeek('2026-11-30', cfg, recs, holidayMap, '2026-12-10').missingHours, 0);
});
