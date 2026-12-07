'use client';

import React from 'react';
import type { SolarBomItem } from './solarSurveyReportUtils';
import { getCombinerBoxRecommendation } from './solarSurveyDraftUtils';
import type { SolarSurveyDraft } from './solarSurveyDraftUtils';

const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100';
const AC_WIRE_SIZES = ['1.0 mm²', '1.5 mm²', '2.5 mm²', '4 mm²', '6 mm²', '10 mm²', '16 mm²', '25 mm²', '35 mm²'];
const SOLAR_CABLE_SIZES = ['2.5 mm²', '4 mm²', '6 mm²', '10 mm²', '16 mm²', '25 mm²', '35 mm²', '50 mm²'];
const BATTERY_CABLE_SIZES = ['16 mm²', '25 mm²', '35 mm²', '50 mm²', '70 mm²', '95 mm²', '120 mm²', '150 mm²', '185 mm²'];

interface SolarSurveyBomStepProps {
  draft: SolarSurveyDraft;
  bom: SolarBomItem[];
  onChange: (field: keyof SolarSurveyDraft, value: string | number) => void;
}

export default function SolarSurveyBomStep({ draft, bom, onChange }: SolarSurveyBomStepProps) {
  const updatePvStringCount = (value: number) => {
    const count = Math.max(0, value);
    onChange('pvStringCount', count);
    if (draft.combinerBoxType === 'Not required') return;
    const recommendation = getCombinerBoxRecommendation(count);
    onChange('combinerBoxType', recommendation?.type || '');
    onChange('combinerBoxQty', recommendation?.quantity || 0);
  };
  const recommendation = getCombinerBoxRecommendation(draft.pvStringCount);
  const acConductors = [
    { name: 'Red wire', size: 'houseWireRedSize', length: 'houseWireRedLength' },
    { name: 'Black wire', size: 'houseWireBlackSize', length: 'houseWireBlackLength' },
    { name: 'Earth wire', size: 'houseWireEarthSize', length: 'houseWireEarthLength' },
  ] as const;
  const solarConductors = [
    { name: 'Red wire', size: 'solarCableRedSize', length: 'solarCableRedLength' },
    { name: 'Black wire', size: 'solarCableBlackSize', length: 'solarCableBlackLength' },
  ] as const;
  const batteryConductors = [
    { name: 'Red wire', size: 'batteryCableRedSize', length: 'batteryCableRedLength' },
    { name: 'Black wire', size: 'batteryCableBlackSize', length: 'batteryCableBlackLength' },
  ] as const;
  const productGroups = [
    { title: 'Inverter', name: 'inverterName', specs: 'inverterSpecs', qty: 'inverterQty', nameLabel: 'Model', specLabel: 'Rating / phases', qtyLabel: 'Units', example: 'Enter the selected model' },
    { title: 'Solar panels', name: 'panelName', specs: 'panelSpecs', qty: 'panelQty', nameLabel: 'Panel model', specLabel: 'Panel wattage', qtyLabel: 'Panel count', example: 'Enter the selected panel model' },
    { title: 'Battery storage', name: 'batteryName', specs: 'batterySpecs', qty: 'batteryQty', nameLabel: 'Battery model', specLabel: 'Voltage / capacity', qtyLabel: 'Units', example: 'Enter the selected battery model' },
  ] as const;

  return (
    <section className="space-y-8" aria-labelledby="solar-bom-step-title">
      <header>
        <h2 id="solar-bom-step-title" className="text-lg font-extrabold text-slate-900">Bill of materials review</h2>
        <p className="mt-1 text-sm text-slate-600">Confirm equipment quantities and cable estimates. The scope of work will be generated from this list.</p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        {productGroups.map((group) => (
          <fieldset key={group.title} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <legend className="px-1 text-sm font-extrabold text-slate-900">{group.title}</legend>
            <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600">{group.nameLabel}</span><input className={inputClass} value={draft[group.name]} onChange={(event) => onChange(group.name, event.target.value)} placeholder={group.example} /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600">{group.specLabel}</span><input className={inputClass} value={draft[group.specs]} onChange={(event) => onChange(group.specs, event.target.value)} placeholder="Add technical details" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600">{group.qtyLabel}</span><input type="number" min="0" className={inputClass} value={draft[group.qty]} onChange={(event) => onChange(group.qty, Math.max(0, Number(event.target.value)))} /></label>
          </fieldset>
        ))}
      </div>

      <fieldset className="space-y-3 rounded-2xl border border-blue-200 bg-white p-4">
        <legend className="px-1 text-sm font-extrabold text-slate-900">Combiner box selection</legend>
        <p className="text-xs leading-5 text-slate-600">The DC combiner box is selected automatically from the planned PV string count. Each box is capped at 12 ways and even way sizes are used. Confirm electrical ratings and protection for the final design.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Planned PV input strings</span><input type="number" min="0" step="1" className={inputClass} value={draft.pvStringCount} onChange={(event) => updatePvStringCount(Number(event.target.value))} /></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Auto-selected combiner box</span><input className={`${inputClass} bg-slate-50`} value={draft.combinerBoxType === 'Not required' ? 'Not required' : recommendation?.arrangement || ''} readOnly placeholder="Enter PV string count" /></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Box quantity (auto)</span><input type="number" className={`${inputClass} bg-slate-50`} value={draft.combinerBoxType === 'Not required' ? 0 : recommendation?.quantity || 0} readOnly /></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Ratings / protection notes</span><input className={inputClass} value={draft.combinerBoxSpecs} onChange={(event) => onChange('combinerBoxSpecs', event.target.value)} placeholder="Voltage, current, fuses, SPD…" disabled={draft.combinerBoxType === 'Not required'} /></label>
        </div>
        {recommendation && draft.combinerBoxType !== 'Not required' && <div className="space-y-1 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800"><p>Selected: {recommendation.arrangement} for {draft.pvStringCount} PV strings.</p>{recommendation.alternativeArrangement !== recommendation.arrangement && <p>Alternative split: {recommendation.alternativeArrangement}.</p>}</div>}
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={draft.combinerBoxType === 'Not required'} onChange={(event) => { if (event.target.checked) { onChange('combinerBoxType', 'Not required'); onChange('combinerBoxQty', 0); } else { const next = getCombinerBoxRecommendation(draft.pvStringCount); onChange('combinerBoxType', next?.type || ''); onChange('combinerBoxQty', next?.quantity || 0); onChange('combinerBoxSpecs', ''); } }} />No external combiner box required</label>
        {draft.combinerBoxType === 'Not required' && <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600">Reason no combiner box is required</span><input className={inputClass} value={draft.combinerBoxSpecs} onChange={(event) => onChange('combinerBoxSpecs', event.target.value)} placeholder="Record the design reason" /></label>}
      </fieldset>

      <div className="grid gap-4 md:grid-cols-2">
        <fieldset className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <legend className="px-1 text-sm font-extrabold text-slate-900">AC house wire conductors</legend>
          <p className="text-xs text-slate-600">Select a size and enter the measured run length for each conductor.</p>
          <div className="space-y-3">
            {acConductors.map((wire) => (
              <div key={wire.name} className="grid grid-cols-2 items-end gap-3">
                <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">{wire.name} size</span><select className={inputClass} value={draft[wire.size]} onChange={(event) => onChange(wire.size, event.target.value)}><option value="">Select size</option>{AC_WIRE_SIZES.map((size) => <option key={size}>{size}</option>)}</select></label>
                <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Length (m)</span><input type="number" min="0" step="0.1" className={inputClass} value={draft[wire.length]} onChange={(event) => onChange(wire.length, event.target.value)} placeholder="Enter length" /></label>
              </div>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <legend className="px-1 text-sm font-extrabold text-slate-900">Solar cable (DC)</legend>
            <p className="text-xs text-slate-600">Enter the size and measured run length for each polarity.</p>
            {solarConductors.map((wire) => (
              <div key={wire.name} className="grid grid-cols-2 items-end gap-3">
                <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">{wire.name} size</span><select className={inputClass} value={draft[wire.size]} onChange={(event) => onChange(wire.size, event.target.value)}><option value="">Select size</option>{SOLAR_CABLE_SIZES.map((size) => <option key={size}>{size}</option>)}</select></label>
                <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Length (m)</span><input type="number" min="0" step="0.1" className={inputClass} value={draft[wire.length]} onChange={(event) => onChange(wire.length, event.target.value)} placeholder="Enter length" /></label>
              </div>
            ))}
          </fieldset>
          <fieldset className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <legend className="px-1 text-sm font-extrabold text-slate-900">Battery cable</legend>
            <p className="text-xs text-slate-600">Enter the size and measured run length for the positive and negative cables.</p>
            {batteryConductors.map((wire) => (
              <div key={wire.name} className="grid grid-cols-2 items-end gap-3">
                <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">{wire.name} size</span><select className={inputClass} value={draft[wire.size]} onChange={(event) => onChange(wire.size, event.target.value)}><option value="">Select size</option>{BATTERY_CABLE_SIZES.map((size) => <option key={size}>{size}</option>)}</select></label>
                <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Length (m)</span><input type="number" min="0" step="0.1" className={inputClass} value={draft[wire.length]} onChange={(event) => onChange(wire.length, event.target.value)} placeholder="Enter length" /></label>
              </div>
            ))}
          </fieldset>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-4"><span className="text-sm font-bold text-slate-800">Terminals and trunking</span><input className={inputClass} value={draft.trunkingName} onChange={(event) => onChange('trunkingName', event.target.value)} placeholder="Material / kit" /><input className={inputClass} value={draft.trunkingSpecs} onChange={(event) => onChange('trunkingSpecs', event.target.value)} placeholder="Specifications" /></label>
          <label className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-4"><span className="text-sm font-bold text-slate-800">Conduit run</span><input className={inputClass} value={draft.conduitName} onChange={(event) => onChange('conduitName', event.target.value)} placeholder="Conduit type or route" /><input className={inputClass} value={draft.conduitSpecs} onChange={(event) => onChange('conduitSpecs', event.target.value)} placeholder="Run details" /></label>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h3 className="text-sm font-extrabold text-slate-900">Generated materials summary</h3>
          <p className="mt-0.5 text-xs text-slate-600">Review this list before sending it to the Tech Lead.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="text-slate-500"><tr><th className="px-4 py-3">Category</th><th className="px-4 py-3">Item</th><th className="px-4 py-3">Quantity</th><th className="px-4 py-3">Specifications</th></tr></thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">{bom.length ? bom.map((item, index) => <tr key={`${item.category}-${index}`}><td className="px-4 py-3 font-semibold">{item.category}</td><td className="px-4 py-3">{item.item}</td><td className="px-4 py-3">{item.qty || '—'}</td><td className="px-4 py-3">{item.specs || '—'}</td></tr>) : <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-500">Add material names and quantities above to build the materials summary.</td></tr>}</tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2 rounded-2xl border border-amber-200 bg-white p-4">
        <label htmlFor="additional-materials" className="block text-sm font-extrabold text-slate-900">Additional items to buy</label>
        <p className="text-xs text-slate-600">List anything needed for this installation that is missing from the BOM above. The Tech Lead will see this with the report.</p>
        <textarea id="additional-materials" className={`${inputClass} min-h-28 resize-y`} value={draft.additionalMaterials} onChange={(event) => onChange('additionalMaterials', event.target.value)} placeholder="Add item, quantity, and why it is needed…" />
      </section>
    </section>
  );
}
