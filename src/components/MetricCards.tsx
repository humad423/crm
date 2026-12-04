import React from 'react';
import { useSalary } from '../context/SalaryContext';
import { Wallet, ArrowDownCircle, ArrowUpCircle, Coins, Clock, Calendar } from 'lucide-react';

export default function MetricCards() {
  const { calculationResult, cumulativeBalance, cumulativeTotalEarned, cumulativeTotalPaid } = useSalary();
  
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'TRY',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const totalDeductions = calculationResult.totalAbsenceDeduction + calculationResult.totalDelayDeduction;
  const totalOvertimeHours = calculationResult.overtime1xHours + calculationResult.overtime1_5xHours + calculationResult.overtime2xHours;

  const att = calculationResult.mode === 'attendance' ? calculationResult.attendance : undefined;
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

  const metrics = [
    {
      title: 'الراتب الأساسي الصافي',
      value: formatCurrency(calculationResult.baseSalary),
      description: isCustomSalary ? 'تم تخصيصه لهذا الشهر فقط' : 'الراتب الافتراضي العام',
      icon: Wallet,
      colorClass: 'from-blue-500/10 to-indigo-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/30',
      gradient: 'from-blue-500 to-indigo-600',
      highlightBadge: isCustomSalary ? 'راتب مخصص' : null,
    },
    {
      title: 'إجمالي الخصومات',
      value: formatCurrency(totalDeductions),
      description: att
        ? `${att.sundaysDeducted} أحد مخصوم | ${att.shortHours} ساعة ناقصة`
        : `${calculationResult.totalAbsenceDays} غياب | ${calculationResult.totalDelayHours} ساعة تأخير`,
      icon: ArrowDownCircle,
      colorClass: 'from-rose-500/10 to-red-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/30',
      gradient: 'from-rose-500 to-red-600',
      detailBreakdown: (
        <div className="text-xs mt-1 text-rose-500/80 font-medium">
          {att ? 'الأحد' : 'غياب'}: {formatCurrency(calculationResult.totalAbsenceDeduction)} / {att ? 'نقص' : 'تأخير'}: {formatCurrency(calculationResult.totalDelayDeduction)}
        </div>
      )
    },
    {
      title: 'مستحقات الإضافي',
      value: formatCurrency(calculationResult.totalOvertimePay),
      description: att
        ? `${att.overtimeHours.toFixed(1)} ساعة فوق ${calculationResult.weeklyBreakdowns[0]?.expectedHours ?? 45} | مسائي ${att.eveningHours.toFixed(1)}س`
        : `${totalOvertimeHours.toFixed(1)} ساعة عمل إضافية`,
      icon: ArrowUpCircle,
      colorClass: 'from-emerald-500/10 to-teal-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/30',
      gradient: 'from-emerald-500 to-teal-600',
      detailBreakdown: (
        att ? (
        <div className="text-xs mt-1 text-emerald-500/80 font-medium flex gap-2">
          <span>1.5x: {att.overtimeHours.toFixed(1)}س</span>
          {att.holidayWorkedHours > 0 && <span>عطلة رسمية: {att.holidayWorkedHours.toFixed(1)}س</span>}
        </div>
        ) :
        <div className="text-xs mt-1 text-emerald-500/80 font-medium flex gap-2">
          <span>1x: {calculationResult.overtime1xHours.toFixed(1)}س</span>
          <span>1.5x: {calculationResult.overtime1_5xHours.toFixed(1)}س</span>
          <span>2x: {calculationResult.overtime2xHours.toFixed(1)}س</span>
        </div>
      )
    },
    {
      title: 'صافي الراتب المستحق',
      value: formatCurrency(calculationResult.netSalary),
      description: calculationResult.isCurrentMonth
        ? `المستحق عن الأيام المنتهية (${calculationResult.completedDays ?? 0} يوم)`
        : calculationResult.isFutureMonth
        ? 'الشهر لم يبدأ بعد'
        : 'الراتب النهائي بعد المقاصة والخصومات',
      icon: Coins,
      colorClass: 'from-indigo-500/10 to-purple-500/10 text-indigo-650 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/30',
      gradient: 'from-indigo-500 to-purple-650',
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
