'use client';

import Image from 'next/image';
import React, { ChangeEvent, useMemo, useState } from 'react';
import { getSolarReportContent } from './solarSurveyReportUtils';
import { getCombinerBoxRecommendation } from './solarSurveyDraftUtils';
import type { SolarSurveyDraft } from './solarSurveyDraftUtils';
import type { SolarBomItem, SolarReportContent, SolarReportPhoto } from './solarSurveyReportUtils';
import { migrateInlineSolarPhotos, uploadSolarPhoto } from './solarSurveyPhotoUtils';

interface SolarSurveyTask {
  id: string;
  title?: string;
  clientName?: string;
  siteName?: string;
  status?: string;
  surveyData?: {
    clientName?: string;
    siteName?: string;
    location?: string;
    surveyType?: string;
    peakLoad?: string;
    structureArea?: string;
    roofingSpec?: string;
    materialsBOM?: SolarBomItem[];
    solarDraft?: Partial<SolarSurveyDraft>;
    solarReport?: Partial<SolarReportContent>;
  };
}

interface SolarSurveyReportProps {
  isOpen: boolean;
  task: SolarSurveyTask;
  onClose: () => void;
  onSaved?: () => void;
  editorRole?: 'ENGINEER' | 'TECH_LEAD';
  readOnly?: boolean;
}

const MAX_PHOTOS = 4;

export default function SolarSurveyReport({
  isOpen,
  task,
  onClose,
  onSaved,
  editorRole = 'ENGINEER',
  readOnly = false,
}: SolarSurveyReportProps) {
  const surveyData = task.surveyData || {};
  const initial = useMemo(
    () => {
      const content = getSolarReportContent(surveyData.solarReport, surveyData.materialsBOM || []);
      if (!surveyData.solarReport?.status && ['PENDING_REVIEW', 'Pending Review'].includes(task.status || '')) content.status = 'Submitted';
      return content;
    },
    [surveyData.solarReport, surveyData.materialsBOM, task.status],
  );
  const [editing, setEditing] = useState(false);
  const [scopeOfWork, setScopeOfWork] = useState(initial.scopeOfWork);
  const [notes, setNotes] = useState(initial.notes);
  const [additionalMaterials, setAdditionalMaterials] = useState(initial.additionalMaterials || '');
  const [photos, setPhotos] = useState<SolarReportPhoto[]>(initial.photos);
  const [reviewNote, setReviewNote] = useState(initial.reviewNote || '');
  const [reportStatus, setReportStatus] = useState(initial.status || 'Draft');
  const [editVersion, setEditVersion] = useState(initial.editVersion || 0);
  const [lastEditedBy, setLastEditedBy] = useState(initial.updatedBy || '');
  const [lastEditedAt, setLastEditedAt] = useState(initial.updatedAt || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const bom: SolarBomItem[] = Array.isArray(surveyData.materialsBOM) ? surveyData.materialsBOM : [];
  const combinerRecommendation = getCombinerBoxRecommendation(surveyData.solarDraft?.pvStringCount || 0);
  const canEditReport = !readOnly && reportStatus !== 'Approved' && (
    (editorRole === 'ENGINEER' && (reportStatus === 'Draft' || reportStatus === 'Needs changes'))
    || (editorRole === 'TECH_LEAD' && reportStatus === 'Submitted')
  );

  const addPhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    if (photos.length + files.length > MAX_PHOTOS) {
      setError(`A report can contain up to ${MAX_PHOTOS} photos.`);
      return;
    }
    try {
      const additions = await Promise.all(files.map((file) =>
        uploadSolarPhoto(task.id, file, 'Additional site evidence', ''),
      ));
      setPhotos((current) => [...current, ...additions]);
      setError('');
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'Could not add photo.');
    }
  };

  const saveReport = async (nextStatus?: SolarReportContent['status']) => {
    setSaving(true);
    setError('');
    let storedPhotos: SolarReportPhoto[];
    try {
      storedPhotos = await migrateInlineSolarPhotos(task.id, photos);
      setPhotos(storedPhotos);
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'Could not move existing photos to storage.');
      setSaving(false);
      return;
    }
    const report: SolarReportContent = {
      scopeOfWork,
      notes,
      additionalMaterials,
      photos: storedPhotos,
      status: nextStatus || reportStatus,
      reviewNote: nextStatus === 'Needs changes' ? reviewNote : nextStatus === 'Submitted' ? '' : initial.reviewNote || '',
      editVersion,
    };
    try {
      const response = await fetch('/api/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: task.id, expectedVersion: editVersion, status: nextStatus === 'Needs changes' ? 'In Progress' : nextStatus === 'Approved' ? 'APPROVED' : undefined, surveyData: { solarReport: report } }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not save the report.');
      const savedReport = result.task?.surveyData?.solarReport;
      setReportStatus(savedReport?.status || report.status || 'Draft');
      if (typeof savedReport?.editVersion === 'number') setEditVersion(savedReport.editVersion);
      if (savedReport?.updatedBy) setLastEditedBy(savedReport.updatedBy);
      if (savedReport?.updatedAt) setLastEditedAt(savedReport.updatedAt);
      setEditing(false);
      setReviewNote(report.reviewNote || '');
      onSaved?.();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save the report.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !task) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/30 p-4 backdrop-blur-sm">
      <section className="mx-auto my-6 max-w-5xl space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl md:p-8">
        <header className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[10px] font-extrabold uppercase text-amber-800">Solar Survey Report</span>
            <h2 className="mt-2 text-2xl font-black text-slate-900">{surveyData.clientName || task.clientName || task.title}</h2>
            <p className="mt-1 text-xs text-slate-600">{surveyData.siteName || task.siteName || 'Site'} · {surveyData.location || 'Location not recorded'}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">{reportStatus}</span>
              <span className="text-xs text-slate-500">{lastEditedAt ? `Last edited ${new Date(lastEditedAt).toLocaleString()} by ${lastEditedBy || 'team member'}` : 'Not edited yet'}</span>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-lg text-slate-500 hover:text-slate-900" aria-label="Close report">✕</button>
        </header>

        <section className="space-y-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-700">System &amp; Site Details</h3>
          <dl className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
            <div><dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Peak system load</dt><dd className="mt-1 text-sm font-semibold text-slate-800">{surveyData.peakLoad || 'Not recorded'}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Mounting area</dt><dd className="mt-1 text-sm font-semibold text-slate-800">{surveyData.structureArea || 'Not recorded'}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Roof type &amp; tilt</dt><dd className="mt-1 text-sm font-semibold text-slate-800">{surveyData.roofingSpec || 'Not recorded'}</dd></div>
          </dl>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-blue-700">Scope of Work · generated from the survey BoM</h3>
            {!editing && canEditReport && <button onClick={() => setEditing(true)} className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700">Edit report</button>}
          </div>
          {editing ? (
            <textarea value={scopeOfWork} onChange={(event) => setScopeOfWork(event.target.value)} rows={7} className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-sm leading-6 text-slate-900" placeholder="Describe the installation work..." />
          ) : (
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              {scopeOfWork.split('\n').filter(Boolean).map((line, index) => <p key={index} className="text-sm leading-6 text-slate-700">{index + 1}. {line}</p>)}
              {!scopeOfWork && <p className="text-sm text-slate-500">Submit the Solar survey to generate the initial scope from its BoM.</p>}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-amber-700">Bill of Materials</h3>
          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Category</th><th className="p-3">Item</th><th className="p-3">Quantity</th><th className="p-3">Specifications</th></tr></thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {bom.length ? bom.map((row, index) => <tr key={`${row.category}-${index}`}><td className="p-3">{row.category}</td><td className="p-3">{row.item}</td><td className="p-3">{row.qty}</td><td className="p-3">{row.specs}</td></tr>) : <tr><td colSpan={4} className="p-4 text-center text-slate-500">BoM has not been submitted yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-2 rounded-2xl border border-blue-200 bg-white p-4">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-blue-700">Combiner box decision</h3>
          <p className="text-sm text-slate-800"><span className="font-semibold">Type:</span> {surveyData.solarDraft?.combinerBoxType === 'Not required' ? 'Not required' : combinerRecommendation?.arrangement || surveyData.solarDraft?.combinerBoxType || 'Not recorded'}</p>
          {surveyData.solarDraft?.combinerBoxType !== 'Not required' && surveyData.solarDraft?.pvStringCount ? <p className="text-sm text-slate-800"><span className="font-semibold">Planned PV input strings:</span> {surveyData.solarDraft.pvStringCount}</p> : null}
          {surveyData.solarDraft?.combinerBoxType !== 'Not required' && surveyData.solarDraft?.combinerBoxQty ? <p className="text-sm text-slate-800"><span className="font-semibold">Quantity:</span> {surveyData.solarDraft.combinerBoxQty}</p> : null}
          {combinerRecommendation && combinerRecommendation.alternativeArrangement !== combinerRecommendation.arrangement && surveyData.solarDraft?.combinerBoxType !== 'Not required' ? <p className="text-sm text-slate-700"><span className="font-semibold">Alternative split:</span> {combinerRecommendation.alternativeArrangement}</p> : null}
          <p className="whitespace-pre-wrap text-sm text-slate-700"><span className="font-semibold">Ratings, configuration, or reason:</span> {surveyData.solarDraft?.combinerBoxSpecs || 'Not recorded'}</p>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-purple-700">Additional items to buy</h3>
          {editing ? <textarea value={additionalMaterials} onChange={(event) => setAdditionalMaterials(event.target.value)} rows={4} className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-sm text-slate-900" placeholder="Items the Engineer says are needed but are missing from the BOM…" /> : <p className="min-h-16 whitespace-pre-wrap rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">{additionalMaterials || 'No additional purchase items listed.'}</p>}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-emerald-700">Site Photos</h3>
            {editing && <label className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700">Add photos<input type="file" accept="image/*" multiple onChange={addPhotos} className="hidden" /></label>}
          </div>
          {photos.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{photos.map((photo) => <figure key={photo.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="relative h-56 w-full bg-slate-50">{(photo.dataUrl || photo.storagePath) && <Image src={photo.dataUrl || `/api/tasks/${encodeURIComponent(task.id)}/photos?path=${encodeURIComponent(photo.storagePath || '')}`} alt={photo.caption || photo.category || photo.name} fill unoptimized className="object-cover" />}</div><figcaption className="space-y-2 p-3">{photo.category && <p className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-700">{photo.category}</p>}{editing ? <><input value={photo.caption} onChange={(event) => setPhotos((current) => current.map((item) => item.id === photo.id ? { ...item, caption: event.target.value } : item))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900" placeholder="Photo caption" /><button onClick={() => setPhotos((current) => current.filter((item) => item.id !== photo.id))} className="text-xs font-bold text-red-700">Remove photo</button></> : <p className="text-xs text-slate-600">{photo.caption || photo.name}</p>}</figcaption></figure>)}</div> : <p className="rounded-2xl border border-dashed border-slate-300 p-5 text-sm text-slate-500">No site photos have been added.</p>}
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-purple-700">Report Notes</h3>
          {editing ? <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-sm text-slate-900" placeholder="Add survey findings, constraints, or clarifications..." /> : <p className="min-h-16 whitespace-pre-wrap rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">{notes || 'No additional notes.'}</p>}
        </section>

        {editorRole === 'TECH_LEAD' && reportStatus === 'Submitted' && <section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-4"><label className="block text-sm font-bold text-slate-800" htmlFor="review-note">Review note for the Engineer</label><textarea id="review-note" value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} rows={3} className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900" placeholder="Explain any changes the Engineer should make…" /></section>}

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <p className="text-[11px] text-slate-500">{initial.updatedAt ? `Last saved ${new Date(initial.updatedAt).toLocaleString()} by ${initial.updatedBy || 'team member'}` : 'Report not yet edited.'}</p>
          <div className="flex flex-wrap gap-2">
            {editorRole === 'TECH_LEAD' && reportStatus === 'Submitted' && <>
              <button onClick={() => { if (!reviewNote.trim()) { setError('Add a review note before requesting changes.'); return; } void saveReport('Needs changes'); }} disabled={saving} className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800 disabled:opacity-50">Request changes</button>
              <button onClick={() => void saveReport('Approved')} disabled={saving} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">Approve report</button>
            </>}
            {editing && <><button onClick={() => { setScopeOfWork(initial.scopeOfWork); setNotes(initial.notes); setPhotos(initial.photos); setEditing(false); setError(''); }} disabled={saving} className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700">Cancel</button><button onClick={() => void saveReport()} disabled={saving} className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save report'}</button></>}
          </div>
        </footer>
        {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{error}</p>}
      </section>
    </div>
  );
}
