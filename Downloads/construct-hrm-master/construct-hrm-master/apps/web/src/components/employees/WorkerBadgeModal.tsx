import { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  Printer,
  HardHat,
  ShieldCheck,
  Building2,
  Phone,
  QrCode,
  Users,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface WorkerBadgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee?: any | null;
  allEmployees?: any[];
}

export function WorkerBadgeModal({
  isOpen,
  onClose,
  employee,
  allEmployees = [],
}: WorkerBadgeModalProps) {
  const [mode, setMode] = useState<'SINGLE' | 'BATCH'>(employee ? 'SINGLE' : 'BATCH');
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  const targetList = useMemo(
    () => (mode === 'SINGLE' && employee ? [employee] : allEmployees),
    [mode, employee, allEmployees]
  );

  // Generate QR codes for employees
  useEffect(() => {
    if (!isOpen || targetList.length === 0) return;

    let isMounted = true;
    async function generateCodes() {
      const map: Record<string, string> = {};
      for (const emp of targetList) {
        if (!emp?.code) continue;
        try {
          const url = await QRCode.toDataURL(emp.code, {
            width: 220,
            margin: 1,
            color: {
              dark: '#0f172a',
              light: '#ffffff',
            },
          });
          map[emp.id] = url;
        } catch (err) {
          console.error('Failed to generate QR for employee:', emp.code, err);
        }
      }
      if (isMounted) {
        setQrMap(map);
      }
    }

    generateCodes();
    return () => {
      isMounted = false;
    };
  }, [isOpen, mode, employee, allEmployees, targetList]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Worker Biometric ID Badge & QR Pass"
      description="Printable site entry badges with high-density QR codes for rapid supervisor gate kiosk scanning."
      maxWidth="xl"
    >
      <div className="space-y-4">
        {/* Controls */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {employee && (
              <button
                type="button"
                onClick={() => setMode('SINGLE')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  mode === 'SINGLE'
                    ? 'bg-amber-500 text-slate-950 shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Selected Worker ({employee.firstName})
              </button>
            )}
            <button
              type="button"
              onClick={() => setMode('BATCH')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                mode === 'BATCH'
                  ? 'bg-amber-500 text-slate-950 shadow-2xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Users size={13} />
              <span>All Site Workforce ({allEmployees.length} Badges)</span>
            </button>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={handlePrint}
            leftIcon={<Printer size={14} />}
          >
            Print ID Cards
          </Button>
        </div>

        {/* Printable Badges Container */}
        <div className="max-h-[500px] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {targetList.map((emp) => {
              const qrDataUrl = qrMap[emp.id];
              return (
                <div
                  key={emp.id}
                  className="bg-white rounded-2xl border-2 border-slate-800 shadow-md p-4 relative overflow-hidden flex flex-col justify-between"
                  style={{ minHeight: '260px' }}
                >
                  {/* Security Top Accent Stripe */}
                  <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600"></div>

                  {/* Header of Badge */}
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 pt-1">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-md bg-slate-950 text-amber-400 flex items-center justify-center font-black text-xs">
                          <HardHat size={14} />
                        </div>
                        <div>
                          <h4 className="text-xs font-extrabold text-slate-900 tracking-tight leading-none">
                            BUILD<span className="text-amber-600">HRM</span>
                          </h4>
                          <span className="text-[9px] font-bold text-slate-400 tracking-wider uppercase">
                            SITE ACCESS PASS
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <ShieldCheck size={11} />
                        <span>VERIFIED</span>
                      </div>
                    </div>

                    {/* Middle Section: Avatar + Details + QR */}
                    <div className="flex items-center gap-3.5 my-3">
                      {/* Avatar */}
                      <div className="w-14 h-14 rounded-xl bg-slate-900 text-amber-400 font-black flex items-center justify-center text-lg border-2 border-slate-700 shadow-xs shrink-0">
                        {emp.firstName?.[0] || 'W'}{emp.lastName?.[0] || ''}
                      </div>

                      {/* Worker Metadata */}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-black text-slate-900 truncate">
                          {emp.firstName} {emp.lastName}
                        </h3>
                        <p className="text-xs font-mono font-bold text-amber-700 tracking-wide">
                          ID: {emp.code}
                        </p>
                        <p className="text-[11px] text-slate-600 font-semibold truncate flex items-center gap-1 mt-0.5">
                          <HardHat size={11} className="text-slate-400 shrink-0" />
                          <span>{emp.trade?.name || 'General Construction'}</span>
                        </p>
                        <p className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                          <Building2 size={10} className="text-slate-400 shrink-0" />
                          <span>{emp.contractor?.name || 'Direct Workforce'}</span>
                        </p>
                      </div>

                      {/* QR Code */}
                      <div className="w-20 h-20 bg-white p-1 rounded-xl border border-slate-300 flex items-center justify-center shrink-0 shadow-2xs">
                        {qrDataUrl ? (
                          <img
                            src={qrDataUrl}
                            alt={`QR for ${emp.code}`}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <QrCode size={24} className="text-slate-300 animate-pulse" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Badge Footer */}
                  <div className="border-t border-dashed border-slate-200 pt-2 flex items-center justify-between text-[9px] text-slate-500 font-mono">
                    <span className="flex items-center gap-1">
                      <Phone size={9} />
                      {emp.phone || 'Site Emergency Only'}
                    </span>
                    <span className="font-bold text-slate-700 uppercase">
                      Gate Scan Ready
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
