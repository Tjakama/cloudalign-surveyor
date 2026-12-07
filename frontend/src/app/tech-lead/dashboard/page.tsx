'use client';

import React, { useCallback, useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import AssignTaskModal from '@/components/surveys/AssignTaskModal';
import MaterialListModal from '@/components/surveys/MaterialListModal';
import SolarSurveyReport from '@/components/surveys/solar/SolarSurveyReport';
import LeadDashboardCharts from '@/components/surveys/LeadDashboardCharts';
import { getSurveyReviewStatus } from '@/components/surveys/solar/solarSurveyReportUtils';
import type { SolarSurveyTaskData } from '@/components/surveys/solar/solarSurveyDraftUtils';
import type { SurveyTask } from '@/context/TaskContext';

type LeadTask = SurveyTask & Omit<SolarSurveyTaskData, 'id' | 'surveyData'> & {
  surveyData?: SolarSurveyTaskData['surveyData'] & {
    assignedEngineer?: string;
    assignedEngineerId?: string;
    assignedEngineerEmail?: string;
    assignedEngineerName?: string;
  };
};

type SelectedTask = LeadTask & { surveyType: string; assignedEngineer: string; assignedDepartment: string };

const managementMenu = [
  { name: 'Operations Dashboard', icon: '📊' },
  { name: 'All Opportunities', icon: '📁' },
  { name: 'Field Engineer Workload', icon: '👤' },
  { name: 'Proposals & BOM Approvals', icon: '📋' },
] as const;

type ManagementView = typeof managementMenu[number]['name'];

function assignedEngineerName(task: LeadTask) {
  return task.surveyData?.assignedEngineerName?.trim()
    || task.surveyor?.trim()
    || task.surveyData?.assignedEngineer?.trim()
    || task.assignedEngineerName?.trim();
}

export default function TechLeadDashboardPage() {
  const [tasks, setTasks] = useState<LeadTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTask, setSelectedTask] = useState<SelectedTask | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ManagementView>('Operations Dashboard');
  const [loadError, setLoadError] = useState('');

  const fetchTasks = useCallback(() => fetch('/api/tasks')
    .then(async (response) => {
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not load survey tasks.');
      setTasks(data.tasks);
      setLoadError('');
    })
    .catch((error) => setLoadError(error instanceof Error ? error.message : 'Could not load survey tasks.'))
    .finally(() => setLoading(false)), []);

  useEffect(() => {
    void fetchTasks();
  }, [fetchTasks]);

  const updateTaskStatusInDb = async (id: string, newStatus: string) => {
    try {
      const res = await fetch('/api/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: newStatus }),
      });
      if (res.ok) {
        fetchTasks();
      }
    } catch (err) {
      console.error('Failed to update task status:', err);
    }
  };
  const techLeadProfile = {
    name: 'Tsepo Masita',
    role: 'Tech Lead',
    email: 'techlead@cloudalign.co.za',
  };

  const openTaskReport = (task: LeadTask) => {
    const survey = task.surveyData || {};
    setSelectedTask({
      ...task,
      clientName: task.clientName || survey.clientName || '',
      siteName: task.siteName || survey.siteName || '',
      surveyType: survey.surveyType || 'Solar & Power Audit',
      location: survey.location || task.siteName || '',
      assignedEngineer: assignedEngineerName(task) || '',
      assignedDepartment: 'Technology Operations',
      surveyData: survey,
      contactPerson: survey.contactPerson || 'Site Rep',
      contactPhone: survey.contactPhone || '+266 2200 0000',
    });
    setIsModalOpen(true);
  };

  const fieldTasks = tasks.filter((task) => ['In Progress', 'Assigned'].includes(task.status));
  const proposals = tasks.filter((task) => getSurveyReviewStatus(task.status, task.surveyData?.solarReport?.status) === 'Submitted');
  const approvedBoms = tasks.filter((task) => getSurveyReviewStatus(task.status, task.surveyData?.solarReport?.status) === 'Approved');
  const isDashboard = activeTab === 'Operations Dashboard';
  const isApprovalsTab = activeTab === 'Proposals & BOM Approvals';
  const isWorkload = activeTab === 'Field Engineer Workload';
  const workload = new Map<string, { key: string; title: string; tasks: LeadTask[] }>();
  for (const task of fieldTasks) {
    const name = assignedEngineerName(task);
    const key = (task.surveyData?.assignedEngineerId || task.assignedEngineerId
      || task.surveyData?.assignedEngineerEmail || task.assignedEngineerEmail || name || '').trim().toLowerCase();
    if (!key) continue;
    const group = workload.get(key);
    if (group) group.tasks.push(task);
    else workload.set(key, { key, title: name || 'Assigned engineer', tasks: [task] });
  }
  const taskGroups = isApprovalsTab
    ? [
        { key: 'proposals', title: 'Proposals awaiting review', tasks: proposals, empty: 'No proposals awaiting review.' },
        { key: 'approved', title: 'Approved bills of materials', tasks: approvedBoms, empty: 'No approved bills of materials yet.' },
      ]
    : isWorkload && workload.size
      ? [...workload.values()].sort((a, b) => a.title.localeCompare(b.title)).map((group) => ({ ...group, empty: '' }))
      : [{ key: 'tasks', title: '', tasks: isWorkload ? [] : tasks, empty: isWorkload ? 'No active engineer assignments.' : 'No survey tasks found.' }];

  const overview = [
    { label: 'Tech Opportunities', count: tasks.length, view: 'All Opportunities', color: 'text-white' },
    { label: 'Surveys In Field', count: [...workload.values()].reduce((count, group) => count + group.tasks.length, 0), view: 'Field Engineer Workload', color: 'text-amber-400' },
    { label: 'Pending Reviews', count: proposals.length, view: 'Proposals & BOM Approvals', color: 'text-purple-400' },
    { label: 'Ready for Sales', count: approvedBoms.length, view: 'Proposals & BOM Approvals', color: 'text-emerald-400' },
  ] as const;

  const pipelineCounts = { assigned: 0, inProgress: 0, changes: 0, other: 0 };
  for (const task of tasks) {
    const status = getSurveyReviewStatus(task.status, task.surveyData?.solarReport?.status);
    if (status === 'Approved' || status === 'Submitted') continue;
    if (status === 'Needs changes') pipelineCounts.changes++;
    else if (task.status === 'Assigned') pipelineCounts.assigned++;
    else if (task.status === 'In Progress') pipelineCounts.inProgress++;
    else pipelineCounts.other++;
  }
  const pipeline = [
    { label: 'Assigned', count: pipelineCounts.assigned, color: '#2563eb' },
    { label: 'In progress', count: pipelineCounts.inProgress, color: '#d97706' },
    { label: 'Awaiting review', count: proposals.length, color: '#9333ea' },
    { label: 'Needs changes', count: pipelineCounts.changes, color: '#db2777' },
    { label: 'Approved', count: approvedBoms.length, color: '#059669' },
  ];
  if (pipelineCounts.other) pipeline.push({ label: 'Other', count: pipelineCounts.other, color: '#64748b' });

  return (
    <div className="min-h-screen bg-[#070A11] text-slate-100 flex flex-col font-sans">
      <Navbar
        userName={techLeadProfile.name}
        userRole="Tech Lead"
        userEmail={techLeadProfile.email}
      />

      <div className="flex flex-1 flex-col md:flex-row">
        {/* Left Sidebar */}
        <aside className="bg-[#0B0F19] p-4 md:w-64 md:shrink-0 md:p-6">
          <nav aria-label="Management menu" className="grid grid-cols-2 gap-1 md:block md:space-y-1">
            <p className="col-span-2 mb-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Management Menu
            </p>
            {managementMenu.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => setActiveTab(item.name)}
                aria-current={activeTab === item.name ? 'page' : undefined}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                  activeTab === item.name
                    ? 'bg-blue-600/20 border border-blue-500/30 text-blue-400 shadow-lg'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
                }`}
              >
                <span>{item.icon}</span>
                <span>{item.name}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 flex-1 space-y-6 overflow-x-hidden p-4 sm:space-y-8 sm:p-6 md:p-8">
          <header className="flex flex-col items-stretch justify-between gap-4 rounded-3xl bg-[#0B0F19] p-4 shadow-xl sm:flex-row sm:items-center sm:p-6">
            <h1 className="text-xl font-black text-white sm:text-2xl">{activeTab}</h1>
            {!isApprovalsTab && <button
              type="button"
              onClick={() => setIsAssignModalOpen(true)}
              className="flex w-full items-center justify-center space-x-2 rounded-xl bg-blue-600 px-4 py-3 text-xs font-bold text-white shadow-lg transition-all hover:bg-blue-500 sm:w-auto sm:py-2.5"
            >
              <span>+</span>
              <span>Assign New Survey Task</span>
            </button>}
          </header>

          {loading ? (
            <p role="status" className="py-12 text-center text-sm text-slate-400">Loading survey tasks…</p>
          ) : loadError ? (
            <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-500/30 bg-[#0B0F19] p-4 text-sm">
              <p>{loadError}</p>
              <button type="button" onClick={() => void fetchTasks()} className="font-bold text-blue-400">Retry</button>
            </div>
          ) : isDashboard ? (
            <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {overview.map((metric) => (
                <button
                  key={metric.label}
                  type="button"
                  onClick={() => setActiveTab(metric.view)}
                  className="space-y-1 rounded-2xl border border-slate-800 bg-[#0B0F19] p-3 text-left shadow-lg hover:border-blue-500 sm:p-5"
                >
                  <span className="block text-xs font-bold text-slate-400">{metric.label}</span>
                  <span className={`block text-2xl font-black sm:text-3xl ${metric.color}`}>{metric.count}</span>
                </button>
              ))}
            </div>
            <LeadDashboardCharts
              pipeline={pipeline}
              workload={[...workload.values()].map((group) => {
                const assigned = group.tasks.filter((task) => task.status === 'Assigned').length;
                return { key: group.key, name: group.title, assigned, inProgress: group.tasks.length - assigned };
              })}
              reviews={proposals.map((task) => ({
                id: task.id,
                site: task.siteName || task.surveyData?.siteName || task.title,
                engineer: assignedEngineerName(task) || 'Unassigned',
                surveyType: task.surveyData?.surveyType || 'Solar & Power Audit',
                open: () => openTaskReport(task),
              }))}
              approved={approvedBoms.length}
              onOpenWorkload={() => setActiveTab('Field Engineer Workload')}
              onOpenApprovals={() => setActiveTab('Proposals & BOM Approvals')}
            />
            </>
          ) : taskGroups.map((group) => (
            <section key={group.key} className="space-y-3" aria-label={group.title || undefined}>
            {group.title && (
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-base font-bold text-white">{group.title}</h2>
                {isWorkload && <span className="text-xs text-slate-400">{group.tasks.length} active</span>}
              </div>
            )}
            {group.tasks.length === 0 ? (
              <p className="rounded-2xl border border-slate-800 bg-[#0B0F19] p-6 text-sm text-slate-400">{group.empty}</p>
            ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 sm:gap-6">
              {group.tasks.map((task) => {
                const survey = task.surveyData || {};
                const reviewStatus = getSurveyReviewStatus(task.status, survey.solarReport?.status);
                const isSolar = (survey.surveyType || 'Solar & Power Audit').toLowerCase().includes('solar');
                return (
                  <div
                    key={task.id}
                    className="flex flex-col justify-between space-y-5 rounded-3xl border border-slate-800/80 bg-[#0B0F19] p-4 shadow-xl sm:p-6"
                  >
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase bg-slate-900 text-slate-300 border border-slate-800">
                          {survey.surveyType || 'Solar & Power Audit'}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-3 py-1 rounded-full border ${
                            reviewStatus === 'Submitted'
                              ? 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                              : reviewStatus === 'Approved'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          }`}
                        >
                          {reviewStatus === 'Approved' || reviewStatus === 'Submitted' ? reviewStatus : task.status}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] font-extrabold text-slate-500 uppercase">
                          {task.id} • {survey.location || 'Maseru, Lesotho'}
                        </span>
                        <h3 className="text-xl font-black text-white mt-0.5">
                          {task.siteName || survey.siteName || task.title}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">
                          👤 Assigned Engineer: <strong className="text-slate-200">{assignedEngineerName(task) || 'Unassigned'}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => openTaskReport(task)}
                        className="w-full py-2.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 font-bold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center space-x-2"
                      >
                        <span>🔍</span>
                        <span>{reviewStatus === 'Approved' ? 'View approved BOM' : 'Inspect Report / Checklist'}</span>
                      </button>

                      {!isSolar && reviewStatus === 'Submitted' && (
                        <button
                          type="button"
                          onClick={() => updateTaskStatusInDb(task.id, 'Ready for Sales')}
                          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all"
                        >
                          Verify & Push to Sales →
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            )}
            </section>
          ))}
        </main>
      </div>

      {/* Inspection Modals */}
      {isModalOpen && selectedTask && (
        selectedTask.surveyType?.toLowerCase().includes('solar') ? (
          <SolarSurveyReport
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            task={selectedTask}
            onSaved={fetchTasks}
            editorRole="TECH_LEAD"
          />
        ) : (
          <MaterialListModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            task={selectedTask}
          />
        )
      )}

      {/* Task Assignment Modal */}
      {isAssignModalOpen && (
        <AssignTaskModal
          isOpen={isAssignModalOpen}
          onClose={() => setIsAssignModalOpen(false)}
          onTaskDispatched={() => {
            fetchTasks(); // Reloads task list post-dispatch
          }}
        />
      )}
    </div>
  );
}
