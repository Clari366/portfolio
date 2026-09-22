import { useState, useEffect, useRef } from 'react';
import {
  Bell,
  Menu,
  Search,
  Sun,
  ChevronDown,
  Settings,
  LogOut,
  Building2,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../lib/AuthContext';

interface HeaderProps {
  onToggleMobileMenu?: () => void;
}

const ROLE_DISPLAY_CONFIG: Record<
  string,
  { label: string; badgeClass: string; bgClass: string; textClass: string }
> = {
  PLATFORM_ADMIN: {
    label: 'Platform Admin',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    bgClass: 'bg-purple-600',
    textClass: 'text-purple-600',
  },
  OWNER: {
    label: 'Organization Owner',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    bgClass: 'bg-amber-600',
    textClass: 'text-amber-600',
  },
  HR_ADMIN: {
    label: 'HR Admin',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    bgClass: 'bg-blue-600',
    textClass: 'text-blue-600',
  },
  HR_MANAGER: {
    label: 'HR Manager',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    bgClass: 'bg-teal-600',
    textClass: 'text-teal-600',
  },
  PAYROLL_ADMIN: {
    label: 'Payroll Admin',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bgClass: 'bg-emerald-600',
    textClass: 'text-emerald-600',
  },
  PROJECT_MANAGER: {
    label: 'Project Manager',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    bgClass: 'bg-indigo-600',
    textClass: 'text-indigo-600',
  },
  SITE_MANAGER: {
    label: 'Site Manager',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bgClass: 'bg-emerald-600',
    textClass: 'text-emerald-600',
  },
  SUPERVISOR: {
    label: 'Site Supervisor',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    bgClass: 'bg-orange-600',
    textClass: 'text-orange-600',
  },
  CONTRACTOR: {
    label: 'Labour Contractor',
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    bgClass: 'bg-cyan-600',
    textClass: 'text-cyan-600',
  },
  EMPLOYEE: {
    label: 'Worker / Staff',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    bgClass: 'bg-slate-700',
    textClass: 'text-slate-600',
  },
};

export function Header({ onToggleMobileMenu }: HeaderProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const { user, logout } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Keyboard shortcut Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        document.getElementById('global-search-input')?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Click outside to close profile dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const roleConfig =
    ROLE_DISPLAY_CONFIG[user?.role || 'EMPLOYEE'] || ROLE_DISPLAY_CONFIG.EMPLOYEE;

  const displayName = user
    ? `${user.firstName} ${user.lastName}`.trim() || user.email.split('@')[0]
    : 'Authenticated User';

  const initials = user
    ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || user.email?.[0] || 'U'}`.toUpperCase()
    : 'U';

  const organizationName =
    user?.organizationName ||
    (user?.role === 'PLATFORM_ADMIN' ? 'Platform Management' : 'Apex Builders & Infra');

  return (
    <header className="bg-white border-b border-slate-200/90 h-16 flex items-center justify-between px-4 sm:px-6 lg:px-8 sticky top-0 z-30 shadow-2xs">
      {/* Left side: Hamburger & Global Search */}
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <button
          onClick={onToggleMobileMenu}
          className="p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl lg:hidden transition-colors"
          aria-label="Open sidebar"
        >
          <Menu size={20} />
        </button>

        {/* Global Search Bar */}
        <div className="relative w-full max-w-md hidden sm:block">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search size={16} />
          </div>
          <input
            id="global-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search workers, sites, projects, attendance..."
            className="w-full pl-9 pr-16 py-2 bg-slate-50 hover:bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
          />
          <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none">
            <kbd className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 bg-white border border-slate-200 rounded-md shadow-2xs">
              Ctrl + K
            </kbd>
          </div>
        </div>
      </div>

      {/* Right side: Notification, Profile, Date & Weather */}
      <div className="flex items-center gap-3 sm:gap-5">
        {/* Notification Bell with Badge */}
        <Link
          to="/notifications"
          className="relative p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
          title="Notifications"
        >
          <Bell size={20} />
          <span className="absolute top-1 right-1 w-4 h-4 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white">
            3
          </span>
        </Link>

        {/* Enterprise User Profile Dropdown */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-slate-200/80 hover:bg-slate-50 p-1.5 rounded-xl transition-colors cursor-pointer text-left"
          >
            <div className={`w-9 h-9 rounded-full ${roleConfig.bgClass} flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-2xs ring-2 ring-slate-100`}>
              <span>{initials}</span>
            </div>
            <div className="hidden md:block">
              <div className="text-xs font-bold text-slate-900 leading-tight flex items-center gap-1">
                <span>{displayName}</span>
                <ChevronDown
                  size={12}
                  className={`text-slate-400 transition-transform ${showUserMenu ? 'rotate-180' : ''}`}
                />
              </div>
              <div className="text-[11px] text-slate-500 leading-tight font-medium">
                {roleConfig.label}
              </div>
            </div>
          </button>

          {/* Real User Profile Menu (RBAC-compliant) */}
          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 z-50 animate-in fade-in">
              {/* Authenticated Identity Card */}
              <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-100 mb-1.5 space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className={`w-10 h-10 rounded-full ${roleConfig.bgClass} flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-2xs`}>
                    <span>{initials}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {displayName}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {user?.email}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-[11px]">
                  <div className="flex items-center gap-1 text-slate-600 truncate max-w-[140px]">
                    <Building2 size={12} className="text-slate-400 shrink-0" />
                    <span className="truncate">{organizationName}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${roleConfig.badgeClass}`}>
                    {roleConfig.label}
                  </span>
                </div>
              </div>

              {/* Navigation Options */}
              <div className="space-y-0.5 text-xs">
                {user?.role === 'PLATFORM_ADMIN' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      navigate('/platform');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-purple-700 hover:bg-purple-50 transition-colors font-semibold text-left cursor-pointer"
                  >
                    <Shield size={14} className="text-purple-600" />
                    <span>Platform Admin Console</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    navigate('/settings');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors font-medium text-left cursor-pointer"
                >
                  <Settings size={14} className="text-slate-400" />
                  <span>Account & Organization Settings</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    navigate('/notifications');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors font-medium text-left cursor-pointer"
                >
                  <Bell size={14} className="text-slate-400" />
                  <span>Notification Preferences</span>
                </button>
              </div>

              {/* Security Boundary Info */}
              <div className="my-1 px-3 py-1.5 bg-slate-100/60 rounded-lg flex items-center justify-between text-[10px] text-slate-500">
                <span className="flex items-center gap-1">
                  <ShieldCheck size={11} className="text-emerald-600" />
                  <span>Role-Based Access Control</span>
                </span>
                <span className="font-mono font-bold text-slate-700">{user?.role}</span>
              </div>

              <div className="border-t border-slate-100 my-1" />

              {/* Sign Out Action */}
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(false);
                  logout();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
              >
                <LogOut size={14} className="text-rose-500" />
                <span>Sign Out of Account</span>
              </button>
            </div>
          )}
        </div>

        {/* Date & Weather Widget */}
        <div className="hidden xl:flex flex-col items-end pl-4 border-l border-slate-200/80">
          <div className="text-xs font-semibold text-slate-800 leading-tight">
            Tue, 10 Dec 2024
          </div>
          <div className="flex items-center gap-1 mt-0.5 text-xs font-bold text-slate-800 leading-tight">
            <Sun size={15} className="text-amber-500 fill-amber-500" />
            <span>28°C</span>
          </div>
          <div className="text-[10.5px] text-slate-400 leading-tight">
            Chennai, India
          </div>
        </div>
      </div>
    </header>
  );
}
