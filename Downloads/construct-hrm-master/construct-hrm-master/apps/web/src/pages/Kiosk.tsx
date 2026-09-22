import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import jsQR from 'jsqr';
import { apiClient } from '../lib/api-client';
import { enqueueOfflinePunch } from '../lib/offline-queue';
import { useOfflineSync } from '../lib/useOfflineSync';
import {
  Camera,
  CameraOff,
  QrCode,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Clock,
  Volume2,
  VolumeX,
  Keyboard,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';

interface RecentPunchLog {
  id: string;
  workerName: string;
  employeeCode: string;
  trade: string;
  punchType: 'IN' | 'OUT';
  time: string;
  isOffline: boolean;
  status: 'VERIFIED' | 'QUEUED' | 'ERROR';
  errorMessage?: string;
}

export function Kiosk() {
  const { isOnline, pendingCount } = useOfflineSync();

  // State
  const [punchType, setPunchType] = useState<'IN' | 'OUT'>('IN');
  const [selectedSiteId, setSelectedSiteId] = useState<string>('');
  const [isCameraActive, setIsCameraActive] = useState<boolean>(true);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const [manualCode, setManualCode] = useState<string>('');
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>('');
  const [isFlashing, setIsFlashing] = useState<boolean>(false);
  const [recentPunches, setRecentPunches] = useState<RecentPunchLog[]>([]);
  const [lastScannedResult, setLastScannedResult] = useState<{
    workerName: string;
    employeeCode: string;
    trade: string;
    punchType: 'IN' | 'OUT';
    timestamp: Date;
    isOffline: boolean;
  } | null>(null);
  const [scanMessage, setScanMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isProcessingRef = useRef<boolean>(false);
  const lastCodeScannedRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const animationFrameIdRef = useRef<number | null>(null);

  // Fetch employees to resolve QR codes
  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: async () => apiClient<any[]>('/employees'),
  });

  // Fetch projects/sites
  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => apiClient<any[]>('/projects'),
  });

  const effectiveSiteId = selectedSiteId || projects[0]?.id || '';

  // Web Audio Synthesizer (100% offline, zero audio assets required)
  const playFeedbackTone = useCallback((type: 'SUCCESS' | 'ERROR' | 'OFFLINE') => {
    if (!audioEnabled || typeof window === 'undefined') return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'SUCCESS') {
        // High ascending double-chirp (880Hz -> 1320Hz)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
        osc.start();
        osc.stop(ctx.currentTime + 0.2);
      } else if (type === 'OFFLINE') {
        // Double tone (660Hz -> 880Hz)
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(660, ctx.currentTime);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.09);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      } else {
        // Low error buzz (220Hz)
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, ctx.currentTime);
        gain.gain.setValueAtTime(0.35, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      }
    } catch {
      // Ignored
    }

    // Haptic feedback
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      if (type === 'SUCCESS') navigator.vibrate(100);
      else if (type === 'OFFLINE') navigator.vibrate([80, 50, 80]);
      else navigator.vibrate([200, 100, 200]);
    }
  }, [audioEnabled]);

  // Capture current live webcam frame
  const captureKioskPhoto = useCallback((): string | null => {
    try {
      const video = videoRef.current;
      if (!video) return null;

      // Visual flash animation
      setIsFlashing(true);
      setTimeout(() => setIsFlashing(false), 180);

      const width = video.videoWidth || video.clientWidth || 640;
      const height = video.videoHeight || video.clientHeight || 480;

      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.drawImage(video, 0, 0, width, height);
      return canvas.toDataURL('image/jpeg', 0.85);
    } catch {
      return null;
    }
  }, []);

  // Execute punch (Online or Offline Queue)
  const processWorkerPunch = useCallback(async (codeOrId: string, customPhoto?: string) => {
    const rawVal = codeOrId.trim();
    if (!rawVal) return;

    // Cooldown check (ignore same code within 2 seconds)
    const now = Date.now();
    if (
      lastCodeScannedRef.current.code.toLowerCase() === rawVal.toLowerCase() &&
      now - lastCodeScannedRef.current.time < 2000
    ) {
      return;
    }
    lastCodeScannedRef.current = { code: rawVal, time: now };

    // Resolve employee
    let matchedEmp = employees.find(
      (e: any) =>
        e.code?.toLowerCase() === rawVal.toLowerCase() ||
        e.id?.toLowerCase() === rawVal.toLowerCase()
    );

    // If payload was JSON
    if (!matchedEmp && rawVal.startsWith('{')) {
      try {
        const parsed = JSON.parse(rawVal);
        matchedEmp = employees.find(
          (e: any) =>
            (parsed.code && e.code?.toLowerCase() === parsed.code.toLowerCase()) ||
            (parsed.id && e.id?.toLowerCase() === parsed.id.toLowerCase())
        );
      } catch {
        // not JSON
      }
    }

    if (!matchedEmp) {
      playFeedbackTone('ERROR');
      setScanMessage({
        text: `Unrecognized worker badge: "${rawVal}". Please verify enrollment in Roster.`,
        type: 'error',
      });
      return;
    }

    const workerName = `${matchedEmp.firstName} ${matchedEmp.lastName}`;
    const tradeName = matchedEmp.trade?.name || 'General Construction';
    const siteObj = projects.find((p: any) => p.id === effectiveSiteId);
    const photo = customPhoto || (isCameraActive ? captureKioskPhoto() : undefined);

    // Try online punch first if network is up
    if (navigator.onLine) {
      try {
        await apiClient(`/attendance/punch/${matchedEmp.id}`, {
          method: 'POST',
          body: JSON.stringify({
            punchType,
            punchTime: new Date().toISOString(),
            siteId: effectiveSiteId || undefined,
            deviceInfo: photo ? 'Supervisor Gate Kiosk (Face Capture)' : 'Supervisor Gate Kiosk (Rapid QR)',
            faceImageBase64: photo,
          }),
        });

        playFeedbackTone('SUCCESS');
        setLastScannedResult({
          workerName,
          employeeCode: matchedEmp.code,
          trade: tradeName,
          punchType,
          timestamp: new Date(),
          isOffline: false,
        });
        setScanMessage({
          text: `Verified ${punchType}: ${workerName} (${matchedEmp.code})`,
          type: 'success',
        });

        setRecentPunches((prev) => [
          {
            id: `punch_${Date.now()}`,
            workerName,
            employeeCode: matchedEmp.code,
            trade: tradeName,
            punchType,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            isOffline: false,
            status: 'VERIFIED',
          },
          ...prev.slice(0, 9),
        ]);
        return;
      } catch (err: any) {
        console.warn('Online punch failed, falling back to offline IndexedDB queue:', err);
      }
    }

    // Offline fallback queue
    try {
      await enqueueOfflinePunch({
        employeeId: matchedEmp.id,
        employeeCode: matchedEmp.code,
        workerName,
        tradeName,
        punchType,
        punchTime: new Date().toISOString(),
        siteId: effectiveSiteId || undefined,
        siteName: siteObj?.name,
        deviceInfo: 'Supervisor Gate Kiosk (Offline Stored)',
      });

      playFeedbackTone('OFFLINE');
      setLastScannedResult({
        workerName,
        employeeCode: matchedEmp.code,
        trade: tradeName,
        punchType,
        timestamp: new Date(),
        isOffline: true,
      });
      setScanMessage({
        text: `Offline Saved ${punchType}: ${workerName} (${matchedEmp.code}) — Auto-sync pending`,
        type: 'info',
      });

      setRecentPunches((prev) => [
        {
          id: `punch_${Date.now()}`,
          workerName,
          employeeCode: matchedEmp.code,
          trade: tradeName,
          punchType,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          isOffline: true,
          status: 'QUEUED',
        },
        ...prev.slice(0, 9),
      ]);
    } catch (e: any) {
      playFeedbackTone('ERROR');
      setScanMessage({
        text: `Failed to queue punch offline: ${e.message}`,
        type: 'error',
      });
    }
  }, [employees, punchType, effectiveSiteId, projects, playFeedbackTone]);

  // Start Camera
  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access not supported by this browser. Please use manual entry below.');
      return;
    }

    try {
      let stream: MediaStream;
      try {
        // Prefer back camera for kiosk scanning if available
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        // Fallback for laptop webcams / desktop devices
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsCameraActive(true);
    } catch (err: any) {
      console.error('Camera initialization failed:', err);
      setCameraError(
        err.name === 'NotAllowedError'
          ? 'Camera permission denied. Please allow camera access in browser settings.'
          : 'Unable to start camera. Please verify device camera is available.'
      );
      setIsCameraActive(false);
    }
  }, []);

  // Stop Camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (animationFrameIdRef.current) {
      cancelAnimationFrame(animationFrameIdRef.current);
      animationFrameIdRef.current = null;
    }
    setIsCameraActive(false);
  }, []);

  // Scanning loop (Continuous rapid detection)
  useEffect(() => {
    if (!isCameraActive) return;

    let active = true;

    async function scanFrame() {
      if (!active || !videoRef.current || videoRef.current.readyState < 2) {
        animationFrameIdRef.current = requestAnimationFrame(scanFrame);
        return;
      }

      const video = videoRef.current;

      // 1. Try native BarcodeDetector if available
      let detectedValue: string | null = null;
      if ('BarcodeDetector' in window) {
        try {
          const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
          const barcodes = await detector.detect(video);
          if (barcodes.length > 0 && barcodes[0].rawValue) {
            detectedValue = barcodes[0].rawValue;
          }
        } catch {
          // Fall back to canvas
        }
      }

      // 2. Canvas fallback using jsQR
      if (!detectedValue && canvasRef.current && video.videoWidth > 0 && video.videoHeight > 0) {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const qrCode = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });
          if (qrCode && qrCode.data) {
            detectedValue = qrCode.data;
          }
        }
      }

      if (detectedValue && !isProcessingRef.current) {
        isProcessingRef.current = true;
        await processWorkerPunch(detectedValue);
        // Small delay between scanning frames to avoid CPU churn
        setTimeout(() => {
          isProcessingRef.current = false;
        }, 800);
      }

      if (active) {
        animationFrameIdRef.current = requestAnimationFrame(scanFrame);
      }
    }

    let isMounted = true;
    async function initializeScanner() {
      await startCamera();
      if (isMounted) {
        animationFrameIdRef.current = requestAnimationFrame(scanFrame);
      }
    }
    void initializeScanner();

    return () => {
      active = false;
      isMounted = false;
      stopCamera();
    };
  }, [isCameraActive, startCamera, stopCamera, processWorkerPunch]);

  // Handle Manual Code Submit
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) {
      processWorkerPunch(manualCode.trim());
      setManualCode('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Banner & Mode Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Supervisor Gate Kiosk
            </h1>
            <Badge variant="warning" size="sm" dot>
              RAPID SCAN
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Continuous camera badge scanner for high-volume entry/exit shift changeovers.
          </p>
        </div>

        {/* Status Indicators */}
        <div className="flex items-center gap-2.5">
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
              !isOnline
                ? 'bg-rose-50 border-rose-300 text-rose-700 animate-pulse'
                : pendingCount > 0
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            {!isOnline ? (
              <WifiOff size={13} />
            ) : pendingCount > 0 ? (
              <Wifi size={13} className="text-amber-600" />
            ) : (
              <Wifi size={13} />
            )}
            <span>
              {!isOnline
                ? `Offline Mode (${pendingCount} Queued)`
                : pendingCount > 0
                ? `${pendingCount} Queued to Sync`
                : 'Online Auto-Sync'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setAudioEnabled(!audioEnabled)}
            className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              audioEnabled
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-slate-100 border-slate-200 text-slate-400'
            }`}
            title="Toggle Audio Feedback"
          >
            {audioEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        </div>
      </div>

      {/* Primary Kiosk Configuration Bar */}
      <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 shadow-md flex flex-wrap items-center justify-between gap-4">
        {/* Punch Type Selector (IN vs OUT) */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Gate Direction:
          </span>
          <div className="inline-flex bg-slate-800 p-1 rounded-xl border border-slate-700">
            <button
              type="button"
              onClick={() => setPunchType('IN')}
              className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all ${
                punchType === 'IN'
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              ENTRY (PUNCH IN)
            </button>
            <button
              type="button"
              onClick={() => setPunchType('OUT')}
              className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all ${
                punchType === 'OUT'
                  ? 'bg-blue-500 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              EXIT (PUNCH OUT)
            </button>
          </div>
        </div>

        {/* Site Location Selector */}
        <div className="flex items-center gap-2 text-xs">
          <Building2 size={15} className="text-amber-400 shrink-0" />
          <span className="font-bold text-slate-400 uppercase tracking-wider">Site Gate:</span>
          <select
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-bold text-white outline-none focus:ring-2 focus:ring-amber-500"
            value={effectiveSiteId}
            onChange={(e) => setSelectedSiteId(e.target.value)}
          >
            {projects.map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main View: Camera Viewfinder & Live Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Camera Viewfinder & Manual Input (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative rounded-2xl bg-black overflow-hidden border-2 border-slate-800 shadow-xl aspect-video sm:aspect-[4/3] flex items-center justify-center">
            {/* Shutter flash animation overlay */}
            <div
              className={`absolute inset-0 bg-white z-50 transition-opacity duration-200 pointer-events-none ${
                isFlashing ? 'opacity-95' : 'opacity-0'
              }`}
            />

            {/* Live Video View */}
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${!isCameraActive ? 'hidden' : ''}`}
            />

            {/* Hidden canvas for jsQR analysis */}
            <canvas ref={canvasRef} className="hidden" />

            {/* Scanner Reticle Overlay */}
            {isCameraActive && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-8">
                <div className="w-56 h-56 sm:w-64 sm:h-64 border-2 border-dashed border-amber-400/90 rounded-3xl relative animate-pulse shadow-lg flex items-center justify-center">
                  <div className="w-full h-0.5 bg-amber-400/70 absolute shadow-amber-400 shadow-sm animate-bounce"></div>
                  <span className="absolute -bottom-8 text-[11px] font-mono font-bold text-white/90 bg-slate-950/80 px-2.5 py-1 rounded-full border border-slate-700">
                    Align Worker QR Badge or Face Here
                  </span>
                </div>
              </div>
            )}

            {/* Camera Inactive or Error */}
            {(!isCameraActive || cameraError) && (
              <div className="p-6 text-center text-slate-400 space-y-3">
                <CameraOff size={36} className="mx-auto text-slate-500" />
                <p className="text-xs font-semibold text-slate-300 max-w-sm">
                  {cameraError || 'Camera is currently paused.'}
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={startCamera}
                  leftIcon={<Camera size={14} />}
                >
                  Restart Camera
                </Button>
              </div>
            )}

            {/* Top Viewfinder Badge */}
            <div className="absolute top-3 left-3 flex items-center gap-2 pointer-events-none">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping"></span>
              <span className="text-[10px] font-mono font-bold text-white bg-black/60 px-2 py-0.5 rounded-md backdrop-blur-xs">
                LIVE GATE SCANNER
              </span>
            </div>

            {/* Camera toggle control */}
            <button
              type="button"
              onClick={isCameraActive ? stopCamera : startCamera}
              className="absolute top-3 right-3 p-2 rounded-xl bg-black/60 text-white hover:bg-black/80 transition-colors border border-white/10 text-xs flex items-center gap-1"
            >
              {isCameraActive ? <CameraOff size={15} /> : <Camera size={15} />}
            </button>
          </div>

          {/* Quick Worker Selection & Capture Punch Bar */}
          <div className="p-3.5 bg-white border border-slate-200/90 rounded-xl shadow-xs space-y-2.5">
            <div className="flex flex-col sm:flex-row items-center gap-2">
              <div className="relative flex-1 w-full">
                <select
                  value={selectedWorkerId}
                  onChange={(e) => {
                    setSelectedWorkerId(e.target.value);
                    if (e.target.value) setManualCode(e.target.value);
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                >
                  <option value="">-- Quick select enrolled worker to snap --</option>
                  {employees.map((emp: any) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.code}) — {emp.trade?.name || 'General Construction'}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                type="button"
                variant="primary"
                size="md"
                className="w-full sm:w-auto shrink-0 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
                onClick={() => {
                  const target = selectedWorkerId || manualCode.trim() || (employees[0]?.id ?? '');
                  if (target) {
                    const snapped = captureKioskPhoto();
                    processWorkerPunch(target, snapped || undefined);
                  }
                }}
                disabled={!isCameraActive && !manualCode.trim() && !selectedWorkerId}
                leftIcon={<Camera size={14} />}
              >
                📸 Capture Face & Punch
              </Button>
            </div>

            <form onSubmit={handleManualSubmit} className="flex items-center gap-2 pt-1 border-t border-slate-100">
              <div className="relative flex-1">
                <Keyboard size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Or enter Worker ID manually (e.g. EMP-1042)..."
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs sm:text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                />
              </div>
              <Button type="submit" variant="secondary" size="md" disabled={!manualCode.trim()}>
                Record Punch
              </Button>
            </form>
          </div>

          {/* Scan Notice Alert */}
          {scanMessage && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-top-2 ${
                scanMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : scanMessage.type === 'info'
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {scanMessage.type === 'success' ? (
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              ) : scanMessage.type === 'info' ? (
                <ShieldCheck size={16} className="text-amber-600 shrink-0" />
              ) : (
                <AlertTriangle size={16} className="text-rose-600 shrink-0" />
              )}
              <span>{scanMessage.text}</span>
            </div>
          )}
        </div>

        {/* Right Column: Instant Verification Card & Live Activity (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Worker Verification Card (Large, High Visibility) */}
          <Card
            className={`border-2 transition-all ${
              lastScannedResult
                ? lastScannedResult.isOffline
                  ? 'border-amber-400 bg-amber-50/30'
                  : 'border-emerald-500 bg-emerald-50/20 shadow-md ring-4 ring-emerald-500/10'
                : 'border-slate-200'
            }`}
          >
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-xs uppercase tracking-wider text-slate-400">
                Latest Gate Verification
              </CardTitle>
              {lastScannedResult && (
                <Badge
                  variant={lastScannedResult.isOffline ? 'warning' : 'success'}
                  size="sm"
                  dot
                >
                  {lastScannedResult.isOffline ? 'OFFLINE QUEUED' : 'VERIFIED ONLINE'}
                </Badge>
              )}
            </CardHeader>
            <CardContent className="pt-4">
              {lastScannedResult ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-slate-950 text-amber-400 font-black flex items-center justify-center text-xl shadow-md shrink-0">
                      {lastScannedResult.workerName[0]}
                    </div>
                    <div className="min-w-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider mb-1 ${
                          lastScannedResult.punchType === 'IN'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        GATE {lastScannedResult.punchType === 'IN' ? 'CHECK-IN' : 'CHECK-OUT'}
                      </span>
                      <h3 className="text-base font-black text-slate-900 truncate">
                        {lastScannedResult.workerName}
                      </h3>
                      <p className="text-xs font-mono font-bold text-amber-700">
                        {lastScannedResult.employeeCode}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-white p-3 rounded-xl border border-slate-200/80">
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase font-bold">Trade</span>
                      <span className="font-semibold text-slate-800 truncate block">
                        {lastScannedResult.trade}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase font-bold">Punch Time</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {lastScannedResult.timestamp.toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center text-slate-400 space-y-2">
                  <QrCode size={32} className="mx-auto text-slate-300 animate-pulse" />
                  <p className="text-xs font-medium text-slate-500">
                    Awaiting worker badge scan. Point camera at badge or enter code.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Gate Activity Ticker */}
          <Card>
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Clock size={15} className="text-slate-400" />
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Gate Activity Ticker
                </CardTitle>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {recentPunches.length} Scanned
              </span>
            </CardHeader>
            <CardContent className="pt-3">
              {recentPunches.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  No check-ins recorded in this session.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {recentPunches.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-slate-100 flex items-center justify-between text-xs transition-colors"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            item.punchType === 'IN' ? 'bg-emerald-500' : 'bg-blue-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">
                            {item.workerName}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono">
                            {item.employeeCode} • {item.trade}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Badge
                          variant={item.isOffline ? 'warning' : 'success'}
                          size="sm"
                        >
                          {item.isOffline ? 'Queued' : 'Synced'}
                        </Badge>
                        <span className="text-[10px] font-mono text-slate-500">
                          {item.time}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
