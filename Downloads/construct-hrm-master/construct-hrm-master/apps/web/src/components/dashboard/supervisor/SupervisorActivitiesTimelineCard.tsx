interface SiteActivity {
  time: string;
  dotColor: string;
  text: string;
}

const SITE_ACTIVITIES: SiteActivity[] = [
  { time: '08:00 AM', dotColor: 'bg-emerald-500', text: 'Site gate opened' },
  { time: '08:15 AM', dotColor: 'bg-amber-500', text: 'Workers check-in started' },
  { time: '09:00 AM', dotColor: 'bg-blue-600', text: 'Material delivery (Cement)' },
  { time: '11:30 AM', dotColor: 'bg-rose-500', text: 'Safety briefing conducted' },
  { time: '01:00 PM', dotColor: 'bg-emerald-500', text: 'Concreting - Block B' },
  { time: '03:15 PM', dotColor: 'bg-teal-500', text: 'Electrical work - Tower 1' },
  { time: '05:30 PM', dotColor: 'bg-rose-500', text: 'Site gate closed' },
];

export function SupervisorActivitiesTimelineCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      <div className="mb-2">
        <h2 className="text-base font-bold text-slate-900">Site Activities</h2>
      </div>

      <div className="space-y-2.5 my-auto">
        {SITE_ACTIVITIES.map((item, i) => (
          <div key={i} className="flex items-center text-xs">
            <span className="font-semibold text-slate-400 w-16 shrink-0 font-mono text-[11px]">
              {item.time}
            </span>
            <div className="flex items-center gap-2 truncate">
              <span className={`w-2 h-2 rounded-full shrink-0 ${item.dotColor}`} />
              <span className="font-medium text-slate-700 truncate text-[11.5px]">{item.text}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
