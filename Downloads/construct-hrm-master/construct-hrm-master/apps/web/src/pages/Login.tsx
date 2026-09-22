import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { BuildHrmLogo } from '../components/common/BuildHrmLogo';
import {
  MapPin,
  ScanFace,
  Users,
  FileCheck2,
  Building2,
  ShieldCheck,
  Crown,
  HardHat,
  UserCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertTriangle,
  X,
  Globe,
  Sun,
  Moon,
} from 'lucide-react';

interface RoleOption {
  role: string;
  label: string;
  subtitle: string;
  email: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  accentColor: string;
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    role: 'PLATFORM_ADMIN',
    label: 'Platform Admin',
    subtitle: 'Manage all organizations',
    email: 'platform.admin@construction.com',
    icon: Crown,
    accentColor: 'text-orange-500',
  },
  {
    role: 'OWNER',
    label: 'Organization Owner',
    subtitle: 'Manage your company',
    email: 'owner@construction.com',
    icon: Building2,
    accentColor: 'text-blue-500',
  },
  {
    role: 'HR_ADMIN',
    label: 'HR Admin',
    subtitle: 'HR, Attendance & People',
    email: 'hr.admin@construction.com',
    icon: Users,
    accentColor: 'text-blue-500',
  },
  {
    role: 'PROJECT_MANAGER',
    label: 'Project Manager',
    subtitle: 'Projects, sites & workforce',
    email: 'pm@construction.com',
    icon: HardHat,
    accentColor: 'text-blue-500',
  },
  {
    role: 'SUPERVISOR',
    label: 'Site Supervisor',
    subtitle: 'Site operations & crew',
    email: 'supervisor@construction.com',
    icon: UserCheck,
    accentColor: 'text-blue-500',
  },
  {
    role: 'EMPLOYEE',
    label: 'Worker / Staff',
    subtitle: 'Self-service portal & slips',
    email: 'worker@construction.com',
    icon: Users,
    accentColor: 'text-blue-500',
  },
];

export function Login() {
  const [selectedRole, setSelectedRole] = useState<string>('OWNER');
  const [email, setEmail] = useState('owner@construction.com');
  const [password, setPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [language, setLanguage] = useState('English');
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleRoleSelect = (roleOpt: RoleOption) => {
    setSelectedRole(roleOpt.role);
    setEmail(roleOpt.email);
    setPassword('password123');
    setError('');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      await login(email, password);

      if (email === 'platform.admin@construction.com') {
        navigate('/platform');
      } else if (email === 'supervisor@construction.com') {
        navigate('/dashboard');
      } else if (email === 'contractor@construction.com') {
        navigate('/contractor/portal');
      } else if (email === 'worker@construction.com') {
        navigate('/portal');
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#fbfbfb] text-slate-900 selection:bg-orange-500 selection:text-white">
      {/* ── LEFT SHOWCASE HERO PANEL (60% width) ── */}
      <div className="lg:w-[58%] xl:w-[60%] relative flex flex-col justify-between p-6 sm:p-10 lg:p-12 overflow-hidden bg-white border-r border-slate-200/80">
        {/* Background Construction Backdrop & Engineer Image */}
        <div 
          className="absolute inset-y-0 right-0 w-7/12 pointer-events-none opacity-90 hidden md:block bg-contain bg-no-repeat bg-right-bottom"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1504307651254-35680f356dfd?q=80&w=1200&auto=format&fit=crop')`,
            maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 40%, rgba(0,0,0,0) 100%)',
            WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 40%, rgba(0,0,0,0) 100%)',
          }}
        />

        {/* Top Header Row */}
        <div className="relative z-10 flex items-center justify-between">
          <BuildHrmLogo size="md" />

          {/* Trust Badge with India Flag */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200/80 shadow-2xs">
            <span className="text-[11px] font-semibold text-slate-600">
              Trusted by 500+ construction companies across India
            </span>
            <span className="text-base leading-none" role="img" aria-label="India flag">🇮🇳</span>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="relative z-10 my-8 sm:my-10 space-y-6 max-w-xl">
          {/* Main Headline */}
          <div>
            <h1 className="text-3xl sm:text-4xl xl:text-5xl font-black text-slate-900 tracking-tight leading-[1.15]">
              Build a Stronger<br />
              Workforce for a<br />
              <span className="text-orange-500">Brighter Tomorrow</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed mt-4 max-w-lg">
              A complete workforce management platform designed for Indian construction contractors and MSMEs. From site attendance to payroll, from compliance to project costing — all in one place.
            </p>
          </div>

          {/* Diagonal Script Badge */}
          <div className="absolute right-0 top-6 rotate-[-6deg] hidden xl:block pointer-events-none select-none">
            <div className="font-serif italic font-extrabold text-slate-800 text-lg leading-tight text-center drop-shadow-xs">
              <span className="block text-slate-700">Safer Sites</span>
              <span className="block text-slate-800">Happier Workers</span>
              <span className="block text-orange-600 font-black">Stronger India</span>
              <div className="w-16 h-1 bg-orange-400 rounded-full mx-auto mt-1" />
            </div>
          </div>

          {/* 4 Feature Highlights in a Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {/* 1. GPS Attendance */}
            <div className="p-3 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-col items-start gap-2">
              <div className="p-2 rounded-xl bg-orange-50 text-orange-500">
                <MapPin size={18} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 leading-tight">GPS Attendance</h4>
                <p className="text-[10px] text-slate-500 leading-tight mt-0.5">Geofenced site punch verification</p>
              </div>
            </div>

            {/* 2. Face Verification */}
            <div className="p-3 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-col items-start gap-2">
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-500">
                <ScanFace size={18} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 leading-tight">Face Verification</h4>
                <p className="text-[10px] text-slate-500 leading-tight mt-0.5">Anti-spoofing liveness check</p>
              </div>
            </div>

            {/* 3. Workforce Management */}
            <div className="p-3 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-col items-start gap-2">
              <div className="p-2 rounded-xl bg-blue-50 text-blue-500">
                <Users size={18} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 leading-tight">Workforce Management</h4>
                <p className="text-[10px] text-slate-500 leading-tight mt-0.5">Direct & contract workers</p>
              </div>
            </div>

            {/* 4. Statutory Compliance */}
            <div className="p-3 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-col items-start gap-2">
              <div className="p-2 rounded-xl bg-purple-50 text-purple-500">
                <FileCheck2 size={18} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 leading-tight">Statutory Compliance</h4>
                <p className="text-[10px] text-slate-500 leading-tight mt-0.5">PF, ESI, BOCW & more</p>
              </div>
            </div>
          </div>

          {/* 4 Metric Statistics Bar */}
          <div className="p-4 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-2xs grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-orange-50 text-orange-500 shrink-0">
                <Building2 size={16} />
              </div>
              <div>
                <div className="text-sm font-black text-slate-900 leading-none">500+</div>
                <div className="text-[10px] text-slate-500 font-medium leading-tight mt-0.5">Construction Companies</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-orange-50 text-orange-500 shrink-0">
                <Users size={16} />
              </div>
              <div>
                <div className="text-sm font-black text-slate-900 leading-none">2.5L+</div>
                <div className="text-[10px] text-slate-500 font-medium leading-tight mt-0.5">Workers Managed</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-orange-50 text-orange-500 shrink-0">
                <MapPin size={16} />
              </div>
              <div>
                <div className="text-sm font-black text-slate-900 leading-none">1,200+</div>
                <div className="text-[10px] text-slate-500 font-medium leading-tight mt-0.5">Active Sites</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-orange-50 text-orange-500 shrink-0">
                <ShieldCheck size={16} />
              </div>
              <div>
                <div className="text-sm font-black text-slate-900 leading-none">99.9%</div>
                <div className="text-[10px] text-slate-500 font-medium leading-tight mt-0.5">Uptime & Security</div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Testimonial Banner with Carousel Dots */}
        <div className="relative z-10 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 max-w-lg">
            <span className="text-3xl font-serif text-orange-500 leading-none shrink-0">“</span>
            <div>
              <p className="text-xs italic text-slate-700 font-medium leading-relaxed">
                Digitizing our site attendance and payroll has saved us hours every week. BuildHRM is built for the real construction world.
              </p>
              <div className="text-[11px] font-semibold text-slate-500 mt-1">
                — Rajesh Mehta, Director, Mehta Constructions
              </div>
            </div>
          </div>

          {/* Carousel Indicator Dots */}
          <div className="flex items-center gap-1.5 self-center sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTestimonial(0)}
              className={`w-2.5 h-2.5 rounded-full transition-all ${
                activeTestimonial === 0 ? 'w-4 bg-orange-500' : 'bg-slate-300'
              }`}
            />
            <button
              type="button"
              onClick={() => setActiveTestimonial(1)}
              className={`w-2.5 h-2.5 rounded-full transition-all ${
                activeTestimonial === 1 ? 'w-4 bg-orange-500' : 'bg-slate-300'
              }`}
            />
            <button
              type="button"
              onClick={() => setActiveTestimonial(2)}
              className={`w-2.5 h-2.5 rounded-full transition-all ${
                activeTestimonial === 2 ? 'w-4 bg-orange-500' : 'bg-slate-300'
              }`}
            />
          </div>
        </div>
      </div>

      {/* ── RIGHT SIGN IN FORM PANEL (40% width) ── */}
      <div className="lg:w-[42%] xl:w-[40%] flex flex-col justify-between p-6 sm:p-10 lg:p-12 bg-[#fafafa]">
        {/* Top Controls: Theme Switcher & Language Dropdown */}
        <div className="flex items-center justify-end gap-3 pb-6">
          <button
            type="button"
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors shadow-2xs cursor-pointer"
          >
            {isDarkMode ? <Sun size={13} className="text-amber-500" /> : <Moon size={13} className="text-slate-500" />}
            <span>Switch to {isDarkMode ? 'Light' : 'Dark'}</span>
          </button>

          <div className="relative">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors shadow-2xs cursor-pointer appearance-none pr-7"
            >
              <option value="English">English</option>
              <option value="Hindi">हिंदी (Hindi)</option>
              <option value="Tamil">தமிழ் (Tamil)</option>
              <option value="Telugu">తెలుగు (Telugu)</option>
            </select>
            <Globe size={13} className="text-slate-500 absolute left-2.5 top-2.5 pointer-events-none hidden" />
            <span className="text-[10px] text-slate-400 absolute right-2.5 top-2.5 pointer-events-none">▼</span>
          </div>
        </div>

        {/* Main Sign-In Card Container */}
        <div className="max-w-md w-full mx-auto space-y-6">
          {/* Card Heading */}
          <div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
              Sign In to Your Account
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Access your dashboard and manage your construction workforce.
            </p>
          </div>

          {/* 6 Quick Demo Accounts (3x2 Grid) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Select Demo Account
              </span>
              <span className="text-[10px] text-slate-400 font-medium">
                Strict Server RBAC
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
            {ROLE_OPTIONS.map((opt) => {
              const isSelected = selectedRole === opt.role;
              const Icon = opt.icon;

              return (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => handleRoleSelect(opt)}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center min-h-[82px] group ${
                    isSelected
                      ? 'border-orange-500 bg-orange-50/50 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80 shadow-2xs'
                  }`}
                >
                  <Icon
                    size={18}
                    className={`mb-1 transition-transform group-hover:scale-110 ${
                      isSelected ? 'text-orange-500' : opt.accentColor
                    }`}
                  />
                  <span className={`text-[11px] font-bold leading-tight ${isSelected ? 'text-orange-600' : 'text-slate-800'}`}>
                    {opt.label}
                  </span>
                  <span className="text-[9.5px] text-slate-400 leading-tight mt-0.5 line-clamp-1">
                    {opt.subtitle}
                  </span>
                </button>
              );
            })}
            </div>
          </div>

          {/* Error Alert Display */}
          {error && (
            <div 
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5 text-xs animate-in fade-in"
            >
              <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium">{error}</div>
              <button
                type="button"
                onClick={() => setError('')}
                className="text-rose-500 hover:text-rose-700"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Sign In Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            {/* Email Address Field */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail size={16} />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="name@company.com"
                  required
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all shadow-2xs"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock size={16} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter your password"
                  required
                  className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all shadow-2xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Keep me signed in & Forgot password */}
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded-md border-slate-300 text-orange-500 focus:ring-orange-500/30"
                />
                <span className="font-medium">Keep me signed in</span>
              </label>
              <button
                type="button"
                className="font-bold text-orange-600 hover:text-orange-700 hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            {/* Primary Orange Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm shadow-md shadow-orange-500/25 transition-all cursor-pointer disabled:opacity-70"
            >
              <span>{isLoading ? 'Signing in...' : 'Sign In'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          {/* Social Login Divider */}
          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-[#fafafa] px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              OR
            </span>
          </div>

          {/* Google SSO Button */}
          <button
            type="button"
            className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 shadow-2xs transition-colors cursor-pointer"
          >
            {/* Multicolored Google 'G' SVG */}
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Legal / Policy Footer */}
          <p className="text-center text-[11px] text-slate-400 leading-tight">
            By signing in, you agree to our{' '}
            <span className="text-orange-600 font-semibold hover:underline cursor-pointer">
              Terms of Service
            </span>{' '}
            and{' '}
            <span className="text-orange-600 font-semibold hover:underline cursor-pointer">
              Privacy Policy
            </span>
            .
          </p>
        </div>

        {/* Empty placeholder for clean spacing */}
        <div className="h-4" />
      </div>
    </div>
  );
}
