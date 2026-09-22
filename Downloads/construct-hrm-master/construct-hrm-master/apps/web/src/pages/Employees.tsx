import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import {
  UserPlus,
  Search,
  Users,
  HardHat,
  Eye,
  ShieldCheck,
  Pencil,
  CheckCircle2,
  AlertCircle,
  Building2,
  Clock,
  Sun,
  Moon,
  Calendar,
  QrCode,
  UserCheck,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Drawer } from '../components/ui/Drawer';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { WorkerBadgeModal } from '../components/employees/WorkerBadgeModal';

export function Employees() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedEmployee, setSelectedEmployee] = useState<any | null>(null);
  
  // Badge modal state
  const [isBadgeModalOpen, setIsBadgeModalOpen] = useState(false);
  const [badgeTargetEmployee, setBadgeTargetEmployee] = useState<any | null>(null);
  
  // Add modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const initialFormData = {
    code: '',
    firstName: '',
    lastName: '',
    phone: '',
    status: 'ACTIVE',
    employmentType: 'DIRECT',
    dailyRate: 650,
    tradeId: '',
    contractorId: '',
    salaryStructureId: '',
    uanNumber: '',
    esiNumber: '',
    panNumber: '',
    aadharNumber: '',
    bankAccountNumber: '',
    bankIfscCode: '',
    projectId: '',
    siteId: '',
    shiftTemplateId: '',
    supervisorId: '',
    createLoginUser: false,
    email: '',
    password: '',
    role: 'EMPLOYEE',
  };
  const [formData, setFormData] = useState(initialFormData);
  const [addTab, setAddTab] = useState<'IDENTITY' | 'WAGES' | 'KYC' | 'DEPLOY' | 'PORTAL'>('IDENTITY');

  // Edit modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccess, setEditSuccess] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState({
    id: '',
    code: '',
    firstName: '',
    lastName: '',
    phone: '',
    status: 'ACTIVE',
    employmentType: 'DIRECT',
    dailyRate: 650,
    tradeId: '',
    contractorId: '',
    uanNumber: '',
    esiNumber: '',
    panNumber: '',
    aadharNumber: '',
    bankAccountNumber: '',
    bankIfscCode: '',
  });

  // Fetch employees
  const { data: employees = [], isLoading } = useQuery({
    queryKey: ['employees'],
    queryFn: async () => {
      return apiClient<any[]>('/employees');
    },
  });

  // Fetch trades
  const { data: trades = [] } = useQuery({
    queryKey: ['trades'],
    queryFn: async () => {
      try {
        return await apiClient<any[]>('/trades');
      } catch {
        return [];
      }
    },
  });

  // Fetch contractors
  const { data: contractors = [] } = useQuery({
    queryKey: ['contractors'],
    queryFn: async () => {
      try {
        return await apiClient<any[]>('/contractors');
      } catch {
        return [];
      }
    },
  });

  // Fetch shift templates for shift assignment
  const { data: shiftTemplates = [] } = useQuery({
    queryKey: ['shiftTemplates'],
    queryFn: async () => {
      try {
        return await apiClient<any[]>('/shifts/templates');
      } catch {
        return [];
      }
    },
  });

  // Fetch rosters for active shift status lookup
  const { data: rosters = [] } = useQuery({
    queryKey: ['rosters'],
    queryFn: async () => {
      try {
        return await apiClient<any[]>('/shifts/rosters');
      } catch {
        return [];
      }
    },
  });

  // Fetch projects & sites
  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => apiClient<any[]>('/projects').catch(() => []),
  });

  // Fetch salary structures
  const { data: salaryStructures = [] } = useQuery({
    queryKey: ['salaryStructures'],
    queryFn: async () => apiClient<any[]>('/salary/structures').catch(() => []),
  });

  // Fetch supervisors
  const { data: supervisors = [] } = useQuery({
    queryKey: ['supervisors'],
    queryFn: async () => apiClient<any[]>('/work-assignments/supervisors').catch(() => []),
  });

  // Deploy / Work Assignment modal state
  const [isDeployModalOpen, setIsDeployModalOpen] = useState(false);
  const [deployTargetWorker, setDeployTargetWorker] = useState<any | null>(null);
  const [deployFormData, setDeployFormData] = useState({
    projectId: '',
    siteId: '',
    zoneId: '',
    shiftTemplateId: '',
    supervisorId: '',
    title: 'Site Gang Deployment',
    effectiveFrom: new Date().toISOString().split('T')[0],
  });
  const [deploySuccessMsg, setDeploySuccessMsg] = useState<string | null>(null);
  const [deployErrorMsg, setDeployErrorMsg] = useState<string | null>(null);

  const deployMutation = useMutation({
    mutationFn: async (payload: any) => {
      return apiClient<any>('/work-assignments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['work-assignments'] });
      setDeploySuccessMsg('Worker deployed to site successfully ✓');
      setTimeout(() => {
        setIsDeployModalOpen(false);
        setDeploySuccessMsg(null);
      }, 900);
    },
    onError: (err: any) => {
      setDeployErrorMsg(err?.message || 'Failed to deploy worker.');
    },
  });

  const handleOpenDeploy = (emp: any) => {
    setDeployTargetWorker(emp);
    setDeployFormData({
      projectId: '',
      siteId: '',
      zoneId: '',
      shiftTemplateId: shiftTemplates[0]?.id || '',
      supervisorId: '',
      title: `${emp.trade?.name || 'Site'} Gang Deployment`,
      effectiveFrom: new Date().toISOString().split('T')[0],
    });
    setDeploySuccessMsg(null);
    setDeployErrorMsg(null);
    setIsDeployModalOpen(true);
  };

  // Assign Shift modal state
  const [isAssignShiftOpen, setIsAssignShiftOpen] = useState(false);
  const [shiftAssignTarget, setShiftAssignTarget] = useState<any | null>(null);
  const [assignShiftData, setAssignShiftData] = useState({
    shiftTemplateId: '',
    date: '2026-09-21',
  });
  const [assignSuccessMsg, setAssignSuccessMsg] = useState<string | null>(null);
  const [assignErrorMsg, setAssignErrorMsg] = useState<string | null>(null);

  // Assign Shift mutation
  const assignShiftMutation = useMutation({
    mutationFn: async (payload: { employeeId: string; shiftTemplateId: string; date: string }) => {
      return apiClient<any>('/shifts/rosters', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: payload.employeeId,
          shiftTemplateId: payload.shiftTemplateId,
          date: payload.date,
          status: 'SCHEDULED',
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rosters'] });
      setAssignSuccessMsg(`Shift assigned successfully to ${shiftAssignTarget?.firstName} ${shiftAssignTarget?.lastName}!`);
      setTimeout(() => {
        setIsAssignShiftOpen(false);
        setAssignSuccessMsg(null);
        setAssignErrorMsg(null);
      }, 700);
    },
    onError: (err: any) => {
      setAssignErrorMsg(err?.message || 'Failed to assign shift. Please try again.');
    },
  });

  const handleOpenAssignShift = (emp: any) => {
    setShiftAssignTarget(emp);
    const existingRoster = rosters.find(
      (r: any) => r.employeeId === emp.id && new Date(r.date).toLocaleDateString('en-CA') === '2026-09-21'
    );
    setAssignShiftData({
      shiftTemplateId: existingRoster?.shiftTemplateId || (shiftTemplates[0]?.id ?? ''),
      date: '2026-09-21',
    });
    setAssignErrorMsg(null);
    setAssignSuccessMsg(null);
    setIsAssignShiftOpen(true);
  };

  const handleAssignShiftSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignShiftData.shiftTemplateId) {
      setAssignErrorMsg('Please select an available shift below.');
      return;
    }
    assignShiftMutation.mutate({
      employeeId: shiftAssignTarget.id,
      shiftTemplateId: assignShiftData.shiftTemplateId,
      date: assignShiftData.date,
    });
  };

  // Direct Attendance Punch Modal State (Admin Record)
  const [isPunchModalOpen, setIsPunchModalOpen] = useState(false);
  const [punchTargetEmployee, setPunchTargetEmployee] = useState<any | null>(null);
  const [punchType, setPunchType] = useState<'IN' | 'OUT'>('IN');
  const [punchTimeStr, setPunchTimeStr] = useState(new Date().toTimeString().slice(0, 5));
  const [punchRemarks, setPunchRemarks] = useState('Admin Office Roster Punch');
  const [punchSuccessMsg, setPunchSuccessMsg] = useState<string | null>(null);
  const [punchErrorMsg, setPunchErrorMsg] = useState<string | null>(null);

  const directPunchMutation = useMutation({
    mutationFn: async () => {
      if (!punchTargetEmployee) throw new Error('No worker selected');
      const todayDate = new Date().toISOString().split('T')[0];
      const punchDateTime = new Date(`${todayDate}T${punchTimeStr || '08:00'}:00`);

      return apiClient<any>(`/attendance/punch/${punchTargetEmployee.id}`, {
        method: 'POST',
        body: JSON.stringify({
          punchType,
          punchTime: punchDateTime.toISOString(),
          deviceInfo: `Admin Workforce Direct Punch (${punchRemarks})`,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      setPunchSuccessMsg(`Punch ${punchType} recorded for ${punchTargetEmployee?.firstName} ${punchTargetEmployee?.lastName}! Worker is marked PRESENT.`);
      setTimeout(() => {
        setIsPunchModalOpen(false);
        setPunchSuccessMsg(null);
      }, 1200);
    },
    onError: (err: any) => {
      setPunchErrorMsg(err?.message || 'Failed to record punch');
    },
  });

  const handleOpenPunchModal = (emp: any) => {
    setPunchTargetEmployee(emp);
    setPunchType('IN');
    setPunchTimeStr(new Date().toTimeString().slice(0, 5));
    setPunchRemarks('Admin Office Roster Punch');
    setPunchSuccessMsg(null);
    setPunchErrorMsg(null);
    setIsPunchModalOpen(true);
  };

  // Add employee mutation
  const addEmployeeMutation = useMutation({
    mutationFn: async (newEmp: typeof formData) => {
      return apiClient<any>('/employees', {
        method: 'POST',
        body: JSON.stringify(newEmp),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['work-assignments'] });
      setIsAddModalOpen(false);
      setFormData(initialFormData);
      setAddTab('IDENTITY');
    },
  });

  // Update employee mutation
  const updateEmployeeMutation = useMutation({
    mutationFn: async (payload: typeof editFormData) => {
      const { id, ...body } = payload;
      return apiClient<any>(`/employees/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    onSuccess: (updatedEmp) => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      setEditSuccess('Worker details updated successfully!');
      
      // Update drawer if current worker is selected
      if (selectedEmployee && selectedEmployee.id === updatedEmp.id) {
        setSelectedEmployee(updatedEmp);
      }

      setTimeout(() => {
        setIsEditModalOpen(false);
        setEditSuccess(null);
      }, 700);
    },
    onError: (err: any) => {
      setEditError(err?.message || 'Failed to update worker details. Please verify entries.');
    },
  });

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addEmployeeMutation.mutate(formData);
  };

  const handleOpenEdit = (emp: any) => {
    setEditFormData({
      id: emp.id,
      code: emp.code || '',
      firstName: emp.firstName || '',
      lastName: emp.lastName || '',
      phone: emp.phone || '',
      status: emp.status || 'ACTIVE',
      employmentType: emp.employmentType || 'DIRECT',
      dailyRate: emp.dailyRate ?? 650,
      tradeId: emp.tradeId || emp.trade?.id || '',
      contractorId: emp.contractorId || emp.contractor?.id || '',
      uanNumber: emp.uanNumber || '',
      esiNumber: emp.esiNumber || '',
      panNumber: emp.panNumber || '',
      aadharNumber: emp.aadharNumber || '',
      bankAccountNumber: emp.bankAccountNumber || '',
      bankIfscCode: emp.bankIfscCode || '',
    });
    setEditError(null);
    setEditSuccess(null);
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);
    setEditSuccess(null);
    updateEmployeeMutation.mutate(editFormData);
  };

  // Client-side filtering
  const filteredEmployees = employees.filter((emp: any) => {
    const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.toLowerCase();
    const matchesSearch =
      fullName.includes(searchTerm.toLowerCase()) ||
      (emp.code && emp.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (emp.trade?.name && emp.trade.name.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesType = typeFilter === 'ALL' || emp.employmentType === typeFilter;
    const matchesStatus = statusFilter === 'ALL' || emp.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Workforce Roster</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage direct construction trades, labor contractors, and KYC compliance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            leftIcon={<QrCode size={16} className="text-amber-600" />}
            onClick={() => {
              setBadgeTargetEmployee(null);
              setIsBadgeModalOpen(true);
            }}
          >
            Print ID Badges
          </Button>
          <Button
            variant="primary"
            leftIcon={<UserPlus size={16} />}
            onClick={() => setIsAddModalOpen(true)}
          >
            Onboard Worker
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, ID code, or trade..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 focus:bg-white transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <select
            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-amber-500/40"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="ALL">All Types</option>
            <option value="DIRECT">Direct Labour</option>
            <option value="CONTRACTOR">Sub-Contractor</option>
          </select>

          <select
            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-amber-500/40"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="TERMINATED">Terminated</option>
          </select>
        </div>
      </div>

      {/* Employee Data Table */}
      <div className="bg-white shadow-xs rounded-xl border border-slate-200/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50/80">
              <tr>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Worker Details
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Employment
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Trade / Skill
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Daily Wage
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3.5 text-right text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <Skeleton className="w-10 h-10 rounded-full" />
                        <div className="space-y-1.5">
                          <Skeleton className="w-32 h-4" />
                          <Skeleton className="w-20 h-3" />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4"><Skeleton className="w-24 h-5 rounded-full" /></td>
                    <td className="px-6 py-4"><Skeleton className="w-20 h-4" /></td>
                    <td className="px-6 py-4"><Skeleton className="w-16 h-4" /></td>
                    <td className="px-6 py-4"><Skeleton className="w-16 h-5 rounded-full" /></td>
                    <td className="px-6 py-4 text-right"><Skeleton className="w-16 h-8 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8">
                    <EmptyState
                      icon={<Users size={28} />}
                      title="No Workers Found"
                      description={
                        searchTerm || typeFilter !== 'ALL' || statusFilter !== 'ALL'
                          ? "No employees match your active filters. Try resetting search criteria."
                          : "Start building your site workforce roster by adding your first employee or subcontractor crew."
                      }
                      actionLabel="Onboard Worker"
                      onAction={() => setIsAddModalOpen(true)}
                    />
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp: any) => (
                  <tr
                    key={emp.id}
                    onClick={() => setSelectedEmployee(emp)}
                    className="hover:bg-slate-50/80 cursor-pointer transition-colors group"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-900 text-amber-400 font-bold flex items-center justify-center text-xs shrink-0 border border-slate-700 shadow-2xs">
                          {emp.firstName?.[0] || 'W'}{emp.lastName?.[0] || ''}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-slate-900 group-hover:text-amber-600 transition-colors">
                            {emp.firstName} {emp.lastName}
                          </div>
                          <div className="text-xs text-slate-500 font-mono tracking-tight">
                            ID: {emp.code || 'EMP-TEMP'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge
                        variant={emp.employmentType === 'DIRECT' ? 'info' : 'neutral'}
                        size="sm"
                      >
                        {emp.employmentType === 'DIRECT' ? 'Direct Payroll' : 'Subcontractor'}
                      </Badge>
                      {emp.contractor && (
                        <p className="text-[11px] text-slate-500 mt-1 truncate max-w-[140px] flex items-center gap-1">
                          <Building2 size={10} className="text-slate-400" />
                          <span>{emp.contractor.name}</span>
                        </p>
                      )}
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-xs text-slate-700 font-medium">
                        <HardHat size={14} className="text-amber-600 shrink-0" />
                        <span>{emp.trade?.name || 'General Construction'}</span>
                      </div>
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap font-mono text-xs font-semibold text-slate-900">
                      ₹{emp.dailyRate ? emp.dailyRate.toLocaleString('en-IN') : '650'} <span className="text-[10px] text-slate-500 font-normal">/day</span>
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge
                        variant={emp.status === 'ACTIVE' ? 'success' : emp.status === 'TERMINATED' ? 'danger' : 'warning'}
                        size="sm"
                        dot
                      >
                        {emp.status}
                      </Badge>
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Worker QR ID Badge"
                          className="hover:bg-amber-50 hover:text-amber-600"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBadgeTargetEmployee(emp);
                            setIsBadgeModalOpen(true);
                          }}
                        >
                          <QrCode size={15} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Punch Attendance"
                          className="hover:bg-emerald-50 hover:text-emerald-600"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenPunchModal(emp);
                          }}
                        >
                          <UserCheck size={15} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Assign Shift to Worker"
                          className="hover:bg-blue-50 hover:text-blue-600"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenAssignShift(emp);
                          }}
                        >
                          <Clock size={15} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Deploy Worker to Project Site"
                          className="hover:bg-amber-50 hover:text-amber-600"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDeploy(emp);
                          }}
                        >
                          <Building2 size={15} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Edit Worker Details"
                          className="hover:bg-amber-50 hover:text-amber-600"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenEdit(emp);
                          }}
                        >
                          <Pencil size={15} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="View Details"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedEmployee(emp);
                          }}
                        >
                          <Eye size={16} className="text-slate-500" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Worker 360 Detail Drawer */}
      <Drawer
        isOpen={!!selectedEmployee}
        onClose={() => setSelectedEmployee(null)}
        title={selectedEmployee ? `${selectedEmployee.firstName} ${selectedEmployee.lastName}` : ''}
        subtitle={selectedEmployee ? `Employee Code: ${selectedEmployee.code}` : ''}
        width="lg"
      >
        {selectedEmployee && (
          <div className="space-y-6">
            {/* Top Quick Status */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-slate-900 text-amber-400 font-bold flex items-center justify-center text-sm">
                  {selectedEmployee.firstName[0]}{selectedEmployee.lastName[0]}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {selectedEmployee.firstName} {selectedEmployee.lastName}
                  </h3>
                  <p className="text-xs text-slate-500">{selectedEmployee.trade?.name || 'General Construction'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<QrCode size={13} className="text-amber-600" />}
                  onClick={() => {
                    setBadgeTargetEmployee(selectedEmployee);
                    setIsBadgeModalOpen(true);
                  }}
                >
                  ID Badge
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<UserCheck size={13} className="text-emerald-600" />}
                  onClick={() => handleOpenPunchModal(selectedEmployee)}
                >
                  Record Punch
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Clock size={13} className="text-blue-600" />}
                  onClick={() => handleOpenAssignShift(selectedEmployee)}
                >
                  Assign Shift
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Building2 size={13} className="text-amber-600" />}
                  onClick={() => handleOpenDeploy(selectedEmployee)}
                >
                  Deploy Site
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Pencil size={13} className="text-amber-600" />}
                  onClick={() => handleOpenEdit(selectedEmployee)}
                >
                  Edit Worker
                </Button>
                <Badge
                  variant={selectedEmployee.status === 'ACTIVE' ? 'success' : selectedEmployee.status === 'TERMINATED' ? 'danger' : 'warning'}
                  dot
                >
                  {selectedEmployee.status}
                </Badge>
              </div>
            </div>

            {/* Basic Employment Info */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Employment Overview</h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <span className="text-slate-400 block text-[10px] uppercase">Employment Type</span>
                  <span className="font-semibold text-slate-800">{selectedEmployee.employmentType}</span>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <span className="text-slate-400 block text-[10px] uppercase">Daily Wage Rate</span>
                  <span className="font-semibold text-slate-800 font-mono">₹{selectedEmployee.dailyRate || 650}/day</span>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <span className="text-slate-400 block text-[10px] uppercase">Phone Number</span>
                  <span className="font-semibold text-slate-800">{selectedEmployee.phone || 'Not Registered'}</span>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <span className="text-slate-400 block text-[10px] uppercase">Active Shift (Today)</span>
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="font-semibold text-slate-800 text-xs truncate">
                      {(() => {
                        const todayR = rosters.find(
                          (r: any) =>
                            r.employeeId === selectedEmployee.id &&
                            new Date(r.date).toLocaleDateString('en-CA') === '2026-09-21'
                        );
                        return todayR?.shiftTemplate?.name || 'Unassigned';
                      })()}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenAssignShift(selectedEmployee)}
                      className="text-[10px] font-semibold text-amber-600 hover:text-amber-700 underline cursor-pointer shrink-0 ml-1"
                    >
                      Change
                    </button>
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-white col-span-2">
                  <span className="text-slate-400 block text-[10px] uppercase">Contractor / Agency</span>
                  <span className="font-semibold text-slate-800">{selectedEmployee.contractor?.name || 'Direct Labour'}</span>
                </div>
              </div>
            </div>

            {/* Statutory Compliance Checklist */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-emerald-600" />
                Statutory & KYC Readiness
              </h4>
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-slate-600">Universal Account No (UAN)</span>
                  <span className="font-mono font-medium text-slate-800">
                    {selectedEmployee.uanNumber || 'Pending Verification'}
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-slate-600">ESIC Insurance No</span>
                  <span className="font-mono font-medium text-slate-800">
                    {selectedEmployee.esiNumber || 'Pending Verification'}
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-slate-600">PAN Card No</span>
                  <span className="font-mono font-medium text-slate-800 uppercase">
                    {selectedEmployee.panNumber || 'Not Provided'}
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-slate-600">Aadhaar KYC</span>
                  <div className="flex items-center gap-2">
                    {selectedEmployee.aadharNumber && (
                      <span className="font-mono text-slate-700">{selectedEmployee.aadharNumber}</span>
                    )}
                    <Badge variant={selectedEmployee.aadharNumber ? 'success' : 'warning'} size="sm">
                      {selectedEmployee.aadharNumber ? 'Verified' : 'Document Required'}
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Bank Account & IFSC</span>
                  <span className="font-mono text-slate-700">
                    {selectedEmployee.bankAccountNumber
                      ? `${selectedEmployee.bankAccountNumber} (${selectedEmployee.bankIfscCode || 'IFSC N/A'})`
                      : 'Not Linked'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Onboard Worker Modal - 5-Step Operational Wizard */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Onboard Construction Workforce"
        description="Register a worker, set daily wages/salary structures, record KYC, and optionally deploy to site or grant portal access."
        maxWidth="2xl"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          {/* Navigation Tabs */}
          <div className="flex border-b border-slate-200 overflow-x-auto gap-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setAddTab('IDENTITY')}
              className={`px-3 py-2 border-b-2 transition-colors whitespace-nowrap ${
                addTab === 'IDENTITY'
                  ? 'border-amber-500 text-amber-600 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              1. Identity & Trade
            </button>
            <button
              type="button"
              onClick={() => setAddTab('WAGES')}
              className={`px-3 py-2 border-b-2 transition-colors whitespace-nowrap ${
                addTab === 'WAGES'
                  ? 'border-amber-500 text-amber-600 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              2. Wage & Salary
            </button>
            <button
              type="button"
              onClick={() => setAddTab('KYC')}
              className={`px-3 py-2 border-b-2 transition-colors whitespace-nowrap ${
                addTab === 'KYC'
                  ? 'border-amber-500 text-amber-600 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              3. Statutory KYC
            </button>
            <button
              type="button"
              onClick={() => setAddTab('DEPLOY')}
              className={`px-3 py-2 border-b-2 transition-colors whitespace-nowrap ${
                addTab === 'DEPLOY'
                  ? 'border-amber-500 text-amber-600 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              4. Site Deployment
            </button>
            <button
              type="button"
              onClick={() => setAddTab('PORTAL')}
              className={`px-3 py-2 border-b-2 transition-colors whitespace-nowrap ${
                addTab === 'PORTAL'
                  ? 'border-amber-500 text-amber-600 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              5. Portal Access
            </button>
          </div>

          {/* TAB 1: Identity & Trade */}
          {addTab === 'IDENTITY' && (
            <div className="space-y-4 pt-1">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder="e.g. Ramesh"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    placeholder="e.g. Kumar"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Employee Code *</label>
                  <input
                    type="text"
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40 font-mono"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="e.g. EMP-1042"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Trade / Skill</label>
                  <select
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.tradeId}
                    onChange={(e) => setFormData({ ...formData, tradeId: e.target.value })}
                  >
                    <option value="">General Construction / Mason</option>
                    {trades.map((t: any) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Employment Type</label>
                  <select
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.employmentType}
                    onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}
                  >
                    <option value="DIRECT">Direct Workforce</option>
                    <option value="CONTRACTOR">Contractor Labour</option>
                  </select>
                </div>
              </div>

              {formData.employmentType === 'CONTRACTOR' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Labour Contractor / Agency *</label>
                  <select
                    required={formData.employmentType === 'CONTRACTOR'}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.contractorId}
                    onChange={(e) => setFormData({ ...formData, contractorId: e.target.value })}
                  >
                    <option value="">Select Contractor...</option>
                    {contractors.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Wages & Salary */}
          {addTab === 'WAGES' && (
            <div className="space-y-4 pt-1">
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed">
                Define the worker's compensation. For daily labour muster, specify the Daily Wage Rate. For monthly salaried personnel, link an approved Salary Structure.
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Daily Wage Rate (₹ / 8h Day) *</label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40 font-mono"
                    value={formData.dailyRate}
                    onChange={(e) => setFormData({ ...formData, dailyRate: parseFloat(e.target.value) || 0 })}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Standard 8h day: ₹{formData.dailyRate}. Half day (4h): ₹{Math.round(formData.dailyRate / 2)}.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Salary Structure (Optional)</label>
                  <select
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.salaryStructureId}
                    onChange={(e) => setFormData({ ...formData, salaryStructureId: e.target.value })}
                  >
                    <option value="">None (Pure Daily Wage Muster)</option>
                    {salaryStructures.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Applies automatic EPF/ESIC/PT CTC breakdown on monthly payroll runs.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Statutory KYC */}
          {addTab === 'KYC' && (
            <div className="space-y-4 pt-1">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
                Mandatory for BOCW, EPF, and ESIC compliance inspections. All documents are securely stored in the audit register.
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Aadhaar Card Number</label>
                  <input
                    type="text"
                    maxLength={12}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.aadharNumber}
                    onChange={(e) => setFormData({ ...formData, aadharNumber: e.target.value })}
                    placeholder="12 digits"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">PAN Number</label>
                  <input
                    type="text"
                    maxLength={10}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono uppercase focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.panNumber}
                    onChange={(e) => setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })}
                    placeholder="ABCDE1234F"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">EPF / UAN Number</label>
                  <input
                    type="text"
                    maxLength={12}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.uanNumber}
                    onChange={(e) => setFormData({ ...formData, uanNumber: e.target.value })}
                    placeholder="101234567890"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ESIC IP Number</label>
                  <input
                    type="text"
                    maxLength={17}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.esiNumber}
                    onChange={(e) => setFormData({ ...formData, esiNumber: e.target.value })}
                    placeholder="17 digits"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Account Number</label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.bankAccountNumber}
                    onChange={(e) => setFormData({ ...formData, bankAccountNumber: e.target.value })}
                    placeholder="Account Number"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bank IFSC Code</label>
                  <input
                    type="text"
                    maxLength={11}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono uppercase focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.bankIfscCode}
                    onChange={(e) => setFormData({ ...formData, bankIfscCode: e.target.value.toUpperCase() })}
                    placeholder="SBIN0001234"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Initial Site Deployment */}
          {addTab === 'DEPLOY' && (
            <div className="space-y-4 pt-1">
              <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg text-xs text-blue-900 leading-relaxed">
                Immediately assign this employee to a construction site, shift schedule, and supervising gang lead.
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Project</label>
                  <select
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.projectId}
                    onChange={(e) => setFormData({ ...formData, projectId: e.target.value, siteId: '' })}
                  >
                    <option value="">Select Project...</option>
                    {projects.map((p: any) => (
                      <option key={p.id} value={p.id}>
                        {p.code} - {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Site / Gate</label>
                  <select
                    disabled={!formData.projectId}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.siteId}
                    onChange={(e) => setFormData({ ...formData, siteId: e.target.value })}
                  >
                    <option value="">Select Site...</option>
                    {projects
                      .find((p: any) => p.id === formData.projectId)
                      ?.sites?.map((s: any) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Shift Template</label>
                  <select
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.shiftTemplateId}
                    onChange={(e) => setFormData({ ...formData, shiftTemplateId: e.target.value })}
                  >
                    <option value="">Select Shift...</option>
                    {shiftTemplates.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.startTime} - {s.endTime})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Supervisor</label>
                  <select
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    value={formData.supervisorId}
                    onChange={(e) => setFormData({ ...formData, supervisorId: e.target.value })}
                  >
                    <option value="">None / Unassigned Lead</option>
                    {supervisors.map((sup: any) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.name} ({sup.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Portal Access & Credentials */}
          {addTab === 'PORTAL' && (
            <div className="space-y-4 pt-1">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
                Granting portal access creates a login user account. Use this for Workers (self-service portal), Site Supervisors (crew management), or HR staff.
              </div>

              <div className="flex items-center gap-3 p-3 bg-amber-50/50 border border-amber-200 rounded-xl">
                <input
                  type="checkbox"
                  id="createLoginUser"
                  checked={formData.createLoginUser}
                  onChange={(e) => setFormData({ ...formData, createLoginUser: e.target.checked })}
                  className="w-4 h-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500"
                />
                <label htmlFor="createLoginUser" className="text-sm font-semibold text-slate-900 cursor-pointer">
                  Grant System Login Access
                </label>
              </div>

              {formData.createLoginUser && (
                <div className="space-y-4 p-4 rounded-xl border border-slate-200 bg-white">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Login Email *</label>
                      <input
                        type="email"
                        required={formData.createLoginUser}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="worker@construction.com"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Password *</label>
                      <input
                        type="text"
                        required={formData.createLoginUser}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        placeholder="Welcome@123"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">System Role *</label>
                    <select
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      value={formData.role}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    >
                      <option value="EMPLOYEE">Worker / Field Tradesperson (Self-Service Portal)</option>
                      <option value="SUPERVISOR">Site Gang Supervisor (Muster & Leave Recommender)</option>
                      <option value="HR_ADMIN">HR Administrator / Payroll Officer</option>
                      <option value="SITE_MANAGER">Site Construction Manager</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Modal Footer Controls */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              {addTab !== 'IDENTITY' && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const tabs: ('IDENTITY' | 'WAGES' | 'KYC' | 'DEPLOY' | 'PORTAL')[] = ['IDENTITY', 'WAGES', 'KYC', 'DEPLOY', 'PORTAL'];
                    const idx = tabs.indexOf(addTab);
                    if (idx > 0) setAddTab(tabs[idx - 1]);
                  }}
                >
                  Back
                </Button>
              )}
              {addTab !== 'PORTAL' && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const tabs: ('IDENTITY' | 'WAGES' | 'KYC' | 'DEPLOY' | 'PORTAL')[] = ['IDENTITY', 'WAGES', 'KYC', 'DEPLOY', 'PORTAL'];
                    const idx = tabs.indexOf(addTab);
                    if (idx < tabs.length - 1) setAddTab(tabs[idx + 1]);
                  }}
                >
                  Next Tab →
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setIsAddModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={addEmployeeMutation.isPending}
              >
                Complete Onboarding ✓
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Quick Deploy / Work Assignment Modal */}
      <Modal
        isOpen={isDeployModalOpen}
        onClose={() => setIsDeployModalOpen(false)}
        title="Deploy Worker to Project & Site"
        description={`Assign ${deployTargetWorker ? `${deployTargetWorker.firstName} ${deployTargetWorker.lastName} (${deployTargetWorker.code})` : 'worker'} to a project, site, and supervisor.`}
        maxWidth="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!deployTargetWorker?.id) return;
            deployMutation.mutate({
              employeeId: deployTargetWorker.id,
              projectId: deployFormData.projectId,
              siteId: deployFormData.siteId,
              zoneId: deployFormData.zoneId || undefined,
              shiftTemplateId: deployFormData.shiftTemplateId || undefined,
              supervisorId: deployFormData.supervisorId || undefined,
              title: deployFormData.title,
              effectiveFrom: deployFormData.effectiveFrom,
            });
          }}
          className="space-y-4"
        >
          {deploySuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
              {deploySuccessMsg}
            </div>
          )}

          {deployErrorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold rounded-xl flex items-center gap-2">
              <AlertCircle size={16} className="text-rose-600" />
              {deployErrorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Project *</label>
              <select
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                value={deployFormData.projectId}
                onChange={(e) => setDeployFormData({ ...deployFormData, projectId: e.target.value, siteId: '' })}
              >
                <option value="">Select Project...</option>
                {projects.map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.code} - {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Site / Gate *</label>
              <select
                required
                disabled={!deployFormData.projectId}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                value={deployFormData.siteId}
                onChange={(e) => setDeployFormData({ ...deployFormData, siteId: e.target.value })}
              >
                <option value="">Select Site...</option>
                {projects
                  .find((p: any) => p.id === deployFormData.projectId)
                  ?.sites?.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shift Schedule</label>
              <select
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                value={deployFormData.shiftTemplateId}
                onChange={(e) => setDeployFormData({ ...deployFormData, shiftTemplateId: e.target.value })}
              >
                <option value="">Select Shift...</option>
                {shiftTemplates.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.startTime} - {s.endTime})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Supervisor</label>
              <select
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                value={deployFormData.supervisorId}
                onChange={(e) => setDeployFormData({ ...deployFormData, supervisorId: e.target.value })}
              >
                <option value="">None / Unassigned</option>
                {supervisors.map((sup: any) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name} ({sup.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Effective Date</label>
              <input
                type="date"
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                value={deployFormData.effectiveFrom}
                onChange={(e) => setDeployFormData({ ...deployFormData, effectiveFrom: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Deployment Title / Gang Note</label>
              <input
                type="text"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                value={deployFormData.title}
                onChange={(e) => setDeployFormData({ ...deployFormData, title: e.target.value })}
                placeholder="e.g. Masonry Gang Block B"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setIsDeployModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={deployMutation.isPending}
            >
              Confirm Deployment ✓
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Worker Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          if (!updateEmployeeMutation.isPending) {
            setIsEditModalOpen(false);
            setEditError(null);
            setEditSuccess(null);
          }
        }}
        title={`Edit Worker: ${editFormData.firstName} ${editFormData.lastName}`}
        description={`Update employment status, trade assignment, wages, and KYC records for ID: ${editFormData.code || 'EMP'}.`}
        maxWidth="xl"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {editError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2 animate-in fade-in">
              <AlertCircle size={16} className="shrink-0 text-rose-500" />
              <span>{editError}</span>
            </div>
          )}

          {editSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 size={16} className="shrink-0 text-emerald-500" />
              <span>{editSuccess}</span>
            </div>
          )}

          {/* Section 1: Basic Identity */}
          <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <Users size={14} className="text-amber-600" />
              <span>Personal Details</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">First Name *</label>
                <input
                  type="text"
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={editFormData.firstName}
                  onChange={(e) => setEditFormData({ ...editFormData, firstName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name *</label>
                <input
                  type="text"
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={editFormData.lastName}
                  onChange={(e) => setEditFormData({ ...editFormData, lastName: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Worker Code</label>
                <input
                  type="text"
                  disabled
                  className="w-full px-3 py-2 border border-slate-200 bg-slate-100 rounded-lg text-sm text-slate-500 font-mono cursor-not-allowed"
                  value={editFormData.code}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={editFormData.phone}
                  onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Employment & Trade Assignment */}
          <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <HardHat size={14} className="text-amber-600" />
              <span>Employment & Deployment</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                <select
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40 font-medium"
                  value={editFormData.status}
                  onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                  <option value="TERMINATED">TERMINATED</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Employment Type</label>
                <select
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={editFormData.employmentType}
                  onChange={(e) => setEditFormData({ ...editFormData, employmentType: e.target.value })}
                >
                  <option value="DIRECT">Direct Payroll</option>
                  <option value="CONTRACTOR">Contractor Labour</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Daily Wage Rate (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40 font-mono"
                  value={editFormData.dailyRate}
                  onChange={(e) => setEditFormData({ ...editFormData, dailyRate: parseFloat(e.target.value) || 0 })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Trade / Skill Assignment</label>
                <select
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={editFormData.tradeId}
                  onChange={(e) => setEditFormData({ ...editFormData, tradeId: e.target.value })}
                >
                  <option value="">General Construction / Mason</option>
                  {trades.map((t: any) => (
                    <option key={t.id} value={t.id}>
                      {t.name} {t.code ? `(${t.code})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subcontractor / Agency</label>
                <select
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={editFormData.contractorId}
                  onChange={(e) => setEditFormData({ ...editFormData, contractorId: e.target.value })}
                >
                  <option value="">None (Direct Company Hire)</option>
                  {contractors.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Statutory & KYC Compliance */}
          <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <ShieldCheck size={14} className="text-emerald-600" />
              <span>Statutory Compliance & Bank KYC</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Aadhaar Card No</label>
                <input
                  type="text"
                  maxLength={16}
                  placeholder="12-digit Aadhaar"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40 font-mono"
                  value={editFormData.aadharNumber}
                  onChange={(e) => setEditFormData({ ...editFormData, aadharNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">PAN Card No</label>
                <input
                  type="text"
                  maxLength={10}
                  placeholder="10-digit PAN"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40 font-mono uppercase"
                  value={editFormData.panNumber}
                  onChange={(e) => setEditFormData({ ...editFormData, panNumber: e.target.value.toUpperCase() })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">UAN Number</label>
                <input
                  type="text"
                  placeholder="Universal Account Number"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40 font-mono"
                  value={editFormData.uanNumber}
                  onChange={(e) => setEditFormData({ ...editFormData, uanNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ESIC Insurance No</label>
                <input
                  type="text"
                  placeholder="ESI Number"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40 font-mono"
                  value={editFormData.esiNumber}
                  onChange={(e) => setEditFormData({ ...editFormData, esiNumber: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Account Number</label>
                <input
                  type="text"
                  placeholder="Account Number"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40 font-mono"
                  value={editFormData.bankAccountNumber}
                  onChange={(e) => setEditFormData({ ...editFormData, bankAccountNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bank IFSC Code</label>
                <input
                  type="text"
                  placeholder="e.g. SBIN0001234"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40 font-mono uppercase"
                  value={editFormData.bankIfscCode}
                  onChange={(e) => setEditFormData({ ...editFormData, bankIfscCode: e.target.value.toUpperCase() })}
                />
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={updateEmployeeMutation.isPending}
              onClick={() => {
                setIsEditModalOpen(false);
                setEditError(null);
                setEditSuccess(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={updateEmployeeMutation.isPending}
            >
              Update Worker Details
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Shift Modal: Automatically Intimates All Available Shifts */}
      <Modal
        isOpen={isAssignShiftOpen}
        onClose={() => {
          if (!assignShiftMutation.isPending) {
            setIsAssignShiftOpen(false);
            setAssignErrorMsg(null);
            setAssignSuccessMsg(null);
          }
        }}
        title={`Assign Shift: ${shiftAssignTarget ? `${shiftAssignTarget.firstName} ${shiftAssignTarget.lastName}` : 'Worker'}`}
        description={`Choose from the available shifts below. Selected shift will be assigned to ID: ${shiftAssignTarget?.code || 'EMP'}.`}
        maxWidth="lg"
      >
        <form onSubmit={handleAssignShiftSubmit} className="space-y-4">
          {assignErrorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0 text-rose-500" />
              <span>{assignErrorMsg}</span>
            </div>
          )}

          {assignSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0 text-emerald-500" />
              <span>{assignSuccessMsg}</span>
            </div>
          )}

          {/* AUTOMATICALLY INTIMATE WHAT SHIFTS ARE AVAILABLE */}
          <div className="p-3.5 bg-slate-50/90 rounded-xl border border-slate-200/90 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
                <Clock size={15} className="text-amber-600" />
                <span>Available Shifts ({shiftTemplates.length} Available)</span>
              </div>
              <span className="text-[11px] text-amber-700 font-semibold bg-amber-100/80 px-2 py-0.5 rounded-full">
                Click to Select
              </span>
            </div>

            <p className="text-xs text-slate-500">
              The following site shifts are available. Click on any shift to select it immediately:
            </p>

            {shiftTemplates.length === 0 ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                No shifts are currently configured on site. Please set up shift templates in Shifts & Rosters.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {shiftTemplates.map((tpl: any) => {
                  const isSelected = assignShiftData.shiftTemplateId === tpl.id;
                  const isNight = tpl.name.toLowerCase().includes('night');

                  return (
                    <div
                      key={tpl.id}
                      onClick={() => setAssignShiftData({ ...assignShiftData, shiftTemplateId: tpl.id })}
                      className={`p-3 rounded-xl border transition-all cursor-pointer relative ${
                        isSelected
                          ? 'border-amber-500 bg-amber-50/90 shadow-xs ring-2 ring-amber-500/30'
                          : 'border-slate-200 bg-white hover:border-amber-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              isNight
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {isNight ? <Moon size={14} /> : <Sun size={14} />}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900 leading-tight">
                              {tpl.name}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                              {tpl.startTime} — {tpl.endTime}
                            </div>
                          </div>
                        </div>

                        {isSelected && (
                          <span className="shrink-0 bg-amber-600 text-white p-1 rounded-full text-[10px] flex items-center justify-center">
                            <CheckCircle2 size={13} />
                          </span>
                        )}
                      </div>

                      <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
                        <span>Grace: {tpl.gracePeriod || 15}m</span>
                        <span>Lunch: {tpl.lunchDuration || 45}m</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Live Intimation Banner */}
            {(() => {
              const selectedTpl = shiftTemplates.find((t: any) => t.id === assignShiftData.shiftTemplateId);
              if (!selectedTpl) return null;
              return (
                <div className="p-2.5 rounded-lg bg-amber-100/70 border border-amber-200/80 text-xs text-amber-900 flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-amber-700 shrink-0" />
                  <div>
                    <span className="font-semibold">Selected Shift:</span> {selectedTpl.name} ({selectedTpl.startTime} - {selectedTpl.endTime}) with {selectedTpl.gracePeriod}m grace arrival.
                  </div>
                </div>
              );
            })()}
          </div>

          {/* DATE SELECTOR */}
          <div className="p-3.5 bg-slate-50/90 rounded-xl border border-slate-200/90 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Schedule Date *
            </label>
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Calendar size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="date"
                  required
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  value={assignShiftData.date}
                  onChange={(e) => setAssignShiftData({ ...assignShiftData, date: e.target.value })}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAssignShiftData({ ...assignShiftData, date: '2026-09-21' })}
              >
                Today
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAssignShiftData({ ...assignShiftData, date: '2026-09-22' })}
              >
                Tomorrow
              </Button>
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={assignShiftMutation.isPending}
              onClick={() => setIsAssignShiftOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={!assignShiftData.shiftTemplateId}
              isLoading={assignShiftMutation.isPending}
            >
              Confirm Shift Assignment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Worker Biometric ID Badge & QR Modal */}
      <WorkerBadgeModal
        isOpen={isBadgeModalOpen}
        onClose={() => setIsBadgeModalOpen(false)}
        employee={badgeTargetEmployee}
        allEmployees={employees}
      />

      {/* Quick Record Worker Attendance Punch Modal (Admin Roster Entry) */}
      <Modal
        isOpen={isPunchModalOpen}
        onClose={() => setIsPunchModalOpen(false)}
        title={punchTargetEmployee ? `Record Attendance Punch: ${punchTargetEmployee.firstName} ${punchTargetEmployee.lastName}` : 'Record Attendance Punch'}
        description={punchTargetEmployee ? `Employee Code: ${punchTargetEmployee.code} • ${punchTargetEmployee.trade?.name || 'General Construction'}` : undefined}
        maxWidth="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            directPunchMutation.mutate();
          }}
          className="space-y-4"
        >
          {punchSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>{punchSuccessMsg}</span>
            </div>
          )}

          {punchErrorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold rounded-xl">
              {punchErrorMsg}
            </div>
          )}

          {/* Punch Direction Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Punch Direction *
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPunchType('IN')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  punchType === 'IN'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-600 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <CheckCircle2 size={14} />
                Entry (Punch In)
              </button>
              <button
                type="button"
                onClick={() => setPunchType('OUT')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  punchType === 'OUT'
                    ? 'bg-blue-500 text-white border-blue-600 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Clock size={14} />
                Exit (Punch Out)
              </button>
            </div>
          </div>

          {/* Punch Time */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Punch Time (HH:MM) *
            </label>
            <input
              type="time"
              required
              value={punchTimeStr}
              onChange={(e) => setPunchTimeStr(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>

          {/* Remarks */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Punch Note / Remarks
            </label>
            <input
              type="text"
              value={punchRemarks}
              onChange={(e) => setPunchRemarks(e.target.value)}
              placeholder="e.g. Supervisor gate verification..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>

          {/* Action buttons */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={directPunchMutation.isPending}
              onClick={() => setIsPunchModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={directPunchMutation.isPending}
              disabled={directPunchMutation.isPending}
              leftIcon={<ShieldCheck size={16} />}
            >
              Confirm & Mark {punchType === 'IN' ? 'Present' : 'Punch Out'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
