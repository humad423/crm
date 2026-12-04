'use client';

import React, { useMemo, useState } from 'react';
import { useSalary } from '../context/SalaryContext';
import { AttendanceRecord, AttendanceStatus } from '../types/attendance';
import { buildHolidayMap, computeDay, toDateStr } from '../utils/attendanceCalculator';
import { X, Clock, Check, RotateCcw, AlertTriangle } from 'lucide-react';

interface Props {
  dateStr: string | null;
  onClose: () => void;
}

const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const STATUS_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: 'work', label: 'دوام' },
  { value: 'absent', label: 'غياب' },
  { value: 'leave', label: 'إجازة مدفوعة' },
  { value: 'sick', label: 'تقرير مرضي' },
];

const inputCls =
  'w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-semibold';

export const fmtHours = (h: number) => {
  const sign = h < 0 ? '-' : '';
  const total = Math.round(Math.abs(h) * 60);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return mm === 0 ? `${sign}${hh}س` : `${sign}${hh}س ${mm}د`;
};

export default function AttendanceDayModal({ dateStr, onClose }: Props) {
  if (!dateStr) return null;
  // Keyed by date so the form starts fresh for every day that is opened.
  return <DayForm key={dateStr} dateStr={dateStr} onClose={onClose} />;
}

function DayForm({ dateStr, onClose }: { dateStr: string; onClose: () => void }) {
  const { attendanceConfig, attendanceRecords, holidays, saveAttendanceRecord, deleteAttendanceRecord } = useSalary();
  const existing = attendanceRecords.find((r) => r.date === dateStr);
  const holidayMap = useMemo(() => buildHolidayMap(holidays), [holidays]);

  // Template-only view of the day (ignoring any saved record) for defaults and labels.
  const plain = useMemo(
    () => computeDay(dateStr, attendanceConfig, undefined, holidayMap, '9999-12-31'),
    [dateStr, attendanceConfig, holidayMap]
  );
  const today = toDateStr(new Date());

  const [status, setStatus] = useState<AttendanceStatus>(existing?.status ?? 'work');
  const [clockIn, setClockIn] = useState(existing?.clockIn ?? plain.template.start);
  const [clockOut, setClockOut] = useState(existing?.clockOut ?? plain.template.end);
  const [breakOverride, setBreakOverride] = useState<string>(
    existing?.breakMinutes !== undefined ? String(existing.breakMinutes) : ''
  );
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);

  const draft: AttendanceRecord = {
    id: 'draft',
    date: dateStr,
    status,
    clockIn: status === 'work' ? clockIn || undefined : undefined,
    clockOut: status === 'work' ? clockOut || undefined : undefined,
    breakMinutes: status === 'work' && breakOverride !== '' ? Math.max(0, Number(breakOverride)) : undefined,
    note: note.trim() || undefined,
  };
  const preview = computeDay(dateStr, attendanceConfig, draft, holidayMap, today);

  const [y, m, d] = dateStr.split('-');
  const beforeStart = dateStr < attendanceConfig.startDate;
  const overnight = status === 'work' && clockIn && clockOut && clockOut <= clockIn;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { id: _ignored, ...record } = draft;
    void _ignored;
    const ok = await saveAttendanceRecord(record);
    setSaving(false);
    if (ok) onClose();
  };

  const handleReset = async () => {
    setSaving(true);
    const ok = await deleteAttendanceRecord(dateStr);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSave}
        className="relative bg-white dark:bg-slate-900 w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl border border-slate-100 dark:border-slate-800/80 shadow-2xl p-6 animate-scale-up"
      >
        <div className="absolute top-0 inset-x-0 h-1.5 bg-indigo-600" />

        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/10 text-indigo-600 rounded-lg">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">دوام يوم {DAY_NAMES[plain.dayOfWeek]}</h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                {d}/{m}/{y}
                {plain.holidayName && (
                  <span className="text-purple-600 dark:text-purple-400 font-bold mr-1.5">
                    ({plain.holidayName}{plain.isHalfDay ? ` · الدوام لـ${attendanceConfig.halfDayEnd}` : ''})
                  </span>
                )}
                {!plain.scheduled && !plain.isHoliday && <span className="mr-1.5">· يوم غير إلزامي</span>}
                {plain.scheduled && !plain.isHoliday && (
                  <span className="mr-1.5">· الدوام {plain.template.start} – {plain.template.end}</span>
                )}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60">
            <X className="w-5 h-5" />
          </button>
        </div>

        {beforeStart && (
          <p className="mb-4 text-xs font-bold text-amber-700 bg-amber-50 dark:bg-amber-950/30 rounded-xl p-2.5">
            هاليوم قبل بداية التسجيل ({attendanceConfig.startDate}). إذا سجّلته، ساعاته بتنحسب بأسبوعه (لحتى يتقرر الأحد)، بس أجره تابع للشهر القديم وما بيدخل بالرصيد.
          </p>
        )}

        {/* Status */}
        <div className="grid grid-cols-4 gap-1.5 mb-5">
          {STATUS_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setStatus(o.value)}
              className={`px-2 py-2 rounded-xl text-xs font-bold border transition-all ${
                status === o.value
                  ? o.value === 'absent'
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-indigo-600 border-indigo-600 text-white'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>

        {status === 'work' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-slate-500">الدخول</span>
                <input type="time" dir="ltr" value={clockIn} onChange={(e) => setClockIn(e.target.value)} className={inputCls} />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-slate-500">الخروج</span>
                <input type="time" dir="ltr" value={clockOut} onChange={(e) => setClockOut(e.target.value)} className={inputCls} />
              </label>
            </div>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              المسائي بيدخل بنفس الخروج: إذا طلعت 21:30 اكتب 21:30. اللي بعد {plain.template.end} بينحسب مسائي، وإذا كان{' '}
              {fmtHours(attendanceConfig.eveningMealThresholdMinutes / 60)} أو أكتر بينخصم منه {attendanceConfig.eveningMealMinutes} د أكل.
              {overnight && <b className="text-indigo-600"> الخروج قبل الدخول: يعني لتاني يوم الصبح.</b>}
            </p>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-500">
                الاستراحة بالدقائق <span className="font-normal text-slate-400">(فاضي = حسب الجدول)</span>
              </span>
              <input
                type="number"
                min={0}
                max={600}
                dir="ltr"
                value={breakOverride}
                placeholder={`${preview.breakMinutes}`}
                onChange={(e) => setBreakOverride(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
        )}

        <label className="block space-y-1 mt-4">
          <span className="text-[11px] font-bold text-slate-500">ملاحظة</span>
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className={inputCls} />
        </label>

        {/* Live result */}
        <div className="mt-5 p-3 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 text-xs space-y-1.5">
          {status === 'work' ? (
            <>
              <div className="flex justify-between"><span>الاستراحات المخصومة</span><b dir="ltr">{preview.breakMinutes}د</b></div>
              {preview.eveningHours > 0 && (
                <div className="flex justify-between">
                  <span>منها مسائي {preview.eveningMealMinutes > 0 && `(بعد خصم ${preview.eveningMealMinutes} د أكل)`}</span>
                  <b dir="ltr">{fmtHours(preview.eveningHours)}</b>
                </div>
              )}
              <div className="flex justify-between text-indigo-700 dark:text-indigo-300 text-sm">
                <span>ساعات اليوم</span>
                <b dir="ltr">{fmtHours(preview.workedHours)}</b>
              </div>
              {preview.isHoliday && preview.scheduled && (
                <div className="text-purple-600">عطلة رسمية: بتاخد {fmtHours(attendanceConfig.paidDayHours)} أجر العطلة + ساعات الشغل</div>
              )}
              {preview.lateMinutes > 0 && <div className="text-amber-600">تأخير {preview.lateMinutes} د عن بداية الدوام</div>}
              {preview.earlyLeaveMinutes > 0 && <div className="text-amber-600">خروج بكير {preview.earlyLeaveMinutes} د</div>}
              {preview.overDailyLimit && (
                <div className="flex items-center gap-1 text-rose-600 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" /> أكتر من {attendanceConfig.dailyLimitHours} ساعة شغل باليوم (الحد القانوني)
                </div>
              )}
            </>
          ) : status === 'absent' ? (
            <div className="text-rose-600 font-bold">غياب: 0 ساعة، وبينقص {fmtHours(plain.scheduledHours)} من الأسبوع</div>
          ) : status === 'leave' ? (
            <div className="text-emerald-700 dark:text-emerald-400 font-bold">
              إجازة مدفوعة: {fmtHours(attendanceConfig.paidDayHours)} أجر، وبتنحسب {fmtHours(plain.scheduledHours)} من الأسبوع
            </div>
          ) : (
            <div className="text-emerald-700 dark:text-emerald-400 font-bold">
              تقرير مرضي: بلا أجر من المعمل، بس بتنحسب {fmtHours(plain.scheduledHours)} من الأسبوع فما بيضيع الأحد
            </div>
          )}
        </div>

        <div className="flex gap-2 mt-5">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl font-bold"
          >
            <Check className="w-4 h-4" /> حفظ
          </button>
          {existing && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              title="يمسح التسجيل ويرجع اليوم للدوام العادي حسب الجدول"
              className="flex items-center gap-1.5 px-3 py-3 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800/50"
            >
              <RotateCcw className="w-4 h-4" /> {plain.scheduled ? 'دوام عادي' : 'مسح'}
            </button>
          )}
          <button type="button" onClick={onClose} className="px-4 py-3 border border-slate-200 dark:border-slate-800 text-slate-500 rounded-xl font-bold">
            إلغاء
          </button>
        </div>
      </form>
    </div>
  );
}
