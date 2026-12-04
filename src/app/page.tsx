'use client';
// Build trigger comment to apply Vercel environment variables

import React, { useState, useEffect } from 'react';
import { useSalary } from '../context/SalaryContext';
import MetricCards from '../components/MetricCards';
import SalaryCalendar from '../components/SalaryCalendar';
import SettingsPanel from '../components/SettingsPanel';
import ExceptionModal from '../components/ExceptionModal';
import AuthScreen from '../components/AuthScreen';
import PaymentsLog from '../components/PaymentsLog';
import IncomeDashboard from '../components/income/IncomeDashboard';
import { Settings as SettingsIcon, Sun, Moon, CalendarDays, Plus, HelpCircle, HardDrive, Download, LogOut, FileText, TrendingUp, Layers } from 'lucide-react';
import AttendancePanel from '../components/AttendancePanel';
import AttendanceDayModal from '../components/AttendanceDayModal';
import { dayBreakdownsForMonth } from '../utils/monthCalculator';
import { isAttendanceDate } from '../utils/attendanceCalculator';
import { ExceptionEvent } from '../types/salary';
import { exportMonthToCSV } from '../utils/csvExporter';
import { exportMonthToPDF } from '../utils/pdfExporter';
import { ReportLang } from '../utils/translations';

export default function Home() {
  const { year, month, setMonthYear, settings, exceptions, calculationResult, isInitialized, user, logout, cumulativeBalance, cumulativeTotalEarned, cumulativeTotalPaid, monthInputs, attendanceConfig, attendanceRecords } = useSalary();
  const isAttendance = calculationResult.mode === 'attendance';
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
    const dayBreakdowns = dayBreakdownsForMonth(year, month, monthInputs, calculationResult);
    exportMonthToCSV(year, month, months[month], settings, calculationResult, dayBreakdowns, exportLang);
  };

  const handleExportPDF = () => {
    const dayBreakdowns = dayBreakdownsForMonth(year, month, monthInputs, calculationResult);
    // Attendance notes are shown in the PDF notes column like the old exception notes.
    const notes: ExceptionEvent[] = attendanceRecords
      .filter((r) => r.note)
      .map((r) => ({ id: r.id, date: r.date, type: 'delay', note: r.note }));
    exportMonthToPDF(year, month, months[month], settings, calculationResult, dayBreakdowns, isAttendance ? notes : exceptions, exportLang, cumulativeBalance, cumulativeTotalEarned, cumulativeTotalPaid);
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

  const years = [2025, 2026, 2027];

  if (!isInitialized) {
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
            {/* Sub-Header: Month/Year selector and Quick Actions for Salary */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-3 sm:p-4 shadow-sm min-w-0">
              <div className="flex flex-col gap-3 min-w-0">
                {/* Row 1: Selectors + Quick Log */}
                <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mb-1">الشهر</span>
                    <select
                      value={month}
                      onChange={handleMonthChange}
                      className="px-2 sm:px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-slate-800 dark:text-slate-100 font-bold text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      {months.map((mName, idx) => (
                        <option key={idx} value={idx} className="dark:bg-slate-900">{mName}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mb-1">السنة</span>
                    <select
                      value={year}
                      onChange={handleYearChange}
                      className="px-2 sm:px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-slate-800 dark:text-slate-100 font-bold text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      {years.map((y) => (
                        <option key={y} value={y} className="dark:bg-slate-900">{y}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex-1" />

                  {/* Quick Log — always visible */}
                  <button
                    onClick={handleQuickLog}
                    type="button"
                    className="flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-500/10 transition-all whitespace-nowrap flex-1 sm:flex-initial"
                  >
                    <Plus className="w-4 h-4" />
                    <span className="hidden sm:inline">{isAttendance ? 'سجّل دوام اليوم' : 'سجل حالة استثنائية اليوم'}</span>
                    <span className="sm:hidden">{isAttendance ? 'دوام اليوم' : 'سجل حالة'}</span>
                  </button>
                </div>

                {/* Row 2: Language + Export buttons */}
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={exportLang}
                    onChange={(e) => setExportLang(e.target.value as ReportLang)}
                    className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent text-slate-700 dark:text-slate-200 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="ar" className="text-slate-900 dark:bg-slate-900">AR</option>
                    <option value="en" className="text-slate-900 dark:bg-slate-900">EN</option>
                    <option value="tr" className="text-slate-900 dark:bg-slate-900">TR</option>
                  </select>

                  <button
                    onClick={handleExportCSV}
                    type="button"
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-all"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">تصدير CSV</span>
                    <span className="sm:hidden">CSV</span>
                  </button>

                  <button
                    onClick={handleExportPDF}
                    type="button"
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">تصدير PDF</span>
                    <span className="sm:hidden">PDF</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 1. Summary Metrics Dashboard */}
            <section aria-label="Statistics Summary" className="w-full min-w-0">
              <MetricCards />
            </section>

            {/* 2. Interactive Calendar and Weekly Equalization Panel */}
            <section aria-label="Monthly calendar and breakdowns" className="w-full min-w-0">
              {isAttendance ? <AttendancePanel onSelectDate={setSelectedDate} /> : <SalaryCalendar onSelectDate={setSelectedDate} />}
            </section>

            {/* 3. Payments Registry Log */}
            <section aria-label="Payments received log" className="w-full min-w-0">
              <PaymentsLog />
            </section>

            {/* 4. Turkish Labor Law Reference Guide */}
            <section aria-label="Labor Law references" className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm">
              <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 mb-4">
                <HelpCircle className="w-5 h-5 text-indigo-500" />
                دليل قواعد الاحتساب وقانون العمل التركي
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                <div className="space-y-2">
                  <h3 className="font-bold text-slate-700 dark:text-slate-300">📅 الشهر المحاسبي القياسي</h3>
                  <p>
                    يُعتبر الشهر المحاسبي لأغراض الأجور والخصومات دائماً <strong>30 يوماً</strong> بغض النظر عن أيام التقويم الفعلية (28 أو 31). يُحتسب خصم غياب اليوم الكامل كأجرة يوم عمل واحدة (الراتب ÷ 30).
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="font-bold text-slate-700 dark:text-slate-300">⏱️ ساعات العمل الشهرية</h3>
                  <p>
                    مجموع ساعات العمل الشهرية المعتمدة هي <strong>225 ساعة</strong>. تُحسب أجرة الساعة العادية بقسمة الراتب الأساسي على 225. يُحسب خصم ساعات التأخير بضرب ساعات التأخر في أجرة الساعة العادية.
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="font-bold text-slate-700 dark:text-slate-300">⚖️ قاعدة المقاصة الأسبوعية (Denkleştirme)</h3>
                  {isAttendance ? (
                  <p>
                    بتنجمع ساعات الأسبوع كلها (العادي والمسائي والسبت). اللي فوق <strong>{attendanceConfig.weeklyHours} ساعة</strong> إضافي × {settings.multiplierWeekdaySat}.
                    {attendanceConfig.sundayRule === 'factory'
                      ? ' إذا الأسبوع أقل، بينخصم الأحد والساعات الناقصة (نظام المعمل).'
                      : ' إذا الأسبوع أقل، بتنخصم الساعات الناقصة بس، والأحد بينخصم مع غياب يوم كامل.'}
                  </p>
                  ) : (
                  <p>
                    لا تُدفع علاوة الإضافي (1.5x أو 2x) إلا بعد استيفاء <strong>45 ساعة عمل أسبوعية</strong>. أي غياب أو تأخير خلال الأسبوع يُغظى أولاً بساعات العمل الإضافية أو عطلة نهاية الأسبوع وتُدفع بمعدل عادي (1x) لتعويض النقص.
                  </p>
                  )}
                </div>
              </div>
            </section>
          </>
        )}

      </main>

      {/* Floating Action Panels */}
      <SettingsPanel isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
      
      {selectedDate && isAttendanceDate(attendanceConfig, selectedDate) ? (
        <AttendanceDayModal dateStr={selectedDate} onClose={() => setSelectedDate(null)} />
      ) : (
        <ExceptionModal dateStr={selectedDate} onClose={() => setSelectedDate(null)} />
      )}

      {/* Footer */}
      <footer className="mt-auto py-6 border-t border-slate-100 dark:border-slate-900/60 bg-white dark:bg-slate-950 transition-colors text-center text-xs text-slate-400 dark:text-slate-600">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-center gap-2">
          <HardDrive className="w-3.5 h-3.5" />
          <span>يتم حفظ جميع البيانات محلياً في متصفحك (LocalStorage).</span>
        </div>
      </footer>

    </div>
  );
}
