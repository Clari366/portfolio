import { MapPin, ArrowUpRight } from 'lucide-react';

interface SitePin {
  name: string;
  workers: number;
  status: 'active' | 'risk' | 'delayed';
  top: string;
  left: string;
  pinBg: string;
  pinText: string;
}

const SITE_PINS: SitePin[] = [
  {
    name: 'Green Heights',
    workers: 120,
    status: 'active',
    top: '15%',
    left: '52%',
    pinBg: 'bg-emerald-500',
    pinText: 'text-emerald-700',
  },
  {
    name: 'City Mall',
    workers: 98,
    status: 'active',
    top: '48%',
    left: '18%',
    pinBg: 'bg-blue-600',
    pinText: 'text-blue-700',
  },
  {
    name: 'Riverside Villas',
    workers: 85,
    status: 'risk',
    top: '32%',
    left: '68%',
    pinBg: 'bg-amber-500',
    pinText: 'text-amber-700',
  },
  {
    name: 'Warehouse',
    workers: 68,
    status: 'delayed',
    top: '68%',
    left: '60%',
    pinBg: 'bg-rose-500',
    pinText: 'text-rose-700',
  },
];

export function PmActiveSitesMapCard() {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-slate-900">Active Sites</h2>
        <a
          href="#site-map"
          className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
        >
          <span>View Map</span>
          <ArrowUpRight size={13} />
        </a>
      </div>

      {/* Stylized Vector Map Container */}
      <div className="relative w-full h-[260px] rounded-xl overflow-hidden border border-slate-200/80 bg-slate-50 flex items-center justify-center">
        {/* SVG City Roads & Water Landscape */}
        <svg
          viewBox="0 0 400 300"
          className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
        >
          {/* Background land tint */}
          <rect width="400" height="300" fill="#F8FAFC" />

          {/* Green parks */}
          <path
            d="M 20 20 Q 80 40 100 120 T 180 140 T 120 240 Q 60 220 20 200 Z"
            fill="#ECFDF5"
            opacity="0.8"
          />
          <path
            d="M 280 20 Q 340 30 380 90 T 360 200 Q 300 240 260 180 Z"
            fill="#ECFDF5"
            opacity="0.8"
          />

          {/* River / Water body */}
          <path
            d="M 0 60 Q 120 80 190 150 T 220 300"
            fill="none"
            stroke="#E0F2FE"
            strokeWidth="28"
            strokeLinecap="round"
          />
          <path
            d="M 0 60 Q 120 80 190 150 T 220 300"
            fill="none"
            stroke="#BAE6FD"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Highways / Primary Arteries */}
          <path
            d="M 50 0 L 350 300"
            stroke="#E2E8F0"
            strokeWidth="6"
            fill="none"
          />
          <path
            d="M 0 180 L 400 160"
            stroke="#E2E8F0"
            strokeWidth="5"
            fill="none"
          />
          <path
            d="M 260 0 L 120 300"
            stroke="#F1F5F9"
            strokeWidth="4"
            fill="none"
          />
          <path
            d="M 0 240 Q 200 220 400 250"
            stroke="#E2E8F0"
            strokeWidth="4"
            fill="none"
          />

          {/* Secondary Street Grid lines */}
          <line x1="80" y1="0" x2="80" y2="300" stroke="#F1F5F9" strokeWidth="1.5" />
          <line x1="160" y1="0" x2="160" y2="300" stroke="#F1F5F9" strokeWidth="1.5" />
          <line x1="240" y1="0" x2="240" y2="300" stroke="#F1F5F9" strokeWidth="1.5" />
          <line x1="320" y1="0" x2="320" y2="300" stroke="#F1F5F9" strokeWidth="1.5" />
          <line x1="0" y1="90" x2="400" y2="90" stroke="#F1F5F9" strokeWidth="1.5" />
          <line x1="0" y1="210" x2="400" y2="210" stroke="#F1F5F9" strokeWidth="1.5" />
        </svg>

        {/* Site Pins on Map */}
        {SITE_PINS.map((pin) => (
          <div
            key={pin.name}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 p-1 px-2 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-md hover:scale-105 transition-transform cursor-pointer z-10"
            style={{ top: pin.top, left: pin.left }}
          >
            <div className={`w-5 h-5 rounded-lg ${pin.pinBg} text-white flex items-center justify-center shrink-0 shadow-xs`}>
              <MapPin size={11} className="stroke-[3]" />
            </div>
            <div className="leading-tight pr-0.5">
              <div className="text-[10px] font-black text-slate-900 truncate max-w-[85px]">
                {pin.name}
              </div>
              <div className="text-[9px] font-semibold text-slate-500">
                {pin.workers} workers
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Map Legend Footer */}
      <div className="flex items-center justify-between mt-3 text-[11px] font-medium text-slate-600 px-1">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Active Site</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          <span>At Risk</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-rose-500" />
          <span>Delayed</span>
        </div>
      </div>
    </div>
  );
}
