'use client';
// Build trigger comment to apply Vercel environment variables

import React, { useState, useEffect } from 'react';
import { useSalary } from '../context/SalaryContext';
import MonthSummary from '../components/MonthSummary';
import SettingsPanel from '../components/SettingsPanel';
import AuthScreen from '../components/AuthScreen';
import PaymentsLog from '../components/PaymentsLog';
import IncomeDashboard from '../components/income/IncomeDashboard';
import { Settings as SettingsIcon, Sun, Moon, CalendarDays, Plus, HelpCircle, HardDrive, Download, LogOut, FileText, TrendingUp, Layers, ChevronLeft, ChevronRight } from 'lucide-react';
import AttendancePanel from '../components/AttendancePanel';
import AttendanceDayModal from '../components/AttendanceDayModal';
import { dayBreakdownsForMonth } from '../utils/monthCalculator';
import { exportMonthToCSV } from '../utils/csvExporter';
import { exportMonthToPDF } from '../utils/pdfExporter';
import { ReportLang } from '../utils/translations';

export default function Home() {
  const { year, month, setMonthYear, settings, calculationResult, isInitialized, user, logout, cumulativeBalance, cumulativeTotalEarned, cumulativeTotalPaid, attendanceConfig, isDataLoaded } = useSalary();
  const [activeTab, setActiveTabState] = useState<'salary' | 'income'>('salary');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTab = localStorage.getItem('active_tab') as 'salary' | 'income';
      if (savedTab === 'salary' || savedTab === 'income') {
        setActiveTabState(savedTab);
      }
    }
  }, []);

  const setActiveTab = (tab: 'salary' | 'income') => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      localStorage.setItem('active_tab', tab);
    }
  };
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const [exportLang, setExportLang] = useState<ReportLang>('ar');

  const handleExportCSV = () => {
    const dayBreakdowns = dayBreakdownsForMonth(calculationResult);
    exportMonthToCSV(year, month, months[month], settings, calculationResult, dayBreakdowns, exportLang);
  };

  const handleExportPDF = () => {
    exportMonthToPDF(year, month, calculationResult, attendanceConfig, exportLang, {
      earned: cumulativeTotalEarned,
      paid: cumulativeTotalPaid,
      balance: cumulativeBalance,
    }, settings.multiplierWeekdaySat);
  };

  // Load and apply theme (Defaulting to light mode)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('theme');
      if (savedTheme === 'dark') {
        setTheme('dark');
        document.documentElement.classList.add('dark');
      } else {
        setTheme('light');
        document.documentElement.classList.remove('dark');
      }
    }
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('theme', nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
  };

  const handleMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setMonthYear(year, Number(e.target.value));
  };

  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setMonthYear(Number(e.target.value), month);
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setMonthYear(d.getFullYear(), d.getMonth());
  };

  // Open exception modal for today
  const handleQuickLog = () => {
    const today = new Date();
    // format today as YYYY-MM-DD
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    setSelectedDate(`${y}-${m}-${d}`);
  };

  const months = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

  // From the first year with data to next year, always including the selected year.
  const firstYear = Math.min(2025, year);
  const lastYear = Math.max(new Date().getFullYear() + 1, year);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);

  if (!isInitialized || (user && !isDataLoaded)) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
      
      {/* Top Header Navigation */}
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-100 dark:border-slate-800/80 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          
          {/* Logo & Tab Navigation Switcher */}
          <div className="flex items-center gap-3 sm:gap-6">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-gradient-to-br from-indigo-500 to-indigo-600 text-white rounded-xl shadow-md shadow-indigo-500/10">
                <Layers className="w-5 h-5" />
              </div>
              <div className="hidden lg:block">
                <h1 className="text-base font-bold text-slate-800 dark:text-slate-100 tracking-wide">
                  نظام إدارة الرواتب والإيرادات
                </h1>
              </div>
            </div>

            {/* Main Tabs Switcher */}
            <nav className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl gap-1">
              <button
                onClick={() => setActiveTab('salary')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'salary'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <CalendarDays className="w-4 h-4" />
                <span className="hidden sm:inline">الرواتب والعمل الإضافي</span>
                <span className="sm:hidden">الرواتب</span>
              </button>

              <button
                onClick={() => setActiveTab('income')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'income'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <TrendingUp className="w-4 h-4" />
                <span className="hidden sm:inline">تتبع الإيرادات ونمو الدخل</span>
                <span className="sm:hidden">الإيرادات</span>
              </button>
            </nav>
          </div>

          {/* Utility Tools */}
          <div className="flex items-center gap-2 sm:gap-4">
            
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-xl transition-all"
              title={theme === 'light' ? 'الوضع المظلم' : 'الوضع المضيء'}
            >
              {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5 text-amber-400" />}
            </button>

            {/* Settings Trigger (Active when on salary tab) */}
            {activeTab === 'salary' && (
              <button
                onClick={() => setIsSettingsOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all"
                title="تعديل الإعدادات والرواتب"
              >
                <SettingsIcon className="w-4 h-4" />
                <span className="hidden sm:inline">الإعدادات</span>
              </button>
            )}

            {/* User display & Logout */}
            <div className="flex items-center gap-1.5 sm:gap-2 border-r border-slate-100 dark:border-slate-800/80 pr-2 sm:pr-4 mr-1 sm:mr-2">
              <span className="hidden md:inline text-xs font-bold text-slate-500 dark:text-slate-400">
                مرحباً، {user?.email?.split('@')[0]}
              </span>
              <button
                onClick={() => logout()}
                className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-xl transition-all"
                title="تسجيل الخروج"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-8 animate-fade-in">
        
        {/* Render Active Tab Content */}
        {activeTab === 'income' ? (
          <IncomeDashboard />
        ) : (
          <>
            {/* Top bar: month, quick log and exports */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-xl p-1 shadow-sm">
                <button onClick={() => shiftMonth(-1)} type="button" title="الشهر السابق" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                  <ChevronRight className="w-4 h-4" />
                </button>
                <select value={month} onChange={handleMonthChange} aria-label="الشهر"
                  className="px-1 py-1 bg-transparent text-slate-800 dark:text-slate-100 font-bold text-sm focus:outline-none">
                  {months.map((mName, idx) => (
                    <option key={idx} value={idx} className="dark:bg-slate-900">{mName}</option>
                  ))}
                </select>
                <span className="text-slate-300">/</span>
                <select value={year} onChange={handleYearChange} aria-label="السنة"
                  className="px-1 py-1 bg-transparent text-slate-800 dark:text-slate-100 font-bold text-sm focus:outline-none">
                  {years.map((y) => (
                    <option key={y} value={y} className="dark:bg-slate-900">{y}</option>
                  ))}
                </select>
                <button onClick={() => shiftMonth(1)} type="button" title="الشهر الجاي" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1" />

              <select
                value={exportLang}
                onChange={(e) => setExportLang(e.target.value as ReportLang)}
                aria-label="لغة التقرير"
                className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-bold focus:outline-none"
              >
                <option value="ar">AR</option>
                <option value="en">EN</option>
                <option value="tr">TR</option>
              </select>
              <button onClick={handleExportCSV} type="button"
                className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button onClick={handleExportPDF} type="button"
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white rounded-xl text-xs font-bold">
                <FileText className="w-3.5 h-3.5" /> PDF
              </button>
              <button onClick={handleQuickLog} type="button"
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-500/10 whitespace-nowrap">
                <Plus className="w-4 h-4" /> سجّل اليوم
              </button>
            </div>

            <MonthSummary />

            <AttendancePanel onSelectDate={setSelectedDate} />

            <section aria-label="Payments received log" className="w-full min-w-0">
              <PaymentsLog />
            </section>

            <details className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl px-5 py-3 shadow-sm text-xs text-slate-500 dark:text-slate-400">
              <summary className="cursor-pointer font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-indigo-500" /> كيف بينحسب الراتب؟
              </summary>
              <ul className="mt-3 space-y-1.5 leading-relaxed list-disc pr-5">
                <li>المستحق = مجموع الساعات × أجرة الساعة (الراتب ÷ 225).</li>
                <li>
                  {attendanceConfig.sundayRule === 'factory'
                    ? `الأحد ${attendanceConfig.paidDayHours} ساعة، بينحسب بس إذا الأسبوع (إثنين لأحد) وصل ${attendanceConfig.weeklyHours} ساعة.`
                    : `الأحد ${attendanceConfig.paidDayHours} ساعة، بينحسب إلا إذا في غياب يوم كامل بدون عذر.`}
                </li>
                <li>كل ساعة فوق {attendanceConfig.weeklyHours} بالأسبوع إلها زيادة × {settings.multiplierWeekdaySat}.</li>
                <li>العطلة الرسمية والإجازة المدفوعة {attendanceConfig.paidDayHours} ساعة، وعشية العيد الدوام لـ{attendanceConfig.halfDayEnd}.</li>
                <li>المسائي ساعتين أو أكتر بينخصم منه {attendanceConfig.eveningMealMinutes} دقيقة أكل.</li>
              </ul>
            </details>
          </>
        )}

      </main>

      {/* Floating Action Panels */}
      <SettingsPanel isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
      
      <AttendanceDayModal dateStr={selectedDate} onClose={() => setSelectedDate(null)} />

      {/* Footer */}
      <footer className="mt-auto py-6 border-t border-slate-100 dark:border-slate-900/60 bg-white dark:bg-slate-950 transition-colors text-center text-xs text-slate-400 dark:text-slate-600">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-center gap-2">
          <HardDrive className="w-3.5 h-3.5" />
          <span>بياناتك محفوظة بحسابك (Supabase)، وما حدا غيرك بيقدر يشوفها.</span>
        </div>
      </footer>

    </div>
  );
}
