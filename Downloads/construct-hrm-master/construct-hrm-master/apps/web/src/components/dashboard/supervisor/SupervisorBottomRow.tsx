import { useState } from 'react';
import {
  Users,
  UserPlus,
  AlertTriangle,
  Package,
  CheckSquare,
  Square,
} from 'lucide-react';

interface ChecklistItem {
  id: number;
  text: string;
  done: boolean;
}

const INITIAL_CHECKLIST: ChecklistItem[] = [
  { id: 1, text: 'Site safety briefing conducted', done: true },
  { id: 2, text: 'PPE compliance check', done: true },
  { id: 3, text: 'Material received and verified', done: true },
  { id: 4, text: 'Work progress updated', done: false },
  { id: 5, text: 'Site housekeeping done', done: false },
];

export function SupervisorBottomRow() {
  const [checklist, setChecklist] = useState<ChecklistItem[]>(INITIAL_CHECKLIST);

  const toggleCheck = (id: number) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  const doneCount = checklist.filter((c) => c.done).length;
  const pct = Math.round((doneCount / checklist.length) * 100);

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
      {/* 1. Discipline on Site Promo Banner Card (md:col-span-5) */}
      <div className="md:col-span-5 relative overflow-hidden rounded-2xl border border-slate-200/90 shadow-2xs min-h-[200px] flex flex-col justify-end p-6 bg-slate-900 text-white group">
        {/* Background Image: Supervisors on site */}
        <div
          className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1541888946425-d0fbb186156f?q=80&w=1200&auto=format&fit=crop')`,
          }}
        />
        {/* Dark Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-slate-900/40" />

        {/* Text */}
        <div className="relative z-10 space-y-1">
          <h3 className="text-base sm:text-lg font-black text-white leading-tight tracking-tight">
            Discipline on Site Builds a Safer Tomorrow.
          </h3>
          <p className="text-xs text-slate-300 font-medium">
            Your leadership makes the difference.
          </p>
        </div>
      </div>

      {/* 2. Quick Actions (md:col-span-3) */}
      <div className="md:col-span-3 bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <div className="mb-2">
          <h2 className="text-base font-bold text-slate-900">Quick Actions</h2>
        </div>

        <div className="grid grid-cols-2 gap-2.5 my-auto">
          {/* Action 1: Mark Attendance */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-100 text-emerald-700 transition-all hover:scale-[1.02] text-center group cursor-pointer"
          >
            <Users size={20} className="text-emerald-600 group-hover:scale-110 transition-transform mb-1" />
            <span className="text-[10.5px] font-bold leading-tight">Mark Attendance</span>
          </button>

          {/* Action 2: Add Worker */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-sky-50 hover:bg-sky-100/80 border border-sky-100 text-sky-700 transition-all hover:scale-[1.02] text-center group cursor-pointer"
          >
            <UserPlus size={20} className="text-sky-600 group-hover:scale-110 transition-transform mb-1" />
            <span className="text-[10.5px] font-bold leading-tight">Add Worker</span>
          </button>

          {/* Action 3: Log Issue */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-rose-50 hover:bg-rose-100/80 border border-rose-100 text-rose-700 transition-all hover:scale-[1.02] text-center group cursor-pointer"
          >
            <AlertTriangle size={20} className="text-rose-600 group-hover:scale-110 transition-transform mb-1" />
            <span className="text-[10.5px] font-bold leading-tight">Log Issue</span>
          </button>

          {/* Action 4: Request Material */}
          <button
            type="button"
            className="flex flex-col items-center justify-center p-3 rounded-xl bg-amber-50 hover:bg-amber-100/80 border border-amber-100 text-amber-700 transition-all hover:scale-[1.02] text-center group cursor-pointer"
          >
            <Package size={20} className="text-amber-600 group-hover:scale-110 transition-transform mb-1" />
            <span className="text-[10.5px] font-bold leading-tight">Request Material</span>
          </button>
        </div>
      </div>

      {/* 3. Today's Checklist (md:col-span-4) */}
      <div className="md:col-span-4 bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-base font-bold text-slate-900">Today's Checklist</h2>
          <span className="text-xs font-bold text-blue-600">
            {doneCount}/{checklist.length}
          </span>
        </div>

        {/* Progress bar */}
        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden mb-3">
          <div
            className="bg-blue-600 h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Checklist items */}
        <div className="space-y-2 my-auto">
          {checklist.map((item) => (
            <div
              key={item.id}
              onClick={() => toggleCheck(item.id)}
              className="flex items-center gap-2.5 text-xs text-slate-700 hover:text-slate-900 cursor-pointer select-none transition-colors"
            >
              {item.done ? (
                <CheckSquare size={16} className="text-emerald-600 shrink-0" />
              ) : (
                <Square size={16} className="text-slate-300 shrink-0" />
              )}
              <span className={`text-[11.5px] ${item.done ? 'font-medium text-slate-900' : 'text-slate-500'}`}>
                {item.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
