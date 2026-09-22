import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  Clock,
  CalendarCheck,
  CalendarOff,
  DollarSign,
  FileCheck2,
  AlertTriangle,
  TrendingUp,
  Package,
  GraduationCap,
  UserPlus,
  ClipboardList,
  ScrollText,
  Wallet,
  Shield,
  Truck,
  MapPin,
  GitBranch,
  Scale,
  Timer,
  Layers,
  BarChart3,
  Settings,
  Headphones,
  LogOut,
  ArrowRight,
  QrCode,
  CheckSquare,
} from 'lucide-react';
import { useAuth, canAccessPage } from '../../lib/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  page: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

// Navigation for Organization Owner
const ownerNavigationGroups: NavGroup[] = [
  {
    label: 'WORKFORCE',
    items: [
      { to: '/employees', label: 'Employees', icon: Users, page: 'employees' },
      { to: '/workforce/assignments', label: 'Work Assignments', icon: GitBranch, page: 'work-assignments' },
      { to: '/planning', label: 'Workforce Planning', icon: TrendingUp, page: 'planning' },
    ],
  },
  {
    label: 'PROJECTS',
    items: [
      { to: '/projects', label: 'Projects, Sites & Zones', icon: Building2, page: 'projects' },
      { to: '/projects', label: 'Labour Cost', icon: Wallet, page: 'projects' },
    ],
  },
  {
    label: 'TIME & ATTENDANCE',
    items: [
      { to: '/attendance', label: 'Attendance', icon: CalendarCheck, page: 'attendance' },
      { to: '/exceptions', label: 'Exceptions', icon: AlertTriangle, page: 'exceptions' },
      { to: '/leave', label: 'Leave & Permissions', icon: CalendarOff, page: 'leave' },
      { to: '/overtime', label: 'Overtime', icon: Timer, page: 'overtime' },
    ],
  },
  {
    label: 'PAYROLL',
    items: [
      { to: '/payroll', label: 'Payroll', icon: DollarSign, page: 'payroll' },
      { to: '/salary', label: 'Salary & Advances', icon: Wallet, page: 'salary' },
      { to: '/payroll', label: 'Payslips', icon: FileCheck2, page: 'payroll' },
    ],
  },

  {
    label: 'REPORTS',
    items: [
      { to: '/reports', label: 'Reports & Compliance', icon: BarChart3, page: 'reports' },
    ],
  },
  {
    label: 'ADMINISTRATION',
    items: [
      { to: '/settings', label: 'Users & Roles', icon: Shield, page: 'settings' },
      { to: '/settings', label: 'Settings', icon: Settings, page: 'settings' },
      { to: '/audit', label: 'Audit Logs', icon: ScrollText, page: 'audit' },
    ],
  },
];

// Navigation specifically tailored for HR Admin (as in reference mockup)
const hrAdminNavigationGroups: NavGroup[] = [
  {
    label: 'PEOPLE',
    items: [
      { to: '/employees', label: 'Employees', icon: Users, page: 'employees' },
      { to: '/documents', label: 'Documents', icon: FileCheck2, page: 'documents' },
      { to: '/training', label: 'Training & Certifications', icon: GraduationCap, page: 'training' },
    ],
  },
  {
    label: 'ATTENDANCE',
    items: [
      { to: '/attendance', label: 'Attendance', icon: CalendarCheck, page: 'attendance' },
      { to: '/exceptions', label: 'Exceptions', icon: AlertTriangle, page: 'exceptions' },
      { to: '/leave', label: 'Leave & Permissions', icon: CalendarOff, page: 'leave' },
      { to: '/overtime', label: 'Overtime', icon: Timer, page: 'overtime' },
    ],
  },
  {
    label: 'PAYROLL',
    items: [
      { to: '/payroll', label: 'Payroll', icon: DollarSign, page: 'payroll' },
      { to: '/salary', label: 'Salary & Advances', icon: Wallet, page: 'salary' },
      { to: '/payroll', label: 'Payslips', icon: FileCheck2, page: 'payroll' },
    ],
  },
  {
    label: 'REPORTS',
    items: [
      { to: '/reports', label: 'Reports & Registers', icon: BarChart3, page: 'reports' },
      { to: '/attendance', label: 'Attendance Reports', icon: BarChart3, page: 'attendance' },
      { to: '/compliance', label: 'Compliance Reports', icon: Scale, page: 'compliance' },
    ],
  },
  {
    label: 'SETTINGS',
    items: [
      { to: '/settings', label: 'Users & Roles', icon: Shield, page: 'settings' },
      { to: '/leave', label: 'Workflow Approvals', icon: ScrollText, page: 'leave' },
      { to: '/settings', label: 'Organization Settings', icon: Settings, page: 'settings' },
    ],
  },
];

// Navigation specifically tailored for Payroll Admin (matching media_1790010365652.jpg)
const payrollAdminNavigationGroups: NavGroup[] = [
  {
    label: 'PAYROLL',
    items: [
      { to: '/payroll', label: 'Payroll Runs', icon: DollarSign, page: 'payroll' },
      { to: '/salary', label: 'Salary & Components', icon: Wallet, page: 'salary' },
      { to: '/salary', label: 'Allowances & Deductions', icon: DollarSign, page: 'salary' },
      { to: '/salary', label: 'Salary Advances', icon: Wallet, page: 'salary' },
      { to: '/payroll', label: 'Payslips', icon: FileCheck2, page: 'payroll' },
      { to: '/payroll', label: 'Bank Transfers', icon: Building2, page: 'payroll' },
      { to: '/compliance', label: 'Statutory Contributions', icon: Scale, page: 'compliance' },
      { to: '/compliance', label: 'TDS & Compliance', icon: Shield, page: 'compliance' },
      { to: '/reports', label: 'Payroll Reports', icon: BarChart3, page: 'reports' },
    ],
  },
  {
    label: 'WORKFORCE',
    items: [
      { to: '/employees', label: 'Employees', icon: Users, page: 'employees' },
      { to: '/attendance', label: 'Attendance Import', icon: CalendarCheck, page: 'attendance' },
    ],
  },
  {
    label: 'APPROVALS',
    items: [
      { to: '/approvals', label: 'Payroll Approvals', icon: FileCheck2, page: 'approvals' },
      { to: '/approvals', label: 'Advance Approvals', icon: Wallet, page: 'approvals' },
    ],
  },
  {
    label: 'SETTINGS',
    items: [
      { to: '/settings', label: 'Payroll Settings', icon: Settings, page: 'settings' },
      { to: '/settings', label: 'Salary Structures', icon: Settings, page: 'settings' },
      { to: '/compliance', label: 'Tax & Statutory Setup', icon: Scale, page: 'compliance' },
    ],
  },
];

// Navigation specifically tailored for Project Manager (matching media_1790010595025.jpg)
const projectManagerNavigationGroups: NavGroup[] = [
  {
    label: 'PROJECTS',
    items: [
      { to: '/projects', label: 'Projects, Sites & Zones', icon: Building2, page: 'projects' },
      { to: '/workforce/assignments', label: 'Workforce Allocation', icon: GitBranch, page: 'work-assignments' },
      { to: '/shifts', label: 'Project Schedule', icon: Clock, page: 'shifts' },
      { to: '/planning', label: 'Progress Tracking', icon: TrendingUp, page: 'planning' },
      { to: '/projects', label: 'Labour Cost', icon: Wallet, page: 'projects' },
      { to: '/planning', label: 'Project Reports', icon: BarChart3, page: 'planning' },
    ],
  },
  {
    label: 'WORKFORCE',
    items: [
      { to: '/employees', label: 'Site Workers', icon: Users, page: 'employees' },
      { to: '/attendance', label: 'Attendance (Site)', icon: CalendarCheck, page: 'attendance' },
      { to: '/leave', label: 'Leave & Permissions', icon: CalendarOff, page: 'leave' },
    ],
  },

  {
    label: 'COMMUNICATION',
    items: [
      { to: '/notifications', label: 'Announcements', icon: ScrollText, page: 'notifications' },
      { to: '/projects', label: 'Site Notes', icon: FileCheck2, page: 'projects' },
      { to: '/exceptions', label: 'Issues & Requests', icon: AlertTriangle, page: 'exceptions' },
    ],
  },
];

// Navigation specifically tailored for Site Supervisor (matching media_1790011037068.jpg)
const supervisorNavigationGroups: NavGroup[] = [
  {
    label: 'OPERATIONS',
    items: [
      { to: '/projects', label: 'My Site', icon: Building2, page: 'projects' },
      { to: '/employees', label: 'Site Workers', icon: Users, page: 'employees' },
      { to: '/attendance', label: 'Attendance', icon: CalendarCheck, page: 'attendance' },
      { to: '/leave', label: 'Leave & Permissions', icon: CalendarOff, page: 'leave' },
      { to: '/overtime', label: 'Overtime Requests', icon: Timer, page: 'overtime' },
      { to: '/workforce/assignments', label: 'Site Tasks', icon: CheckSquare, page: 'work-assignments' },
      { to: '/compliance', label: 'Safety & Incidents', icon: Shield, page: 'compliance' },
      { to: '/assets', label: 'Materials & Equipment', icon: Package, page: 'assets' },
      { to: '/planning', label: 'Reports', icon: BarChart3, page: 'planning' },
    ],
  },
  {
    label: 'QUICK ACCESS',
    items: [
      { to: '/kiosk', label: 'Scan QR (Attendance)', icon: QrCode, page: 'kiosk' },
      { to: '/employees', label: 'Add Worker', icon: UserPlus, page: 'employees' },
      { to: '/projects', label: 'Log Site Update', icon: FileCheck2, page: 'projects' },
      { to: '/exceptions', label: 'Raise Issue', icon: AlertTriangle, page: 'exceptions' },
    ],
  },
];

export function Sidebar({ onCloseMobile }: { onCloseMobile?: () => void }) {
  const { user, logout } = useAuth();
  const userRole = user?.role || 'OWNER';
  const isSupervisor = userRole === 'SUPERVISOR';
  const isProjectManager = userRole === 'PROJECT_MANAGER';
  const isPayrollAdmin = userRole === 'PAYROLL_ADMIN';
  const isHrAdmin = userRole === 'HR_ADMIN' || userRole === 'HR_MANAGER';

  let baseGroups = ownerNavigationGroups;
  if (isSupervisor) {
    baseGroups = supervisorNavigationGroups;
  } else if (isProjectManager) {
    baseGroups = projectManagerNavigationGroups;
  } else if (isPayrollAdmin) {
    baseGroups = payrollAdminNavigationGroups;
  } else if (isHrAdmin) {
    baseGroups = hrAdminNavigationGroups;
  }

  const roleLabels: Record<string, string> = {
    PLATFORM_ADMIN: 'Platform SuperAdmin',
    OWNER: 'Organization Owner',
    HR_ADMIN: 'HR Admin',
    HR_MANAGER: 'HR Manager',
    PAYROLL_ADMIN: 'Payroll Admin',
    PROJECT_MANAGER: 'Project Manager',
    SITE_MANAGER: 'Site Manager',
    SUPERVISOR: 'Site Supervisor',
    CONTRACTOR: 'Labour Contractor',
    EMPLOYEE: 'Site Worker / Staff',
  };
  const roleLabel = roleLabels[userRole] || 'Team Member';
  const orgTitle = user?.organizationName || (isSupervisor ? 'Green Heights Site' : 'ABC Constructions');

  // Filter groups based on role permissions
  const filteredGroups = baseGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          userRole === 'OWNER' ||
          isHrAdmin ||
          isPayrollAdmin ||
          isProjectManager ||
          isSupervisor ||
          canAccessPage(userRole, item.page)
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <aside className="w-64 bg-slate-950 text-slate-200 flex flex-col h-full border-r border-slate-800/90 select-none">
      {/* Brand Logo Header */}
      <div className="p-4 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          {/* Logo Icon with Hardhat / Construction Theme */}
          <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center text-white font-black shadow-sm shadow-orange-500/30">
            <Building2 size={18} className="stroke-[2.5]" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight leading-tight">
              <span className="text-white">Construct</span>
              <span className="text-orange-400">HRM</span>
            </div>
            <span className="text-[10px] font-medium text-slate-400 block leading-tight">
              {isSupervisor || isProjectManager || isPayrollAdmin || isHrAdmin ? 'People. Projects. Progress.' : 'Build People. Build Progress.'}
            </span>
          </div>
        </div>

        {/* Organization Switcher / Info Card */}
        <div className="mt-3.5 p-2 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between hover:bg-slate-800/80 transition-colors text-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-md bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">
              <Building2 size={13} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate leading-tight">
                {orgTitle}
              </div>
              <div className="text-[10px] text-slate-400 leading-tight">
                {roleLabel}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Dashboard Link */}
      <div className="px-3 pt-3">
        <NavLink
          to="/dashboard"
          onClick={onCloseMobile}
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
              isActive
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-300 hover:bg-slate-900 hover:text-white'
            }`
          }
        >
          <LayoutDashboard size={16} />
          <span>Dashboard</span>
        </NavLink>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto py-2 px-3 space-y-3.5 custom-scrollbar">
        {filteredGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.label}>
                  <NavLink
                    to={item.to}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-slate-900 text-blue-400 font-semibold'
                          : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
                      }`
                    }
                  >
                    <item.icon size={15} />
                    <span className="flex-1 truncate">{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer Support Area */}
      <div className="p-3 border-t border-slate-800/80 space-y-2 bg-slate-950/80">
        {isSupervisor ? (
          <NavLink
            to="/settings"
            onClick={onCloseMobile}
            className="flex items-center justify-between p-2 rounded-xl bg-emerald-950/60 border border-emerald-800/60 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/80 hover:text-white transition-colors"
          >
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                <Headphones size={14} />
              </div>
              <div>
                <div className="text-[11px] font-bold text-white">Need Help?</div>
                <div className="text-[10px] text-emerald-400 font-normal">Contact HR Team</div>
              </div>
            </div>
            <ArrowRight size={13} className="text-emerald-400" />
          </NavLink>
        ) : isPayrollAdmin ? (
          <NavLink
            to="/settings"
            onClick={onCloseMobile}
            className="flex items-center justify-between p-2 rounded-xl bg-slate-900/80 border border-slate-800/80 text-xs font-semibold text-slate-300 hover:bg-slate-850 hover:text-white transition-colors"
          >
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-500/20 text-blue-400">
                <Headphones size={14} />
              </div>
              <div>
                <div className="text-[11px] font-bold text-white">Need Help?</div>
                <div className="text-[10px] text-slate-400 font-normal">Contact Payroll Support</div>
              </div>
            </div>
            <ArrowRight size={13} className="text-slate-400" />
          </NavLink>
        ) : isHrAdmin ? (
          <NavLink
            to="/settings"
            onClick={onCloseMobile}
            className="flex items-center justify-between p-2 rounded-xl bg-slate-900/80 border border-slate-800/80 text-xs font-semibold text-slate-300 hover:bg-slate-850 hover:text-white transition-colors"
          >
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-500/20 text-blue-400">
                <Headphones size={14} />
              </div>
              <div>
                <div className="text-[11px] font-bold text-white">Need Help?</div>
                <div className="text-[10px] text-slate-400 font-normal">Contact Support</div>
              </div>
            </div>
            <ArrowRight size={13} className="text-slate-400" />
          </NavLink>
        ) : (
          <div className="flex items-center justify-between">
            <NavLink
              to="/settings"
              onClick={onCloseMobile}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:bg-slate-900 hover:text-slate-200 transition-colors"
            >
              <Headphones size={15} />
              <span>Help & Support</span>
            </NavLink>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            >
              <LogOut size={14} />
            </button>
          </div>
        )}

        <div className="px-2.5 pt-1 text-[10px] text-slate-500 leading-relaxed border-t border-slate-900 flex items-center justify-between">
          <div>© 2024 ConstructHRM.</div>
          <button
            onClick={logout}
            className="text-slate-500 hover:text-red-400 transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    </aside>
  );
}
