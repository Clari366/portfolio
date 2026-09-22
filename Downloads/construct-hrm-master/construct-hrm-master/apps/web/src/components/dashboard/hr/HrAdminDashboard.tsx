import { HrDashboardHero } from './HrDashboardHero';
import { HrDashboardKpis } from './HrDashboardKpis';
import { HrWorkforceTrendCard } from './HrWorkforceTrendCard';
import { HrTradeDonutCard } from './HrTradeDonutCard';
import { HrEmploymentTypeCard } from './HrEmploymentTypeCard';
import { HrRecentJoiningsCard } from './HrRecentJoiningsCard';
import { HrPendingApprovalsCard } from './HrPendingApprovalsCard';
import { HrDocumentExpiryCard } from './HrDocumentExpiryCard';
import { HrBottomRow } from './HrBottomRow';

export function HrAdminDashboard() {
  return (
    <div className="space-y-4 pb-6">
      {/* 1. Hero Greeting Banner */}
      <HrDashboardHero userName="Priya" orgName="ABC Constructions" />

      {/* 2. Top 5 KPI Cards */}
      <HrDashboardKpis
        totalEmployees={842}
        onboardedMonth={28}
        onLeaveToday={56}
        attendanceRate="91.8%"
        pendingApprovals={18}
      />

      {/* 3. Middle Analytics Row (3 Columns: Workforce Trend, Trade Donut, Employment Type Donut) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <HrWorkforceTrendCard />
        <HrTradeDonutCard />
        <HrEmploymentTypeCard />
      </div>

      {/* 4. Operational Status Row (3 Columns: Recent Joinings, Pending Approvals, Document Expiry Alerts) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <HrRecentJoiningsCard />
        <HrPendingApprovalsCard />
        <HrDocumentExpiryCard />
      </div>

      {/* 5. Bottom Activity & Actions Row (3 Columns: Compliant Promo, Upcoming Activities, Quick Actions) */}
      <HrBottomRow />

      {/* 6. Page Footer */}
      <div className="flex items-center justify-between pt-4 text-xs text-slate-500 border-t border-slate-200/60 select-none">
        <div>© 2024 ConstructHRM. All rights reserved.</div>
        <div className="font-medium text-slate-600">People. Projects. Progress.</div>
      </div>
    </div>
  );
}
