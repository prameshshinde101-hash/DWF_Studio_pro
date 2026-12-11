import React from 'react';
import { DashboardOverviewData, Project } from '../types';
import { OverviewCards } from '../components/dashboard/OverviewCards';
import { RecentProjects } from '../components/dashboard/RecentProjects';
import { QuickActions } from '../components/dashboard/QuickActions';

interface DashboardPageProps {
  overviewData: DashboardOverviewData;
  onOpenProject: (project: Project) => void;
  onOpenUpload: () => void;
  onOpenDemo: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  overviewData,
  onOpenProject,
  onOpenUpload,
  onOpenDemo
}) => {
  return (
    <div className="space-y-8 pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-100">Engineering Projects Dashboard</h1>
          <p className="text-xs text-slate-400">Processed drawings, 3D building geometry models, and construction valuations</p>
        </div>
      </div>

      {/* Metrics Cards */}
      <OverviewCards data={overviewData} />

      {/* Quick Actions & Recent Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RecentProjects projects={overviewData.recent_projects} onOpenProject={onOpenProject} />
        </div>
        <div>
          <QuickActions onOpenUpload={onOpenUpload} onOpenDemo={onOpenDemo} />
        </div>
      </div>
    </div>
  );
};
