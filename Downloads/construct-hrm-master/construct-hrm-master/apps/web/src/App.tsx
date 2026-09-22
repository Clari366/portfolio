import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './lib/AuthContext';

import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Employees } from './pages/Employees';
import { Projects } from './pages/Projects';
import { Shifts } from './pages/Shifts';
import { Attendance } from './pages/Attendance';
import { Documents } from './pages/Documents';
import { Exceptions } from './pages/Exceptions';
import { Leave } from './pages/Leave';
import { Notifications } from './pages/Notifications';
import { Payroll } from './pages/Payroll';
import { Planning } from './pages/Planning';
import { PunchSimulator } from './pages/PunchSimulator';
import { Kiosk } from './pages/Kiosk';
import { Settings } from './pages/Settings';
// V2 Pages
import { Contractors } from './pages/Contractors';
import { Approvals } from './pages/Approvals';
import { Assets } from './pages/Assets';
import { Certifications } from './pages/Certifications';
import { Training } from './pages/Training';
import { ShiftSwap } from './pages/ShiftSwap';
import { Onboarding } from './pages/Onboarding';
import { Offboarding } from './pages/Offboarding';
import { MusterRoll } from './pages/MusterRoll';
import { AuditLogs } from './pages/AuditLogs';
import { Salary } from './pages/Salary';
import { PlatformAdmin } from './pages/PlatformAdmin';
import { SupervisorCrew } from './pages/SupervisorCrew';
import { ContractorPortal } from './pages/ContractorPortal';
import { WorkerPortal } from './pages/WorkerPortal';
import { WorkAssignments } from './pages/WorkAssignments';
import { Locations } from './pages/Locations';
import { Overtime } from './pages/Overtime';
import { Compliance } from './pages/Compliance';
import { Reports } from './pages/Reports';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/common/ProtectedRoute';

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/platform"
              element={
                <ProtectedRoute page="platform" pageTitle="Platform Console">
                  <PlatformAdmin />
                </ProtectedRoute>
              }
            />
            
            <Route element={<AppLayout />}>
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute page="dashboard" pageTitle="Dashboard">
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/supervisor/crew"
                element={
                  <ProtectedRoute page="supervisor-crew" pageTitle="Supervisor Crew & Roster">
                    <SupervisorCrew />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/contractor/portal"
                element={
                  <ProtectedRoute page="contractor-portal" pageTitle="Contractor Vendor Portal">
                    <ContractorPortal />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/portal"
                element={
                  <ProtectedRoute page="worker-portal" pageTitle="Worker Self-Service Portal">
                    <WorkerPortal />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employees"
                element={
                  <ProtectedRoute page="employees" pageTitle="Workforce Directory">
                    <Employees />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/workforce/assignments"
                element={
                  <ProtectedRoute page="work-assignments" pageTitle="Work Assignments">
                    <WorkAssignments />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/contractors"
                element={
                  <ProtectedRoute page="contractors" pageTitle="Contractors Management">
                    <Contractors />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/projects"
                element={
                  <ProtectedRoute page="projects" pageTitle="Projects & Sites">
                    <Projects />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/locations"
                element={
                  <ProtectedRoute page="locations" pageTitle="Locations & Geofences">
                    <Locations />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shifts"
                element={
                  <ProtectedRoute page="shifts" pageTitle="Shifts & Rosters">
                    <Shifts />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shift-swap"
                element={
                  <ProtectedRoute page="shift-swap" pageTitle="Shift Swap">
                    <ShiftSwap />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/attendance"
                element={
                  <ProtectedRoute page="attendance" pageTitle="Daily Attendance">
                    <Attendance />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/muster"
                element={
                  <ProtectedRoute page="muster" pageTitle="Muster Roll">
                    <MusterRoll />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/documents"
                element={
                  <ProtectedRoute page="documents" pageTitle="Compliance Vault">
                    <Documents />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/compliance"
                element={
                  <ProtectedRoute page="compliance" pageTitle="2025 Labour Codes Compliance">
                    <Compliance />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/exceptions"
                element={
                  <ProtectedRoute page="exceptions" pageTitle="Exceptions & Overtime">
                    <Exceptions />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/overtime"
                element={
                  <ProtectedRoute page="overtime" pageTitle="Overtime Authorizations">
                    <Overtime />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/leave"
                element={
                  <ProtectedRoute page="leave" pageTitle="Leave Management">
                    <Leave />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/approvals"
                element={
                  <ProtectedRoute page="approvals" pageTitle="Approval Center">
                    <Approvals />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute page="notifications" pageTitle="Dispatch Alerts">
                    <Notifications />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/payroll"
                element={
                  <ProtectedRoute page="payroll" pageTitle="Payroll Runs">
                    <Payroll />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/salary"
                element={
                  <ProtectedRoute page="salary" pageTitle="Salary Structures">
                    <Salary />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/planning"
                element={
                  <ProtectedRoute page="planning" pageTitle="Labor Planning">
                    <Planning />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute page="onboarding" pageTitle="Worker Onboarding">
                    <Onboarding />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/offboarding"
                element={
                  <ProtectedRoute page="offboarding" pageTitle="Worker Offboarding">
                    <Offboarding />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/training"
                element={
                  <ProtectedRoute page="training" pageTitle="Safety Training">
                    <Training />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/certifications"
                element={
                  <ProtectedRoute page="certifications" pageTitle="Certifications & Skills">
                    <Certifications />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/assets"
                element={
                  <ProtectedRoute page="assets" pageTitle="Assets & PPE Tracking">
                    <Assets />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/audit"
                element={
                  <ProtectedRoute page="audit" pageTitle="System Audit Logs">
                    <AuditLogs />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/simulator"
                element={
                  <ProtectedRoute page="simulator" pageTitle="Punch Sandbox Simulator">
                    <PunchSimulator />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/kiosk"
                element={
                  <ProtectedRoute page="kiosk" pageTitle="Site Gate Kiosk">
                    <Kiosk />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute page="reports" pageTitle="Reports & Compliance Registers">
                    <Reports />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute page="settings" pageTitle="Organization Settings">
                    <Settings />
                  </ProtectedRoute>
                }
              />
            </Route>
            
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Router>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
