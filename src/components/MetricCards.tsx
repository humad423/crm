import React from 'react';
import { useSalary } from '../context/SalaryContext';
import { ArrowDownCircle, ArrowUpCircle, Coins, Clock, Calendar } from 'lucide-react';

export default function MetricCards() {
  const { calculationResult, cumulativeBalance, cumulativeTotalEarned, cumulativeTotalPaid } = useSalary();
  
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'TRY',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const formatCurrency2 = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 }).format(val);

  const isCustomSalary = calculationResult.customMonthSalary !== undefined;
  const remaining = cumulativeBalance;
  
  let remainingTitle = 'الرصيد المتبقي (مستوفى)';
  let remainingColorClass = 'from-slate-500/10 to-slate-650/10 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800/80';
  let remainingGradient = 'from-slate-500 to-slate-600';
  let remainingValueColor = 'text-slate-700 dark:text-slate-400';
  
  if (remaining > 0) {
    remainingTitle = 'الرصيد المتبقي (مستحق لك)';
    remainingColorClass = 'from-emerald-500/10 to-teal-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/30 ring-2 ring-emerald-500/20';
    remainingGradient = 'from-emerald-500 to-teal-600';
    remainingValueColor = 'text-emerald-650 dark:text-emerald-405';
  } else if (remaining < 0) {
    remainingTitle = 'الرصيد المتبقي (مستحق عليك)';
    remainingColorClass = 'from-rose-500/10 to-red-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/30 ring-2 ring-rose-500/20';
    remainingGradient = 'from-rose-500 to-red-600';
    remainingValueColor = 'text-rose-650 dark:text-rose-405';
  }

  const att = calculationResult.attendance;
  const hourly = calculationResult.regularHourlyWage;
  const lost = calculationResult.totalAbsenceDeduction + calculationResult.totalDelayDeduction;
  const hrs = (h: number) => (Math.round(h * 1000) / 1000).toString();

  const metrics = [
    {
      title: 'ساعات الشهر',
      value: `${hrs(att?.payHours ?? 0)} ساعة`,
      description: `الساعة ${formatCurrency2(hourly)} (الراتب ${formatCurrency(calculationResult.baseSalary)} ÷ 225)`,
      icon: Clock,
      colorClass: 'from-blue-500/10 to-indigo-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/30',
      gradient: 'from-blue-500 to-indigo-600',
      highlightBadge: isCustomSalary ? 'راتب مخصص' : null,
      detailBreakdown: att ? (
        <div className="text-xs mt-1 text-blue-500/80 font-medium">
          شغل {hrs(att.workedHours)} + أحد {hrs(att.sundayPayHours)} + إضافي {hrs(att.premiumHours)} + عطل {hrs(att.holidayPayHours + att.leavePayHours)}
        </div>
      ) : null,
    },
    {
      title: 'اللي راح عليك',
      value: formatCurrency(lost),
      description: `${calculationResult.totalAbsenceDays} أحد راح | ${hrs(calculationResult.totalDelayHours)} ساعة ناقصة`,
      icon: ArrowDownCircle,
      colorClass: 'from-rose-500/10 to-red-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/30',
      gradient: 'from-rose-500 to-red-600',
      detailBreakdown: (
        <div className="text-xs mt-1 text-rose-500/80 font-medium">
          الأحد: {formatCurrency(calculationResult.totalAbsenceDeduction)} / النقص: {formatCurrency(calculationResult.totalDelayDeduction)}
        </div>
      ),
    },
    {
      title: 'الإضافي',
      value: formatCurrency(calculationResult.totalOvertimePay),
      description: `${hrs(calculationResult.overtime1_5xHours)} ساعة فوق الأسبوع × 1.5`,
      icon: ArrowUpCircle,
      colorClass: 'from-emerald-500/10 to-teal-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/30',
      gradient: 'from-emerald-500 to-teal-600',
      detailBreakdown: att ? (
        <div className="text-xs mt-1 text-emerald-500/80 font-medium">مسائي هالشهر: {hrs(att.eveningHours)} ساعة</div>
      ) : null,
    },
    {
      title: 'المستحق عن الشهر',
      value: formatCurrency(calculationResult.netSalary),
      description: calculationResult.isFutureMonth
        ? 'الشهر لم يبدأ بعد'
        : calculationResult.isCurrentMonth
        ? 'لحد مبارح (الأيام اللي خلصت)'
        : 'ساعات الشهر × أجرة الساعة',
      icon: Coins,
      colorClass: 'from-indigo-500/10 to-purple-500/10 text-indigo-650 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/30',
      gradient: 'from-indigo-500 to-purple-650',
      detailBreakdown: null,
    },
    {
      title: remainingTitle,
      value: formatCurrency(Math.abs(remaining)),
      description: `الرواتب: ${formatCurrency(cumulativeTotalEarned)} | المقبوض: ${formatCurrency(cumulativeTotalPaid)}`,
      icon: Calendar,
      colorClass: remainingColorClass,
      gradient: remainingGradient,
      highlight: remaining !== 0,
      valueColor: remainingValueColor,
      detailBreakdown: null,
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-6">
      {metrics.map((m, idx) => {
        const IconComponent = m.icon;
        return (
          <div
            key={idx}
            className={`relative overflow-hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80 p-3 sm:p-5 shadow-sm hover:shadow-md transition-all duration-300 group flex flex-col justify-between ${
              m.highlight ? 'ring-1 ring-indigo-500/30 dark:ring-indigo-500/20' : ''
            }`}
          >
            {/* Background Glow */}
            <div className={`absolute -right-10 -top-10 w-24 h-24 rounded-full bg-gradient-to-br ${m.gradient} opacity-5 blur-xl group-hover:opacity-10 transition-opacity duration-300`} />
            
            <div>
              {/* Header: Title and Icon */}
              <div className="flex items-start justify-between gap-1.5">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <p className="text-[11px] sm:text-sm font-medium text-slate-500 dark:text-slate-400 leading-tight">{m.title}</p>
                  {m.highlightBadge && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 bg-indigo-500/10 dark:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 rounded-md hidden sm:inline">
                      {m.highlightBadge}
                    </span>
                  )}
                </div>
                <div className={`p-1.5 sm:p-2.5 rounded-xl bg-gradient-to-br ${m.colorClass} flex items-center justify-center shrink-0`}>
                  <IconComponent className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
              </div>

              {/* Metric Value: Unconstrained width, no truncate */}
              <div className="mt-2 sm:mt-3">
                <h3
                  dir="ltr"
                  className={`text-base sm:text-xl xl:text-2xl font-bold tracking-tight text-right ${m.valueColor || (m.highlight ? 'text-slate-900 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100')}`}
                >
                  {m.value}
                </h3>
              </div>
            </div>
            
            <div className="mt-2 sm:mt-4 border-t border-slate-50 dark:border-slate-800/50 pt-2 sm:pt-3 flex flex-col">
              <span className="text-[9px] sm:text-xs text-slate-400 dark:text-slate-500 leading-tight">{m.description}</span>
              <div className="hidden sm:block">{m.detailBreakdown || null}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
