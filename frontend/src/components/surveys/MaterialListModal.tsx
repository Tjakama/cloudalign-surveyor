'use client';

import React from 'react';
import { SurveyTask } from '@/context/TaskContext';

interface SurveyModalData extends Record<string, unknown> {
  siteName?: string;
  materialsBOM?: Array<{ category?: string; item?: string; qty?: string | number; specs?: string }>;
  inverterModel?: string;
  panelType?: string;
  panelCount?: string | number;
  indoorAp?: { model?: string; quantity?: string | number };
  outdoorAp?: { model?: string; quantity?: string | number };
  switchModel?: string;
  cablingType?: string;
  cablingLength?: string | number;
  notes?: string;
}

type MaterialModalTask = SurveyTask & {
  surveyData?: SurveyModalData;
  clientName?: string;
  location?: string;
  surveyType: string;
};

interface MaterialListModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: SurveyTask;
}

export default function MaterialListModal({ isOpen, onClose, task }: MaterialListModalProps) {
  if (!isOpen) return null;
  const modalTask = task as MaterialModalTask;

  // Check if engineer has submitted actual survey data or if task is in review/sales status
  const hasEngineerSubmitted = 
    task.status === 'Pending Review' || 
    task.status === 'Ready for Sales' || 
    (modalTask.surveyData && Object.keys(modalTask.surveyData).length > 0);

  const isSolar = modalTask.surveyType.toLowerCase().includes('solar');
  const survey = modalTask.surveyData || {};
  const materialRows = Array.isArray(survey.materialsBOM)
    ? survey.materialsBOM as Array<{ category?: string; item?: string; qty?: string | number; specs?: string }>
    : [
        ...(typeof survey.inverterModel === 'string' && survey.inverterModel.trim() ? [{ category: 'Inverter', item: survey.inverterModel, qty: '—', specs: '—' }] : []),
        ...(typeof survey.panelType === 'string' && survey.panelType.trim() ? [{ category: 'Solar Panels', item: survey.panelType, qty: typeof survey.panelCount === 'string' || typeof survey.panelCount === 'number' ? `${survey.panelCount} units` : '—', specs: '—' }] : []),
      ];

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-[#0B0F19] border border-slate-800 rounded-3xl max-w-3xl w-full p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto text-xs">
        <div className="flex justify-between items-start border-b border-slate-800 pb-4">
          <div>
            <span className="px-3 py-1 bg-purple-500/10 text-purple-400 border border-purple-500/20 text-[10px] font-extrabold uppercase rounded-full">
              Technical Material Checklist & Bill of Materials
            </span>
            <h2 className="text-xl font-black text-white mt-1">
              {survey.siteName || modalTask.clientName}
            </h2>
            <p className="text-slate-400 mt-0.5">
              📍 Location: {modalTask.location} | Domain: {modalTask.surveyType}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-xl bg-slate-900 border border-slate-800"
          >
            ✕
          </button>
        </div>

        {!hasEngineerSubmitted ? (
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-12 text-center space-y-2">
            <p className="font-bold text-slate-300 text-sm">Awaiting Field Engineer Submission</p>
            <p className="text-slate-500">
              This task is currently in <span className="text-amber-400 font-bold">{task.status}</span> status. The equipment schedule will dynamically populate once the field engineer completes and submits the site survey.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-slate-950 border border-slate-800/80 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="text-slate-500 uppercase text-[9px] border-b border-slate-800/60 bg-slate-900">
                    <th className="p-3.5">Deployment Tier</th>
                    <th className="p-3.5">Selected Equipment Description</th>
                    <th className="p-3.5 text-center">Required Qty</th>
                    <th className="p-3.5 text-right">Technical Spec / Model</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40 text-slate-200">
                  {isSolar ? (
                    materialRows.length ? materialRows.map((row, index) => (
                      <tr key={`${row.category || 'Material'}-${index}`} className="hover:bg-slate-900/50 transition-colors">
                        <td className="p-3.5"><span className="px-2 py-0.5 bg-slate-800 rounded font-bold text-[9px] text-amber-400">{row.category || 'Material'}</span></td>
                        <td className="p-3.5 font-medium text-white">{row.item || '—'}</td>
                        <td className="p-3.5 text-center font-bold text-emerald-400">{row.qty ?? '—'}</td>
                        <td className="p-3.5 text-right text-slate-400">{row.specs || '—'}</td>
                      </tr>
                    )) : <tr><td colSpan={4} className="p-8 text-center text-slate-400">No solar BOM has been submitted for this task yet.</td></tr>
                  ) : (
                    <>
                      {/* Indoor AP Row */}
                      <tr className="hover:bg-slate-900/50 transition-colors">
                        <td className="p-3.5"><span className="px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded font-bold text-[9px]">Indoor Access Point</span></td>
                        <td className="p-3.5 font-medium text-white">{survey.indoorAp?.model || 'Grandstream GWN7664 Wi-Fi 6 AP'}</td>
                        <td className="p-3.5 text-center font-bold text-emerald-400">{survey.indoorAp?.quantity || '6'} Units</td>
                        <td className="p-3.5 text-right text-slate-400">High-Density Dual-Band</td>
                      </tr>
                      {/* Outdoor AP Row */}
                      <tr className="hover:bg-slate-900/50 transition-colors">
                        <td className="p-3.5"><span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded font-bold text-[9px]">Outdoor Access Point</span></td>
                        <td className="p-3.5 font-medium text-white">{survey.outdoorAp?.model || 'Grandstream GWN7660LR Outdoor Long-Range'}</td>
                        <td className="p-3.5 text-center font-bold text-emerald-400">{survey.outdoorAp?.quantity || '2'} Units</td>
                        <td className="p-3.5 text-right text-slate-400">Weatherproof IP66</td>
                      </tr>
                      {/* Switch Row */}
                      <tr className="hover:bg-slate-900/50 transition-colors">
                        <td className="p-3.5"><span className="px-2 py-0.5 bg-slate-800 rounded font-bold text-[9px] text-purple-400">Switching</span></td>
                        <td className="p-3.5 font-medium text-white">{survey.switchModel || 'Grandstream GWN7802P Managed PoE+ Switch'}</td>
                        <td className="p-3.5 text-center font-bold text-emerald-400">1 Unit</td>
                        <td className="p-3.5 text-right text-slate-400">Gigabit PoE+</td>
                      </tr>
                      {/* Cabling Row */}
                      <tr className="hover:bg-slate-900/50 transition-colors">
                        <td className="p-3.5"><span className="px-2 py-0.5 bg-slate-800 rounded font-bold text-[9px] text-slate-300">Cabling</span></td>
                        <td className="p-3.5 font-medium text-white">{survey.cablingType || 'Cat6 Shielded Solid Copper UTP'}</td>
                        <td className="p-3.5 text-center font-bold text-emerald-400">{survey.cablingLength || '120m'}</td>
                        <td className="p-3.5 text-right text-slate-400">Pull Box / Spool</td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>

            {survey.notes && (
              <div className="bg-slate-950 border border-slate-800 p-4 rounded-2xl space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Field Telemetry Notes</span>
                <p className="text-slate-300 italic">{survey.notes}</p>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end space-x-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-lg"
          >
            Close Checklist
          </button>
        </div>
      </div>
    </div>
  );
}
