import { PmDashboardHero } from './PmDashboardHero';
import { PmDashboardKpis } from './PmDashboardKpis';
import { PmProjectOverviewTable } from './PmProjectOverviewTable';
import { PmProgressAndWorkforceCard } from './PmProgressAndWorkforceCard';
import { PmActiveSitesMapCard } from './PmActiveSitesMapCard';
import { PmBottomRow } from './PmBottomRow';

interface ProjectManagerDashboardProps {
  userName?: string;
}

export function ProjectManagerDashboard({
  userName = 'Suresh',
}: ProjectManagerDashboardProps) {
  return (
    <div className="space-y-5 pb-10">
      {/* 1. Hero Greeting Banner */}
      <PmDashboardHero userName={userName} totalProjects={8} activeSites={12} totalWorkers={842} />

      {/* 2. Key Metric Cards (5 KPI Grid) */}
      <PmDashboardKpis />

      {/* 3. Middle Analytics & Site Operations Row */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
        {/* Project Overview Table (col-span-6) */}
        <div className="sm:col-span-12 lg:col-span-6">
          <PmProjectOverviewTable />
        </div>
        {/* Project Progress Donut + Site Wise Workforce (col-span-3) */}
        <div className="sm:col-span-6 lg:col-span-3">
          <PmProgressAndWorkforceCard />
        </div>
        {/* Active Sites City Map (col-span-3) */}
        <div className="sm:col-span-6 lg:col-span-3">
          <PmActiveSitesMapCard />
        </div>
      </div>

      {/* 4. Bottom Activity, Milestones & Quick Actions */}
      <PmBottomRow />

      {/* 5. Page Bottom Footer */}
      <div className="flex items-center justify-between pt-4 text-xs text-slate-500 border-t border-slate-200/60 select-none">
        <div>© 2024 ConstructHRM. All rights reserved.</div>
        <div className="font-medium text-slate-600">Build People. Build Projects. Build Tomorrow.</div>
      </div>
    </div>
  );
}
