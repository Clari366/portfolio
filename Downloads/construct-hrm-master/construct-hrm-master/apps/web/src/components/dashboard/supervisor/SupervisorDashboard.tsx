import { SupervisorDashboardHero } from './SupervisorDashboardHero';
import { SupervisorDashboardKpis } from './SupervisorDashboardKpis';
import { SupervisorAttendanceDonutCard } from './SupervisorAttendanceDonutCard';
import { SupervisorActivitiesTimelineCard } from './SupervisorActivitiesTimelineCard';
import { SupervisorSiteProgressCard } from './SupervisorSiteProgressCard';
import { SupervisorMySiteCard } from './SupervisorMySiteCard';
import { SupervisorWorkersTableCard } from './SupervisorWorkersTableCard';
import { SupervisorPendingApprovalsCard } from './SupervisorPendingApprovalsCard';
import { SupervisorRecentIssuesCard } from './SupervisorRecentIssuesCard';
import { SupervisorBottomRow } from './SupervisorBottomRow';

interface SupervisorDashboardProps {
  userName?: string;
  siteName?: string;
}

export function SupervisorDashboard({
  userName = 'Manikandan',
  siteName = 'Green Heights',
}: SupervisorDashboardProps) {
  return (
    <div className="space-y-5 pb-10">
      {/* 1. Hero Greeting Banner */}
      <SupervisorDashboardHero userName={userName} siteName={siteName} />

      {/* 2. Key Metric Cards (5 KPI Grid) */}
      <SupervisorDashboardKpis />

      {/* 3. Middle Analytics & Site Status (4 Columns) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <SupervisorAttendanceDonutCard />
        <SupervisorActivitiesTimelineCard />
        <SupervisorSiteProgressCard />
        <SupervisorMySiteCard siteName={siteName} />
      </div>

      {/* 4. Lower Operations & Approvals Row (3 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
        <div className="sm:col-span-12 lg:col-span-5">
          <SupervisorWorkersTableCard />
        </div>
        <div className="sm:col-span-12 lg:col-span-4">
          <SupervisorPendingApprovalsCard />
        </div>
        <div className="sm:col-span-12 lg:col-span-3">
          <SupervisorRecentIssuesCard />
        </div>
      </div>

      {/* 5. Bottom Activity, Quick Actions & Checklist */}
      <SupervisorBottomRow />
    </div>
  );
}
