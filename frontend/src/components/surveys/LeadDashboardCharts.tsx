import type { ReactNode } from 'react';

interface PipelineStage {
  label: string;
  count: number;
  color: string;
}

interface EngineerWorkload {
  key: string;
  name: string;
  assigned: number;
  inProgress: number;
}

interface ReviewItem {
  id: string;
  site: string;
  engineer: string;
  surveyType: string;
  open: () => void;
}

interface LeadDashboardChartsProps {
  pipeline: PipelineStage[];
  workload: EngineerWorkload[];
  reviews: ReviewItem[];
  approved: number;
  onOpenWorkload: () => void;
  onOpenApprovals: () => void;
}

const trackColor = '#cbd5e1';
const approvedColor = '#059669';
const assignedColor = '#2563eb';
const inProgressColor = '#d97706';
const panelClass = 'min-w-0 rounded-2xl border border-slate-800 bg-[#0B0F19] p-4 shadow-lg sm:p-6';
const linkClass = 'shrink-0 rounded px-1 text-xs font-bold text-blue-400 hover:underline focus-visible:outline-2 focus-visible:outline-blue-500';

function Donut({ segments, children }: { segments: PipelineStage[]; children: ReactNode }) {
  const total = segments.reduce((sum, segment) => sum + segment.count, 0);
  const stops: string[] = [];
  let offset = 0;
  for (const { color, count } of segments) {
    if (count > 0) {
      stops.push(`${color} ${offset / total * 100}% ${(offset + count) / total * 100}%`);
      offset += count;
    }
  }

  return (
    <div className="relative grid size-36 shrink-0 place-items-center rounded-full sm:size-40">
      <div aria-hidden="true" className="absolute inset-0 rounded-full" style={{ background: stops.length ? `conic-gradient(${stops.join(', ')})` : trackColor }} />
      <div className="relative grid size-[76%] content-center rounded-full bg-[#0B0F19] text-center">{children}</div>
    </div>
  );
}

function Legend({ items }: { items: PipelineStage[] }) {
  return (
    <dl className="flex-1 space-y-2 text-sm">
      {items.map(({ label, color, count }) => (
        <div key={label} className="flex items-center justify-between gap-4">
          <dt className="flex items-center gap-2 text-slate-400">
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
            {label}
          </dt>
          <dd className="font-bold tabular-nums text-white">{count}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function LeadDashboardCharts({
  pipeline, workload, reviews, approved, onOpenWorkload, onOpenApprovals,
}: LeadDashboardChartsProps) {
  const total = pipeline.reduce((sum, stage) => sum + stage.count, 0);
  const reviewTotal = approved + reviews.length;
  const approvalShare = reviewTotal ? Math.round(100 * approved / reviewTotal) : null;
  const approvalStages = [
    { label: 'Approved', count: approved, color: approvedColor },
    { label: 'Awaiting review', count: reviews.length, color: trackColor },
  ];
  const busiest = workload.slice().sort((a, b) =>
    (b.assigned + b.inProgress) - (a.assigned + a.inProgress) || a.name.localeCompare(b.name),
  ).slice(0, 5);
  const maxWorkload = busiest.length ? busiest[0].assigned + busiest[0].inProgress : 1;

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-2 sm:gap-6">
      <section className={panelClass} aria-labelledby="survey-pipeline-title">
        <h2 id="survey-pipeline-title" className="text-lg font-bold text-white">Survey pipeline</h2>
        <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
          <Donut segments={pipeline}>
            <span className="text-3xl font-black tabular-nums text-white">{total}</span>
            <span className="text-xs text-slate-400">Total surveys</span>
          </Donut>
          <div className="w-full"><Legend items={pipeline} /></div>
        </div>
      </section>

      <section className={panelClass} aria-labelledby="workload-chart-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="workload-chart-title" className="text-lg font-bold text-white">Engineer workload</h2>
          <button type="button" onClick={onOpenWorkload} className={linkClass}>View workload</button>
        </div>
        {busiest.length ? (
          <>
            <div aria-hidden="true" className="my-3 flex flex-wrap gap-4 text-xs text-slate-400">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ backgroundColor: assignedColor }} />Assigned</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ backgroundColor: inProgressColor }} />In progress</span>
            </div>
            <ul className="space-y-3">
              {busiest.map(({ key, name, assigned, inProgress }) => (
                <li key={key}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-bold text-white">{name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-slate-400">{assigned} assigned · {inProgress} in progress</span>
                  </div>
                  <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-full bg-slate-700/30">
                    <div style={{ width: `${assigned / maxWorkload * 100}%`, backgroundColor: assignedColor }} />
                    <div style={{ width: `${inProgress / maxWorkload * 100}%`, backgroundColor: inProgressColor }} />
                  </div>
                </li>
              ))}
            </ul>
            {workload.length > busiest.length && <p className="mt-3 text-xs text-slate-400">Showing the 5 busiest engineers</p>}
          </>
        ) : <p className="mt-5 text-sm text-slate-400">No active engineer assignments.</p>}
      </section>

      <section className={panelClass} aria-labelledby="review-queue-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="review-queue-title" className="text-lg font-bold text-white">Review queue</h2>
          <button type="button" onClick={onOpenApprovals} className={linkClass}>View all reviews</button>
        </div>
        {reviews.length ? (
          <div className="mt-3 overflow-x-auto">
            <table aria-labelledby="review-queue-title" className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th scope="col" className="py-2 pr-3">Site</th>
                  <th scope="col" className="py-2 pr-3">Engineer</th>
                  <th scope="col" className="py-2 pr-3">Survey type</th>
                  <th scope="col" className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {reviews.slice(0, 5).map(({ id, site, engineer, surveyType, open }) => (
                  <tr key={id}>
                    <th scope="row" className="py-3 pr-3">
                      <button type="button" aria-label={`Open report for ${site}`} onClick={open} className="rounded text-left font-bold text-blue-400 hover:underline focus-visible:outline-2 focus-visible:outline-blue-500">{site}</button>
                    </th>
                    <td className="py-3 pr-3">{engineer}</td>
                    <td className="py-3 pr-3">{surveyType}</td>
                    <td className="py-3 text-purple-400">Awaiting review</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="mt-5 text-sm text-slate-400">No surveys awaiting review.</p>}
      </section>

      <section className={panelClass} aria-labelledby="bom-approvals-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="bom-approvals-title" className="text-lg font-bold text-white">BOM approvals</h2>
          <button type="button" onClick={onOpenApprovals} aria-label={approvalShare === null ? 'Open BOM approvals' : `Open BOM approvals, ${approvalShare}% approved`} className={linkClass}>View approvals</button>
        </div>
        <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
          <button type="button" onClick={onOpenApprovals} aria-label="Open Proposals & BOM Approvals" className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500">
            <Donut segments={approvalStages}>
              <span className="text-3xl font-black tabular-nums text-white">{approvalShare === null ? '—' : `${approvalShare}%`}</span>
              <span className="text-xs text-slate-400">Approved</span>
            </Donut>
          </button>
          <div className="w-full">
            <Legend items={approvalStages} />
            <p className="mt-3 text-xs text-slate-400">{reviewTotal ? `${approved} of ${reviewTotal} reports in the approval queue are approved.` : 'No reports have reached review yet.'}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
