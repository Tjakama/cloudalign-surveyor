'use client';

import React, { useState } from 'react';
import SolarSurveyBomStep from '@/components/surveys/solar/SolarSurveyBomStep';
import SolarSurveyPhotosStep from '@/components/surveys/solar/SolarSurveyPhotosStep';
import SolarSurveyReport from '@/components/surveys/solar/SolarSurveyReport';
import SolarSurveySystemStep from '@/components/surveys/solar/SolarSurveySystemStep';
import { buildSolarBom } from '@/components/surveys/solar/solarSurveyDraftUtils';
import type { SolarSurveyDraft } from '@/components/surveys/solar/solarSurveyDraftUtils';

const initial: SolarSurveyDraft = {
  coordinates: '', peakLoad: '', structureArea: '', roofingSpec: '',
  inverterName: '', inverterSpecs: '', inverterQty: 0, panelName: '', panelSpecs: '', panelQty: 0,
  batteryName: '', batterySpecs: '', batteryQty: 0, combinerBoxType: '', combinerBoxSpecs: '', combinerBoxQty: 0, pvStringCount: 0,
  houseWireSize: '', houseWireLength: '', houseWireRedSize: '', houseWireRedLength: '', houseWireBlackSize: '', houseWireBlackLength: '', houseWireEarthSize: '', houseWireEarthLength: '',
  solarCableSize: '', solarCableLength: '', solarCableRedSize: '', solarCableRedLength: '', solarCableBlackSize: '', solarCableBlackLength: '',
  batteryCableSize: '', batteryCableLength: '', batteryCableRedSize: '', batteryCableRedLength: '', batteryCableBlackSize: '', batteryCableBlackLength: '',
  trunkingName: '', trunkingSpecs: '', conduitName: '', conduitSpecs: '', additionalMaterials: '', photos: [],
};

export default function SolarSurveyPreviewPage() {
  const [step, setStep] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [draft, setDraft] = useState(initial);
  const update = (field: keyof SolarSurveyDraft, value: string | number) => setDraft((current) => ({ ...current, [field]: value }));
  const bom = buildSolarBom(draft);
  const reportPreviewTask = {
    id: 'local-survey-preview',
    title: 'Current survey preview',
    siteName: 'Current survey',
    surveyData: {
      location: draft.coordinates,
      peakLoad: draft.peakLoad,
      structureArea: draft.structureArea,
      roofingSpec: draft.roofingSpec,
      materialsBOM: bom,
      solarDraft: draft,
      solarReport: {
        status: 'Draft' as const,
        scopeOfWork: '',
        notes: '',
        additionalMaterials: draft.additionalMaterials,
        photos: draft.photos,
      },
    },
  };
  const steps = ['System details', 'Installation photos', 'BOM review'];
  return (
    <main className="min-h-screen bg-white px-4 py-8 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex items-center justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">CloudAlign · UI preview</p><h1 className="mt-1 text-2xl font-black">Solar survey workflow</h1></div>
          <div className="flex items-center gap-2"><span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600">Preview only · local data</span><button type="button" onClick={() => setReportOpen(true)} className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">View current report</button></div>
        </header>
        <nav className="grid grid-cols-3 gap-2">{steps.map((title, index) => <button key={title} type="button" onClick={() => setStep(index)} className={`rounded-xl border p-3 text-left ${step === index ? 'border-blue-300 bg-blue-50' : 'border-slate-200 bg-white'}`}><span className="block text-[10px] font-extrabold uppercase text-slate-500">Step {index + 1}</span><span className="mt-1 block text-xs font-bold text-slate-900">{title}</span></button>)}</nav>
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          {step === 0 && <SolarSurveySystemStep draft={draft} onChange={update} onDetectGps={() => undefined} gpsLoading={false} />}
          {step === 1 && <SolarSurveyPhotosStep taskId="local-preview-only" photos={draft.photos} onChange={(updatePhotos) => setDraft((current) => ({ ...current, photos: updatePhotos(current.photos) }))} previewOnly />}
          {step === 2 && <SolarSurveyBomStep draft={draft} bom={bom} onChange={update} />}
        </section>
      </div>
      <SolarSurveyReport key={JSON.stringify(draft)} isOpen={reportOpen} task={reportPreviewTask} onClose={() => setReportOpen(false)} editorRole="ENGINEER" readOnly />
    </main>
  );
}
