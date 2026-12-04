'use client';

import React from 'react';
import { useSalary } from '../context/SalaryContext';
import { AttendanceDayResult, AttendanceWeekResult } from '../types/attendance';
import { fmtHours } from './AttendanceDayModal';
import { CalendarClock, AlertTriangle, CheckCircle2, Hourglass, MinusCircle, PlusCircle, Moon } from 'lucide-react';

interface Props {
  onSelectDate: (dateStr: string) => void;
}

const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(val);

const num = (h: number) => (Math.round(h * 1000) / 1000).toString();

function statusBadge(d: AttendanceDayResult) {
  if (d.status === 'before') return { text: 'قبل التسجيل', cls: 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500' };
  if (d.future && !d.record) {
    if (d.isHoliday) return { text: 'عطلة رسمية', cls: 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300' };
    return { text: 'لسا', cls: 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500' };
  }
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
      if (d.isHalfDay) return { text: 'نص يوم', cls: 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300' };
      if (d.assumed) return { text: 'عادي', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
      return { text: 'مسجّل', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300' };
  }
}

function WeekCard({ week, monthPrefix, onSelectDate, hourly, multiplier }: {
  week: AttendanceWeekResult;
  monthPrefix: string;
  onSelectDate: (d: string) => void;
  hourly: number;
  multiplier: number;
}) {
  const pct = Math.min(100, (week.weekHours / week.targetHours) * 100);
  const short = Math.max(0, week.targetHours - week.weekHours);
  const ownWeek = week.sunday.startsWith(monthPrefix);

  let banner: React.ReactNode;
  if (week.pending) {
    banner = (
      <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
        <Hourglass className="w-3.5 h-3.5" /> قيد الحساب{short > 0.001 && ` · باقي ${fmtHours(short)} لتوصل ${week.targetHours}`}
      </span>
    );
  } else if (week.sundayLost) {
    banner = (
      <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold">
        <MinusCircle className="w-3.5 h-3.5" /> ناقص {fmtHours(week.shortHours)}، راح الأحد ({formatCurrency(7.5 * hourly)})
      </span>
    );
  } else if (week.sundayPaid) {
    banner = (
      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
        <CheckCircle2 className="w-3.5 h-3.5" /> الأسبوع كامل، الأحد مدفوع
      </span>
    );
  } else {
    banner = <span className="text-slate-400">قبل بداية التسجيل</span>;
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl shadow-sm overflow-hidden">
      <div className="p-4 flex flex-col gap-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">
            أسبوع {week.label}
            {!ownWeek && <span className="text-[10px] font-normal text-slate-400 mr-2">(الأحد والإضافي بينحسبوا بالشهر الجاي)</span>}
          </h3>
          <div className="text-xs">{banner}</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${week.weekHours + 0.001 >= week.targetHours ? 'bg-emerald-500' : week.pending ? 'bg-indigo-400' : 'bg-rose-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap" dir="ltr">
            {fmtHours(week.weekHours)} / {week.targetHours}س
          </span>
        </div>
        {week.overtimeHours > 0 && (
          <div className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-bold">
            <PlusCircle className="w-3.5 h-3.5" /> إضافي {fmtHours(week.overtimeHours)} × {multiplier}: زيادة {num(week.premiumHours)} ساعة ({formatCurrency(week.premiumHours * hourly)})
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
              <th className="font-semibold px-3 py-2">الساعات</th>
            </tr>
          </thead>
          <tbody>
            {week.days.map((d) => {
              const b = statusBadge(d);
              const [, mm, dd] = d.date.split('-');
              const worked = d.status === 'work';
              const outside = !d.date.startsWith(monthPrefix);
              const isSunday = d.dayOfWeek === 0;
              let hours: React.ReactNode = d.payHours > 0 ? num(d.payHours) : d.status === 'absent' ? <span className="text-rose-600">0</span> : '—';
              if (isSunday && week.sundayPaid) {
                hours = <span className="text-emerald-600">{num(d.payHours + week.sundayPayHours)}</span>;
              } else if (isSunday && week.sundayLost) {
                hours = <span className="text-rose-500">{d.payHours > 0 ? num(d.payHours) : '0'} <span className="text-[10px]">(راح الأحد)</span></span>;
              }
              return (
                <tr
                  key={d.date}
                  onClick={() => onSelectDate(d.date)}
                  className={`border-t border-slate-50 dark:border-slate-800/60 cursor-pointer hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20 ${
                    outside ? 'opacity-40' : ''
                  } ${isSunday || d.dayOfWeek === 6 ? 'bg-slate-50/60 dark:bg-slate-950/30' : ''}`}
                >
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <span className="font-bold text-slate-700 dark:text-slate-200">{DAY_NAMES[d.dayOfWeek]}</span>
                    <span className="text-slate-400 mr-1">{Number(dd)}/{Number(mm)}</span>
                  </td>
                  <td className="px-2 py-2 text-right whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${b.cls}`}>{b.text}</span>
                    {d.holidayName && <span className="block text-[10px] text-purple-500 mt-0.5">{d.holidayName}</span>}
                    {d.record?.note && <span className="block text-[10px] text-slate-400 mt-0.5 max-w-[140px] truncate">{d.record.note}</span>}
                  </td>
                  <td className="px-2 py-2 text-center font-mono" dir="ltr">
                    {worked ? d.clockIn ?? '—' : '—'}
                    {d.lateMinutes > 0 && <span className="block text-[10px] text-amber-600 font-sans">+{d.lateMinutes}د</span>}
                  </td>
                  <td className="px-2 py-2 text-center font-mono" dir="ltr">
                    {worked ? d.clockOut ?? '—' : '—'}
                    {d.eveningHours > 0 && (
                      <span className="flex items-center justify-center gap-0.5 text-[10px] text-indigo-600 dark:text-indigo-400 font-sans">
                        <Moon className="w-2.5 h-2.5" /> {fmtHours(d.eveningHours)}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2 text-center text-slate-500" dir="ltr">
                    {worked && d.breakMinutes + d.eveningMealMinutes > 0 ? `${d.breakMinutes + d.eveningMealMinutes}د` : '—'}
                  </td>
                  <td className="px-3 py-2 text-center font-bold text-slate-800 dark:text-slate-100" dir="ltr">
                    {hours}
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
        <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/10 text-indigo-600 rounded-lg">
              <CalendarClock className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              الدوام · شهر {month + 1} / {year}
            </h2>
          </div>
          <div className="text-left" dir="ltr">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">{num(att.payHours)}</span>
            <span className="text-xs text-slate-500"> h × {att.hourlyWage.toFixed(2)} = </span>
            <span className="font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(att.pay)}</span>
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          اضغط على أي يوم لتسجّل التأخير أو المسائي أو الغياب. الأيام اللي ما سجّلتها بتنحسب دوام كامل، والعطل الرسمية بتنزل لحالها.
          الحساب متل كشف المعمل: مجموع الساعات × (الراتب ÷ 225).
        </p>
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/40 p-2"><span className="text-slate-400 block">ساعات الشغل</span><b>{num(att.workedHours)}</b></div>
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/20 p-2"><span className="text-slate-400 block">أحد مدفوع</span><b>{att.sundaysPaid} × 7.5 = {num(att.sundayPayHours)}</b></div>
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/20 p-2"><span className="text-slate-400 block">زيادة الإضافي + العطل</span><b>{num(att.premiumHours)} + {num(att.holidayPayHours + att.leavePayHours)}</b></div>
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/20 p-2"><span className="text-slate-400 block">أحد راح</span><b>{att.sundaysLost}</b></div>
        </div>
        <p className="text-xs mt-3 font-bold text-slate-600 dark:text-slate-300">
          {attendanceConfig.sundayRule === 'factory'
            ? `نظام المعمل: الأحد (7.5 ساعة) بينحسب بس إذا الأسبوع وصل ${attendanceConfig.weeklyHours} ساعة. فوق ${attendanceConfig.weeklyHours} إضافي × ${settings.multiplierWeekdaySat}.`
            : `حسب القانون: الأحد بينحسب إلا إذا في غياب يوم كامل بدون عذر. فوق ${attendanceConfig.weeklyHours} إضافي × ${settings.multiplierWeekdaySat}.`}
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
          monthPrefix={att.monthPrefix}
          onSelectDate={onSelectDate}
          hourly={att.hourlyWage}
          multiplier={settings.multiplierWeekdaySat}
        />
      ))}
    </div>
  );
}
