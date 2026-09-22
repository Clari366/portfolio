import { ArrowUpRight, Building2, Calendar, User } from 'lucide-react';

interface SupervisorMySiteCardProps {
  siteName?: string;
  projectType?: string;
  client?: string;
  startDate?: string;
  endDate?: string;
  supervisor?: string;
}

export function SupervisorMySiteCard({
  siteName = 'Green Heights',
  projectType = 'Residential Project',
  client = 'ABC Developers',
  startDate = '01 Sep 2024',
  endDate = '30 Apr 2025',
  supervisor = 'Manikandan S',
}: SupervisorMySiteCardProps) {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-base font-bold text-slate-900">My Site</h2>
        <a
          href="#site-details"
          className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
        >
          <span>View Details</span>
          <ArrowUpRight size={13} />
        </a>
      </div>

      {/* Content */}
      <div className="flex items-start gap-3 my-auto">
        {/* Site Image Thumbnail */}
        <div className="w-20 h-24 rounded-xl overflow-hidden border border-slate-200 shrink-0 shadow-2xs">
          <img
            src="https://images.unsplash.com/photo-1541888946425-d0fbb186156f?w=200&h=240&fit=crop"
            alt={siteName}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Site Details */}
        <div className="flex-1 min-w-0 space-y-1">
          <div>
            <h3 className="text-sm font-black text-slate-900 truncate leading-tight">
              {siteName}
            </h3>
            <p className="text-[11px] font-medium text-slate-500 leading-tight">
              {projectType}
            </p>
          </div>

          <div className="pt-1.5 space-y-1 text-[11px] text-slate-600 border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <Building2 size={12} className="text-slate-400 shrink-0" />
              <span className="text-slate-500">Client:</span>
              <span className="font-semibold text-slate-900 truncate">{client}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Calendar size={12} className="text-slate-400 shrink-0" />
              <span className="text-slate-500">Start Date:</span>
              <span className="font-semibold text-slate-800">{startDate}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Calendar size={12} className="text-slate-400 shrink-0" />
              <span className="text-slate-500">End Date:</span>
              <span className="font-semibold text-slate-800">{endDate}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <User size={12} className="text-slate-400 shrink-0" />
              <span className="text-slate-500">Supervisor:</span>
              <span className="font-bold text-slate-900 truncate">{supervisor}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
