'use client';

import React, { useState } from 'react';
import { useSalary } from '../context/SalaryContext';
import { AttendanceConfig, BreakSlot, DayTemplate, SundayRule } from '../types/attendance';
import { templateNetHours, toDateStr } from '../utils/attendanceCalculator';
import { fmtHours } from './AttendanceDayModal';
import { CalendarClock, Check, Plus, Trash2 } from 'lucide-react';

// Display order Monday → Sunday; values are Date.getDay() indexes.
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const inputCls =
  'w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs font-semibold';

export default function AttendanceSettings() {
  const { attendanceConfig, updateAttendanceConfig } = useSalary();
  // Unsaved edits; null means "show what is saved".
  const [draft, setForm] = useState<AttendanceConfig | null>(null);
  const form = draft ?? attendanceConfig;
  const [newFrom, setNewFrom] = useState('');
  const [saved, setSaved] = useState(false);

  // Edit the newest template; older ones stay for the weeks before it.
  const tIdx = form.templates.length - 1;
  const template = form.templates[tIdx];

  const setDay = (dow: number, patch: Partial<DayTemplate>) => {
    const days = template.days.map((d, i) => (i === dow ? { ...d, ...patch } : d));
    const templates = form.templates.map((t, i) => (i === tIdx ? { ...t, days } : t));
    setForm({ ...form, templates });
  };
  const setBreak = (dow: number, bi: number, patch: Partial<BreakSlot>) =>
    setDay(dow, { breaks: template.days[dow].breaks.map((b, i) => (i === bi ? { ...b, ...patch } : b)) });

  const applyBreaksToAll = (dow: number) => {
    const src = template.days[dow].breaks;
    const days = template.days.map((d) => ({ ...d, breaks: src.map((b) => ({ ...b })) }));
    setForm({ ...form, templates: form.templates.map((t, i) => (i === tIdx ? { ...t, days } : t)) });
  };

  const weeklyScheduled = template.days.reduce((s, d) => s + (d.scheduled ? templateNetHours(d) : 0), 0);

  const save = async (next: AttendanceConfig) => {
    const ok = await updateAttendanceConfig(next);
    if (ok) {
      setForm(null);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    }
  };

  const startNewTemplate = async () => {
    if (!newFrom || newFrom <= template.effectiveFrom) {
      window.alert('اختار تاريخ بعد تاريخ الجدول الحالي.');
      return;
    }
    const copy = { ...template, id: `t-${Date.now()}`, effectiveFrom: newFrom, label: `من ${newFrom}`, days: template.days.map((d) => ({ ...d, breaks: d.breaks.map((b) => ({ ...b })) })) };
    await save({ ...form, templates: [...form.templates, copy] });
    setNewFrom('');
  };

  const removeNewest = async () => {
    if (form.templates.length < 2) return;
    if (!window.confirm('حذف هذا الجدول والرجوع للجدول اللي قبله؟')) return;
    await save({ ...form, templates: form.templates.slice(0, -1) });
  };

  return (
    <div className="border-t border-slate-150 dark:border-slate-800 pt-6 space-y-4">
      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
        <CalendarClock className="w-4 h-4 text-indigo-500" />
        الدوام اليومي وحساب الأسبوع
      </h4>

      {/* Sunday rule */}
      <div className="space-y-2">
        <span className="text-[11px] font-bold text-slate-500">متى بينحسب يوم الأحد</span>
        {([
          ['factory', 'نظام المعمل', 'الأحد (7.5 ساعة) بينحسب بس إذا الأسبوع وصل الساعات المطلوبة.'],
          ['legal', 'حسب القانون', 'الأحد بينحسب دايماً، إلا إذا في غياب يوم كامل بدون عذر.'],
        ] as [SundayRule, string, string][]).map(([value, title, desc]) => (
          <label
            key={value}
            className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer ${
              form.sundayRule === value ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/20' : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <input type="radio" name="sundayRule" checked={form.sundayRule === value} onChange={() => setForm({ ...form, sundayRule: value })} className="mt-0.5" />
            <span className="text-xs">
              <b className="text-slate-800 dark:text-slate-100">{title}</b>
              <span className="block text-slate-500 dark:text-slate-400 mt-0.5">{desc}</span>
            </span>
          </label>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className="text-[11px] font-bold text-slate-500">ساعات الأسبوع</span>
          <input type="number" min={1} max={60} step={0.5} dir="ltr" value={form.weeklyHours}
            onChange={(e) => setForm({ ...form, weeklyHours: Number(e.target.value) || 45 })} className={inputCls} />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-bold text-slate-500">أول يوم بالتسجيل</span>
          <input type="date" dir="ltr" value={form.startDate}
            onChange={(e) => e.target.value && setForm({ ...form, startDate: e.target.value })} className={inputCls} />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-bold text-slate-500">نهاية الدوام عشية العطلة</span>
          <input type="time" dir="ltr" value={form.halfDayEnd}
            onChange={(e) => e.target.value && setForm({ ...form, halfDayEnd: e.target.value })} className={inputCls} />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-bold text-slate-500">ساعات يوم الأحد / العطلة</span>
          <input type="number" min={0} max={12} step={0.25} dir="ltr" value={form.paidDayHours}
            onChange={(e) => setForm({ ...form, paidDayHours: Math.max(0, Number(e.target.value)) })} className={inputCls} />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-bold text-slate-500">خصم أكل المسائي إذا وصل (دقيقة)</span>
          <input type="number" min={0} max={600} dir="ltr" value={form.eveningMealThresholdMinutes}
            onChange={(e) => setForm({ ...form, eveningMealThresholdMinutes: Math.max(0, Number(e.target.value)) })} className={inputCls} />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-bold text-slate-500">مدة خصم الأكل (دقيقة)</span>
          <input type="number" min={0} max={240} dir="ltr" value={form.eveningMealMinutes}
            onChange={(e) => setForm({ ...form, eveningMealMinutes: Math.max(0, Number(e.target.value)) })} className={inputCls} />
        </label>
      </div>

      {/* Weekly template */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-500">
            جدول الدوام {form.templates.length > 1 ? `(ساري من ${template.effectiveFrom})` : ''}
          </span>
          <span className={`text-[11px] font-bold ${Math.abs(weeklyScheduled - form.weeklyHours) < 0.01 ? 'text-emerald-600' : 'text-amber-600'}`}>
            الأيام الإلزامية: {fmtHours(weeklyScheduled)} / {form.weeklyHours}س
          </span>
        </div>
        {ORDER.map((dow) => {
          const d = template.days[dow];
          return (
            <div key={dow} className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 w-28 shrink-0 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <input type="checkbox" checked={d.scheduled} onChange={(e) => setDay(dow, { scheduled: e.target.checked })} />
                  {DAY_NAMES[dow]}
                </label>
                <input type="time" dir="ltr" value={d.start} onChange={(e) => setDay(dow, { start: e.target.value })} className={inputCls} />
                <span className="text-slate-400">–</span>
                <input type="time" dir="ltr" value={d.end} onChange={(e) => setDay(dow, { end: e.target.value })} className={inputCls} />
                <span className="text-[11px] font-bold text-slate-500 w-14 shrink-0 text-left" dir="ltr">{fmtHours(templateNetHours(d))}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pr-6">
                <span className="text-[10px] text-slate-400">استراحات:</span>
                {d.breaks.map((b, bi) => (
                  <span key={bi} className="flex items-center gap-1 bg-slate-50 dark:bg-slate-950/40 rounded-lg px-1.5 py-1">
                    <input type="time" dir="ltr" value={b.start} onChange={(e) => setBreak(dow, bi, { start: e.target.value })} className="bg-transparent text-[11px] w-[70px]" />
                    <span className="text-slate-400">–</span>
                    <input type="time" dir="ltr" value={b.end} onChange={(e) => setBreak(dow, bi, { end: e.target.value })} className="bg-transparent text-[11px] w-[70px]" />
                    <button type="button" onClick={() => setDay(dow, { breaks: d.breaks.filter((_, i) => i !== bi) })} className="text-rose-500" aria-label="حذف الاستراحة">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <button type="button" onClick={() => setDay(dow, { breaks: [...d.breaks, { start: '12:00', end: '12:15' }] })}
                  className="flex items-center gap-0.5 text-[10px] font-bold text-indigo-600">
                  <Plus className="w-3 h-3" /> استراحة
                </button>
                <button type="button" onClick={() => applyBreaksToAll(dow)} className="text-[10px] font-bold text-slate-500 underline">
                  طبّقها على كل الأيام
                </button>
              </div>
            </div>
          );
        })}
        <p className="text-[10px] text-slate-400 leading-relaxed">
          الأيام المعلَّمة إلزامية وبتنحسب من ساعات الأسبوع. السبت والأحد اختياريين: إذا سجّلت فيهم دوام، بيعوّضوا النقص أول، واللي فوق {form.weeklyHours} ساعة إضافي.
          الاستراحة بتنخصم بس إذا وقعت جوا وقت الدخول والخروج. استراحات الليل (22:00 و02:00) بتنخصم بس بالسهرات الطويلة.
        </p>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => save(form)}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold">
          <Check className="w-4 h-4" /> {saved ? 'انحفظ' : 'حفظ إعدادات الدوام'}
        </button>
      </div>

      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/40 space-y-2">
        <span className="text-[11px] font-bold text-slate-500 block">تغيّر الدوام من تاريخ معيّن؟</span>
        <div className="flex gap-2">
          <input type="date" dir="ltr" value={newFrom} min={toDateStr(new Date(2000, 0, 2))} onChange={(e) => setNewFrom(e.target.value)} className={inputCls} />
          <button type="button" onClick={startNewTemplate} className="px-3 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-700 text-white text-[11px] font-bold whitespace-nowrap">
            جدول جديد من هالتاريخ
          </button>
        </div>
        {form.templates.length > 1 && (
          <button type="button" onClick={removeNewest} className="text-[11px] font-bold text-rose-600">
            حذف الجدول الأخير ({template.effectiveFrom})
          </button>
        )}
      </div>
    </div>
  );
}
