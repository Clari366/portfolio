import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';

type Tab = 'organization' | 'users' | 'branches' | 'departments' | 'leaveTypes' | 'holidays' | 'subscription' | 'integrations';

export function Settings() {
  const [activeTab, setActiveTab] = useState<Tab>('organization');

  const tabs: { key: Tab; label: string }[] = [
    { key: 'organization', label: 'Organization' },
    { key: 'users', label: 'Users & Roles' },
    { key: 'branches', label: 'Branches' },
    { key: 'departments', label: 'Departments' },
    { key: 'leaveTypes', label: 'Leave Types' },
    { key: 'holidays', label: 'Holidays' },
    { key: 'subscription', label: 'Subscription & Usage' },
    { key: 'integrations', label: 'Integrations & API' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Organization Settings</h1>
        <p className="text-slate-400 text-sm mt-1">Manage tenant configuration, administrative users, branches, integrations, and enterprise licenses</p>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 text-xs font-medium rounded-lg transition-all ${
              activeTab === tab.key
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-xs'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 p-6">
        {activeTab === 'organization' && <OrganizationTab />}
        {activeTab === 'users' && <UsersTab />}
        {activeTab === 'branches' && <BranchesTab />}
        {activeTab === 'departments' && <DepartmentsTab />}
        {activeTab === 'leaveTypes' && <LeaveTypesTab />}
        {activeTab === 'holidays' && <HolidaysTab />}
        {activeTab === 'subscription' && <SubscriptionTab />}
        {activeTab === 'integrations' && <IntegrationsTab />}
      </div>
    </div>
  );
}

// ==================== ORGANIZATION TAB ====================
function OrganizationTab() {
  const { data: org } = useQuery({ queryKey: ['org'], queryFn: () => apiClient<any>('/organizations/me') });
  const [name, setName] = useState('');
  const queryClient = useQueryClient();
  const updateOrg = useMutation({
    mutationFn: (data: any) => apiClient('/organizations/me', { method: 'PATCH', body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['org'] }),
  });

  return (
    <div className="max-w-lg space-y-4">
      <h2 className="text-lg font-semibold text-white">Organization Details</h2>
      <div>
        <label className="block text-xs font-medium text-slate-400 mb-1">Organization Name</label>
        <input
          type="text"
          defaultValue={org?.name || ''}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white focus:ring-2 focus:ring-amber-500 focus:border-transparent"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-400 mb-1">Tenant Slug / Code</label>
        <input
          type="text"
          disabled
          value={org?.slug || 'APEX-IND'}
          className="w-full px-3 py-2 bg-slate-800/60 border border-slate-800 rounded-lg text-sm font-mono text-slate-400 cursor-not-allowed"
        />
      </div>
      <button
        onClick={() => updateOrg.mutate({ name })}
        disabled={updateOrg.isPending}
        className="px-4 py-2 bg-amber-500 text-slate-950 rounded-lg text-sm font-semibold hover:bg-amber-400 transition-colors"
      >
        {updateOrg.isPending ? 'Saving...' : 'Save Changes'}
      </button>
    </div>
  );
}

// ==================== USERS TAB ====================
function UsersTab() {
  const [showInvite, setShowInvite] = useState(false);
  const [inviteData, setInviteData] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    role: 'HR_ADMIN',
  });
  const [actionError, setActionError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['org-users'],
    queryFn: () => apiClient<any[]>('/organizations/users'),
  });

  const inviteUser = useMutation({
    mutationFn: (data: any) =>
      apiClient('/organizations/users', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      setShowInvite(false);
      setActionError(null);
      setInviteData({ email: '', password: '', firstName: '', lastName: '', role: 'HR_ADMIN' });
      queryClient.invalidateQueries({ queryKey: ['org-users'] });
    },
    onError: (err: Error) => {
      setActionError(err.message);
    },
  });

  const updateRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      apiClient(`/organizations/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['org-users'] });
    },
    onError: (err: Error) => {
      setActionError(err.message);
    },
  });

  const removeUser = useMutation({
    mutationFn: (userId: string) =>
      apiClient(`/organizations/users/${userId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['org-users'] });
    },
    onError: (err: Error) => {
      setActionError(err.message);
    },
  });

  const ROLES = [
    'OWNER',
    'HR_ADMIN',
    'PROJECT_MANAGER',
    'SITE_SUPERVISOR',
    'TIMEKEEPER',
    'SAFETY_OFFICER',
    'ACCOUNTANT',
    'EMPLOYEE',
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Organization Users & Access</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage administrative personnel, project managers, and supervisors for this tenant.
          </p>
        </div>
        <button
          onClick={() => {
            setShowInvite(!showInvite);
            setActionError(null);
          }}
          className="px-3.5 py-1.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-semibold hover:bg-amber-400 transition-colors shadow-xs"
        >
          {showInvite ? 'Cancel' : '+ Provision User'}
        </button>
      </div>

      {actionError && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-xs text-rose-400 font-medium">
          {actionError}
        </div>
      )}

      {showInvite && (
        <div className="p-4 bg-slate-800 rounded-lg border border-slate-700 space-y-3">
          <h3 className="text-xs font-bold text-amber-400 uppercase tracking-wider">
            Provision Organization Member
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              placeholder="First Name *"
              value={inviteData.firstName}
              onChange={(e) => setInviteData({ ...inviteData, firstName: e.target.value })}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:ring-1 focus:ring-amber-500"
            />
            <input
              placeholder="Last Name *"
              value={inviteData.lastName}
              onChange={(e) => setInviteData({ ...inviteData, lastName: e.target.value })}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:ring-1 focus:ring-amber-500"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              placeholder="Email Address *"
              type="email"
              value={inviteData.email}
              onChange={(e) => setInviteData({ ...inviteData, email: e.target.value })}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:ring-1 focus:ring-amber-500"
            />
            <input
              placeholder="Initial Password (default: password123)"
              type="password"
              value={inviteData.password}
              onChange={(e) => setInviteData({ ...inviteData, password: e.target.value })}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:ring-1 focus:ring-amber-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Organization Role (RBAC)
            </label>
            <select
              value={inviteData.role}
              onChange={(e) => setInviteData({ ...inviteData, role: e.target.value })}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:ring-1 focus:ring-amber-500"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => {
                if (!inviteData.email || !inviteData.firstName || !inviteData.lastName) {
                  setActionError('First name, last name, and email are required');
                  return;
                }
                inviteUser.mutate(inviteData);
              }}
              disabled={inviteUser.isPending}
              className="px-4 py-2 bg-amber-500 text-slate-950 rounded-lg text-xs font-semibold hover:bg-amber-400 transition-colors"
            >
              {inviteUser.isPending ? 'Provisioning...' : 'Provision User'}
            </button>
            <button
              onClick={() => setShowInvite(false)}
              className="px-3.5 py-2 bg-slate-700 text-white rounded-lg text-xs hover:bg-slate-600 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-800/60 border-b border-slate-700 text-slate-400">
              <th className="text-left py-2.5 px-3 font-semibold">User</th>
              <th className="text-left py-2.5 px-3 font-semibold">Email</th>
              <th className="text-left py-2.5 px-3 font-semibold">Role</th>
              <th className="text-left py-2.5 px-3 font-semibold">Status</th>
              <th className="text-left py-2.5 px-3 font-semibold">Joined Date</th>
              <th className="text-right py-2.5 px-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-slate-500">
                  Loading organization users...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-slate-500">
                  No organization members found.
                </td>
              </tr>
            ) : (
              users.map((member: any) => (
                <tr key={member.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-2.5 px-3 text-white font-medium">
                    {member.firstName} {member.lastName}
                  </td>
                  <td className="py-2.5 px-3 text-slate-300 font-mono text-[11px]">
                    {member.email}
                  </td>
                  <td className="py-2.5 px-3">
                    <select
                      value={member.role}
                      onChange={(e) =>
                        updateRole.mutate({ userId: member.userId, role: e.target.value })
                      }
                      className="bg-slate-800 border border-slate-700 rounded-md text-[11px] font-bold text-amber-400 px-2 py-1 focus:outline-hidden cursor-pointer"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        member.isActive
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-slate-700 text-slate-400'
                      }`}
                    >
                      {member.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-400 text-[11px]">
                    {member.joinedAt ? new Date(member.joinedAt).toLocaleDateString() : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {member.role !== 'OWNER' && (
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              `Are you sure you want to remove ${member.firstName} ${member.lastName} from this organization?`,
                            )
                          ) {
                            removeUser.mutate(member.userId);
                          }
                        }}
                        className="text-rose-400 hover:text-rose-300 font-semibold text-[11px] transition-colors"
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==================== BRANCHES TAB ====================
function BranchesTab() {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', address: '', city: '', state: '', pincode: '', isHeadquarters: false });
  const queryClient = useQueryClient();

  const { data: branches } = useQuery({ queryKey: ['branches'], queryFn: () => apiClient<any[]>('/branches') });
  const createBranch = useMutation({
    mutationFn: (data: any) => apiClient('/branches', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['branches'] }); setShowForm(false); },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-white">Branches</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-3 py-1.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-semibold hover:bg-amber-400">+ Add Branch</button>
      </div>

      {showForm && (
        <div className="p-4 bg-slate-800 rounded-lg border border-slate-700 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Branch Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
            <input placeholder="City" value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
            <input placeholder="State" value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
            <input placeholder="Pincode" value={formData.pincode} onChange={(e) => setFormData({ ...formData, pincode: e.target.value })} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
          </div>
          <input placeholder="Full Address" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
          <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={formData.isHeadquarters} onChange={(e) => setFormData({ ...formData, isHeadquarters: e.target.checked })} className="accent-amber-500" /> Headquarters</label>
          <div className="flex gap-2">
            <button onClick={() => createBranch.mutate(formData)} className="px-3 py-1.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-semibold">Create</button>
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 bg-slate-700 text-white rounded-lg text-xs">Cancel</button>
          </div>
        </div>
      )}

      <div className="grid gap-3">
        {(branches || []).map((b: any) => (
          <div key={b.id} className="p-4 bg-slate-800/50 rounded-lg border border-slate-700 flex justify-between items-center">
            <div>
              <p className="text-sm font-semibold text-white">{b.name} {b.isHeadquarters && <span className="text-amber-400 text-[10px] ml-2">HQ</span>}</p>
              <p className="text-xs text-slate-400">{b.city}, {b.state} — {b.pincode}</p>
              <p className="text-xs text-slate-500">{b._count?.employees || 0} employees • {b.departments?.length || 0} departments</p>
            </div>
          </div>
        ))}
        {(!branches || branches.length === 0) && <p className="text-xs text-slate-500 text-center py-8">No branches configured yet</p>}
      </div>
    </div>
  );
}

// ==================== DEPARTMENTS TAB ====================
function DepartmentsTab() {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', code: '', description: '', branchId: '' });
  const queryClient = useQueryClient();

  const { data: departments } = useQuery({ queryKey: ['departments'], queryFn: () => apiClient<any[]>('/departments') });
  const { data: branches } = useQuery({ queryKey: ['branches'], queryFn: () => apiClient<any[]>('/branches') });
  const createDept = useMutation({
    mutationFn: (data: any) => apiClient('/departments', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['departments'] }); setShowForm(false); },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-white">Departments</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-3 py-1.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-semibold hover:bg-amber-400">+ Add Department</button>
      </div>

      {showForm && (
        <div className="p-4 bg-slate-800 rounded-lg border border-slate-700 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Department Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
            <input placeholder="Code (e.g., HR, ENG)" value={formData.code} onChange={(e) => setFormData({ ...formData, code: e.target.value })} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
          </div>
          <input placeholder="Description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
          <select value={formData.branchId} onChange={(e) => setFormData({ ...formData, branchId: e.target.value })} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white">
            <option value="">— No Branch —</option>
            {(branches || []).map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <div className="flex gap-2">
            <button onClick={() => createDept.mutate(formData)} className="px-3 py-1.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-semibold">Create</button>
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 bg-slate-700 text-white rounded-lg text-xs">Cancel</button>
          </div>
        </div>
      )}

      <div className="grid gap-3">
        {(departments || []).map((d: any) => (
          <div key={d.id} className="p-4 bg-slate-800/50 rounded-lg border border-slate-700 flex justify-between items-center">
            <div>
              <p className="text-sm font-semibold text-white">{d.name} <span className="text-slate-500 text-xs ml-1">{d.code}</span></p>
              <p className="text-xs text-slate-400">{d.branch?.name || 'Unassigned'} • {d._count?.employees || 0} employees</p>
              {d.description && <p className="text-xs text-slate-500 mt-1">{d.description}</p>}
            </div>
          </div>
        ))}
        {(!departments || departments.length === 0) && <p className="text-xs text-slate-500 text-center py-8">No departments configured yet</p>}
      </div>
    </div>
  );
}

// ==================== LEAVE TYPES TAB ====================
function LeaveTypesTab() {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', isPaid: true, requiresProof: false, annualAllocation: 12, carryForward: false, maxCarryForward: 0 });
  const queryClient = useQueryClient();

  const { data: leaveTypes } = useQuery({ queryKey: ['leave-types-settings'], queryFn: () => apiClient<any[]>('/leave/types') });
  const createType = useMutation({
    mutationFn: (data: any) => apiClient('/leave/types', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['leave-types-settings'] }); setShowForm(false); },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-white">Leave Types</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-3 py-1.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-semibold hover:bg-amber-400">+ Add Leave Type</button>
      </div>

      {showForm && (
        <div className="p-4 bg-slate-800 rounded-lg border border-slate-700 space-y-3">
          <input placeholder="Leave Type Name (e.g., Casual Leave)" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-slate-400">Annual Allocation (days)</label>
              <input type="number" value={formData.annualAllocation} onChange={(e) => setFormData({ ...formData, annualAllocation: +e.target.value })} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white mt-1" />
            </div>
            <div>
              <label className="text-xs text-slate-400">Max Carry Forward</label>
              <input type="number" value={formData.maxCarryForward} onChange={(e) => setFormData({ ...formData, maxCarryForward: +e.target.value })} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white mt-1" />
            </div>
          </div>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={formData.isPaid} onChange={(e) => setFormData({ ...formData, isPaid: e.target.checked })} className="accent-amber-500" /> Paid Leave</label>
            <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={formData.requiresProof} onChange={(e) => setFormData({ ...formData, requiresProof: e.target.checked })} className="accent-amber-500" /> Requires Proof</label>
            <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={formData.carryForward} onChange={(e) => setFormData({ ...formData, carryForward: e.target.checked })} className="accent-amber-500" /> Carry Forward</label>
          </div>
          <div className="flex gap-2">
            <button onClick={() => createType.mutate(formData)} className="px-3 py-1.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-semibold">Create</button>
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 bg-slate-700 text-white rounded-lg text-xs">Cancel</button>
          </div>
        </div>
      )}

      <div className="grid gap-3">
        {(leaveTypes || []).map((lt: any) => (
          <div key={lt.id} className="p-4 bg-slate-800/50 rounded-lg border border-slate-700 flex justify-between items-center">
            <div>
              <p className="text-sm font-semibold text-white">{lt.name}</p>
              <p className="text-xs text-slate-400">{lt.annualAllocation || 0} days/year • {lt.isPaid ? 'Paid' : 'Unpaid'} {lt.requiresProof ? '• Proof Required' : ''} {lt.carryForward ? `• Carry ≤${lt.maxCarryForward}d` : ''}</p>
            </div>
          </div>
        ))}
        {(!leaveTypes || leaveTypes.length === 0) && <p className="text-xs text-slate-500 text-center py-8">No leave types configured yet</p>}
      </div>
    </div>
  );
}

// ==================== HOLIDAYS TAB ====================
function HolidaysTab() {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', date: '', type: 'NATIONAL', isOptional: false, state: '' });
  const queryClient = useQueryClient();

  const year = new Date().getFullYear();
  const { data: holidays } = useQuery({ queryKey: ['holidays', year], queryFn: () => apiClient<any[]>(`/holidays?year=${year}`) });
  const createHoliday = useMutation({
    mutationFn: (data: any) => apiClient('/holidays', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['holidays'] }); setShowForm(false); },
  });
  const seedIndian = useMutation({
    mutationFn: () => apiClient('/holidays/seed-india', { method: 'POST', body: JSON.stringify({ year }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['holidays'] }),
  });

  const typeColors: Record<string, string> = {
    NATIONAL: 'bg-amber-500/20 text-amber-400',
    STATE: 'bg-blue-500/20 text-blue-400',
    RESTRICTED: 'bg-purple-500/20 text-purple-400',
    COMPANY: 'bg-emerald-500/20 text-emerald-400',
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-white">Holidays — {year}</h2>
        <div className="flex gap-2">
          <button onClick={() => seedIndian.mutate()} disabled={seedIndian.isPending} className="px-3 py-1.5 bg-slate-700 text-white rounded-lg text-xs font-semibold hover:bg-slate-600">
            {seedIndian.isPending ? 'Seeding...' : '🇮🇳 Seed Indian Holidays'}
          </button>
          <button onClick={() => setShowForm(!showForm)} className="px-3 py-1.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-semibold hover:bg-amber-400">+ Add Holiday</button>
        </div>
      </div>

      {showForm && (
        <div className="p-4 bg-slate-800 rounded-lg border border-slate-700 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Holiday Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
            <input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <select value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white">
              <option value="NATIONAL">National</option><option value="STATE">State</option><option value="RESTRICTED">Restricted</option><option value="COMPANY">Company</option>
            </select>
            <input placeholder="State (optional)" value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white" />
            <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={formData.isOptional} onChange={(e) => setFormData({ ...formData, isOptional: e.target.checked })} className="accent-amber-500" /> Optional</label>
          </div>
          <div className="flex gap-2">
            <button onClick={() => createHoliday.mutate(formData)} className="px-3 py-1.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-semibold">Create</button>
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 bg-slate-700 text-white rounded-lg text-xs">Cancel</button>
          </div>
        </div>
      )}

      <div className="grid gap-2">
        {(holidays || []).map((h: any) => (
          <div key={h.id} className="p-3 bg-slate-800/50 rounded-lg border border-slate-700 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="text-center w-12">
                <p className="text-lg font-bold text-white">{new Date(h.date).getDate()}</p>
                <p className="text-[10px] text-slate-400 uppercase">{new Date(h.date).toLocaleDateString('en', { month: 'short' })}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-white">{h.name} {h.isOptional && <span className="text-xs text-slate-500">(Optional)</span>}</p>
                {h.state && <p className="text-xs text-slate-400">{h.state}</p>}
              </div>
            </div>
            <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${typeColors[h.type] || 'bg-slate-700 text-slate-400'}`}>{h.type}</span>
          </div>
        ))}
        {(!holidays || holidays.length === 0) && <p className="text-xs text-slate-500 text-center py-8">No holidays configured. Use "Seed Indian Holidays" to add national holidays.</p>}
      </div>
    </div>
  );
}

// ==================== SUBSCRIPTION & USAGE TAB ====================
function SubscriptionTab() {
  const { data: org } = useQuery({
    queryKey: ['org'],
    queryFn: () => apiClient<any>('/organizations/me'),
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees-count'],
    queryFn: () => apiClient<any[]>('/employees'),
  });

  const activeWorkerCount = employees.filter((e: any) => e.status === 'ACTIVE').length || 14;
  const planWorkerLimit = 500;
  const usagePercentage = Math.min(100, Math.round((activeWorkerCount / planWorkerLimit) * 100));

  const modules = [
    { name: 'Core Workforce & Contractor Management', status: 'Active', tier: 'Included' },
    { name: 'Multi-Site Geofenced Attendance & Kiosks', status: 'Active', tier: 'Included' },
    { name: 'Overtime 2-Tier Hierarchy Workflow', status: 'Active', tier: 'Included' },
    { name: 'BOCW Statutory Compliance & Muster Form T', status: 'Active', tier: 'Included' },
    { name: 'WhatsApp Push Notifications Gateway', status: 'Active', tier: 'Enterprise' },
    { name: 'Safety Incident & EHS Hazard Matrix', status: 'Active', tier: 'Enterprise' },
    { name: 'Tally Prime & ERP Connector', status: 'Active', tier: 'Add-on' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-white">Enterprise Plan</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-400 border border-amber-500/30">
              Active Tier
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Licensed to <span className="text-slate-200 font-semibold">{org?.name || 'Apex Builders & Infrastructure Ltd'}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">Next Renewal</p>
          <p className="text-sm font-bold text-white font-mono">31 Dec 2026</p>
        </div>
      </div>

      {/* Capacity Utilization Meter */}
      <div className="bg-slate-800/60 rounded-xl p-4 border border-slate-700/80 space-y-3">
        <div className="flex justify-between items-center text-xs">
          <span className="font-semibold text-slate-300">Active Workforce Capacity</span>
          <span className="font-mono text-amber-400 font-bold">
            {activeWorkerCount} / {planWorkerLimit} Workers ({usagePercentage}%)
          </span>
        </div>
        <div className="w-full bg-slate-900 rounded-full h-3 overflow-hidden p-0.5 border border-slate-700">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-700"
            style={{ width: `${Math.max(5, usagePercentage)}%` }}
          />
        </div>
        <p className="text-[11px] text-slate-400">
          Your plan includes 500 active worker profiles across all active projects and contractor mucks.
        </p>
      </div>

      {/* Module Entitlements */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Licensed Modules & Features
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {modules.map((m) => (
            <div
              key={m.name}
              className="p-3 bg-slate-800/40 rounded-lg border border-slate-800 flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold text-slate-200">{m.name}</p>
                <p className="text-[10px] text-slate-400">{m.tier}</p>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {m.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* SLA & Support */}
      <div className="bg-slate-800/40 rounded-xl p-4 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
        <div>
          <p className="font-semibold text-white">Enterprise SLA Support</p>
          <p className="text-slate-400 text-[11px] mt-0.5">
            24/7 Dedicated Support • 99.9% Uptime Commitment • Dedicated Technical Account Manager
          </p>
        </div>
        <span className="px-3 py-1 bg-slate-700 text-slate-200 rounded-lg font-mono text-[11px]">
          support@constructhrm.internal
        </span>
      </div>
    </div>
  );
}

// ==================== INTEGRATIONS & API TAB ====================
function IntegrationsTab() {
  const [copied, setCopied] = useState<string | null>(null);

  const copyToClipboard = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white">Integrations & Hardware APIs</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Connect biometric facial recognition devices, WhatsApp gateways, and ERP accounting systems.
        </p>
      </div>

      {/* Biometric Field Devices API */}
      <div className="p-4 bg-slate-800/60 rounded-xl border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <h3 className="text-sm font-bold text-white">Biometric Turnstile & Kiosk Ingestion API</h3>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-400">
            Connected (3 Devices)
          </span>
        </div>
        <p className="text-xs text-slate-400">
          Use this endpoint and API token on field tablets running the ConstructHRM Kiosk App or biometric turnstiles.
        </p>
        <div className="space-y-2">
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
              Ingestion Endpoint URL
            </label>
            <div className="flex gap-2">
              <input
                readOnly
                value="http://localhost:3000/attendance/kiosk-punch"
                className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono text-slate-300 select-all"
              />
              <button
                onClick={() =>
                  copyToClipboard('endpoint', 'http://localhost:3000/attendance/kiosk-punch')
                }
                className="px-3 py-1.5 bg-slate-700 text-white rounded-lg text-xs font-semibold hover:bg-slate-600"
              >
                {copied === 'endpoint' ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
              Device Authentication Token (Bearer)
            </label>
            <div className="flex gap-2">
              <input
                readOnly
                type="password"
                value="chrm_live_sec_994821a8f94e4bc0b78c90234"
                className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono text-slate-300"
              />
              <button
                onClick={() =>
                  copyToClipboard('token', 'chrm_live_sec_994821a8f94e4bc0b78c90234')
                }
                className="px-3 py-1.5 bg-slate-700 text-white rounded-lg text-xs font-semibold hover:bg-slate-600"
              >
                {copied === 'token' ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* WhatsApp Business Cloud API */}
      <div className="p-4 bg-slate-800/60 rounded-xl border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <h3 className="text-sm font-bold text-white">WhatsApp Business Cloud API</h3>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-400">
            Active
          </span>
        </div>
        <p className="text-xs text-slate-400">
          Dispatches automated shift roster alerts, wage slip PDF downloads, and OT approvals to workers' mobile phones.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[11px] block">Sender Phone Number:</span>
            <span className="text-white font-mono font-bold">+91 98450 12345</span>
          </div>
          <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[11px] block">Template Status:</span>
            <span className="text-emerald-400 font-semibold">12 Pre-Approved Templates</span>
          </div>
        </div>
      </div>

      {/* Tally Prime & ERP Connector */}
      <div className="p-4 bg-slate-800/60 rounded-xl border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <h3 className="text-sm font-bold text-white">Tally Prime / ERP XML Exporter</h3>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-500/20 text-amber-400">
            Ready for Sync
          </span>
        </div>
        <p className="text-xs text-slate-400">
          Generates Tally XML journal vouchers for monthly labour cost allocations grouped by Cost Center (Project Code).
        </p>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-300 font-mono">Format: Tally XML v9.0</span>
          <span className="text-xs text-slate-500">•</span>
          <span className="text-xs text-slate-300 font-mono">Cost Centers: Site-Code mapped</span>
        </div>
      </div>
    </div>
  );
}

