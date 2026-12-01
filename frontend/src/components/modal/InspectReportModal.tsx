'use client';

import React, { useMemo, useState } from 'react';

interface InspectReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: any | null;
  onApprove?: (taskId: string) => void;
}

type ReadinessLevel = 'READY' | 'PRE_WORK_REQUIRED' | 'HOLD';

interface BoMItem {
  item: string;
  spec: string;
  qty: string;
}

interface PhotoEvidence {
  url: string;
  caption: string;
  category: string;
}

function pickValue(
  obj: Record<string, any>,
  keys: string[],
  fallback: string | number = ''
): any {
  for (const key of keys) {
    const val = obj?.[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return val;
    }
  }
  return fallback;
}

function parseNumber(val: any, fallback = 0): number {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string') {
    const match = val.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    if (match) return parseFloat(match[0]);
  }
  return fallback;
}

function isNegativeFlag(val: any): boolean {
  if (typeof val === 'boolean') return !val;
  if (typeof val === 'string') {
    const lower = val.toLowerCase().trim();
    return ['no', 'fail', 'failed', 'poor', 'blocked', 'obstructed', 'heavy', 'missing', 'none', 'false'].some(
      (word) => lower === word || lower.startsWith(word + ' ')
    );
  }
  return false;
}

function extractPhotos(task: any, surveyData: Record<string, any>): PhotoEvidence[] {
  const candidates = [
    surveyData.photos,
    surveyData.sitePhotos,
    surveyData.images,
    surveyData.evidencePhotos,
    task.photos,
  ];

  const found: PhotoEvidence[] = [];

  for (const list of candidates) {
    if (!Array.isArray(list)) continue;
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      if (typeof entry === 'string' && entry.trim()) {
        found.push({
          url: entry.trim(),
          caption: `Site photo ${i + 1}`,
          category: 'Site Evidence',
        });
      } else if (entry && typeof entry === 'object') {
        const url = entry.url || entry.src || entry.dataUrl || entry.image || entry.preview || '';
        if (url) {
          found.push({
            url,
            caption: entry.caption || entry.note || entry.description || `Site photo ${i + 1}`,
            category: entry.category || entry.tag || entry.type || 'Site Evidence',
          });
        }
      }
    }
    if (found.length > 0) break;
  }

  return found;
}

export default function InspectReportModal({
  isOpen,
  onClose,
  task,
  onApprove,
}: InspectReportModalProps) {
  const [showRawData, setShowRawData] = useState(false);

  const report = useMemo(() => {
    if (!task) return null;

    const d: Record<string, any> = task.surveyData || {};
    const rawType = String(task.surveyType || d.surveyType || 'Solar & Power Audit');
    const isWifi = /wi-?fi|telecom|network|fiber|starlink|ap\b/i.test(rawType);

    const siteName =
      pickValue(d, ['siteName', 'clientName']) ||
      pickValue(task, ['siteName', 'clientName'], 'Unnamed Site');
    const location =
      pickValue(d, ['location', 'address', 'area']) ||
      pickValue(task, ['location'], 'Maseru, Lesotho');
    const coordinates = pickValue(d, ['coordinates', 'gps', 'gpsCoordinates'], 'Not recorded');
    const contactPerson = pickValue(d, ['contactPerson', 'contactName']) || pickValue(task, ['contactPerson'], 'N/A');
    const contactPhone = pickValue(d, ['contactPhone', 'phone']) || pickValue(task, ['contactPhone'], 'N/A');
    const surveyor =
      pickValue(d, ['surveyor', 'engineerName']) ||
      pickValue(task, ['assignedEngineerName', 'surveyor'], 'Field Engineer');

    // Readiness & technical checks
    const blockers: string[] = [];
    const preWork: string[] = [];
    const findings: { label: string; value: string }[] = [];
    const bom: BoMItem[] = [];
    const scopeInstall: string[] = [];
    const scopeTesting: string[] = [];
    const scopeExclusions: string[] = [
      'Structural roof or civil foundation repairs outside agreed scope',
      'Third-party utility grid upgrades or ISP account billing/activation delays',
    ];

    const accessNotes = pickValue(d, ['accessNotes', 'siteAccess', 'roadAccess'], '');
    const securityNotes = pickValue(d, ['securityNotes', 'siteSecurity'], '');
    const earthingStatus = pickValue(d, ['earthing', 'earthingStatus', 'grounding', 'earthResistance'], '');

    if (accessNotes) findings.push({ label: 'Site Access', value: String(accessNotes) });
    if (securityNotes) findings.push({ label: 'Site Security', value: String(securityNotes) });
    if (earthingStatus) findings.push({ label: 'Earthing / Grounding', value: String(earthingStatus) });

    if (isNegativeFlag(earthingStatus)) {
      preWork.push('Install or upgrade site earthing system to meet safety grounding requirements.');
    }

    if (isWifi) {
      const apCount = Math.max(0, Math.round(parseNumber(pickValue(d, ['apCount', 'accessPoints', 'numAps'], 0))));
      const cableMeters = Math.max(
        0,
        parseNumber(pickValue(d, ['cableLength', 'cableMeters', 'totalCableMeters', 'cat6Meters'], 0))
      );
      const longestDrop = Math.max(
  0,
  parseNumber(pickValue(d, ['longestDrop', 'maxDropMeters', 'longestRun'], String(cableMeters)))
);
      const backhaul = pickValue(d, ['backhaul', 'uplink', 'wanType'], 'Starlink / Fiber');
      const rackStatus = pickValue(d, ['rackStatus', 'cabinetSpace', 'rackSpace'], '');
      const powerAtRack = pickValue(d, ['powerAtRack', 'upsAvailable', 'powerAvailable'], '');
      const interference = pickValue(d, ['interference', 'rfInterference', 'signalNotes'], '');

      findings.push(
        { label: 'Backhaul / Uplink', value: String(backhaul) },
        { label: 'Access Points Planned', value: apCount > 0 ? `${apCount} AP(s)` : 'TBD' },
        { label: 'Estimated Cable Run', value: cableMeters > 0 ? `${cableMeters} m` : 'TBD' },
        { label: 'Longest Single Drop', value: longestDrop > 0 ? `${longestDrop} m` : 'N/A' }
      );
      if (rackStatus) findings.push({ label: 'Rack / Cabinet', value: String(rackStatus) });
      if (powerAtRack) findings.push({ label: 'Power at Rack', value: String(powerAtRack) });
      if (interference) findings.push({ label: 'RF / Signal Notes', value: String(interference) });

      if (longestDrop > 90) {
        blockers.push(`Longest cable drop (${longestDrop}m) exceeds standard 90m Cat6 channel guideline.`);
        preWork.push('Plan a fiber uplink or intermediate PoE switch location before pulling long runs.');
      }
      if (isNegativeFlag(powerAtRack)) {
        preWork.push('Provide a dedicated power outlet or UPS feed at the equipment rack/AP locations.');
      }
      if (isNegativeFlag(rackStatus)) {
        preWork.push('Clear or mount an appropriate wall/floor equipment enclosure prior to hardware install.');
      }

      if (apCount > 0) {
        scopeInstall.push(`Mount and align ${apCount} access point(s) at surveyed coverage locations.`);
        bom.push({
          item: 'Wireless Access Points',
          spec: pickValue(d, ['apModel', 'hardwareModel'], 'Enterprise Wi-Fi AP'),
          qty: `${apCount}`,
        });
      } else {
        scopeInstall.push('Mount and align surveyed wireless access points and network hardware.');
      }

      if (cableMeters > 0) {
        const slackMeters = Math.ceil(cableMeters * 1.15);
        const boxes = Math.max(1, Math.ceil(slackMeters / 305));
        const trunkingLengths = Math.max(1, Math.ceil(slackMeters / 3));

        scopeInstall.push(`Pull approximately ${cableMeters}m of network cabling along surveyed routes and terminate ports.`);
        bom.push(
          { item: 'Cat6 / Network Cable (incl. 15% slack)', spec: 'Indoor / Outdoor Rated', qty: `${slackMeters} m (${boxes} box${boxes > 1 ? 'es' : ''})` },
          { item: 'PVC Trunking / Conduit', spec: '3m lengths', qty: `${trunkingLengths} length(s)` },
          { item: 'RJ45 Connectors & Patch Leads', spec: 'Terminations & switch links', qty: `${Math.max(4, (apCount || 1) * 4)} pcs` }
        );
      }

      scopeInstall.push(`Configure ${backhaul} backhaul handoff, switch ports, and VLAN/SSID settings.`);
      scopeTesting.push(
        'Test cable continuity/link speeds, verify PoE power draw, and confirm Wi-Fi coverage and roaming.',
        'Label all cables and ports, record device details, and hand over to the client.'
      );
    } else {
      const capacity = pickValue(d, ['capacity', 'systemCapacity', 'inverterSize'], 'Standard Setup');
      const panelCount = Math.max(0, Math.round(parseNumber(pickValue(d, ['panelCount', 'panels', 'numPanels'], 0))));
      const panelWattage = pickValue(d, ['panelWattage', 'wattage'], '585W');
      const roofType = pickValue(d, ['roofType', 'mountingSurface', 'structureType'], '');
      const structureOk = pickValue(d, ['roofCondition', 'structuralIntegrity', 'structureStatus'], '');
      const shading = pickValue(d, ['shading', 'shadingNotes', 'obstructions'], '');
      const dcCableMeters = Math.max(0, parseNumber(pickValue(d, ['dcCableLength', 'cableLength', 'arrayDistance'], 0)));
      const acCableMeters = Math.max(0, parseNumber(pickValue(d, ['acCableLength', 'inverterToDbMeters'], 0)));
      const gridInfo = pickValue(d, ['gridPhase', 'powerSource', 'existingPower'], '');

      findings.push(
        { label: 'Target Capacity', value: String(capacity) },
        { label: 'Solar Panels', value: panelCount > 0 ? `${panelCount} × ${panelWattage}` : 'TBD' }
      );
      if (roofType) findings.push({ label: 'Mounting Surface', value: String(roofType) });
      if (structureOk) findings.push({ label: 'Structural Condition', value: String(structureOk) });
      if (shading) findings.push({ label: 'Shading / Obstructions', value: String(shading) });
      if (gridInfo) findings.push({ label: 'Existing Power / Grid', value: String(gridInfo) });
      if (dcCableMeters > 0) findings.push({ label: 'DC Array Run', value: `${dcCableMeters} m` });
      if (acCableMeters > 0) findings.push({ label: 'AC / DB Run', value: `${acCableMeters} m` });

      if (isNegativeFlag(structureOk)) {
        blockers.push('Mounting structure or roof condition flagged as unsatisfactory for equipment load.');
      }
      if (shading && !/none|no shading|clear|unshaded/i.test(String(shading)) && isNegativeFlag(shading)) {
        preWork.push(`Address shading/obstructions noted on-site: ${shading}.`);
      }

      if (panelCount > 0) {
        const rails = Math.max(2, Math.ceil(panelCount / 2) * 2);
        const midClamps = Math.max(0, panelCount - 2);
        scopeInstall.push(`Install mounting structure and secure ${panelCount} solar panels (${panelWattage} class).`);
        bom.push(
          { item: 'Solar PV Modules', spec: String(panelWattage), qty: `${panelCount}` },
          { item: 'Mounting Rails', spec: 'Aluminium / Galvanized', qty: `${rails}` },
          { item: 'Mid & End Clamps + MC4 Pairs', spec: 'Array clamping & string links', qty: `${midClamps} mid / ${panelCount * 2} MC4` }
        );
      } else {
        scopeInstall.push('Install solar array mounting rails, panels, inverter/battery equipment, and protection gear.');
      }

      const totalDc = dcCableMeters > 0 ? Math.ceil(dcCableMeters * 2 * 1.15) : 0;
      if (totalDc > 0) {
        bom.push({
          item: 'DC Solar Cable (+ / − incl. slack)',
          spec: 'UV-resistant solar cable',
          qty: `${totalDc} m`,
        });
      }

      if (acCableMeters > 0) {
        const totalAc = Math.ceil(acCableMeters * 1.15);
        bom.push({
          item: 'AC / DB Cable & Conduit',
          spec: 'Incl. 15% slack',
          qty: `${totalAc} m`,
        });
      }

      bom.push(
        { item: 'Inverter & Battery / Storage', spec: String(capacity), qty: 'As specified' },
        { item: 'DC/AC Isolators, Surge & Breakers', spec: 'Protection & DB integration', qty: '1 set' }
      );

      scopeInstall.push('Mount inverter, battery bank, isolators, and surge protection; connect to distribution board.');
      scopeTesting.push(
        'Verify string open-circuit voltage, polarity, earthing continuity, and normal/backup switchover.',
        'Label DC/AC circuits and walk the client through safe system operation.'
      );
    }

    const scopePreWork =
      preWork.length > 0
        ? preWork
        : ['Confirm site access, safety permits, and material delivery ahead of installation crew arrival.'];

    let readiness: ReadinessLevel = 'READY';
    let readinessLabel = 'Ready for Installation';
    let readinessClasses = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

    if (blockers.length > 0) {
      readiness = 'HOLD';
      readinessLabel = 'Hold — Blocker Identified';
      readinessClasses = 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    } else if (preWork.length > 0) {
      readiness = 'PRE_WORK_REQUIRED';
      readinessLabel = 'Conditional — Pre-Work Needed';
      readinessClasses = 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    }

    const summaryText =
      readiness === 'READY'
        ? `${siteName} (${location}) was surveyed for ${rawType} by ${surveyor}. Key site requirements look clear to proceed with installation and material dispatch.`
        : readiness === 'PRE_WORK_REQUIRED'
        ? `${siteName} (${location}) was surveyed for ${rawType} by ${surveyor}. Installation can move forward once the noted site preparation items are completed.`
        : `${siteName} (${location}) was surveyed for ${rawType} by ${surveyor}, but a site blocker was identified that should be resolved before installation starts.`;

    const photos = extractPhotos(task, d);

    return {
      rawType,
      siteName,
      location,
      coordinates,
      contactPerson,
      contactPhone,
      surveyor,
      readiness,
      readinessLabel,
      readinessClasses,
      summaryText,
      blockers,
      findings,
      scopeInstall,
      scopePreWork,
      scopeTesting,
      scopeExclusions,
      bom,
      photos,
      rawData: d,
    };
  }, [task]);

  if (!isOpen || !task || !report) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 print:static print:bg-white print:p-0">
      <div className="bg-[#0B0F19] border border-slate-800 w-full max-w-4xl rounded-3xl p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto print:max-h-none print:overflow-visible print:shadow-none print:border-none print:bg-white print:text-black">
        {/* Header */}
        <div className="flex justify-between items-start border-b border-slate-800 pb-4 gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase bg-blue-500/10 text-blue-400 border border-blue-500/20">
                {report.rawType}
              </span>
              <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase bg-slate-800 text-slate-300 border border-slate-700">
                {task.status || 'SUBMITTED'}
              </span>
              <span className={`px-3 py-1 rounded-full text-[10px] font-extrabold uppercase border ${report.readinessClasses}`}>
                {report.readinessLabel}
              </span>
            </div>

            <h2 className="text-2xl font-black text-white mt-2 print:text-black">
              {report.siteName} — Site Survey Report
            </h2>
            <p className="text-xs text-slate-400 mt-1 print:text-slate-600">
              📍 {report.location} ({report.coordinates}) • Surveyor:{' '}
              <span className="text-white font-bold print:text-black">{report.surveyor}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-bold rounded-xl border border-slate-800"
            >
              Print / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white bg-slate-900 border border-slate-800 w-8 h-8 rounded-xl flex items-center justify-center"
              aria-label="Close modal"
            >
              ✕
            </button>
          </div>
        </div>

        {/* 1. Readiness Verdict & Summary */}
        <section className="bg-slate-950/80 border border-slate-800 p-5 rounded-2xl space-y-3 print:bg-slate-50 print:border-slate-300">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider print:text-slate-800">
              1. Site Readiness & Summary
            </h3>
            <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-lg border ${report.readinessClasses}`}>
              {report.readinessLabel}
            </span>
          </div>
          <p className="text-sm text-slate-200 leading-relaxed print:text-slate-800">{report.summaryText}</p>

          {report.blockers.length > 0 && (
            <div className="bg-rose-950/40 border border-rose-500/30 rounded-xl p-3 space-y-1">
              <p className="text-xs font-bold text-rose-300 uppercase">Installation Blockers</p>
              <ul className="list-disc list-inside text-xs text-rose-200 space-y-1">
                {report.blockers.map((b, idx) => (
                  <li key={idx}>{b}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-slate-300 print:text-slate-700">
            <div>
              <span className="text-slate-500 block text-[11px] uppercase font-bold">Site Contact</span>
              {report.contactPerson}
            </div>
            <div>
              <span className="text-slate-500 block text-[11px] uppercase font-bold">Phone</span>
              {report.contactPhone}
            </div>
            <div>
              <span className="text-slate-500 block text-[11px] uppercase font-bold">GPS</span>
              {report.coordinates}
            </div>
          </div>
        </section>

        {/* 2. Scope of Work */}
        <section className="bg-slate-950/80 border border-slate-800 p-5 rounded-2xl space-y-4 print:bg-slate-50 print:border-slate-300">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider print:text-slate-800">
            2. Scope of Work
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-4 space-y-2 print:bg-white print:border-slate-200">
              <p className="font-bold text-blue-400 uppercase text-[11px] print:text-blue-700">
                Installation Tasks
              </p>
              <ol className="list-decimal list-inside text-slate-200 space-y-1.5 print:text-slate-800">
                {report.scopeInstall.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-4 space-y-2 print:bg-white print:border-slate-200">
              <p className="font-bold text-amber-400 uppercase text-[11px] print:text-amber-700">
                Pre-Work & Site Prep
              </p>
              <ul className="list-disc list-inside text-slate-200 space-y-1.5 print:text-slate-800">
                {report.scopePreWork.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-4 space-y-2 print:bg-white print:border-slate-200">
              <p className="font-bold text-emerald-400 uppercase text-[11px] print:text-emerald-700">
                Testing & Handover
              </p>
              <ul className="list-disc list-inside text-slate-200 space-y-1.5 print:text-slate-800">
                {report.scopeTesting.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-4 space-y-2 print:bg-white print:border-slate-200">
              <p className="font-bold text-slate-400 uppercase text-[11px] print:text-slate-700">
                Exclusions
              </p>
              <ul className="list-disc list-inside text-slate-300 space-y-1.5 print:text-slate-700">
                {report.scopeExclusions.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 3. Measured Site Findings */}
        <section className="bg-slate-950/80 border border-slate-800 p-5 rounded-2xl space-y-3 print:bg-slate-50 print:border-slate-300">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider print:text-slate-800">
            3. Site Conditions & Measurements
          </h3>
          {report.findings.length === 0 ? (
            <p className="text-xs text-slate-500 italic">No survey measurements recorded yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {report.findings.map((f, idx) => (
                <div
                  key={idx}
                  className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-3 print:bg-white print:border-slate-200"
                >
                  <p className="text-[11px] font-bold uppercase text-slate-400 print:text-slate-600">{f.label}</p>
                  <p className="text-xs font-semibold text-white mt-1 print:text-black">{f.value}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 4. Materials Needed (BoM) */}
        <section className="bg-slate-950/80 border border-slate-800 p-5 rounded-2xl space-y-3 print:bg-slate-50 print:border-slate-300">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider print:text-slate-800">
            4. Materials Required (Bill of Materials)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase text-[11px] print:border-slate-300 print:text-slate-700">
                  <th className="py-2 pr-4">Material / Item</th>
                  <th className="py-2 pr-4">Specification</th>
                  <th className="py-2 text-right">Estimated Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-200 print:divide-slate-200 print:text-slate-800">
                {report.bom.map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 pr-4 font-semibold text-white print:text-black">{row.item}</td>
                    <td className="py-2.5 pr-4 text-slate-400 print:text-slate-600">{row.spec}</td>
                    <td className="py-2.5 text-right font-bold text-emerald-400 print:text-emerald-700">{row.qty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 5. Site Photo Evidence */}
        <section className="bg-slate-950/80 border border-slate-800 p-5 rounded-2xl space-y-3 print:bg-slate-50 print:border-slate-300">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider print:text-slate-800">
            5. Site Photo Evidence ({report.photos.length})
          </h3>

          {report.photos.length === 0 ? (
            <p className="text-xs text-slate-500 italic">No site photos attached to this survey.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {report.photos.map((photo, idx) => (
                <figure
                  key={idx}
                  className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden print:bg-white print:border-slate-300"
                >
                  <img
                    src={photo.url}
                    alt={photo.caption}
                    className="w-full h-48 object-cover bg-slate-950"
                  />
                  <figcaption className="p-3 space-y-1">
                    <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-500/10 text-blue-400">
                      {photo.category}
                    </span>
                    <p className="text-xs text-slate-200 print:text-slate-800">{photo.caption}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </section>

        {/* Optional Raw Payload Toggle for Debugging */}
        <div className="print:hidden">
          <button
            type="button"
            onClick={() => setShowRawData((prev) => !prev)}
            className="text-[11px] font-semibold text-slate-400 hover:text-slate-200 underline"
          >
            {showRawData ? 'Hide raw survey payload' : 'View raw survey payload (debug)'}
          </button>
          {showRawData && (
            <pre className="mt-2 text-xs font-mono bg-slate-950 text-emerald-400 p-4 rounded-xl overflow-x-auto border border-slate-800">
              {JSON.stringify(report.rawData, null, 2)}
            </pre>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex justify-between items-center border-t border-slate-800 pt-4 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs rounded-xl border border-slate-800"
          >
            Close
          </button>

          {onApprove && (
            <button
              type="button"
              onClick={() => {
                onApprove(task.id);
                onClose();
              }}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/30"
            >
              Approve & Send to Sales →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}