'use client';

import Image from 'next/image';
import React, { ChangeEvent, useMemo, useState } from 'react';
import { getSolarReportContent } from './solarSurveyReportUtils';
import type { SolarBomItem, SolarReportContent, SolarReportPhoto } from './solarSurveyReportUtils';

interface SolarSurveyTask {
  id: string;
  title?: string;
  clientName?: string;
  siteName?: string;
  surveyData?: {
    clientName?: string;
    siteName?: string;
    location?: string;
    surveyType?: string;
    materialsBOM?: SolarBomItem[];
    solarReport?: Partial<SolarReportContent>;
  };
}

interface SolarSurveyReportProps {
  isOpen: boolean;
  task: SolarSurveyTask;
  onClose: () => void;
  onSaved?: () => void;
  editorName?: string;
  editorEmail?: string;
}

const MAX_PHOTOS = 4;
const MAX_PHOTO_BYTES = 600_000;

function resizePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read this photo.'));
    reader.onload = () => {
      image.onerror = () => reject(new Error('This file is not a supported image.'));
      image.onload = () => {
        const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext('2d');
        if (!context) return reject(new Error('Could not process this photo.'));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        const size = Math.ceil((dataUrl.length * 3) / 4);
        if (size > MAX_PHOTO_BYTES) return reject(new Error('Each photo must be under 600 KB after resizing.'));
        resolve(dataUrl);
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function SolarSurveyReport({
  isOpen,
  task,
  onClose,
  onSaved,
  editorName = 'Project team member',
  editorEmail = '',
}: SolarSurveyReportProps) {
  const surveyData = task.surveyData || {};
  const initial = useMemo(
    () => getSolarReportContent(surveyData.solarReport, surveyData.materialsBOM || []),
    [surveyData.solarReport, surveyData.materialsBOM],
  );
  const [editing, setEditing] = useState(false);
  const [scopeOfWork, setScopeOfWork] = useState(initial.scopeOfWork);
  const [notes, setNotes] = useState(initial.notes);
  const [photos, setPhotos] = useState<SolarReportPhoto[]>(initial.photos);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const bom: SolarBomItem[] = Array.isArray(surveyData.materialsBOM) ? surveyData.materialsBOM : [];

  const addPhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    if (photos.length + files.length > MAX_PHOTOS) {
      setError(`A report can contain up to ${MAX_PHOTOS} photos.`);
      return;
    }
    try {
      const additions = await Promise.all(files.map(async (file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: file.name,
        caption: '',
        dataUrl: await resizePhoto(file),
      })));
      setPhotos((current) => [...current, ...additions]);
      setError('');
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'Could not add photo.');
    }
  };

  const saveReport = async () => {
    setSaving(true);
    setError('');
    const report: SolarReportContent = {
      scopeOfWork,
      notes,
      photos,
      updatedBy: editorEmail ? `${editorName} (${editorEmail})` : editorName,
      updatedAt: new Date().toISOString(),
    };
    try {
      const response = await fetch('/api/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: task.id, surveyData: { solarReport: report } }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not save the report.');
      setEditing(false);
      onSaved?.();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save the report.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !task) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
      <section className="mx-auto my-6 max-w-5xl space-y-6 rounded-3xl border border-slate-800 bg-[#0B0F19] p-6 shadow-2xl md:p-8">
        <header className="flex items-start justify-between border-b border-slate-800 pb-4">
          <div>
            <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-[10px] font-extrabold uppercase text-amber-400">Solar Survey Report</span>
            <h2 className="mt-2 text-2xl font-black text-white">{surveyData.clientName || task.clientName || task.title}</h2>
            <p className="mt-1 text-xs text-slate-400">{surveyData.siteName || task.siteName || 'Site'} · {surveyData.location || 'Location not recorded'}</p>
            <p className="mt-1 text-xs text-slate-500">Shared report: Engineers and Tech Leads can review and edit.</p>
          </div>
          <button onClick={onClose} className="p-2 text-lg text-slate-400 hover:text-white" aria-label="Close report">✕</button>
        </header>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-blue-400">Scope of Work · generated from the survey BoM</h3>
            {!editing && <button onClick={() => setEditing(true)} className="rounded-xl border border-blue-500/30 bg-blue-600/15 px-4 py-2 text-xs font-bold text-blue-300">Edit report</button>}
          </div>
          {editing ? (
            <textarea value={scopeOfWork} onChange={(event) => setScopeOfWork(event.target.value)} rows={7} className="w-full rounded-2xl border border-slate-700 bg-slate-950 p-4 text-sm leading-6 text-white" placeholder="Describe the installation work..." />
          ) : (
            <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
              {scopeOfWork.split('\n').filter(Boolean).map((line, index) => <p key={index} className="text-sm leading-6 text-slate-200">{index + 1}. {line}</p>)}
              {!scopeOfWork && <p className="text-sm text-slate-500">Submit the Solar survey to generate the initial scope from its BoM.</p>}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-amber-400">Bill of Materials</h3>
          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-slate-400"><tr><th className="p-3">Category</th><th className="p-3">Item</th><th className="p-3">Quantity</th><th className="p-3">Specifications</th></tr></thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                {bom.length ? bom.map((row, index) => <tr key={`${row.category}-${index}`}><td className="p-3">{row.category}</td><td className="p-3">{row.item}</td><td className="p-3">{row.qty}</td><td className="p-3">{row.specs}</td></tr>) : <tr><td colSpan={4} className="p-4 text-center text-slate-500">BoM has not been submitted yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-emerald-400">Site Photos</h3>
            {editing && <label className="cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-xs font-bold text-slate-200">Add photos<input type="file" accept="image/*" multiple onChange={addPhotos} className="hidden" /></label>}
          </div>
          {photos.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{photos.map((photo) => <figure key={photo.id} className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950"><div className="relative h-56 w-full"><Image src={photo.dataUrl} alt={photo.caption || photo.name} fill unoptimized className="object-cover" /></div><figcaption className="space-y-2 p-3">{editing ? <><input value={photo.caption} onChange={(event) => setPhotos((current) => current.map((item) => item.id === photo.id ? { ...item, caption: event.target.value } : item))} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white" placeholder="Photo caption" /><button onClick={() => setPhotos((current) => current.filter((item) => item.id !== photo.id))} className="text-xs font-bold text-red-300">Remove photo</button></> : <p className="text-xs text-slate-300">{photo.caption || photo.name}</p>}</figcaption></figure>)}</div> : <p className="rounded-2xl border border-dashed border-slate-800 p-5 text-sm text-slate-500">No site photos have been added.</p>}
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-purple-400">Report Notes</h3>
          {editing ? <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} className="w-full rounded-2xl border border-slate-700 bg-slate-950 p-4 text-sm text-white" placeholder="Add survey findings, constraints, or clarifications..." /> : <p className="min-h-16 whitespace-pre-wrap rounded-2xl border border-slate-800 bg-slate-950/50 p-4 text-sm text-slate-200">{notes || 'No additional notes.'}</p>}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <p className="text-[11px] text-slate-500">{surveyData.solarReport?.updatedAt ? `Last saved ${new Date(surveyData.solarReport.updatedAt).toLocaleString()} by ${surveyData.solarReport.updatedBy || 'team member'}` : 'Report not yet edited.'}</p>
          <div className="flex gap-2">{editing && <><button onClick={() => { setScopeOfWork(initial.scopeOfWork); setNotes(initial.notes); setPhotos(initial.photos); setEditing(false); setError(''); }} disabled={saving} className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-bold text-slate-300">Cancel</button><button onClick={saveReport} disabled={saving} className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save report'}</button></>}</div>
        </footer>
        {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{error}</p>}
      </section>
    </div>
  );
}
