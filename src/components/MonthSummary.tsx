'use client';

import React from 'react';
import { useSalary } from '../context/SalaryContext';
import { AlertTriangle } from 'lucide-react';
import { fmtHours } from './AttendanceDayModal';

const money = (v: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(v);
const num = (h: number) => (Math.round(h * 100) / 100).toString();

function Stat({ label, value, tone = 'slate' }: { label: string; value: React.ReactNode; tone?: 'slate' | 'emerald' | 'rose' }) {
  const color =
    tone === 'emerald'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'rose'
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-slate-800 dark:text-slate-100';
  return (
    <div className="rounded-xl bg-slate-50 dark:bg-slate-950/40 px-3 py-2.5">
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`text-base font-bold ${color}`}>{value}</p>
    </div>
  );
}

/** One card: what the month pays, how it is made up, and the overall balance. */
export default function MonthSummary() {
  const { calculationResult, cumulativeBalance, cumulativeTotalEarned, cumulativeTotalPaid, attendanceLoadError, attendanceConfig } = useSalary();
  const att = calculationResult.attendance;
  if (!att) return null;

  const holidays = att.holidayPayHours + att.leavePayHours;
  // The running week, if it is already short of the weekly hours.
  const missingWeek = att.weeks.find((w) => w.pending && w.missingHours > 0);
  const balanceLabel = cumulativeBalance > 0 ? 'مستحق لك' : cumulativeBalance < 0 ? 'مستحق عليك' : 'مسدّد';
  const balanceColor =
    cumulativeBalance > 0
      ? 'text-emerald-600 dark:text-emerald-400'
      : cumulativeBalance < 0
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-slate-700 dark:text-slate-300';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 sm:p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
            المستحق عن الشهر{calculationResult.isCurrentMonth ? ' (لحد مبارح)' : ''}
          </p>
          <p className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-50 mt-1" dir="ltr">
            {money(att.pay)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            <b dir="ltr">{num(att.payHours)}</b> ساعة × <span dir="ltr">{att.hourlyWage.toFixed(2)}</span>
          </p>
        </div>
        <div className="text-left">
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">الرصيد الكلي · {balanceLabel}</p>
          <p className={`text-2xl font-bold mt-1 ${balanceColor}`} dir="ltr">
            {money(Math.abs(cumulativeBalance))}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            رواتب <span dir="ltr">{money(cumulativeTotalEarned)}</span> − مقبوض <span dir="ltr">{money(cumulativeTotalPaid)}</span>
          </p>
        </div>
      </div>

      {/* The paid hours split the way the accountant writes them; the tiles add up to the total above. */}
      <div className={`grid grid-cols-2 gap-2 mt-4 ${holidays > 0 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
        <Stat label="ساعات عادية" value={<span dir="ltr">{num(att.regularHours)}</span>} />
        <Stat
          label={`إضافي (× ${att.overtimeMultiplier})`}
          tone="emerald"
          value={
            <span dir="ltr">
              {num(att.overtimeHours)} × {att.overtimeMultiplier} = {num(att.overtimePayHours)}
            </span>
          }
        />
        <Stat
          label={`الأحد (${att.sundaysPaid} × ${attendanceConfig.paidDayHours})`}
          tone={att.sundaysLost > 0 ? 'rose' : 'emerald'}
          value={
            <>
              <span dir="ltr">{num(att.sundayPayHours)}</span>
              {att.sundaysLost > 0 && <span className="text-xs"> · {att.sundaysLost} راح</span>}
            </>
          }
        />
        {holidays > 0 && <Stat label="عطل وإجازات" tone="emerald" value={<span dir="ltr">{num(holidays)}</span>} />}
      </div>

      {missingWeek && (
        <p className="mt-3 flex items-start gap-2 text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 rounded-xl p-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            هالأسبوع (<bdi dir="ltr">{missingWeek.label}</bdi>) ناقصك {fmtHours(missingWeek.missingHours)}، حتى لو كمّلت باقي الأيام عادي.
            حاول تعوّضهم قبل الأحد، وإلا ما بينحسب الأحد.
          </span>
        </p>
      )}

      {attendanceLoadError && (
        <p className="mt-3 text-xs font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/30 rounded-xl p-2.5">
          ما قدرت أحمّل الدوام من قاعدة البيانات، فالتسجيلات ما رح تنحفظ. ({attendanceLoadError})
        </p>
      )}
    </div>
  );
}
