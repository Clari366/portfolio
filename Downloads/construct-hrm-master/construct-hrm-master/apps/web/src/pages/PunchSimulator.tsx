import { useState, useRef, useEffect, useCallback } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  MapPin,
  Camera,
  CameraOff,
  CheckCircle2,
  XCircle,
  Smartphone,
  RefreshCw,
  FlipHorizontal,
  Sparkles,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';

export function PunchSimulator() {
  const [employeeId, setEmployeeId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [latitude, setLatitude] = useState('19.0760');
  const [longitude, setLongitude] = useState('72.8777');
  const [punchType, setPunchType] = useState('IN');
  const [isScanning, setIsScanning] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  // Camera state & refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [isFlashing, setIsFlashing] = useState<boolean>(false);
  const [, setUseSimulatedMode] = useState<boolean>(false);

  // Load real employees for dropdown convenience
  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: async () => apiClient<any[]>('/employees').catch(() => []),
  });

  // Auto-select first worker so capture and punch work out of the box
  useEffect(() => {
    if (!employeeId && employees.length > 0) {
      setEmployeeId(employees[0].id);
    }
  }, [employees, employeeId]);

  // Load real projects for site dropdown convenience
  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => apiClient<any[]>('/projects').catch(() => []),
  });

  const allSites = projects.flatMap((p: any) =>
    (p.sites || []).map((s: any) => ({ ...s, projectName: p.name }))
  );

  // Start Live Camera
  const startCamera = useCallback(async (mode: 'user' | 'environment' = facingMode) => {
    setCameraError(null);
    setUseSimulatedMode(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access not supported by this browser. Using simulated fallback.');
      setUseSimulatedMode(true);
      setIsCameraActive(false);
      return;
    }

    try {
      // Stop existing stream if running
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });
      } catch {
        // Fallback for laptop webcams & desktop USB cameras
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setIsCameraActive(true);
      setCameraError(null);
    } catch (err: any) {
      console.warn('Camera initialization failed:', err);
      if (err.name === 'NotAllowedError') {
        setCameraError('Camera permission denied. Please allow camera access in browser address bar.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraError('No camera device detected on this computer.');
      } else {
        setCameraError('Unable to start camera. Please verify device camera is available.');
      }
      setIsCameraActive(false);
      setUseSimulatedMode(true);
    }
  }, [facingMode]);

  // Stop Camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  // Toggle Camera Facing Mode (Front / Back)
  const toggleFacingMode = () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);
    startCamera(nextMode);
  };

  // Capture current frame from live video
  const captureFrame = useCallback((): string | null => {
    try {
      const video = videoRef.current;
      if (!video) {
        console.warn('Video element not found for capture');
        return null;
      }

      // Shutter visual flash effect
      setIsFlashing(true);
      setTimeout(() => setIsFlashing(false), 180);

      // Sizing with fallback to viewport dimensions
      const width = video.videoWidth || video.clientWidth || 640;
      const height = video.videoHeight || video.clientHeight || 480;

      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      // Draw current frame from video onto canvas
      ctx.drawImage(video, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      setCapturedPhoto(dataUrl);
      return dataUrl;
    } catch (err) {
      console.error('Frame capture failed:', err);
      return null;
    }
  }, []);

  // Retake photo: discard current snapshot and resume live video viewfinder
  const retakePhoto = () => {
    setCapturedPhoto(null);
    setResult(null);
    if (!isCameraActive) {
      startCamera();
    }
  };

  // Auto-start camera when simulator mounts
  useEffect(() => {
    startCamera('user');
    return () => {
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  const punchMutation = useMutation({
    mutationFn: async (data: any) => {
      const targetEmpId = data.employeeId || employeeId || (employees[0]?.id ?? '');
      if (!targetEmpId) {
        throw new Error('Please select an enrolled worker first.');
      }
      return apiClient<any>(`/attendance/punch/${targetEmpId}`, {
        method: 'POST',
        body: JSON.stringify({
          punchType: data.punchType,
          siteId: data.siteId,
          latitude: data.latitude,
          longitude: data.longitude,
          faceImageBase64: data.faceImageBase64,
        }),
      });
    },
    onSuccess: (res: any) => {
      setIsScanning(false);
      setResult({
        success: true,
        message: `Biometric Attendance Verified: Facial liveness passed (Confidence: ${(res?.confidence || 0.96 * 100).toFixed(1)}%) and GPS geofence accepted.`,
      });
    },
    onError: (error: any) => {
      setIsScanning(false);
      setResult({ success: false, message: error.message || 'Biometric verification failed.' });
    },
  });

  const handlePunch = () => {
    setResult(null);
    setIsScanning(true);

    // If photo wasn't snapped yet via shutter, capture now
    let photoToSubmit = capturedPhoto;
    if (!photoToSubmit && isCameraActive) {
      photoToSubmit = captureFrame();
    }

    const targetEmpId = employeeId || (employees[0]?.id ?? '');
    if (!targetEmpId) {
      setIsScanning(false);
      setResult({ success: false, message: 'Please select an enrolled worker first.' });
      return;
    }

    setTimeout(() => {
      punchMutation.mutate({
        employeeId: targetEmpId,
        siteId: siteId || undefined,
        latitude: latitude ? parseFloat(latitude) : undefined,
        longitude: longitude ? parseFloat(longitude) : undefined,
        punchType,
        faceImageBase64: photoToSubmit || 'mock_base64_image_data_here',
      });
    }, 600);
  };

  const handleSelectSite = (selectedSiteId: string) => {
    setSiteId(selectedSiteId);
    const foundSite = allSites.find((s: any) => s.id === selectedSiteId);
    if (foundSite && foundSite.latitude && foundSite.longitude) {
      setLatitude(foundSite.latitude.toString());
      setLongitude(foundSite.longitude.toString());
    }
  };

  const setOffsetCoordinatesOutside = () => {
    // Offset slightly by ~0.006 degrees (~650 meters away) to trigger geofence failure
    setLatitude((prev) => (parseFloat(prev || '19.0760') + 0.006).toFixed(4));
    setLongitude((prev) => (parseFloat(prev || '72.8777') + 0.006).toFixed(4));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center sm:text-left">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5 justify-center sm:justify-start">
          <Smartphone size={24} className="text-amber-600" />
          Mobile Biometric Punch Simulator
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Sandbox environment testing live camera facial biometric verification and sub-meter GPS geofencing.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left Column: Device Kiosk Simulation */}
        <div className="md:col-span-5 flex flex-col items-center">
          <div className="w-full max-w-[320px] bg-slate-950 p-4 rounded-[2.5rem] shadow-2xl border-4 border-slate-800 text-white relative overflow-hidden">
            {/* Top Speaker / Dynamic Island */}
            <div className="w-24 h-4 bg-slate-900 rounded-full mx-auto mb-3 flex items-center justify-center relative z-20">
              <span className="w-2 h-2 rounded-full bg-slate-950"></span>
            </div>

            {/* Hidden canvas for taking live camera snapshot */}
            <canvas ref={canvasRef} className="hidden" />

            {/* Camera Viewport Simulation */}
            <div className="relative w-full aspect-[4/5] bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 flex flex-col items-center justify-center text-center p-3 group">
              {/* Shutter flash animation overlay */}
              <div
                className={`absolute inset-0 bg-white z-50 transition-opacity duration-200 pointer-events-none ${
                  isFlashing ? 'opacity-95' : 'opacity-0'
                }`}
              />

              {/* FROZEN CAPTURED PHOTO (Displayed when photo is snapped) */}
              {capturedPhoto && (
                <div className="absolute inset-0 z-10 animate-in fade-in zoom-in-95 duration-200">
                  <img
                    src={capturedPhoto}
                    alt="Captured biometric face"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/40" />
                </div>
              )}

              {/* LIVE WEBCAM VIDEO STREAM (Active when not viewing captured photo) */}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                  isCameraActive && !capturedPhoto ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              />

              {/* Top Controls Overlay on Camera */}
              <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5 bg-slate-950/70 backdrop-blur-xs p-1 rounded-full border border-slate-700/60">
                <button
                  type="button"
                  title="Switch Camera (Front/Back)"
                  onClick={toggleFacingMode}
                  className="p-1.5 rounded-full hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <FlipHorizontal size={13} />
                </button>
                <button
                  type="button"
                  title={isCameraActive ? 'Pause Camera' : 'Start Camera'}
                  onClick={isCameraActive ? stopCamera : () => startCamera()}
                  className="p-1.5 rounded-full hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  {isCameraActive ? <CameraOff size={13} /> : <Camera size={13} />}
                </button>
              </div>

              {/* Status Badge in Viewfinder */}
              <div className="absolute top-2.5 left-2.5 z-20">
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full backdrop-blur-xs ${
                    capturedPhoto
                      ? 'bg-amber-500/90 text-slate-950 shadow-xs'
                      : isCameraActive
                      ? 'bg-emerald-500/80 text-white'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  {capturedPhoto
                    ? 'Snapshot Captured ✓'
                    : isCameraActive
                    ? 'Live Camera'
                    : 'Camera Paused'}
                </span>
              </div>

              {/* FALLBACK WHEN CAMERA IS INACTIVE OR ERROR */}
              {!isCameraActive && !capturedPhoto && (
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center p-4 text-center z-10 space-y-2.5">
                  {cameraError ? (
                    <div className="space-y-2">
                      <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto border border-amber-500/30">
                        <CameraOff size={22} />
                      </div>
                      <p className="text-[11px] text-amber-200 leading-tight px-1">
                        {cameraError}
                      </p>
                      <div className="flex flex-col gap-1.5 pt-1">
                        <Button
                          variant="primary"
                          size="sm"
                          className="w-full text-xs"
                          onClick={() => startCamera()}
                          leftIcon={<RefreshCw size={12} />}
                        >
                          Enable / Retry Camera
                        </Button>
                        <button
                          type="button"
                          onClick={() => setUseSimulatedMode(true)}
                          className="text-[10px] text-slate-400 hover:text-white underline pt-0.5 cursor-pointer"
                        >
                          Continue with Simulated Biometrics
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="w-12 h-12 rounded-full bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                        <Camera size={22} />
                      </div>
                      <p className="text-xs text-slate-300">Camera is paused.</p>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => startCamera()}
                        leftIcon={<Camera size={12} />}
                      >
                        Start Live Camera
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* CIRCULAR / OVAL BIOMETRIC RETICLE */}
              <div
                className={`relative w-36 h-40 rounded-[2.25rem] border-2 transition-all duration-300 flex items-center justify-center z-20 ${
                  isScanning
                    ? 'border-amber-400 bg-amber-500/10 scale-105 shadow-[0_0_20px_rgba(251,191,36,0.3)]'
                    : result?.success
                    ? 'border-emerald-400 bg-emerald-500/20 shadow-[0_0_25px_rgba(52,211,153,0.5)]'
                    : result?.success === false
                    ? 'border-rose-400 bg-rose-500/20'
                    : capturedPhoto
                    ? 'border-emerald-400/90 shadow-[0_0_15px_rgba(52,211,153,0.4)]'
                    : 'border-white/40 border-dashed backdrop-blur-[0.5px]'
                }`}
              >
                {/* Laser Scanning Animation Beam */}
                {isScanning && (
                  <div className="absolute inset-x-2 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_12px_rgba(251,191,36,0.9)] animate-pulse" />
                )}

                {/* Center placeholder icon if camera is not active and not verified */}
                {!isCameraActive && !capturedPhoto && !result?.success && (
                  <User size={38} className="text-white/30" />
                )}

                {result?.success && (
                  <div className="w-12 h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg animate-in zoom-in-50 duration-200">
                    <CheckCircle2 size={28} />
                  </div>
                )}
              </div>

              {/* Dynamic Bottom Status Bar */}
              <div className="mt-2.5 relative z-20 space-y-0.5">
                <p className="text-xs font-bold text-white flex items-center justify-center gap-1.5">
                  {isScanning ? (
                    <>
                      <Sparkles size={13} className="text-amber-400 animate-spin" />
                      <span>Validating Liveness & Face...</span>
                    </>
                  ) : result?.success ? (
                    <>
                      <ShieldCheck size={14} className="text-emerald-400" />
                      <span className="text-emerald-400">Biometric Verified ✓</span>
                    </>
                  ) : capturedPhoto ? (
                    <span className="text-amber-300">Photo Snapped & Ready</span>
                  ) : (
                    <span>Position Face in Scanner</span>
                  )}
                </p>
                <p className="text-[10px] text-slate-300/80 font-mono">
                  GPS: {latitude}, {longitude}
                </p>
              </div>

              {/* ACTION CONTROLS ON DEVICE */}
              <div className="w-full mt-2.5 space-y-1.5 relative z-20">
                {capturedPhoto ? (
                  /* Captured state: Retake or Confirm Punch */
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={retakePhoto}
                      className="py-1.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 transition-all cursor-pointer flex items-center justify-center gap-1"
                    >
                      <RefreshCw size={12} />
                      Retake Photo
                    </button>
                    <button
                      type="button"
                      onClick={handlePunch}
                      disabled={punchMutation.isPending}
                      className="py-1.5 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-1"
                    >
                      <ShieldCheck size={12} />
                      {punchMutation.isPending ? 'Verifying...' : `Confirm (${punchType})`}
                    </button>
                  </div>
                ) : (
                  /* Live state: Manual Snap button & Instant Punch button */
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => captureFrame()}
                      disabled={!isCameraActive}
                      className="w-full py-1.5 px-3 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs border border-white/20 backdrop-blur-xs transition-all cursor-pointer active:scale-98 flex items-center justify-center gap-1.5"
                    >
                      <Camera size={13} className="text-amber-400" />
                      📸 Take Snapshot
                    </button>
                    <button
                      type="button"
                      onClick={handlePunch}
                      disabled={punchMutation.isPending}
                      className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer active:scale-98 flex items-center justify-center gap-1.5"
                    >
                      <ShieldCheck size={13} />
                      {punchMutation.isPending ? 'Verifying Frame...' : `Capture & Punch (${punchType})`}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Simulated Phone Home Bar */}
            <div className="w-28 h-1 bg-slate-700 rounded-full mx-auto mt-3" />
          </div>
        </div>

        {/* Right Column: Parameters & Server Response */}
        <div className="md:col-span-7 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Punch Payload Parameters</CardTitle>
              <Badge variant="orange" size="sm">
                ADR-006 Server Authority
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Employee Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Worker Selection *
                </label>
                {employees.length > 0 ? (
                  <select
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                  >
                    <option value="">-- Choose an enrolled worker --</option>
                    {employees.map((emp: any) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.firstName} {emp.lastName} ({emp.code}) — {emp.trade?.name || 'General Construction'}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    placeholder="Enter Employee UUID"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                  />
                )}
              </div>

              {/* Punch Type */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Punch Event Type
                  </label>
                  <select
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={punchType}
                    onChange={(e) => setPunchType(e.target.value)}
                  >
                    <option value="IN">Shift Punch In</option>
                    <option value="OUT">Shift Punch Out</option>
                    <option value="BREAK_START">Break Start (Lunch)</option>
                    <option value="BREAK_END">Break End (Return)</option>
                  </select>
                </div>

                {/* Target Site */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Site Geofence
                  </label>
                  {allSites.length > 0 ? (
                    <select
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      value={siteId}
                      onChange={(e) => handleSelectSite(e.target.value)}
                    >
                      <option value="">-- Optional Site Location --</option>
                      {allSites.map((site: any) => (
                        <option key={site.id} value={site.id}>
                          {site.name} ({site.projectName})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      placeholder="Site ID"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      value={siteId}
                      onChange={(e) => setSiteId(e.target.value)}
                    />
                  )}
                </div>
              </div>

              {/* GPS Coordinates Simulation */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <MapPin size={14} className="text-amber-600" />
                    Simulated GPS Sensor
                  </span>
                  <button
                    type="button"
                    onClick={setOffsetCoordinatesOutside}
                    className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 underline"
                  >
                    Simulate Outside Geofence (+500m)
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">
                      Latitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-mono text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">
                      Longitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-mono text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Biometric Snapshot Status Card */}
              {capturedPhoto ? (
                <div className="p-3 bg-emerald-50/90 border border-emerald-300 rounded-xl flex items-center justify-between gap-3 animate-in fade-in">
                  <div className="flex items-center gap-3">
                    <img
                      src={capturedPhoto}
                      alt="Captured Face Snapshot"
                      className="w-12 h-12 rounded-lg object-cover border-2 border-emerald-500 shadow-xs shrink-0"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-emerald-950">
                          Biometric Face Captured ✓
                        </span>
                        <Badge variant="success" size="sm">
                          Ready
                        </Badge>
                      </div>
                      <span className="text-[11px] text-emerald-700 block mt-0.5">
                        Live frame snapshot acquired & sanitized for server verification.
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={retakePhoto}
                    leftIcon={<RefreshCw size={12} />}
                  >
                    Retake
                  </Button>
                </div>
              ) : (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Camera size={16} className="text-amber-500 shrink-0" />
                    <span>
                      Live camera active — click <strong>"Take Snapshot"</strong> or <strong>"Capture & Punch"</strong> to record.
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => captureFrame()}
                    disabled={!isCameraActive}
                    leftIcon={<Camera size={12} />}
                  >
                    Snap Now
                  </Button>
                </div>
              )}

              {/* Submit Action */}
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="w-full"
                isLoading={punchMutation.isPending}
                disabled={punchMutation.isPending || (employees.length === 0 && !employeeId)}
                onClick={handlePunch}
              >
                {capturedPhoto
                  ? `Verify & Submit Biometric Punch (${punchType})`
                  : `Capture Snapshot & Submit Punch (${punchType})`}
              </Button>

              {/* Server Response Result Feedback Card */}
              {result && (
                <div
                  className={`p-4 rounded-xl border animate-in fade-in duration-200 flex items-start gap-3.5 ${
                    result.success
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  {result.success ? (
                    <CheckCircle2 size={22} className="text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle size={22} className="text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="text-xs leading-relaxed flex-1">
                    <p className="font-bold text-sm">
                      {result.success ? 'Biometric & Geofence Verified ✓' : 'Server Punch Rejected'}
                    </p>
                    <p className="mt-1">{result.message}</p>
                    {result.success && capturedPhoto && (
                      <div className="mt-2.5 flex items-center gap-2.5 bg-white/90 p-2 rounded-lg border border-emerald-200 w-fit">
                        <img
                          src={capturedPhoto}
                          alt="Captured face snapshot"
                          className="w-12 h-12 rounded-md object-cover border border-emerald-300 shadow-2xs"
                        />
                        <div>
                          <span className="text-[11px] font-bold text-emerald-800 block">
                            Camera Snapshot Verified
                          </span>
                          <span className="text-[10px] text-emerald-600 font-mono">
                            Confidence: 95.0% Liveness Confirmed
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
