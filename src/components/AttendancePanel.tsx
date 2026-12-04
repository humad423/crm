'use client';

import React from 'react';
import { useSalary } from '../context/SalaryContext';
import { AttendanceDayResult, AttendanceWeekResult } from '../types/attendance';
import { fmtHours } from './AttendanceDayModal';
import { AlertTriangle } from 'lucide-react';

interface Props {
  onSelectDate: (dateStr: string) => void;
}

const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const num = (h: number) => (Math.round(h * 100) / 100).toString();

/** What the middle of a day row says: the times worked, or why there are none. */
function dayText(d: AttendanceDayResult): { text: string; times?: string; cls: string } {
  const muted = 'text-slate-400 dark:text-slate-500';
  if (d.status === 'before') return { text: 'قبل التسجيل', cls: muted };
  if (d.future && !d.record) return d.isHoliday ? { text: d.holidayName || 'عطلة رسمية', cls: 'text-purple-600 dark:text-purple-400' } : { text: '', cls: muted };
  switch (d.status) {
    case 'absent':
      return { text: 'غياب', cls: 'text-rose-600 dark:text-rose-400 font-bold' };
    case 'leave':
      return { text: 'إجازة مدفوعة', cls: 'text-emerald-600 dark:text-emerald-400 font-bold' };
    case 'sick':
      return { text: 'تقرير مرضي', cls: 'text-emerald-600 dark:text-emerald-400 font-bold' };
    case 'holiday':
      return { text: d.holidayName || 'عطلة رسمية', cls: 'text-purple-600 dark:text-purple-400' };
    case 'off':
      return { text: 'عطلة', cls: muted };
    default: {
      const times = `${d.clockIn ?? ''} – ${d.clockOut ?? ''}`;
      if (d.isHoliday) return { times, text: 'عطلة', cls: 'text-purple-600 dark:text-purple-400' };
      if (d.isHalfDay) return { times, text: 'نص يوم', cls: 'text-purple-600 dark:text-purple-400' };
      // Days nobody recorded follow the normal schedule; show them lighter than recorded ones.
      return { times, text: '', cls: d.assumed ? muted : 'text-slate-800 dark:text-slate-100 font-bold' };
    }
  }
}

function WeekCard({
  week,
  monthPrefix,
  multiplier,
  onSelectDate,
}: {
  week: AttendanceWeekResult;
  monthPrefix: string;
  multiplier: number;
  onSelectDate: (d: string) => void;
}) {
  const pct = Math.min(100, (week.weekHours / week.targetHours) * 100);
  const short = Math.max(0, week.targetHours - week.weekHours);
  const full = week.weekHours + 0.001 >= week.targetHours;
  const sundayNextMonth = !week.sunday.startsWith(monthPrefix);

  let status: { text: string; cls: string };
  if (week.pending && week.missingHours > 0)
    status = { text: `ناقص ${fmtHours(week.missingHours)}`, cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' };
  else if (week.pending) status = { text: short > 0.001 ? `باقي ${fmtHours(short)}` : 'كامل لهلق', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
  else if (week.sundayLost) status = { text: `راح الأحد · ناقص ${fmtHours(week.shortHours)}`, cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' };
  else if (week.sundayPaid) status = { text: 'الأحد مدفوع', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' };
  else status = { text: 'قبل التسجيل', cls: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400' };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl shadow-sm overflow-hidden">
      <div className="px-4 pt-3 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm" dir="ltr">{week.label}</h3>
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${status.cls}`}>{status.text}</span>
        </div>
        <div className="flex items-center gap-2 mt-2">
          <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${full ? 'bg-emerald-500' : week.pending ? 'bg-indigo-400' : 'bg-rose-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap" dir="ltr">
            {num(week.weekHours)} / {week.targetHours}
          </span>
        </div>
        {week.pending && week.missingHours > 0 && (
          <p className="flex items-start gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-2 py-1.5 mt-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
            <span>
              ناقصك {fmtHours(week.missingHours)} بهالأسبوع حتى لو كمّلت باقي الأيام عادي. عوّضهم قبل الأحد وإلا بيروح الأحد.
            </span>
          </p>
        )}
        {(week.overtimeHours > 0 || sundayNextMonth) && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
            {week.overtimeHours > 0 && (
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                إضافي: <span dir="ltr">{num(week.overtimeHours)} × {multiplier} = {num(week.overtimePayHours)}</span> ساعة
              </span>
            )}
            {week.overtimeHours > 0 && sundayNextMonth && ' · '}
            {sundayNextMonth && 'الأحد والإضافي بالشهر الجاي'}
          </p>
        )}
      </div>

      <ul>
        {week.days.map((d) => {
          const [, mm, dd] = d.date.split('-');
          const outside = !d.date.startsWith(monthPrefix);
          const isSunday = d.dayOfWeek === 0;
          const t = dayText(d);

          // Hours above the week's 45 are written × 1.5, as on the factory sheet.
          const dayHours = d.payHours + d.overtimeHours * (multiplier - 1);
          let hours: React.ReactNode = dayHours > 0 ? num(dayHours) : '';
          let hoursCls = d.overtimeHours > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100';
          if (isSunday && week.sundayPaid) {
            hours = `+${num(dayHours + week.sundayPayHours)}`;
            hoursCls = 'text-emerald-600 dark:text-emerald-400';
          } else if (isSunday && week.sundayLost) {
            hours = dayHours > 0 ? num(dayHours) : 'راح';
            hoursCls = 'text-rose-600 dark:text-rose-400';
          } else if (d.status === 'absent') {
            hours = '0';
            hoursCls = 'text-rose-600 dark:text-rose-400';
          }

          return (
            <li key={d.date}>
              <button
                type="button"
                onClick={() => onSelectDate(d.date)}
                className={`w-full grid grid-cols-[5.5rem_1fr_3.5rem] items-center gap-2 px-4 py-1.5 text-xs text-right border-t border-slate-50 dark:border-slate-800/60 first:border-t-0 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/20 ${
                  outside ? 'opacity-40' : ''
                }`}
              >
                <span className="whitespace-nowrap">
                  <span className="font-bold text-slate-700 dark:text-slate-200">{DAY_NAMES[d.dayOfWeek]}</span>
                  <span className="text-slate-400 mr-1 text-[11px]">{Number(dd)}/{Number(mm)}</span>
                </span>
                <span className={`truncate ${t.cls}`}>
                  {t.times && <bdi dir="ltr">{t.times}</bdi>}
                  {t.text && (t.times ? ` · ${t.text}` : t.text)}
                  {d.overtimeHours > 0 && (
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      {' · '}إضافي <bdi dir="ltr">{num(d.overtimeHours)} × {multiplier}</bdi>
                    </span>
                  )}
                  {d.record?.note && <span className="text-slate-400 font-normal"> · {d.record.note}</span>}
                </span>
                <span className={`text-left font-bold ${hoursCls}`} dir="ltr">
                  {hours}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function AttendancePanel({ onSelectDate }: Props) {
  const { calculationResult } = useSalary();
  const att = calculationResult.attendance;
  if (!att) return null;

  return (
    <div className="flex flex-col gap-3 w-full">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">الأسابيع</h2>
        <p className="text-[11px] text-slate-400">اضغط على أي يوم لتعدّله · اليوم اللي ما بتسجّله بينحسب دوام عادي</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
        {att.weeks.map((w) => (
          <WeekCard key={w.monday} week={w} monthPrefix={att.monthPrefix} multiplier={att.overtimeMultiplier} onSelectDate={onSelectDate} />
        ))}
      </div>
    </div>
  );
}
