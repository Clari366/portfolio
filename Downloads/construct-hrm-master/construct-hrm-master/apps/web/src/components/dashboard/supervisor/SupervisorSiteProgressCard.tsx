import { ArrowUpRight } from 'lucide-react';

interface BlockProgress {
  name: string;
  pct: number;
  barColor: string;
}

const SITE_BLOCKS: BlockProgress[] = [
  { name: 'Block A - Foundation', pct: 100, barColor: 'bg-emerald-500' },
  { name: 'Block B - Structure', pct: 65, barColor: 'bg-blue-600' },
  { name: 'Block C - Masonry', pct: 40, barColor: 'bg-blue-500' },
  { name: 'External Work', pct: 25, barColor: 'bg-blue-400' },
];

export function SupervisorSiteProgressCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-base font-bold text-slate-900">Site Progress</h2>
        <a
          href="#project-details"
          className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
        >
          <span>View Project</span>
          <ArrowUpRight size={13} />
        </a>
      </div>

      {/* Progress Bars */}
      <div className="space-y-3.5 my-auto">
        {SITE_BLOCKS.map((block) => (
          <div key={block.name} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">{block.name}</span>
              <span className="font-bold text-slate-900 text-xs">{block.pct}%</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
              <div
                className={`${block.barColor} h-full rounded-full transition-all duration-500`}
                style={{ width: `${block.pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
