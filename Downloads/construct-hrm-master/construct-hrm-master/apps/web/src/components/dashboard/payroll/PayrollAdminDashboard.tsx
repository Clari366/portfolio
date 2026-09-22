import { PayrollDashboardHero } from './PayrollDashboardHero';
import { PayrollDashboardKpis } from './PayrollDashboardKpis';
import { PayrollTrendCard } from './PayrollTrendCard';
import { PayrollProjectCostDonutCard } from './PayrollProjectCostDonutCard';
import { PayrollEmployeeTypeDonutCard } from './PayrollEmployeeTypeDonutCard';
import { PayrollRecentRunsCard } from './PayrollRecentRunsCard';
import { PayrollStatutoryCard } from './PayrollStatutoryCard';
import { PayrollPendingActionsCard } from './PayrollPendingActionsCard';
import { PayrollBottomRow } from './PayrollBottomRow';

interface PayrollAdminDashboardProps {
  userName?: string;
  orgName?: string;
}

export function PayrollAdminDashboard({
  userName = 'Arun',
  orgName = 'ABC Constructions',
}: PayrollAdminDashboardProps) {
  return (
    <div className="space-y-5 pb-10">
      {/* 1. Hero Greeting Banner */}
      <PayrollDashboardHero userName={userName} orgName={orgName} />

      {/* 2. Key Metric Cards (6 KPI Grid) */}
      <PayrollDashboardKpis />

      {/* 3. Analytics Charts (Trend + 2 Donuts) */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
        <div className="sm:col-span-12 lg:col-span-6">
          <PayrollTrendCard />
        </div>
        <div className="sm:col-span-6 lg:col-span-3">
          <PayrollProjectCostDonutCard />
        </div>
        <div className="sm:col-span-6 lg:col-span-3">
          <PayrollEmployeeTypeDonutCard />
        </div>
      </div>

      {/* 4. Operational Tables & Actions Row */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
        <div className="sm:col-span-12 lg:col-span-5">
          <PayrollRecentRunsCard />
        </div>
        <div className="sm:col-span-12 lg:col-span-4">
          <PayrollStatutoryCard />
        </div>
        <div className="sm:col-span-12 lg:col-span-3">
          <PayrollPendingActionsCard />
        </div>
      </div>

      {/* 5. Bottom Row: Promo Banner + Upcoming Schedule + Quick Actions */}
      <PayrollBottomRow />
    </div>
  );
}
