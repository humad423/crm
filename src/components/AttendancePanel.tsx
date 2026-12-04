'use client';

import React from 'react';
import { useSalary } from '../context/SalaryContext';
import { AttendanceDayResult, AttendanceWeekResult } from '../types/attendance';
import { fmtHours } from './AttendanceDayModal';
import { CalendarClock, AlertTriangle, CheckCircle2, Hourglass, MinusCircle, Moon, PlusCircle } from 'lucide-react';

interface Props {
  onSelectDate: (dateStr: string) => void;
}

const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(val);

function statusBadge(d: AttendanceDayResult) {
  if (d.future && !d.record) return { text: 'لسا', cls: 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500' };
  switch (d.status) {
    case 'absent':
      return { text: 'غياب', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' };
    case 'leave':
      return { text: 'إجازة', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' };
    case 'sick':
      return { text: 'مرضي', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' };
    case 'holiday':
      return { text: 'عطلة رسمية', cls: 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300' };
    case 'off':
      return { text: 'عطلة', cls: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400' };
    default:
      if (d.isHoliday) return { text: 'شغل بعطلة رسمية', cls: 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300' };
      if (d.assumed) return { text: 'عادي', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
      return { text: 'مسجّل', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300' };
  }
}

function WeekCard({ week, onSelectDate, hourly, daily, multiplier }: {
  week: AttendanceWeekResult;
  onSelectDate: (d: string) => void;
  hourly: number;
  daily: number;
  multiplier: number;
}) {
  const pct = Math.min(100, (week.totalHours / week.targetHours) * 100);
  const short = Math.max(0, week.targetHours - week.totalHours);

  let banner: React.ReactNode;
  if (week.pending) {
    banner = (
      <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
        <Hourglass className="w-3.5 h-3.5" /> قيد الحساب{short > 0.001 && ` · ناقص ${fmtHours(short)} لحد هلق`}
      </span>
    );
  } else if (week.sundayDeducted) {
    banner = (
      <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold">
        <MinusCircle className="w-3.5 h-3.5" /> ينخصم الأحد ({formatCurrency(daily)})
        {week.shortHours > 0 && ` + ${fmtHours(week.shortHours)} نقص (${formatCurrency(week.shortHours * hourly)})`}
      </span>
    );
  } else if (week.shortHours > 0) {
    banner = (
      <span className="flex items-center gap-1 text-amber-600 font-bold">
        <MinusCircle className="w-3.5 h-3.5" /> نقص {fmtHours(week.shortHours)} ({formatCurrency(week.shortHours * hourly)})
      </span>
    );
  } else {
    banner = (
      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
        <CheckCircle2 className="w-3.5 h-3.5" /> الأسبوع كامل
      </span>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl shadow-sm overflow-hidden">
      <div className="p-4 flex flex-col gap-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">أسبوع {week.label}</h3>
          <div className="text-xs">{banner}</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${week.totalHours + 0.001 >= week.targetHours ? 'bg-emerald-500' : week.pending ? 'bg-indigo-400' : 'bg-rose-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap" dir="ltr">
            {fmtHours(week.totalHours)} / {week.targetHours}س
          </span>
        </div>
        {(week.overtimeHours > 0 || week.holidayWorkedHours > 0) && (
          <div className="flex gap-3 text-xs text-emerald-600 dark:text-emerald-400 font-bold flex-wrap">
            {week.overtimeHours > 0 && (
              <span className="flex items-center gap-1">
                <PlusCircle className="w-3.5 h-3.5" /> إضافي {fmtHours(week.overtimeHours)} × {multiplier} = {formatCurrency(week.overtimeHours * hourly * multiplier)}
              </span>
            )}
            {week.holidayWorkedHours > 0 && (
              <span>شغل بعطلة رسمية {fmtHours(week.holidayWorkedHours)} = {formatCurrency(week.holidayWorkedHours * hourly)}</span>
            )}
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-slate-400 dark:text-slate-500 text-[11px]">
              <th className="text-right font-semibold px-3 py-2">اليوم</th>
              <th className="text-right font-semibold px-2 py-2">الحالة</th>
              <th className="font-semibold px-2 py-2">دخول</th>
              <th className="font-semibold px-2 py-2">خروج</th>
              <th className="font-semibold px-2 py-2">استراحة</th>
              <th className="font-semibold px-2 py-2">مسائي</th>
              <th className="font-semibold px-3 py-2">الصافي</th>
            </tr>
          </thead>
          <tbody>
            {week.days.map((d) => {
              const b = statusBadge(d);
              const [, mm, dd] = d.date.split('-');
              const worked = d.status === 'work';
              const counted = d.isHoliday ? d.holidayWorkedHours : d.creditedHours;
              return (
                <tr
                  key={d.date}
                  onClick={() => onSelectDate(d.date)}
                  className={`border-t border-slate-50 dark:border-slate-800/60 cursor-pointer hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20 ${
                    d.dayOfWeek === 0 ? 'bg-slate-50/60 dark:bg-slate-950/30' : ''
                  }`}
                >
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <span className="font-bold text-slate-700 dark:text-slate-200">{DAY_NAMES[d.dayOfWeek]}</span>
                    <span className="text-slate-400 mr-1">{Number(dd)}/{Number(mm)}</span>
                  </td>
                  <td className="px-2 py-2 text-right whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${b.cls}`}>{b.text}</span>
                    {d.isHoliday && d.holidayName && <span className="block text-[10px] text-purple-500 mt-0.5">{d.holidayName}</span>}
                  </td>
                  <td className="px-2 py-2 text-center font-mono" dir="ltr">
                    {worked ? d.clockIn ?? '—' : '—'}
                    {d.lateMinutes > 0 && <span className="block text-[10px] text-amber-600 font-sans">+{d.lateMinutes}د</span>}
                  </td>
                  <td className="px-2 py-2 text-center font-mono" dir="ltr">{worked ? d.clockOut ?? '—' : '—'}</td>
                  <td className="px-2 py-2 text-center text-slate-500" dir="ltr">{worked && d.mainHours > 0 ? `${d.breakMinutes}د` : '—'}</td>
                  <td className="px-2 py-2 text-center" dir="ltr">
                    {d.eveningGrossHours > 0 ? (
                      <span className="inline-flex items-center gap-0.5 text-indigo-600 dark:text-indigo-400 font-bold">
                        <Moon className="w-3 h-3" /> {fmtHours(d.eveningHours)}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100" dir="ltr">
                    {counted > 0 ? fmtHours(counted) : d.status === 'absent' ? <span className="text-rose-600">0</span> : '—'}
                    {d.overDailyLimit && <AlertTriangle className="inline w-3 h-3 text-rose-500 ml-1" />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AttendancePanel({ onSelectDate }: Props) {
  const { year, month, calculationResult, attendanceConfig, attendanceLoadError, settings } = useSalary();
  const att = calculationResult.attendance;
  if (!att) return null;

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-indigo-500/10 text-indigo-600 rounded-lg">
            <CalendarClock className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
            الدوام اليومي · شهر {month + 1} / {year}
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          اضغط على أي يوم لتسجّل الدخول والخروج أو المسائي أو الغياب. الأيام اللي ما سجّلتها بتنحسب دوام عادي حسب الجدول.
          الأسبوع من الاثنين للأحد، وبينحسب على الشهر اللي فيه يوم الأحد تبعه.
        </p>
        <p className="text-xs mt-2 font-bold text-slate-600 dark:text-slate-300">
          {attendanceConfig.sundayRule === 'factory'
            ? `نظام المعمل: إذا الأسبوع أقل من ${attendanceConfig.weeklyHours} ساعة، بينخصم الأحد (الراتب ÷ 30) والساعات الناقصة (الراتب ÷ 225).`
            : `حسب القانون: الساعات الناقصة بتنخصم بالساعة، والأحد بينخصم بس إذا في غياب يوم كامل بدون عذر.`}
        </p>
        {attendanceLoadError && (
          <p className="mt-3 text-xs font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 rounded-xl p-2.5">
            ما قدرت أحمّل جداول الدوام من قاعدة البيانات، فالتسجيلات ما رح تنحفظ لحد ما تنضاف الجداول. ({attendanceLoadError})
          </p>
        )}
      </div>

      {att.weeks.map((w) => (
        <WeekCard
          key={w.monday}
          week={w}
          onSelectDate={onSelectDate}
          hourly={att.hourlyWage}
          daily={att.dailyWage}
          multiplier={settings.multiplierWeekdaySat}
        />
      ))}
    </div>
  );
}
