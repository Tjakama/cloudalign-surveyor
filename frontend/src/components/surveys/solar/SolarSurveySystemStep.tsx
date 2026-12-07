'use client';

import React from 'react';
import type { SolarSurveyDraft } from './solarSurveyDraftUtils';

interface SolarSurveySystemStepProps {
  draft: SolarSurveyDraft;
  onChange: (field: keyof SolarSurveyDraft, value: string | number) => void;
  onDetectGps: () => void;
  gpsLoading: boolean;
}

const inputClass = 'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100';

export default function SolarSurveySystemStep({ draft, onChange, onDetectGps, gpsLoading }: SolarSurveySystemStepProps) {
  return (
    <section className="space-y-8" aria-labelledby="solar-system-step-title">
      <header>
        <h2 id="solar-system-step-title" className="text-lg font-extrabold text-slate-900">System & roof details</h2>
        <p className="mt-1 text-sm text-slate-600">Record the site position and measurements used to size and plan the installation.</p>
      </header>

      <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="solar-gps" className="text-sm font-bold text-slate-800">Exact GPS coordinates</label>
          <button type="button" onClick={onDetectGps} disabled={gpsLoading} className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50 disabled:opacity-60">
            {gpsLoading ? 'Finding location…' : '⌖ Use my location'}
          </button>
        </div>
        <input id="solar-gps" className={inputClass} value={draft.coordinates} onChange={(event) => onChange('coordinates', event.target.value)} placeholder="Latitude, longitude" required />
        <p className="mt-2 text-xs leading-5 text-slate-600">GPS is attached to this survey for site verification and future travel cost calculations.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <label className="space-y-1.5">
          <span className="text-sm font-bold text-slate-800">Peak system load</span>
          <span className="block text-xs text-slate-500">Helps select inverter and protection ratings.</span>
          <input className={inputClass} value={draft.peakLoad} onChange={(event) => onChange('peakLoad', event.target.value)} placeholder="e.g. 5 kW / 5 kVA" required />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-bold text-slate-800">Mounting area</span>
          <span className="block text-xs text-slate-500">Usable space available for the panel array.</span>
          <input className={inputClass} value={draft.structureArea} onChange={(event) => onChange('structureArea', event.target.value)} placeholder="e.g. 35 m²" required />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-bold text-slate-800">Roof type and tilt</span>
          <span className="block text-xs text-slate-500">Guides mounting hardware and panel orientation.</span>
          <input className={inputClass} value={draft.roofingSpec} onChange={(event) => onChange('roofingSpec', event.target.value)} placeholder="e.g. IBR, 15° tilt" required />
        </label>
      </div>
    </section>
  );
}
