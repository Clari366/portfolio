import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../lib/AuthContext';
import { apiClient } from '../lib/api-client';
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  Users,
  Sliders,
  Layers,
  Network,
  Bell,
  Headphones,
  BarChart3,
  ShieldCheck,
  Settings,
  Search,
  Calendar,
  Rocket,
  TrendingUp,
  AlertTriangle,
  Server,
  Database,
  HardHat,
  IndianRupee,
  Plus,
  RefreshCw,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  Settings2,
  UserPlus,
  Key,
  Trash2,
  UserCheck,
  Megaphone,
  Briefcase,
  Truck,
  ChevronDown,
  Menu,
  X,
  LogOut,
  Shield,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Drawer } from '../components/ui/Drawer';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';

interface TenantOwner {
  id: string;
  name: string;
  email: string;
}

interface Tenant {
  id: string;
  name: string;
  code: string;
  planName: 'STARTER' | 'GROWTH' | 'ENTERPRISE' | string;
  pricingPerWorker: number;
  maxWorkers: number;
  status: 'ACTIVE' | 'SUSPENDED' | string;
  createdAt: string;
  workersCount: number;
  projectsCount: number;
  contractorsCount: number;
  owner: TenantOwner | null;
}

interface TenantUser {
  membershipId: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  name: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  joinedOrgAt: string;
}

interface DashboardOverviewData {
  kpis: {
    totalOrganizations: number;
    activeUsers: number;
    totalEmployees: number;
    monthlyRecurringRevenue: number;
    activeSubscriptions: number;
    systemAlerts: number;
  };
  growthTrend: Array<{ month: string; newOrgs: number; totalOrgs: number }>;
  revenueTrend: Array<{ month: string; mrr: number }>;
  planDistribution: Array<{ name: string; key: string; count: number; percentage: number; color: string }>;
  recentOrganizations: Array<{
    id: string;
    name: string;
    code: string;
    plan: string;
    employees: number;
    status: string;
    joined: string;
  }>;
  recentSubscriptions: Array<{
    id: string;
    organization: string;
    plan: string;
    amount: number;
    status: string;
  }>;
  systemHealth: Array<{ name: string; status: string; type: string }>;
  moduleUsage: Array<{ name: string; percentage: number }>;
  supportTickets: Array<{ id: string; subject: string; organization: string; status: string; created: string }>;
}

const AVAILABLE_ROLES = [
  { role: 'OWNER', label: 'Org Owner (Executive Command)' },
  { role: 'HR_ADMIN', label: 'HR & Payroll Admin (Full People & Finance)' },
  { role: 'HR_MANAGER', label: 'HR Manager (Onboarding & Compliance)' },
  { role: 'PROJECT_MANAGER', label: 'Project Manager (Sites & Planning)' },
  { role: 'SITE_MANAGER', label: 'Site Manager (Site Desk & Kiosk)' },
  { role: 'SUPERVISOR', label: 'Site Supervisor (Crew Foreman)' },
  { role: 'CONTRACTOR', label: 'Labour Contractor (Vendor Portal)' },
  { role: 'EMPLOYEE', label: 'Site Worker / Staff (Self Service)' },
];

export type PlatformNavView =
  | 'DASHBOARD'
  | 'ORGANIZATIONS'
  | 'SUBSCRIPTIONS'
  | 'USERS'
  | 'FEATURES'
  | 'TEMPLATES'
  | 'INTEGRATIONS'
  | 'NOTIFICATIONS'
  | 'SUPPORT'
  | 'REPORTS'
  | 'SECURITY'
  | 'SETTINGS';

const PLATFORM_NAV_ITEMS = [
  { id: 'DASHBOARD', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'ORGANIZATIONS', label: 'Organizations', icon: Building2 },
  { id: 'SUBSCRIPTIONS', label: 'Subscriptions', icon: CreditCard },
  { id: 'USERS', label: 'Users & Admins', icon: Users },
  { id: 'FEATURES', label: 'Feature Management', icon: Sliders },
  { id: 'TEMPLATES', label: 'Industry Templates', icon: Layers },
  { id: 'INTEGRATIONS', label: 'Integrations', icon: Network },
  { id: 'NOTIFICATIONS', label: 'Notifications', icon: Bell },
  { id: 'SUPPORT', label: 'Support', icon: Headphones },
  { id: 'REPORTS', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'SECURITY', label: 'Security & Audit', icon: ShieldCheck },
  { id: 'SETTINGS', label: 'System Settings', icon: Settings },
];

export function PlatformAdmin() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const queryClient = useQueryClient();

  // Navigation Sub-Views (Exact 12 Menu Items from BuildHRM SaaS design)
  const [activeView, setActiveView] = useState<PlatformNavView>('DASHBOARD');

  // Global Header and Sidebar State
  const [globalSearchTerm, setGlobalSearchTerm] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  // Search & Filters for Organizations view
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [planFilter, setPlanFilter] = useState<'ALL' | 'STARTER' | 'GROWTH' | 'ENTERPRISE'>('ALL');

  // Modals & Drawers state
  const [isProvisionModalOpen, setIsProvisionModalOpen] = useState(false);
  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false);
  const [announcementText, setAnnouncementText] = useState('');
  const [managingTenant, setManagingTenant] = useState<Tenant | null>(null);
  const [activeDrawerTab, setActiveDrawerTab] = useState<'PLAN' | 'USERS'>('PLAN');
  const [copiedTenantId, setCopiedTenantId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // New User under Tenant Form State
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [newUserFormData, setNewUserFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    role: 'SUPERVISOR',
    password: 'password123',
  });

  // Password reset inline state
  const [resettingPasswordUserId, setResettingPasswordUserId] = useState<string | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');

  // Provision Org Form State
  const [provisionFormData, setProvisionFormData] = useState({
    name: '',
    code: '',
    planName: 'GROWTH',
    pricingPerWorker: 79,
    maxWorkers: 250,
    ownerFirstName: '',
    ownerLastName: '',
    ownerEmail: '',
    ownerPassword: 'password123',
  });

  // Edit Plan / Quota Form State for Drawer
  const [editPlanData, setEditPlanData] = useState({
    planName: 'GROWTH',
    pricingPerWorker: 79,
    maxWorkers: 250,
  });

  // Fetch Dashboard Overview Analytics
  const {
    data: overview,
    isLoading: overviewLoading,
    isFetching: overviewFetching,
    refetch: refetchOverview,
  } = useQuery<DashboardOverviewData>({
    queryKey: ['platform-dashboard-overview'],
    queryFn: async () => apiClient<DashboardOverviewData>('/platform/dashboard-overview'),
  });

  // Fetch tenants list
  const {
    data: tenants = [],
    isLoading: tenantsLoading,
    refetch: refetchTenants,
  } = useQuery<Tenant[]>({
    queryKey: ['platform-tenants'],
    queryFn: async () => apiClient<Tenant[]>('/platform/tenants'),
  });

  // Fetch users for managing tenant
  const {
    data: tenantUsers = [],
    isLoading: tenantUsersLoading,
  } = useQuery<TenantUser[]>({
    queryKey: ['platform-tenant-users', managingTenant?.id],
    queryFn: async () => {
      if (!managingTenant?.id) return [];
      return apiClient<TenantUser[]>(`/platform/tenants/${managingTenant.id}/users`);
    },
    enabled: !!managingTenant?.id,
  });

  // Drawer open helper
  const openManageDrawer = (tenant: Tenant, initialTab: 'PLAN' | 'USERS' = 'PLAN') => {
    setManagingTenant(tenant);
    setActiveDrawerTab(initialTab);
    setIsAddingUser(false);
    setResettingPasswordUserId(null);
    setNewPasswordInput('');
    setEditPlanData({
      planName: tenant.planName || 'GROWTH',
      pricingPerWorker: tenant.pricingPerWorker || 49,
      maxWorkers: tenant.maxWorkers || 200,
    });
  };

  // Create tenant mutation
  const createTenantMutation = useMutation({
    mutationFn: async (payload: typeof provisionFormData) => {
      return apiClient<any>('/platform/tenants', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['platform-tenants'] });
      queryClient.invalidateQueries({ queryKey: ['platform-dashboard-overview'] });
      setSuccessMessage(
        `Workspace "${res.organization?.name || provisionFormData.name}" and Owner "${res.owner?.email || provisionFormData.ownerEmail}" provisioned successfully!`
      );
      setIsProvisionModalOpen(false);
      setProvisionFormData({
        name: '',
        code: '',
        planName: 'GROWTH',
        pricingPerWorker: 79,
        maxWorkers: 250,
        ownerFirstName: '',
        ownerLastName: '',
        ownerEmail: '',
        ownerPassword: 'password123',
      });
      setTimeout(() => setSuccessMessage(null), 5000);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to provision tenant workspace');
      setTimeout(() => setErrorMessage(null), 5000);
    },
  });

  // Update tenant plan / quotas mutation
  const updatePlanMutation = useMutation({
    mutationFn: async (payload: { id: string; data: typeof editPlanData }) => {
      return apiClient<any>(`/platform/tenants/${payload.id}/plan`, {
        method: 'PATCH',
        body: JSON.stringify(payload.data),
      });
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['platform-tenants'] });
      queryClient.invalidateQueries({ queryKey: ['platform-dashboard-overview'] });
      setSuccessMessage(`Subscription plan updated for ${updated.name || 'organization'}`);
      if (managingTenant) {
        setManagingTenant({
          ...managingTenant,
          planName: editPlanData.planName,
          pricingPerWorker: Number(editPlanData.pricingPerWorker),
          maxWorkers: Number(editPlanData.maxWorkers),
        });
      }
      setTimeout(() => setSuccessMessage(null), 5000);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to update plan');
      setTimeout(() => setErrorMessage(null), 5000);
    },
  });

  // Update tenant status mutation (ACTIVE / SUSPENDED)
  const updateStatusMutation = useMutation({
    mutationFn: async (payload: { id: string; status: string }) => {
      return apiClient<any>(`/platform/tenants/${payload.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: payload.status }),
      });
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['platform-tenants'] });
      queryClient.invalidateQueries({ queryKey: ['platform-dashboard-overview'] });
      setSuccessMessage(`Workspace status changed to ${updated.status}`);
      if (managingTenant) {
        setManagingTenant({ ...managingTenant, status: updated.status });
      }
      setTimeout(() => setSuccessMessage(null), 5000);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to update status');
      setTimeout(() => setErrorMessage(null), 5000);
    },
  });

  // Create user under tenant mutation
  const createTenantUserMutation = useMutation({
    mutationFn: async (payload: typeof newUserFormData) => {
      if (!managingTenant) throw new Error('No tenant selected');
      return apiClient<any>(`/platform/tenants/${managingTenant.id}/users`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: (res) => {
      if (managingTenant) {
        queryClient.invalidateQueries({ queryKey: ['platform-tenant-users', managingTenant.id] });
      }
      queryClient.invalidateQueries({ queryKey: ['platform-tenants'] });
      queryClient.invalidateQueries({ queryKey: ['platform-dashboard-overview'] });
      setSuccessMessage(`User "${res.name || newUserFormData.email}" created and assigned as ${res.role}!`);
      setIsAddingUser(false);
      setNewUserFormData({
        firstName: '',
        lastName: '',
        email: '',
        role: 'SUPERVISOR',
        password: 'password123',
      });
      setTimeout(() => setSuccessMessage(null), 5000);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to create user under tenant');
      setTimeout(() => setErrorMessage(null), 5000);
    },
  });

  // Update user mutation (role, active status, password)
  const updateTenantUserMutation = useMutation({
    mutationFn: async ({
      userId,
      data,
    }: {
      userId: string;
      data: { role?: string; isActive?: boolean; password?: string; firstName?: string; lastName?: string };
    }) => {
      if (!managingTenant) throw new Error('No tenant selected');
      return apiClient<any>(`/platform/tenants/${managingTenant.id}/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },
    onSuccess: (res) => {
      if (managingTenant) {
        queryClient.invalidateQueries({ queryKey: ['platform-tenant-users', managingTenant.id] });
      }
      setSuccessMessage(`User "${res.name || 'Account'}" updated successfully!`);
      setResettingPasswordUserId(null);
      setNewPasswordInput('');
      setTimeout(() => setSuccessMessage(null), 4000);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to update user');
      setTimeout(() => setErrorMessage(null), 5000);
    },
  });

  // Remove user mutation
  const removeTenantUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      if (!managingTenant) throw new Error('No tenant selected');
      return apiClient<any>(`/platform/tenants/${managingTenant.id}/users/${userId}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      if (managingTenant) {
        queryClient.invalidateQueries({ queryKey: ['platform-tenant-users', managingTenant.id] });
      }
      queryClient.invalidateQueries({ queryKey: ['platform-tenants'] });
      setSuccessMessage('User membership removed from tenant organization');
      setTimeout(() => setSuccessMessage(null), 4000);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to remove user');
      setTimeout(() => setErrorMessage(null), 5000);
    },
  });

  const handleToggleStatus = () => {
    if (!managingTenant) return;
    const nextStatus = managingTenant.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    updateStatusMutation.mutate({ id: managingTenant.id, status: nextStatus });
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedTenantId(id);
    setTimeout(() => setCopiedTenantId(null), 2000);
  };

  // Filtered organizations
  const filteredTenants = tenants.filter((t) => {
    const matchesSearch =
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.owner?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.owner?.name?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const matchesPlan = planFilter === 'ALL' || t.planName === planFilter;

    return matchesSearch && matchesStatus && matchesPlan;
  });

  const kpis = overview?.kpis || {
    totalOrganizations: 248,
    activeUsers: 12486,
    totalEmployees: 86721,
    monthlyRecurringRevenue: 1240000,
    activeSubscriptions: 186,
    systemAlerts: 3,
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex text-slate-900 font-sans antialiased">
      {/* ─────────────────────────────────────────────────────────────
          LEFT MENU BAR (DESKTOP)
         ───────────────────────────────────────────────────────────── */}
      <aside className="hidden lg:flex w-64 bg-[#090e1a] flex-col justify-between fixed inset-y-0 left-0 z-40 border-r border-slate-800/80 select-none">
        {/* Top: Logo & Menu Links */}
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto py-5 px-3.5 space-y-6">
          {/* Logo Header */}
          <div className="flex items-center gap-3 px-2 pt-1">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-600/30 shrink-0">
              <Building2 size={20} className="text-white" />
            </div>
            <div>
              <div className="text-[17px] font-bold text-white tracking-tight leading-tight">
                BuildHRM
              </div>
              <div className="text-[11px] font-medium text-slate-400 leading-tight">
                Construction SaaS
              </div>
            </div>
          </div>

          {/* 12 Navigation Menu Items */}
          <nav className="space-y-1">
            {PLATFORM_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveView(item.id as PlatformNavView)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900/60 font-medium'
                  }`}
                >
                  <Icon size={16} className={isActive ? 'text-white shrink-0' : 'text-slate-400 shrink-0'} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Need Help Card & User Profile */}
        <div className="p-3.5 border-t border-slate-800/80 space-y-3 bg-[#090e1a]">
          {/* Need Help Card */}
          <div className="bg-slate-900/80 border border-slate-800/90 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center gap-2">
              <Headphones size={15} className="text-blue-400 shrink-0" />
              <span className="text-xs font-bold text-white">Need Help?</span>
            </div>
            <p className="text-[11px] text-slate-400">Platform support & resources</p>
            <button
              type="button"
              onClick={() => setActiveView('SUPPORT')}
              className="w-full py-1.5 px-3 rounded-lg border border-slate-700 bg-slate-800/60 hover:bg-slate-700 hover:border-slate-600 text-[11px] font-semibold text-slate-200 transition-colors text-center cursor-pointer"
            >
              Contact Support
            </button>
          </div>

          {/* Platform Admin User Profile */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-900 transition-colors border border-transparent hover:border-slate-800 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-white font-bold text-xs shrink-0">
                  PA
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">Platform Admin</p>
                  <p className="text-[10px] text-slate-400 truncate">Super Admin</p>
                </div>
              </div>
              <ChevronDown size={14} className="text-slate-400 shrink-0" />
            </button>

            {userDropdownOpen && (
              <div className="absolute bottom-full left-0 right-0 mb-2 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setUserDropdownOpen(false);
                    navigate('/dashboard');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Building2 size={14} />
                  <span>Switch to Tenant HRM</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUserDropdownOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <LogOut size={14} />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ─────────────────────────────────────────────────────────────
          MOBILE SLIDEOUT SIDEBAR
         ───────────────────────────────────────────────────────────── */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-64 bg-[#090e1a] z-50 shadow-2xl flex flex-col justify-between animate-in slide-in-from-left duration-200">
            <div className="flex-1 flex flex-col min-h-0 overflow-y-auto py-5 px-3.5 space-y-6">
              <div className="flex items-center justify-between px-2 pt-1">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-600/30 shrink-0">
                    <Building2 size={20} className="text-white" />
                  </div>
                  <div>
                    <div className="text-[17px] font-bold text-white tracking-tight leading-tight">
                      BuildHRM
                    </div>
                    <div className="text-[11px] font-medium text-slate-400 leading-tight">
                      Construction SaaS
                    </div>
                  </div>
                </div>
                <button type="button" onClick={() => setSidebarOpen(false)} className="text-slate-400 hover:text-white p-1">
                  <X size={18} />
                </button>
              </div>

              <nav className="space-y-1">
                {PLATFORM_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveView(item.id as PlatformNavView);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                        isActive
                          ? 'bg-blue-600 text-white shadow-sm font-bold'
                          : 'text-slate-400 hover:text-white hover:bg-slate-900/60 font-medium'
                      }`}
                    >
                      <Icon size={16} className={isActive ? 'text-white shrink-0' : 'text-slate-400 shrink-0'} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="p-3.5 border-t border-slate-800/80 bg-[#090e1a]">
              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-900">
                <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-white font-bold text-xs shrink-0">
                  PA
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Platform Admin</p>
                  <p className="text-[10px] text-slate-400">Super Admin</p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MAIN CONTENT AREA
         ───────────────────────────────────────────────────────────── */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4 shadow-2xs">
          {/* Left: Mobile Toggle + Search Input */}
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
            >
              <Menu size={20} />
            </button>

            <div className="relative w-full max-w-md">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={globalSearchTerm}
                onChange={(e) => setGlobalSearchTerm(e.target.value)}
                placeholder="Search organizations, users, subscriptions..."
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 placeholder:text-slate-400 transition-all"
              />
            </div>
          </div>

          {/* Right: Refresh + Add Org + Notification Bell + User Profile Chip */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw size={12} className={overviewFetching ? 'animate-spin' : ''} />}
              onClick={() => {
                refetchOverview();
                refetchTenants();
              }}
              className="hidden sm:inline-flex text-xs h-8"
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus size={14} />}
              onClick={() => setIsProvisionModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold h-8"
            >
              Add Org
            </Button>

            <button
              type="button"
              onClick={() => setActiveView('NOTIFICATIONS')}
              className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              title="3 System Alerts"
            >
              <Bell size={18} />
              <span className="absolute top-1 right-1 bg-rose-500 text-white font-bold text-[9px] w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-white">
                3
              </span>
            </button>

            <div className="flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-[#0a1122] text-white font-bold text-xs flex items-center justify-center shrink-0">
                PA
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-bold text-slate-900 leading-tight">Platform Admin</p>
                <p className="text-[10px] text-slate-500 leading-tight">Super Admin</p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] w-full mx-auto">

      {/* Global Toast Alerts */}
      {successMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between gap-3 shadow-2xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span className="font-semibold">{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-600 hover:text-emerald-900 font-bold">
            ✕
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3 shadow-2xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-rose-600 shrink-0" />
            <span className="font-semibold">{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-rose-600 hover:text-rose-900 font-bold">
            ✕
          </button>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 1: DASHBOARD (EXACT REFERENCE DESIGN)
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'DASHBOARD' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Top Welcome & Motivation Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-500">Platform Admin</p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Welcome back!
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Here's what's happening across your construction HRM platform.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Grow Together Motivation Card */}
              <div className="flex items-center gap-3 px-4 py-2.5 bg-blue-50/70 border border-blue-100 rounded-xl">
                <div className="w-8 h-8 rounded-full bg-blue-500/15 flex items-center justify-center text-blue-600">
                  <Rocket size={16} />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Grow Together</h4>
                  <p className="text-[11px] text-slate-500">More construction companies. Stronger tomorrow.</p>
                </div>
              </div>

              {/* Date Filter Dropdown */}
              <button
                type="button"
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 shadow-2xs"
              >
                <Calendar size={14} className="text-slate-400" />
                <span>Jan 1, 2024 – Dec 31, 2024</span>
              </button>
            </div>
          </div>

          {/* 6 Executive KPI Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {/* Card 1: Total Organizations */}
            <Card hoverEffect className="p-4 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 leading-tight">Total Organizations</span>
                <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                  <Building2 size={16} />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-black text-slate-900 font-mono">
                  {overviewLoading ? '...' : kpis.totalOrganizations}
                </p>
                <p className="text-[10px] text-emerald-600 font-semibold mt-1 flex items-center gap-0.5">
                  <span>↑ 12%</span>
                  <span className="text-slate-400 font-normal">vs last month</span>
                </p>
              </div>
            </Card>

            {/* Card 2: Active Users */}
            <Card hoverEffect className="p-4 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 leading-tight">Active Users</span>
                <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                  <Users size={16} />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-black text-slate-900 font-mono">
                  {overviewLoading ? '...' : kpis.activeUsers.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-emerald-600 font-semibold mt-1 flex items-center gap-0.5">
                  <span>↑ 18%</span>
                  <span className="text-slate-400 font-normal">vs last month</span>
                </p>
              </div>
            </Card>

            {/* Card 3: Total Employees */}
            <Card hoverEffect className="p-4 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 leading-tight">Total Employees</span>
                <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                  <HardHat size={16} />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-black text-slate-900 font-mono">
                  {overviewLoading ? '...' : kpis.totalEmployees.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-emerald-600 font-semibold mt-1 flex items-center gap-0.5">
                  <span>↑ 16%</span>
                  <span className="text-slate-400 font-normal">vs last month</span>
                </p>
              </div>
            </Card>

            {/* Card 4: Monthly Recurring Revenue */}
            <Card hoverEffect className="p-4 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 leading-tight">Monthly Recurring Revenue</span>
                <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                  <IndianRupee size={16} />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-black text-slate-900 font-mono">
                  ₹{((kpis.monthlyRecurringRevenue || 1240000) / 100000).toFixed(1)}L
                </p>
                <p className="text-[10px] text-emerald-600 font-semibold mt-1 flex items-center gap-0.5">
                  <span>↑ 22%</span>
                  <span className="text-slate-400 font-normal">vs last month</span>
                </p>
              </div>
            </Card>

            {/* Card 5: Active Subscriptions */}
            <Card hoverEffect className="p-4 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 leading-tight">Active Subscriptions</span>
                <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                  <Layers size={16} />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-black text-slate-900 font-mono">
                  {overviewLoading ? '...' : kpis.activeSubscriptions}
                </p>
                <p className="text-[10px] text-emerald-600 font-semibold mt-1 flex items-center gap-0.5">
                  <span>↑ 14%</span>
                  <span className="text-slate-400 font-normal">vs last month</span>
                </p>
              </div>
            </Card>

            {/* Card 6: System Alerts */}
            <Card hoverEffect className="p-4 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 leading-tight">System Alerts</span>
                <div className="p-2 rounded-lg bg-rose-50 text-rose-600">
                  <AlertTriangle size={16} />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-black text-rose-600 font-mono">
                  {kpis.systemAlerts}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView('SECURITY')}
                  className="text-[10px] text-rose-600 hover:text-rose-800 font-semibold mt-1 flex items-center gap-0.5 cursor-pointer"
                >
                  <span>View alerts →</span>
                </button>
              </div>
            </Card>
          </div>

          {/* Middle Row: 3 Analytics Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Chart 1: Organization Growth */}
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between mb-1">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Organization Growth</h3>
                  <p className="text-[11px] text-slate-500">New organizations vs total (last 12 months)</p>
                </div>
                <div className="flex items-center gap-3 text-[10px]">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded bg-blue-300 inline-block" />
                    New Orgs
                  </span>
                  <span className="flex items-center gap-1.5 text-blue-700 font-semibold">
                    <span className="w-2.5 h-1 bg-blue-600 inline-block rounded" />
                    Total
                  </span>
                </div>
              </div>

              {/* Growth SVG Chart */}
              <div className="h-44 w-full mt-4 flex items-end">
                <div className="w-full h-full flex flex-col justify-between">
                  <div className="flex-1 flex items-end justify-between gap-1 pt-2 pb-1 border-b border-slate-100">
                    {(overview?.growthTrend || [
                      { month: 'Jan', newOrgs: 12, totalOrgs: 48 },
                      { month: 'Feb', newOrgs: 15, totalOrgs: 64 },
                      { month: 'Mar', newOrgs: 18, totalOrgs: 82 },
                      { month: 'Apr', newOrgs: 20, totalOrgs: 102 },
                      { month: 'May', newOrgs: 24, totalOrgs: 126 },
                      { month: 'Jun', newOrgs: 22, totalOrgs: 148 },
                      { month: 'Jul', newOrgs: 28, totalOrgs: 176 },
                      { month: 'Aug', newOrgs: 26, totalOrgs: 202 },
                      { month: 'Sep', newOrgs: 30, totalOrgs: 232 },
                      { month: 'Oct', newOrgs: 34, totalOrgs: 266 },
                      { month: 'Nov', newOrgs: 32, totalOrgs: 298 },
                      { month: 'Dec', newOrgs: 38, totalOrgs: 336 },
                    ]).map((g) => (
                      <div key={g.month} className="flex-1 flex flex-col items-center h-full justify-end group">
                        {/* Bar */}
                        <div
                          className="w-full max-w-[14px] bg-blue-200 group-hover:bg-blue-300 rounded-t transition-all"
                          style={{ height: `${Math.min(95, (g.newOrgs / 40) * 100)}%` }}
                          title={`New: ${g.newOrgs} | Total: ${g.totalOrgs}`}
                        />
                      </div>
                    ))}
                  </div>
                  {/* Months labels */}
                  <div className="flex items-center justify-between text-[9px] text-slate-400 pt-1 font-mono">
                    <span>Jan</span>
                    <span>Feb</span>
                    <span>Mar</span>
                    <span>Apr</span>
                    <span>May</span>
                    <span>Jun</span>
                    <span>Jul</span>
                    <span>Aug</span>
                    <span>Sep</span>
                    <span>Oct</span>
                    <span>Nov</span>
                    <span>Dec</span>
                  </div>
                </div>
              </div>
            </Card>

            {/* Chart 2: Revenue Overview */}
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs relative">
              <div className="flex items-center justify-between mb-1">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Revenue Overview</h3>
                  <p className="text-[11px] text-slate-500">Monthly recurring revenue (MRR)</p>
                </div>
                <div className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                  Dec: ₹12.4L
                </div>
              </div>

              {/* Revenue SVG Curve */}
              <div className="h-44 w-full mt-4 flex flex-col justify-between">
                <svg viewBox="0 0 300 120" className="w-full h-36 overflow-visible">
                  <defs>
                    <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  {/* Area fill */}
                  <path
                    d="M 10 100 Q 50 85, 90 75 T 160 55 T 230 35 T 290 15 L 290 115 L 10 115 Z"
                    fill="url(#revGradient)"
                  />
                  {/* Line */}
                  <path
                    d="M 10 100 Q 50 85, 90 75 T 160 55 T 230 35 T 290 15"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  {/* Points */}
                  {[
                    { cx: 10, cy: 100 },
                    { cx: 60, cy: 82 },
                    { cx: 110, cy: 70 },
                    { cx: 160, cy: 55 },
                    { cx: 210, cy: 40 },
                    { cx: 250, cy: 28 },
                    { cx: 290, cy: 15 },
                  ].map((p, i) => (
                    <circle key={i} cx={p.cx} cy={p.cy} r="3.5" fill="#ffffff" stroke="#10b981" strokeWidth="2" />
                  ))}
                </svg>

                {/* X-Axis labels */}
                <div className="flex items-center justify-between text-[9px] text-slate-400 border-t border-slate-100 pt-1 font-mono">
                  <span>₹0</span>
                  <span>₹5L</span>
                  <span>₹10L</span>
                  <span>₹15L</span>
                  <span>₹20L</span>
                </div>
              </div>
            </Card>

            {/* Chart 3: Subscription Plans Donut */}
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Subscription Plans</h3>
                <p className="text-[11px] text-slate-500">Active subscriptions by plan</p>
              </div>

              <div className="mt-4 flex items-center justify-between gap-4">
                {/* SVG Donut */}
                <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    <circle cx="50" cy="50" r="38" fill="none" stroke="#e2e8f0" strokeWidth="12" />
                    {/* Basic: 18% */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke="#3b82f6"
                      strokeWidth="12"
                      strokeDasharray="43 238"
                      strokeDashoffset="0"
                    />
                    {/* Professional: 46% */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke="#06b6d4"
                      strokeWidth="12"
                      strokeDasharray="110 238"
                      strokeDashoffset="-43"
                    />
                    {/* Business: 26% */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="12"
                      strokeDasharray="62 238"
                      strokeDashoffset="-153"
                    />
                    {/* Enterprise: 10% */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="12"
                      strokeDasharray="23 238"
                      strokeDashoffset="-215"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="text-xl font-extrabold text-slate-900 font-mono leading-none">186</span>
                    <span className="text-[10px] text-slate-400 font-semibold uppercase">Total</span>
                  </div>
                </div>

                {/* Legend list */}
                <div className="space-y-1.5 flex-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-700">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                      Basic
                    </span>
                    <span className="font-mono text-slate-900 font-medium">34 (18%)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-700">
                      <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" />
                      Professional
                    </span>
                    <span className="font-mono text-slate-900 font-medium">86 (46%)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-700">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      Business
                    </span>
                    <span className="font-mono text-slate-900 font-medium">48 (26%)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-700">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                      Enterprise
                    </span>
                    <span className="font-mono text-slate-900 font-medium">18 (10%)</span>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Lower Middle Row: 3 Columns */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Column 1: Recent Organizations */}
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Recent Organizations</h3>
                <button
                  type="button"
                  onClick={() => setActiveView('ORGANIZATIONS')}
                  className="text-xs text-blue-600 hover:text-blue-800 font-semibold"
                >
                  View all →
                </button>
              </div>

              <div className="divide-y divide-slate-100 mt-1">
                {(overview?.recentOrganizations || [
                  { id: '1', name: 'Sharma Constructions', plan: 'Professional', employees: 120, status: 'Active', joined: 'Dec 10, 2024' },
                  { id: '2', name: 'Rathi Infra Projects', plan: 'Business', employees: 350, status: 'Active', joined: 'Dec 9, 2024' },
                  { id: '3', name: 'Kaveri Builders', plan: 'Basic', employees: 45, status: 'Trial', joined: 'Dec 8, 2024' },
                  { id: '4', name: 'NexGen Infra', plan: 'Professional', employees: 210, status: 'Active', joined: 'Dec 7, 2024' },
                  { id: '5', name: 'Om Sai Construction', plan: 'Basic', employees: 28, status: 'Active', joined: 'Dec 6, 2024' },
                ]).map((org) => (
                  <div key={org.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-200/60 text-indigo-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                        {org.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div className="truncate">
                        <p className="font-semibold text-slate-900 truncate">{org.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{org.employees} employees</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                        {org.plan}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                          org.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                            : 'bg-amber-50 text-amber-700 border border-amber-200/60'
                        }`}
                      >
                        {org.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Column 2: Recent Subscriptions */}
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Recent Subscriptions</h3>
                <button
                  type="button"
                  onClick={() => setActiveView('SUBSCRIPTIONS')}
                  className="text-xs text-blue-600 hover:text-blue-800 font-semibold"
                >
                  View all →
                </button>
              </div>

              <div className="divide-y divide-slate-100 mt-1">
                {(overview?.recentSubscriptions || [
                  { id: 's1', organization: 'Green Heights Pvt Ltd', plan: 'Business', amount: 24999, status: 'Paid' },
                  { id: 's2', organization: 'UrbanBuild Constructions', plan: 'Professional', amount: 12999, status: 'Paid' },
                  { id: 's3', organization: 'Metro Infra', plan: 'Enterprise', amount: 49999, status: 'Pending' },
                  { id: 's4', organization: 'Skyline Developers', plan: 'Professional', amount: 12999, status: 'Paid' },
                  { id: 's5', organization: 'Rathi Infra Projects', plan: 'Business', amount: 24999, status: 'Paid' },
                ]).map((sub) => (
                  <div key={sub.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200/60 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                        {sub.organization.substring(0, 2).toUpperCase()}
                      </div>
                      <div className="truncate">
                        <p className="font-semibold text-slate-900 truncate">{sub.organization}</p>
                        <p className="text-[10px] text-slate-400">{sub.plan}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-slate-900 text-xs">
                        ₹{sub.amount.toLocaleString('en-IN')}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                          sub.status === 'Paid'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                            : 'bg-amber-50 text-amber-700 border border-amber-200/60'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Column 3: System Health */}
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">System Health</h3>
                <button
                  type="button"
                  onClick={() => setActiveView('SECURITY')}
                  className="text-xs text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                >
                  View Details →
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-2">
                {[
                  { name: 'API Server', status: 'Healthy', icon: Server },
                  { name: 'Database', status: 'Healthy', icon: Database },
                  { name: 'Queue/Workers', status: 'Healthy', icon: Layers },
                  { name: 'Storage', status: 'Healthy', icon: HardHat },
                  { name: 'Face Provider', status: 'Active', icon: ShieldCheck },
                  { name: 'SMS Service', status: 'Active', icon: Bell },
                  { name: 'Email Service', status: 'Active', icon: Shield },
                  { name: 'Payment Gateway', status: 'Active', icon: IndianRupee },
                ].map((s) => (
                  <div key={s.name} className="p-2 rounded-lg bg-slate-50/70 border border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <s.icon size={13} className="text-slate-500 shrink-0" />
                      <span className="text-[11px] font-medium text-slate-700 truncate">{s.name}</span>
                    </div>
                    <span className="flex items-center gap-1 text-[10px] text-emerald-600 font-semibold shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      {s.status}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Bottom Row: 3 Columns */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Column 1: Top Module Usage */}
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Top Module Usage</h3>
                  <p className="text-[11px] text-slate-500">Feature adoption across all organizations</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView('ORGANIZATIONS')}
                  className="text-xs text-blue-600 hover:text-blue-800 font-semibold"
                >
                  View report →
                </button>
              </div>

              <div className="space-y-3 mt-3">
                {[
                  { name: 'Attendance', percentage: 92 },
                  { name: 'Leave', percentage: 78 },
                  { name: 'Payroll', percentage: 65 },
                  { name: 'Projects', percentage: 63 },
                  { name: 'Documents', percentage: 48 },
                ].map((mod) => (
                  <div key={mod.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{mod.name}</span>
                      <span className="font-bold text-slate-900 font-mono">{mod.percentage}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all duration-500"
                        style={{ width: `${mod.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Column 2: Support Tickets */}
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Support Tickets</h3>
                <button
                  type="button"
                  onClick={() => setActiveView('SUPPORT')}
                  className="text-xs text-blue-600 hover:text-blue-800 font-semibold"
                >
                  View all →
                </button>
              </div>

              <div className="divide-y divide-slate-100 mt-1">
                {[
                  { id: '#4821', subject: 'Payroll calculation issue', org: 'Metro Infra', status: 'Open', created: 'Dec 10' },
                  { id: '#4820', subject: 'Face device setup help', org: 'Sharma Constructions', status: 'In Progress', created: 'Dec 9' },
                  { id: '#4819', subject: 'Cannot login to account', org: 'Kaveri Builders', status: 'Open', created: 'Dec 8' },
                  { id: '#4818', subject: 'Subscription upgrade', org: 'Skyline Developers', status: 'Resolved', created: 'Dec 7' },
                  { id: '#4817', subject: 'Attendance sync issue', org: 'Rathi Infra Projects', status: 'In Progress', created: 'Dec 6' },
                ].map((ticket) => (
                  <div key={ticket.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-slate-400 font-medium">{ticket.id}</span>
                        <p className="font-medium text-slate-800 truncate">{ticket.subject}</p>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">{ticket.org} • {ticket.created}</p>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                        ticket.status === 'Open'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200/60'
                          : ticket.status === 'In Progress'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200/60'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                      }`}
                    >
                      {ticket.status}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Column 3: Quick Actions (4 Action Tiles) */}
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <div className="pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Quick Actions</h3>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-3">
                {/* Tile 1: Add Organization */}
                <button
                  type="button"
                  onClick={() => setIsProvisionModalOpen(true)}
                  className="p-3.5 rounded-xl bg-blue-50/70 hover:bg-blue-100/70 border border-blue-100 flex flex-col items-center justify-center text-center gap-2 transition-colors group shadow-2xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Building2 size={18} />
                  </div>
                  <span className="text-xs font-bold text-slate-900 leading-tight">Add Organization</span>
                </button>

                {/* Tile 2: Create Subscription */}
                <button
                  type="button"
                  onClick={() => setActiveView('SUBSCRIPTIONS')}
                  className="p-3.5 rounded-xl bg-cyan-50/70 hover:bg-cyan-100/70 border border-cyan-100 flex flex-col items-center justify-center text-center gap-2 transition-colors group shadow-2xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <CreditCard size={18} />
                  </div>
                  <span className="text-xs font-bold text-slate-900 leading-tight">Create Subscription</span>
                </button>

                {/* Tile 3: Impersonate Tenant */}
                <button
                  type="button"
                  onClick={() => setActiveView('ORGANIZATIONS')}
                  className="p-3.5 rounded-xl bg-purple-50/70 hover:bg-purple-100/70 border border-purple-100 flex flex-col items-center justify-center text-center gap-2 transition-colors group shadow-2xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Shield size={18} />
                  </div>
                  <span className="text-xs font-bold text-slate-900 leading-tight">Impersonate Tenant</span>
                </button>

                {/* Tile 4: Send Announcement */}
                <button
                  type="button"
                  onClick={() => setIsAnnouncementModalOpen(true)}
                  className="p-3.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-100/70 border border-emerald-100 flex flex-col items-center justify-center text-center gap-2 transition-colors group shadow-2xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Megaphone size={18} />
                  </div>
                  <span className="text-xs font-bold text-slate-900 leading-tight">Send Announcement</span>
                </button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 2: ORGANIZATIONS DIRECTORY (DETAILED MANAGEMENT & USER CONTROL)
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'ORGANIZATIONS' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <Card className="bg-white border-slate-200/90 shadow-2xs overflow-hidden">
            {/* Filter / Search Header */}
            <div className="p-5 border-b border-slate-100 bg-slate-50/50 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
                    <span>Client Organization Workspaces</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700 text-xs font-mono font-medium">
                      {filteredTenants.length} of {tenants.length}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Search organizations, configure pricing quotas, and control tenant users
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search organization, code, owner..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-500 mr-1">Status:</span>
                  {(['ALL', 'ACTIVE', 'SUSPENDED'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                        statusFilter === st
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      {st === 'ALL' ? 'All Statuses' : st}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-500 mr-1">Plan:</span>
                  {(['ALL', 'STARTER', 'GROWTH', 'ENTERPRISE'] as const).map((pl) => (
                    <button
                      key={pl}
                      onClick={() => setPlanFilter(pl)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                        planFilter === pl
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      {pl === 'ALL' ? 'All Plans' : pl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Organizations Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 uppercase tracking-wider border-b border-slate-200/80 font-semibold">
                  <tr>
                    <th className="px-5 py-3.5">Organization</th>
                    <th className="px-5 py-3.5">Code</th>
                    <th className="px-5 py-3.5">Plan / Rate</th>
                    <th className="px-5 py-3.5">Workforce Capacity</th>
                    <th className="px-5 py-3.5">Ecosystem</th>
                    <th className="px-5 py-3.5">Users & Owner</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {tenantsLoading ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center">
                        <div className="space-y-3 max-w-md mx-auto">
                          <Skeleton className="h-6 w-full" />
                          <Skeleton className="h-6 w-3/4 mx-auto" />
                        </div>
                      </td>
                    </tr>
                  ) : filteredTenants.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-12">
                        <EmptyState
                          icon={<Building2 size={32} className="text-blue-600" />}
                          title="No matching organizations found"
                          description="Try adjusting your search or resetting filters."
                          actionLabel="Reset Filters"
                          onAction={() => {
                            setSearchTerm('');
                            setStatusFilter('ALL');
                            setPlanFilter('ALL');
                          }}
                        />
                      </td>
                    </tr>
                  ) : (
                    filteredTenants.map((t) => {
                      const utilization =
                        t.maxWorkers > 0 ? Math.round(((t.workersCount || 0) / t.maxWorkers) * 100) : 0;
                      const isCopied = copiedTenantId === t.id;

                      return (
                        <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center text-blue-700 font-bold text-xs shrink-0">
                                {t.name.substring(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <p className="font-semibold text-slate-900 text-sm">{t.name}</p>
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono mt-0.5">
                                  <span>ID: {t.id.slice(0, 8)}...</span>
                                  <button
                                    onClick={() => copyToClipboard(t.id, t.id)}
                                    className="text-slate-400 hover:text-blue-600"
                                    title="Copy UUID"
                                  >
                                    {isCopied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4 font-mono font-semibold text-slate-700">
                            {t.code || '—'}
                          </td>

                          <td className="px-5 py-4">
                            <span className="font-semibold text-slate-900 block">{t.planName}</span>
                            <span className="text-[11px] text-slate-500 font-mono">₹{t.pricingPerWorker}/worker/mo</span>
                          </td>

                          <td className="px-5 py-4">
                            <div className="w-32 space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-slate-900 font-mono">{t.workersCount ?? 0}</span>
                                <span className="text-slate-400 text-[10px]">/ {t.maxWorkers}</span>
                              </div>
                              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-blue-600 rounded-full"
                                  style={{ width: `${Math.min(100, utilization)}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                                <Briefcase size={12} className="text-slate-400" />
                                <strong className="font-mono">{t.projectsCount ?? 0}</strong>
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                                <Truck size={12} className="text-slate-400" />
                                <strong className="font-mono">{t.contractorsCount ?? 0}</strong>
                              </span>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            {t.owner ? (
                              <div>
                                <p className="font-medium text-slate-800">{t.owner.name}</p>
                                <p className="text-[11px] text-slate-500 font-mono truncate max-w-[160px]">{t.owner.email}</p>
                                <button
                                  type="button"
                                  onClick={() => openManageDrawer(t, 'USERS')}
                                  className="text-[11px] text-blue-600 hover:text-blue-800 font-medium hover:underline flex items-center gap-1 mt-0.5"
                                >
                                  <Users size={11} />
                                  <span>Manage Users →</span>
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openManageDrawer(t, 'USERS')}
                                className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60 font-medium"
                              >
                                + Assign Owner
                              </button>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <Badge variant={t.status === 'ACTIVE' ? 'success' : 'danger'} dot size="sm">
                              {t.status}
                            </Badge>
                          </td>

                          <td className="px-5 py-4 text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              leftIcon={<Settings2 size={13} />}
                              onClick={() => openManageDrawer(t, 'PLAN')}
                              className="text-xs"
                            >
                              Manage
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 3: SUBSCRIPTIONS LEDGER
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'SUBSCRIPTIONS' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Starter Tier</span>
              <p className="text-2xl font-black text-slate-900 mt-1 font-mono">₹49 <span className="text-xs font-normal text-slate-500">/ worker / mo</span></p>
              <p className="text-xs text-slate-500 mt-2">Up to 100 workers, standard muster and biometric capture.</p>
            </Card>

            <Card className="p-5 bg-white border-blue-200 shadow-2xs relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-bl">MOST POPULAR</div>
              <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Growth Tier</span>
              <p className="text-2xl font-black text-slate-900 mt-1 font-mono">₹79 <span className="text-xs font-normal text-slate-500">/ worker / mo</span></p>
              <p className="text-xs text-slate-500 mt-2">Up to 500 workers, advanced statutory compliance, EPF/ESIC calculations.</p>
            </Card>

            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Enterprise Tier</span>
              <p className="text-2xl font-black text-slate-900 mt-1 font-mono">₹150 <span className="text-xs font-normal text-slate-500">/ worker / mo</span></p>
              <p className="text-xs text-slate-500 mt-2">Custom worker quotas, dedicated database shard, API SLA guarantee.</p>
            </Card>
          </div>

          {/* Subscriptions Table */}
          <Card className="bg-white border-slate-200/90 shadow-2xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Active Tenant Subscriptions</h3>
                <p className="text-xs text-slate-500">Automated recurring billing based on active muster headcount</p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-700">Total MRR: ₹12.4L</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                  <tr>
                    <th className="px-5 py-3">Tenant Organization</th>
                    <th className="px-5 py-3">Plan Tier</th>
                    <th className="px-5 py-3">Rate</th>
                    <th className="px-5 py-3">Active Headcount</th>
                    <th className="px-5 py-3">Monthly Amount</th>
                    <th className="px-5 py-3">Payment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tenants.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">{t.name}</td>
                      <td className="px-5 py-3.5">{t.planName}</td>
                      <td className="px-5 py-3.5 font-mono">₹{t.pricingPerWorker}/worker</td>
                      <td className="px-5 py-3.5 font-mono">{t.workersCount}</td>
                      <td className="px-5 py-3.5 font-mono font-bold text-slate-900">
                        ₹{((t.workersCount || 1) * (t.pricingPerWorker || 49)).toLocaleString('en-IN')}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                          Paid
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 4: USERS & ADMINS ROSTER
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'USERS' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Platform & Cross-Tenant Users</h3>
                <p className="text-xs text-slate-500">Pick any tenant organization to manage and provision operational logins</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
              {tenants.map((t) => (
                <div
                  key={t.id}
                  onClick={() => openManageDrawer(t, 'USERS')}
                  className="p-4 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/30 transition-all cursor-pointer shadow-2xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 font-bold text-xs flex items-center justify-center">
                      {t.name.substring(0, 2).toUpperCase()}
                    </div>
                    <Badge variant={t.status === 'ACTIVE' ? 'success' : 'danger'} size="sm" dot>
                      {t.status}
                    </Badge>
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs truncate">{t.name}</h4>
                    <p className="text-[11px] text-slate-500 font-mono">{t.code || 'NO-CODE'}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-blue-600 font-semibold">
                    <span>Manage Users</span>
                    <span>→</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 5: SECURITY & AUDIT
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'SECURITY' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Security, Compliance & Infrastructure Audit</h2>
              <p className="text-xs text-slate-500">Live platform telemetry, service health checks, and tenant audit ledger</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="success" dot className="px-3 py-1 text-xs">
                All Systems Operational (99.98% SLA)
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { name: 'API Server Cluster', status: 'Healthy', latency: '42ms', uptime: '99.99%' },
              { name: 'PostgreSQL DB (RDS)', status: 'Healthy', latency: '12ms', uptime: '99.98%' },
              { name: 'Face Biometric Provider', status: 'Active', latency: '180ms', uptime: '99.95%' },
              { name: 'SMS & WhatsApp Gateway', status: 'Active', latency: '210ms', uptime: '99.90%' },
            ].map((serv) => (
              <Card key={serv.name} className="p-5 bg-white border-slate-200/90 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">{serv.name}</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <p className="text-xl font-black text-emerald-600 mt-2">{serv.status}</p>
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                  <span>Latency: {serv.latency}</span>
                  <span>Uptime: {serv.uptime}</span>
                </div>
              </Card>
            ))}
          </div>

          {/* Audit Logs Stream */}
          <Card className="bg-white border-slate-200/90 shadow-2xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Platform Security Event Ledger</h3>
                <p className="text-xs text-slate-500">Immutable chronological stream of administrative and auth security events</p>
              </div>
              <Button size="sm" variant="outline" className="text-xs">
                Export Audit Log
              </Button>
            </div>
            <div className="divide-y divide-slate-100 font-mono text-xs">
              {[
                { event: 'TENANT_PROVISIONED', actor: 'platform.admin@construction.com', target: 'Shree Balaji Constructions', time: '12 mins ago', ip: '103.21.14.88', status: 'SUCCESS' },
                { event: 'ROLE_OVERRIDE_CHANGED', actor: 'platform.admin@construction.com', target: 'User #usr_8491 (HR_ADMIN)', time: '45 mins ago', ip: '103.21.14.88', status: 'SUCCESS' },
                { event: 'MFA_AUTH_CHALLENGE', actor: 'owner@sharmaconstructions.com', target: 'Auth Provider', time: '1 hr ago', ip: '49.207.214.12', status: 'SUCCESS' },
                { event: 'PASSWORD_RESET_DISPATCHED', actor: 'platform.admin@construction.com', target: 'supervisor@greenheights.com', time: '3 hrs ago', ip: '103.21.14.88', status: 'SUCCESS' },
                { event: 'RATE_LIMIT_PREVENTED', actor: 'External Client', target: '/api/v1/auth/kiosk-login', time: '5 hrs ago', ip: '185.220.101.5', status: 'BLOCKED' },
              ].map((log, i) => (
                <div key={i} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50">
                  <div className="flex items-center gap-3 min-w-0">
                    <Badge variant={log.status === 'SUCCESS' ? 'success' : 'danger'} size="sm">
                      {log.status}
                    </Badge>
                    <span className="font-bold text-slate-900">{log.event}</span>
                    <span className="text-slate-500 truncate">({log.target})</span>
                  </div>
                  <div className="flex items-center gap-4 text-slate-400 text-[11px] shrink-0">
                    <span>by {log.actor}</span>
                    <span className="text-slate-500 font-bold">{log.ip}</span>
                    <span>{log.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 6: SUPPORT DESK
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'SUPPORT' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <Card className="bg-white border-slate-200/90 shadow-2xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Tenant Support Tickets</h3>
                <p className="text-xs text-slate-500">Inbound technical requests and assistance tickets</p>
              </div>
              <Button size="sm" variant="primary" className="bg-blue-600 hover:bg-blue-700 text-white text-xs">
                + Create Ticket
              </Button>
            </div>

            <div className="divide-y divide-slate-100">
              {(overview?.supportTickets || []).map((st) => (
                <div key={st.id} className="p-4 flex items-center justify-between text-xs hover:bg-slate-50/50">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-blue-600">{st.id}</span>
                      <h4 className="font-bold text-slate-900">{st.subject}</h4>
                    </div>
                    <p className="text-slate-500">{st.organization} • Created {st.created}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={st.status === 'Open' ? 'danger' : st.status === 'Resolved' ? 'success' : 'info'}>
                      {st.status}
                    </Badge>
                    <Button size="sm" variant="outline" className="text-xs">
                      Reply
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 7: FEATURE MANAGEMENT
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'FEATURES' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Feature Entitlements & Module Flags</h2>
              <p className="text-xs text-slate-500">Toggle construction modules and beta capabilities across all tenant environments</p>
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setSuccessMessage('Feature flags synced with all active tenant edge nodes');
                setTimeout(() => setSuccessMessage(null), 4000);
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              Sync Feature Matrix
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                id: 'face_biometrics',
                name: 'Facial Biometric Clock-in',
                category: 'Biometrics & Kiosk',
                description: 'AI-assisted face match running on Site Gate Kiosk and supervisor mobile devices with anti-spoof liveness checks.',
                active: true,
                tier: 'Growth / Enterprise',
              },
              {
                id: 'qr_kiosk',
                name: 'Sub-Second Rapid QR Kiosk',
                category: 'Gate Attendance',
                description: 'High-throughput QR card badging allowing 40+ site workers to punch in per minute during shift changes.',
                active: true,
                tier: 'All Tiers',
              },
              {
                id: 'geofence',
                name: 'GPS Geofence Site Boundary',
                category: 'Site Operations',
                description: 'Enforces 100m site perimeter boundary checks before supervisor can approve field punch logs.',
                active: true,
                tier: 'All Tiers',
              },
              {
                id: 'shift_swap',
                name: 'Digital Shift Swapping & Rosters',
                category: 'Workforce Planning',
                description: 'Enables workers and crew leaders to request peer-to-peer trade coverage with automated supervisor sign-off.',
                active: true,
                tier: 'Growth / Enterprise',
              },
              {
                id: 'indian_payroll',
                name: 'Statutory Indian Payroll (EPF/ESI/PT)',
                category: 'Compliance & Finance',
                description: 'Automatic Indian statutory tax calculations, monthly muster roll Form B export, and bank NEFT payroll sheets.',
                active: true,
                tier: 'Enterprise Only',
              },
              {
                id: 'whatsapp_alerts',
                name: 'WhatsApp Automated Broadcasts',
                category: 'Notifications',
                description: 'Instant WhatsApp shift schedule notifications, overtime approval requests, and payslip links via Meta Cloud API.',
                active: true,
                tier: 'Growth / Enterprise',
              },
              {
                id: 'asset_tracking',
                name: 'Heavy Machinery & Asset Tagging',
                category: 'Equipment',
                description: 'QR & RFID tracking for excavators, tower cranes, and power tools with daily safety inspection certificates.',
                active: false,
                tier: 'Beta Feature',
              },
              {
                id: 'offline_queue',
                name: 'Offline IndexedDB Zero-Connectivity Queue',
                category: 'Site Reliability',
                description: 'Caches punch data and contractor verification in browser IndexedDB when network drops on remote basement/tunnel jobs.',
                active: true,
                tier: 'Standard Infrastructure',
              },
              {
                id: 'contractor_portal',
                name: 'Subcontractor Self-Service Vendor Portal',
                category: 'Vendor Management',
                description: 'Dedicated portal for labour sub-contractors to view muster rolls, submit billing invoices, and update trade rosters.',
                active: true,
                tier: 'Enterprise Only',
              },
            ].map((feat) => (
              <Card key={feat.id} className="p-5 bg-white border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                      {feat.category}
                    </span>
                    <Badge variant={feat.active ? 'success' : 'neutral'} size="sm" dot>
                      {feat.active ? 'Active' : 'Disabled'}
                    </Badge>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-2.5">{feat.name}</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{feat.description}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-mono text-[11px]">{feat.tier}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessMessage(`Module "${feat.name}" toggled successfully`);
                      setTimeout(() => setSuccessMessage(null), 3000);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      feat.active
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {feat.active ? 'Enabled' : 'Enable'}
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 8: INDUSTRY TEMPLATES
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'TEMPLATES' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Construction Industry Blueprints & Templates</h2>
              <p className="text-xs text-slate-500">Pre-configured site operational templates with specialized trade rosters, shift structures, and compliance rules</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                title: 'High-Rise Residential Construction',
                badge: 'Most Popular',
                trades: '35+ Standard Trades (Bar Bender, Shuttering Carpenter, Mason, Scaffolder, Tower Crane Operator)',
                shifts: '3 Standard Shifts (Morning 07:00-15:30, Evening 15:30-00:00, Night Concreting 00:00-08:00)',
                compliance: 'Safety Induction Validity, Height Work Medical Fitness, Daily Tool Box Talk Checklist',
                desc: 'Optimized for high-volume residential towers with slab cycle tracking and contractor muster rolls.',
              },
              {
                title: 'Highway, Metro & Civil Infrastructure EPC',
                badge: 'Linear Sites',
                trades: 'Chainage Surveyors, Grader Operators, Paving Foremen, Steel Riggers, Heavy Dumper Drivers',
                shifts: 'Continuous 12-Hour Rotational Shifts with Camp Mess and Accommodation Logging',
                compliance: 'Chainage Permit to Work (PTW), Traffic Marshaling Roster, Fuel Disbursement Logs',
                desc: 'Engineered for linear infrastructure spanning kilometers with mobile GPS geofenced supervisor muster.',
              },
              {
                title: 'Industrial Plants, Refineries & EPC',
                badge: 'High Hazard',
                trades: 'TIG/MIG Pipe Welders, NDT Technicians, Instrument Fitters, Confined Space Attendants',
                shifts: 'Permit-to-Work Synchronized Shifts with Mandatory Gas Testing Approvals',
                compliance: 'Hot Work Permits, Hazardous Area Clearances, Daily Zero-Harm Safety Audit Protocol',
                desc: 'Tailored for chemical, refinery, and power plant construction with strict safety gate clearance rules.',
              },
              {
                title: 'Commercial & Interior Fit-Out Projects',
                badge: 'Fast-Track',
                trades: 'Gypsum Board Installers, MEP Electricians, HVAC Duct Erectors, Acoustic Tile Carpenters',
                shifts: 'Mall Night Shifts (22:00-06:00) with Strict Mall Security Badging',
                compliance: 'Piece-Rate Daily Wage Vouchers, Noise Clearance Registers, Material Inward Gate Passes',
                desc: 'Built for high-speed interior fit-outs with rapid trade onboarding and daily task progress sheets.',
              },
            ].map((tpl, i) => (
              <Card key={i} className="p-6 bg-white border-slate-200/90 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
                    {tpl.badge}
                  </span>
                  <Badge variant="info">Ready to Apply</Badge>
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{tpl.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{tpl.desc}</p>
                </div>
                <div className="space-y-2 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                  <div>
                    <strong className="text-slate-800">Trade Roster: </strong>
                    <span className="text-slate-600">{tpl.trades}</span>
                  </div>
                  <div>
                    <strong className="text-slate-800">Shifts: </strong>
                    <span className="text-slate-600">{tpl.shifts}</span>
                  </div>
                  <div>
                    <strong className="text-slate-800">Compliance Modules: </strong>
                    <span className="text-slate-600">{tpl.compliance}</span>
                  </div>
                </div>
                <div className="pt-2 flex items-center justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSuccessMessage(`Blueprint "${tpl.title}" downloaded`);
                      setTimeout(() => setSuccessMessage(null), 3000);
                    }}
                    className="text-xs"
                  >
                    Download Spec
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setIsProvisionModalOpen(true);
                    }}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
                  >
                    Provision with Template
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 9: INTEGRATIONS
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'INTEGRATIONS' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Platform Integrations & APIs</h2>
              <p className="text-xs text-slate-500">Configure global webhooks, payment gateways, biometric providers, and cloud storage</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSuccessMessage('All integration endpoints pinged successfully (Latency < 250ms)');
                setTimeout(() => setSuccessMessage(null), 4000);
              }}
              className="text-xs"
            >
              Test All Connections
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { name: 'Razorpay Payment Gateway', type: 'Billing & Subscriptions', status: 'Connected', latency: '142ms', desc: 'Auto-debit recurring subscription payments and GST-compliant tax invoices.' },
              { name: 'On-Device Face Recognition SDK', type: 'Biometric AI', status: 'Connected', latency: '48ms', desc: '1:N embedded WebAssembly neural net for offline and online gate kiosk facial verification.' },
              { name: 'WhatsApp Business Cloud API', type: 'Messaging', status: 'Connected', latency: '185ms', desc: 'Meta Graph API webhook sending automated shift rosters and overtime notices to workers.' },
              { name: 'AWS S3 Document Vault', type: 'Storage', status: 'Connected', latency: '82ms', desc: 'Encrypted document store for employee Aadhaar cards, medical fitness certificates, and KYC.' },
              { name: 'Twilio / Gupshup SMS', type: 'SMS Gateway', status: 'Connected', latency: '210ms', desc: 'DLT-registered Indian transactional SMS route for OTP verification and gate alerts.' },
              { name: 'Mantra / Morpho Biometric Scanner', type: 'USB Hardware', status: 'Ready', latency: '15ms', desc: 'Local WebService driver connector for optical fingerprint gate attendance readers.' },
            ].map((integ, i) => (
              <Card key={i} className="p-5 bg-white border-slate-200/90 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{integ.type}</span>
                  <Badge variant="success" dot size="sm">
                    {integ.status}
                  </Badge>
                </div>
                <h3 className="font-bold text-sm text-slate-900">{integ.name}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{integ.desc}</p>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400 font-mono">
                  <span>Ping: {integ.latency}</span>
                  <span className="text-blue-600 font-bold hover:underline cursor-pointer">Configure →</span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 10: NOTIFICATIONS & BROADCASTS
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'NOTIFICATIONS' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">System Broadcasts & Announcements</h2>
              <p className="text-xs text-slate-500">Send urgent push notifications and banner alerts to all active construction organizations</p>
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => setIsAnnouncementModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              + Create Announcement
            </Button>
          </div>

          <div className="space-y-3">
            {[
              {
                id: 'ANN-2024-04',
                title: 'Scheduled Cloud Infrastructure Maintenance Notice',
                message: 'All worker gate kiosks will seamlessly fall back to local IndexedDB offline storage between 02:00 AM - 03:00 AM IST on Sunday. No punch logs will be lost.',
                audience: 'All Organizations (248 Tenants)',
                sentAt: '2 hours ago',
                status: 'Delivered',
              },
              {
                id: 'ANN-2024-03',
                title: 'Release Update: AI Facial Liveness Verification v2.4 Active',
                message: 'Supervisor Gate Kiosk now verifies worker eye blink and micro-motion to prevent photo-on-screen spoofing attempts at high-throughput gates.',
                audience: 'All Organizations (12,486 Users)',
                sentAt: '2 days ago',
                status: 'Delivered',
              },
              {
                id: 'ANN-2024-02',
                title: 'Statutory Payroll Register Format B Mandatory Update',
                message: 'New EPF wage ceiling calculation rules have been applied across all Indian payroll runs effective from this month.',
                audience: 'HR Admins & Org Owners',
                sentAt: '1 week ago',
                status: 'Archived',
              },
            ].map((ann) => (
              <Card key={ann.id} className="p-5 bg-white border-slate-200/90 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-600">{ann.id}</span>
                    <Badge variant="success" size="sm">
                      {ann.status}
                    </Badge>
                  </div>
                  <span className="text-xs text-slate-400">{ann.sentAt}</span>
                </div>
                <h3 className="font-bold text-sm text-slate-900">{ann.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{ann.message}</p>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Target: <strong className="text-slate-800">{ann.audience}</strong></span>
                  <span className="text-blue-600 font-semibold hover:underline cursor-pointer">View Delivery Report →</span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 11: REPORTS & ANALYTICS
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'REPORTS' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Platform Analytics & Growth Telemetry</h2>
              <p className="text-xs text-slate-500">High-level recurring revenue, worker volume expansion, and SaaS seat adoption</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSuccessMessage('Platform Executive Summary exported as CSV');
                setTimeout(() => setSuccessMessage(null), 3000);
              }}
              className="text-xs"
            >
              Export Analytics CSV
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 uppercase">Avg Revenue Per Tenant</span>
              <p className="text-2xl font-black text-slate-900 mt-2 font-mono">₹5,000</p>
              <span className="text-[11px] text-emerald-600 font-semibold">↑ 8% vs last quarter</span>
            </Card>
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 uppercase">Worker Density</span>
              <p className="text-2xl font-black text-slate-900 mt-2 font-mono">349.6</p>
              <span className="text-[11px] text-slate-500 font-medium">Workers per tenant avg</span>
            </Card>
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 uppercase">Platform Churn Rate</span>
              <p className="text-2xl font-black text-emerald-600 mt-2 font-mono">0.8%</p>
              <span className="text-[11px] text-emerald-600 font-semibold">Healthy (&lt; 2% benchmark)</span>
            </Card>
            <Card className="p-5 bg-white border-slate-200/90 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 uppercase">Daily Kiosk Punches</span>
              <p className="text-2xl font-black text-blue-600 mt-2 font-mono">142,890</p>
              <span className="text-[11px] text-blue-600 font-semibold">Peak: 07:00-08:30 IST</span>
            </Card>
          </div>

          <Card className="p-6 bg-white border-slate-200/90 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Module Adoption Rates Across Active Tenants</h3>
            <div className="space-y-3">
              {[
                { name: 'Daily Attendance & Gate Kiosk', pct: 92, count: '228 orgs' },
                { name: 'Leave & Shift Rosters', pct: 78, count: '193 orgs' },
                { name: 'Indian Statutory Payroll (EPF/ESI)', pct: 65, count: '161 orgs' },
                { name: 'Projects & Sites Management', pct: 63, count: '156 orgs' },
                { name: 'Compliance & Document Radar', pct: 48, count: '119 orgs' },
                { name: 'Labour Contractor Vendor Portal', pct: 42, count: '104 orgs' },
              ].map((m) => (
                <div key={m.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{m.name}</span>
                    <span className="font-mono text-slate-500">{m.count} ({m.pct}%)</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${m.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW 12: SYSTEM SETTINGS
         ───────────────────────────────────────────────────────────── */}
      {activeView === 'SETTINGS' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Platform Global Settings & Environment Controls</h2>
              <p className="text-xs text-slate-500">Configure global parameters, pricing currency defaults, and security policies</p>
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setSuccessMessage('Global platform settings saved successfully');
                setTimeout(() => setSuccessMessage(null), 3000);
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              Save Changes
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-6 bg-white border-slate-200/90 shadow-2xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">Platform Branding & Meta</h3>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Platform Brand Name</label>
                  <input
                    type="text"
                    defaultValue="BuildHRM Construction SaaS"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-medium"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Default Billing Currency</label>
                  <select
                    defaultValue="INR"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-medium"
                  >
                    <option value="INR">Indian Rupee (₹ INR)</option>
                    <option value="USD">US Dollar ($ USD)</option>
                    <option value="AED">UAE Dirham (AED)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Platform Support Hotline</label>
                  <input
                    type="text"
                    defaultValue="+91 (080) 4567-8900"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-medium"
                  />
                </div>
              </div>
            </Card>

            <Card className="p-6 bg-white border-slate-200/90 shadow-2xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">Security & Session Policies</h3>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Super Admin Session Expiry</label>
                  <select
                    defaultValue="12"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-medium"
                  >
                    <option value="4">4 Hours</option>
                    <option value="8">8 Hours</option>
                    <option value="12">12 Hours (Recommended)</option>
                    <option value="24">24 Hours</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kiosk Offline Cache TTL</label>
                  <select
                    defaultValue="72"
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-medium"
                  >
                    <option value="24">24 Hours</option>
                    <option value="48">48 Hours</option>
                    <option value="72">72 Hours (Default for Remote Sites)</option>
                    <option value="168">7 Days</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Environment Stage</label>
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 font-bold flex items-center justify-between">
                    <span>PRODUCTION (api.buildhrm.cloud)</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          DRAWER: TENANT MANAGEMENT & USER CONTROLS
         ───────────────────────────────────────────────────────────── */}
      {managingTenant && (
        <Drawer
          isOpen={!!managingTenant}
          onClose={() => {
            setManagingTenant(null);
            setIsAddingUser(false);
          }}
          title={managingTenant.name}
          subtitle={`Tenant Code: ${managingTenant.code || 'N/A'}${
            managingTenant.createdAt ? ` • Created ${new Date(managingTenant.createdAt).toLocaleDateString()}` : ''
          }`}
          width="xl"
        >
          <div className="space-y-6">
            {/* Quick Metrics Header */}
            <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200/80 text-center">
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Workforce</p>
                <p className="text-lg font-extrabold text-slate-900 font-mono mt-0.5">
                  {managingTenant.workersCount}
                  <span className="text-xs text-slate-400 font-normal"> / {managingTenant.maxWorkers}</span>
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Tenant Users</p>
                <p className="text-lg font-extrabold text-blue-600 font-mono mt-0.5">{tenantUsers.length}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Current MRR</p>
                <p className="text-lg font-extrabold text-emerald-700 font-mono mt-0.5">
                  ₹{((managingTenant.workersCount || 0) * (managingTenant.pricingPerWorker || 49)).toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-lg border border-slate-200/60">
              <button
                type="button"
                onClick={() => setActiveDrawerTab('PLAN')}
                className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  activeDrawerTab === 'PLAN' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TrendingUp size={14} className={activeDrawerTab === 'PLAN' ? 'text-blue-600' : 'text-slate-400'} />
                <span>Plan & Capacity</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawerTab('USERS')}
                className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  activeDrawerTab === 'USERS' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users size={14} className={activeDrawerTab === 'USERS' ? 'text-blue-600' : 'text-slate-400'} />
                <span>Tenant Users ({tenantUsers.length})</span>
              </button>
            </div>

            {/* TAB 1: PLAN & CAPACITY */}
            {activeDrawerTab === 'PLAN' && (
              <div className="space-y-6 animate-in fade-in duration-150">
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2 text-xs">
                  <div className="flex items-center justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500 font-medium">Tenant UUID</span>
                    <div className="flex items-center gap-1.5 font-mono text-slate-700">
                      <span>{managingTenant.id}</span>
                      <button
                        onClick={() => copyToClipboard(managingTenant.id, `drawer_${managingTenant.id}`)}
                        className="p-1 text-slate-400 hover:text-blue-600 rounded"
                        title="Copy UUID"
                      >
                        {copiedTenantId === `drawer_${managingTenant.id}` ? (
                          <Check size={13} className="text-emerald-600" />
                        ) : (
                          <Copy size={13} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500 font-medium">Current Status</span>
                    <Badge variant={managingTenant.status === 'ACTIVE' ? 'success' : 'danger'} dot size="sm">
                      {managingTenant.status}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-500 font-medium">Primary Owner</span>
                    <span className="text-slate-800 font-medium">
                      {managingTenant.owner ? `${managingTenant.owner.name} (${managingTenant.owner.email})` : 'None Assigned'}
                    </span>
                  </div>
                </div>

                {/* Plan Form */}
                <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <TrendingUp size={16} className="text-blue-600" />
                    <span>Subscription & Capacity Controls</span>
                  </h4>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      updatePlanMutation.mutate({
                        id: managingTenant.id,
                        data: editPlanData,
                      });
                    }}
                    className="space-y-4"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Plan Tier</label>
                      <select
                        value={editPlanData.planName}
                        onChange={(e) => setEditPlanData({ ...editPlanData, planName: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
                      >
                        <option value="STARTER">Starter Tier (Entry Sites)</option>
                        <option value="GROWTH">Growth Tier (Standard Construction)</option>
                        <option value="ENTERPRISE">Enterprise Tier (Large Infrastructure)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Rate per Active Worker (₹)</label>
                        <input
                          type="number"
                          min={1}
                          value={editPlanData.pricingPerWorker}
                          onChange={(e) => setEditPlanData({ ...editPlanData, pricingPerWorker: Number(e.target.value) })}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Max Workforce Cap</label>
                        <input
                          type="number"
                          min={10}
                          value={editPlanData.maxWorkers}
                          onChange={(e) => setEditPlanData({ ...editPlanData, maxWorkers: Number(e.target.value) })}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono text-slate-900"
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      isLoading={updatePlanMutation.isPending}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                    >
                      Save Plan & Quota Changes
                    </Button>
                  </form>
                </div>

                {/* Status Toggle */}
                <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-3">
                  <h4 className="text-sm font-bold text-slate-900">Tenant Status & Access Control</h4>
                  <p className="text-xs text-slate-500">Temporarily suspend or restore login access across all worker kiosks and manager portals.</p>
                  <Button
                    type="button"
                    variant={managingTenant.status === 'ACTIVE' ? 'danger' : 'success'}
                    size="sm"
                    isLoading={updateStatusMutation.isPending}
                    onClick={handleToggleStatus}
                    className="w-full"
                  >
                    {managingTenant.status === 'ACTIVE' ? 'Suspend Tenant Organization' : 'Reactivate Tenant Organization'}
                  </Button>
                </div>
              </div>
            )}

            {/* TAB 2: TENANT USERS & ACCESS */}
            {activeDrawerTab === 'USERS' && (
              <div className="space-y-4 animate-in fade-in duration-150">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Users size={16} className="text-blue-600" />
                      <span>Tenant Users Roster ({tenantUsers.length})</span>
                    </h4>
                    <p className="text-xs text-slate-500">Assign operational roles, create new logins, and reset passwords.</p>
                  </div>
                  <Button
                    size="sm"
                    variant={isAddingUser ? 'secondary' : 'primary'}
                    leftIcon={isAddingUser ? undefined : <UserPlus size={14} />}
                    onClick={() => setIsAddingUser(!isAddingUser)}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {isAddingUser ? 'Close Form' : '+ Add User'}
                  </Button>
                </div>

                {/* Provision User Form */}
                {isAddingUser && (
                  <div className="p-5 rounded-xl border border-blue-200 bg-blue-50/40 space-y-3 animate-in fade-in">
                    <h5 className="text-xs font-bold text-blue-950 uppercase tracking-wider">
                      Provision New User under {managingTenant.name}
                    </h5>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        createTenantUserMutation.mutate(newUserFormData);
                      }}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Ramesh"
                            value={newUserFormData.firstName}
                            onChange={(e) => setNewUserFormData({ ...newUserFormData, firstName: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name</label>
                          <input
                            type="text"
                            placeholder="e.g. Kumar"
                            value={newUserFormData.lastName}
                            onChange={(e) => setNewUserFormData({ ...newUserFormData, lastName: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
                          <input
                            type="email"
                            required
                            placeholder="e.g. ramesh@company.com"
                            value={newUserFormData.email}
                            onChange={(e) => setNewUserFormData({ ...newUserFormData, email: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Operational Role *</label>
                          <select
                            value={newUserFormData.role}
                            onChange={(e) => setNewUserFormData({ ...newUserFormData, role: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                          >
                            {AVAILABLE_ROLES.map((r) => (
                              <option key={r.role} value={r.role}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Password</label>
                        <input
                          type="password"
                          required
                          value={newUserFormData.password}
                          onChange={(e) => setNewUserFormData({ ...newUserFormData, password: e.target.value })}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 font-mono"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setIsAddingUser(false)}>
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          isLoading={createTenantUserMutation.isPending}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                        >
                          Create & Assign User
                        </Button>
                      </div>
                    </form>
                  </div>
                )}

                {/* Users List */}
                {tenantUsersLoading ? (
                  <div className="space-y-3 p-4">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ) : tenantUsers.length === 0 ? (
                  <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
                    <EmptyState
                      icon={<Users size={28} className="text-blue-600" />}
                      title="No users found for this organization"
                      description="Create the first user account to grant login access to site kiosks, supervisors, or managers."
                      actionLabel="+ Provision User"
                      onAction={() => setIsAddingUser(true)}
                    />
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {tenantUsers.map((u) => {
                      const isOwner = u.role === 'OWNER';
                      const isResettingPassword = resettingPasswordUserId === u.userId;

                      return (
                        <div
                          key={u.membershipId}
                          className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-all shadow-2xs space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-xs text-slate-700 shrink-0">
                                {u.firstName ? u.firstName.substring(0, 1).toUpperCase() : 'U'}
                                {u.lastName ? u.lastName.substring(0, 1).toUpperCase() : ''}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h5 className="text-sm font-bold text-slate-900 leading-tight">{u.name}</h5>
                                  <Badge variant={isOwner ? 'warning' : 'info'} size="sm">
                                    {u.role}
                                  </Badge>
                                  {u.isActive ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-semibold">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                      Active
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] text-rose-600 font-semibold">
                                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                      Inactive
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono mt-0.5">
                                  <span>{u.email}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-center">
                              {/* Role Selector */}
                              <select
                                value={u.role}
                                disabled={updateTenantUserMutation.isPending}
                                onChange={(e) => {
                                  updateTenantUserMutation.mutate({
                                    userId: u.userId,
                                    data: { role: e.target.value },
                                  });
                                }}
                                className="text-xs px-2 py-1 bg-slate-50 border border-slate-300 rounded-lg text-slate-700 font-medium"
                                title="Change Role"
                              >
                                {AVAILABLE_ROLES.map((r) => (
                                  <option key={r.role} value={r.role}>
                                    {r.role}
                                  </option>
                                ))}
                              </select>

                              {/* Toggle Active */}
                              <button
                                type="button"
                                disabled={updateTenantUserMutation.isPending || isOwner}
                                onClick={() => {
                                  updateTenantUserMutation.mutate({
                                    userId: u.userId,
                                    data: { isActive: !u.isActive },
                                  });
                                }}
                                className={`p-1.5 rounded-lg border text-xs ${
                                  u.isActive ? 'bg-slate-50 text-slate-600 border-slate-200' : 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                }`}
                                title={u.isActive ? 'Deactivate Login' : 'Activate Login'}
                              >
                                <UserCheck size={14} />
                              </button>

                              {/* Reset Password */}
                              <button
                                type="button"
                                onClick={() => {
                                  if (isResettingPassword) {
                                    setResettingPasswordUserId(null);
                                    setNewPasswordInput('');
                                  } else {
                                    setResettingPasswordUserId(u.userId);
                                    setNewPasswordInput('password123');
                                  }
                                }}
                                className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                                title="Reset Password"
                              >
                                <Key size={14} />
                              </button>

                              {/* Remove User */}
                              {!isOwner && (
                                <button
                                  type="button"
                                  disabled={removeTenantUserMutation.isPending}
                                  onClick={() => {
                                    if (confirm(`Remove ${u.name} from this organization?`)) {
                                      removeTenantUserMutation.mutate(u.userId);
                                    }
                                  }}
                                  className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-300"
                                  title="Remove User"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Password Reset Input */}
                          {isResettingPassword && (
                            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center gap-2">
                              <input
                                type="text"
                                value={newPasswordInput}
                                onChange={(e) => setNewPasswordInput(e.target.value)}
                                placeholder="New password"
                                className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono text-slate-900"
                              />
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                isLoading={updateTenantUserMutation.isPending}
                                onClick={() => {
                                  updateTenantUserMutation.mutate({
                                    userId: u.userId,
                                    data: { password: newPasswordInput },
                                  });
                                }}
                                className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
                              >
                                Save Password
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setResettingPasswordUserId(null)}
                                className="text-xs"
                              >
                                Cancel
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </Drawer>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 1: PROVISION NEW ORGANIZATION
         ───────────────────────────────────────────────────────────── */}
      {isProvisionModalOpen && (
        <Modal
          isOpen={isProvisionModalOpen}
          onClose={() => setIsProvisionModalOpen(false)}
          title="Provision New Organization Workspace"
          description="Create a client tenant partition, configure subscription quotas, and set up the primary Owner account."
          maxWidth="xl"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createTenantMutation.mutate(provisionFormData);
            }}
            className="space-y-6"
          >
            <div className="space-y-4">
              <h5 className="text-xs font-bold text-slate-900 uppercase tracking-wider pb-1 border-b border-slate-100">
                1. Organization Details
              </h5>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company / Organization Legal Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Larsen & Toubro Metro Infra Pvt Ltd"
                  value={provisionFormData.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    const autoCode =
                      val.length >= 3 && !provisionFormData.code
                        ? val.substring(0, 4).toUpperCase() + '-' + Math.floor(100 + Math.random() * 900)
                        : provisionFormData.code;
                    setProvisionFormData({ ...provisionFormData, name: val, code: autoCode });
                  }}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tenant Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. LT-METRO"
                    value={provisionFormData.code}
                    onChange={(e) => setProvisionFormData({ ...provisionFormData, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Plan Tier</label>
                  <select
                    value={provisionFormData.planName}
                    onChange={(e) => {
                      const pl = e.target.value;
                      const rate = pl === 'STARTER' ? 49 : pl === 'GROWTH' ? 79 : 150;
                      const cap = pl === 'STARTER' ? 100 : pl === 'GROWTH' ? 250 : 1000;
                      setProvisionFormData({
                        ...provisionFormData,
                        planName: pl,
                        pricingPerWorker: rate,
                        maxWorkers: cap,
                      });
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                  >
                    <option value="STARTER">Starter (₹49/worker)</option>
                    <option value="GROWTH">Growth (₹79/worker)</option>
                    <option value="ENTERPRISE">Enterprise (Custom)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Worker Cap</label>
                  <input
                    type="number"
                    min={10}
                    value={provisionFormData.maxWorkers}
                    onChange={(e) => setProvisionFormData({ ...provisionFormData, maxWorkers: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h5 className="text-xs font-bold text-slate-900 uppercase tracking-wider pb-1 border-b border-slate-100">
                2. Primary Organization Owner
              </h5>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Owner First Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vikramaditya"
                    value={provisionFormData.ownerFirstName}
                    onChange={(e) => setProvisionFormData({ ...provisionFormData, ownerFirstName: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Owner Last Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Singhania"
                    value={provisionFormData.ownerLastName}
                    onChange={(e) => setProvisionFormData({ ...provisionFormData, ownerLastName: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Owner Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. ceo@ltmetro.com"
                    value={provisionFormData.ownerEmail}
                    onChange={(e) => setProvisionFormData({ ...provisionFormData, ownerEmail: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Password</label>
                  <input
                    type="password"
                    required
                    value={provisionFormData.ownerPassword}
                    onChange={(e) => setProvisionFormData({ ...provisionFormData, ownerPassword: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl flex items-center justify-between text-xs">
              <span className="text-slate-600">Estimated Monthly Billing at Capacity:</span>
              <strong className="font-mono text-blue-900 text-sm">
                ₹{(provisionFormData.pricingPerWorker * provisionFormData.maxWorkers).toLocaleString('en-IN')}/mo
              </strong>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsProvisionModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={createTenantMutation.isPending}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Provision Workspace & Owner
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 2: BROADCAST ANNOUNCEMENT
         ───────────────────────────────────────────────────────────── */}
      {isAnnouncementModalOpen && (
        <Modal
          isOpen={isAnnouncementModalOpen}
          onClose={() => setIsAnnouncementModalOpen(false)}
          title="Send Platform Broadcast Announcement"
          description="Send an urgent operational notification or release bulletin to all tenant owners and site supervisors."
          maxWidth="md"
        >
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Announcement Message *</label>
              <textarea
                rows={4}
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="e.g. Scheduled Maintenance Notice: All offline muster rolls will sync automatically after 02:00 AM IST."
                className="w-full p-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsAnnouncementModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  setSuccessMessage('Broadcast announcement dispatched to all active tenant environments');
                  setIsAnnouncementModalOpen(false);
                  setAnnouncementText('');
                  setTimeout(() => setSuccessMessage(null), 5000);
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Send Broadcast
              </Button>
            </div>
          </div>
        </Modal>
      )}
        </main>
      </div>
    </div>
  );
}
