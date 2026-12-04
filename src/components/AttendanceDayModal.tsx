'use client';

import React, { useMemo, useState } from 'react';
import { useSalary } from '../context/SalaryContext';
import { AttendanceStatus } from '../types/attendance';
import { computeDay, toDateStr } from '../utils/attendanceCalculator';
import { X, Clock, Check, RotateCcw, Moon, AlertTriangle } from 'lucide-react';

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

  // Template-only view of the day (ignoring any saved record) for defaults and labels.
  const plain = useMemo(
    () => computeDay(dateStr, attendanceConfig, undefined, holidays, '9999-12-31'),
    [dateStr, attendanceConfig, holidays]
  );
  const today = toDateStr(new Date());

  const [status, setStatus] = useState<AttendanceStatus>(existing?.status ?? 'work');
  const [clockIn, setClockIn] = useState(existing?.clockIn ?? plain.template.start);
  const [clockOut, setClockOut] = useState(existing?.clockOut ?? plain.template.end);
  const [breakOverride, setBreakOverride] = useState<string>(
    existing?.breakMinutes !== undefined ? String(existing.breakMinutes) : ''
  );
  const [eveningIn, setEveningIn] = useState(existing?.eveningIn ?? '');
  const [eveningOut, setEveningOut] = useState(existing?.eveningOut ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);

  const draft = {
    id: 'draft',
    date: dateStr,
    status,
    clockIn: status === 'work' ? clockIn || undefined : undefined,
    clockOut: status === 'work' ? clockOut || undefined : undefined,
    breakMinutes: status === 'work' && breakOverride !== '' ? Math.max(0, Number(breakOverride)) : undefined,
    eveningIn: status === 'work' ? eveningIn || undefined : undefined,
    eveningOut: status === 'work' ? eveningOut || undefined : undefined,
    note: note.trim() || undefined,
  };
  const preview = computeDay(dateStr, attendanceConfig, draft, holidays, today);

  const [y, m, d] = dateStr.split('-');
  const eveningHalf = (eveningIn && !eveningOut) || (!eveningIn && eveningOut);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (eveningHalf) return;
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
                {plain.isHoliday && <span className="text-purple-600 dark:text-purple-400 font-bold mr-1.5">({plain.holidayName})</span>}
                {!plain.scheduled && !plain.isHoliday && <span className="mr-1.5">· يوم غير إلزامي</span>}
                {plain.scheduled && <span className="mr-1.5">· الدوام {plain.template.start} – {plain.template.end} ({fmtHours(plain.scheduledHours)})</span>}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60">
            <X className="w-5 h-5" />
          </button>
        </div>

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

            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-500">
                الاستراحة بالدقائق <span className="font-normal text-slate-400">(فاضي = حسب الجدول: {preview.breakMinutes} د)</span>
              </span>
              <input
                type="number"
                min={0}
                max={600}
                dir="ltr"
                value={breakOverride}
                placeholder={String(breakOverride === '' ? preview.breakMinutes : '')}
                onChange={(e) => setBreakOverride(e.target.value)}
                className={inputCls}
              />
            </label>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                <Moon className="w-4 h-4 text-indigo-500" /> المسائي (اختياري)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input type="time" dir="ltr" value={eveningIn} onChange={(e) => setEveningIn(e.target.value)} className={inputCls} aria-label="بداية المسائي" />
                <input type="time" dir="ltr" value={eveningOut} onChange={(e) => setEveningOut(e.target.value)} className={inputCls} aria-label="نهاية المسائي" />
              </div>
              <p className="text-[10px] text-slate-400">
                إذا كان المسائي {fmtHours(attendanceConfig.eveningMealThresholdMinutes / 60)} أو أكتر بينخصم منه {attendanceConfig.eveningMealMinutes} د.
              </p>
              {eveningHalf && <p className="text-[11px] text-rose-600 font-bold">عبّي بداية ونهاية المسائي الاثنين، أو امسحهم.</p>}
            </div>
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
              <div className="flex justify-between"><span>الدوام الصافي</span><b dir="ltr">{fmtHours(preview.mainHours)}</b></div>
              {preview.eveningGrossHours > 0 && (
                <div className="flex justify-between">
                  <span>المسائي {preview.eveningMealMinutes > 0 && `(− ${preview.eveningMealMinutes} د أكل)`}</span>
                  <b dir="ltr">{fmtHours(preview.eveningHours)}</b>
                </div>
              )}
              <div className="flex justify-between text-indigo-700 dark:text-indigo-300">
                <span>{preview.isHoliday ? 'ساعات بالعطلة الرسمية (أجر إضافي)' : 'بينحسب من الأسبوع'}</span>
                <b dir="ltr">{fmtHours(preview.isHoliday ? preview.holidayWorkedHours : preview.creditedHours)}</b>
              </div>
              {preview.lateMinutes > 0 && <div className="text-amber-600">تأخير {preview.lateMinutes} د عن بداية الدوام</div>}
              {preview.earlyLeaveMinutes > 0 && <div className="text-amber-600">خروج بكير {preview.earlyLeaveMinutes} د</div>}
              {preview.overDailyLimit && (
                <div className="flex items-center gap-1 text-rose-600 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" /> أكتر من {attendanceConfig.dailyLimitHours} ساعة شغل باليوم (الحد القانوني)
                </div>
              )}
            </>
          ) : status === 'absent' ? (
            <div className="text-rose-600 font-bold">غياب: بينقص {fmtHours(plain.scheduledHours)} من الأسبوع</div>
          ) : (
            <div className="text-emerald-700 dark:text-emerald-400 font-bold">
              بتنحسب {fmtHours(plain.scheduledHours)} كأنك اشتغلت
            </div>
          )}
        </div>

        <div className="flex gap-2 mt-5">
          <button
            type="submit"
            disabled={saving || !!eveningHalf}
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
              <RotateCcw className="w-4 h-4" /> دوام عادي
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
