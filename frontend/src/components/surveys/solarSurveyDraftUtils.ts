import type { SolarBomItem, SolarReportPhoto } from './solarSurveyReportUtils';
import type { SolarReportContent } from './solarSurveyReportUtils';

export interface SolarSurveyDraft {
  coordinates: string;
  peakLoad: string;
  structureArea: string;
  roofingSpec: string;
  inverterName: string;
  inverterSpecs: string;
  inverterQty: number;
  panelName: string;
  panelSpecs: string;
  panelQty: number;
  batteryName: string;
  batterySpecs: string;
  batteryQty: number;
  combinerBoxType: string;
  combinerBoxSpecs: string;
  combinerBoxQty: number;
  pvStringCount: number;
  houseWireSize: string;
  houseWireLength: string;
  houseWireRedSize: string;
  houseWireRedLength: string;
  houseWireBlackSize: string;
  houseWireBlackLength: string;
  houseWireEarthSize: string;
  houseWireEarthLength: string;
  solarCableSize: string;
  solarCableLength: string;
  solarCableRedSize: string;
  solarCableRedLength: string;
  solarCableBlackSize: string;
  solarCableBlackLength: string;
  batteryCableSize: string;
  batteryCableLength: string;
  batteryCableRedSize: string;
  batteryCableRedLength: string;
  batteryCableBlackSize: string;
  batteryCableBlackLength: string;
  trunkingName: string;
  trunkingSpecs: string;
  conduitName: string;
  conduitSpecs: string;
  additionalMaterials: string;
  photos: SolarReportPhoto[];
}

export interface SolarSurveyTaskData {
  id?: string;
  siteName?: string;
  clientName?: string;
  location?: string;
  contactPerson?: string;
  contactPhone?: string;
  assignedEngineerId?: string;
  assignedEngineerEmail?: string;
  assignedEngineerName?: string;
  surveyData?: {
    siteName?: string;
    clientName?: string;
    location?: string;
    contactPerson?: string;
    contactPhone?: string;
    surveyType?: string;
    peakLoad?: string;
    structureArea?: string;
    roofingSpec?: string;
    materialsBOM?: SolarBomItem[];
    solarDraft?: Partial<SolarSurveyDraft>;
    solarReport?: Partial<SolarReportContent>;
  };
  surveyor?: string;
  solarReport?: Partial<SolarReportContent>;
}

const COMBINER_BOX_WAYS = [2, 4, 6, 8, 10, 12] as const;

export function getCombinerBoxRecommendation(stringCount: number) {
  if (!Number.isInteger(stringCount) || stringCount < 1) return null;
  const quantity = Math.ceil(stringCount / 12);
  const stringsPerBox = Math.ceil(stringCount / quantity);
  const ways = COMBINER_BOX_WAYS.find((option) => option >= stringsPerBox) || 12;
  const arrangement = quantity === 1 ? `${ways}-way DC combiner box` : `${quantity} × ${ways}-way DC combiner boxes`;
  let remaining = stringCount;
  const largestFirstWays: number[] = [];
  while (remaining > 0) {
    const stringsInBox = Math.min(12, remaining);
    const boxWays = COMBINER_BOX_WAYS.find((option) => option >= stringsInBox) || 12;
    largestFirstWays.push(boxWays);
    remaining -= stringsInBox;
  }
  const alternativeArrangement = largestFirstWays.length === 1
    ? arrangement
    : `${largestFirstWays.map((boxWays) => `${boxWays}-way`).join(' + ')} DC combiner boxes`;
  return { type: `${ways}-way DC combiner box`, quantity, ways, arrangement, alternativeArrangement };
}

const defaultDraft: SolarSurveyDraft = {
  coordinates: '', peakLoad: '', structureArea: '', roofingSpec: '',
  inverterName: '', inverterSpecs: '', inverterQty: 0,
  panelName: '', panelSpecs: '', panelQty: 0,
  batteryName: '', batterySpecs: '', batteryQty: 0,
  combinerBoxType: '', combinerBoxSpecs: '', combinerBoxQty: 0, pvStringCount: 0,
  houseWireSize: '', houseWireLength: '', solarCableSize: '', solarCableLength: '',
  batteryCableSize: '', batteryCableLength: '', solarCableRedSize: '', solarCableRedLength: '',
  solarCableBlackSize: '', solarCableBlackLength: '', batteryCableRedSize: '', batteryCableRedLength: '',
  batteryCableBlackSize: '', batteryCableBlackLength: '', houseWireRedSize: '', houseWireRedLength: '',
  houseWireBlackSize: '', houseWireBlackLength: '', houseWireEarthSize: '', houseWireEarthLength: '',
  trunkingName: '', trunkingSpecs: '',
  conduitName: '', conduitSpecs: '', additionalMaterials: '', photos: [],
};

function bomItem(items: SolarBomItem[], pattern: RegExp) {
  return items.find((item) => pattern.test(`${item.category || ''} ${item.item || ''}`));
}

function quantity(value: string | number | undefined, fallback: number) {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function getInitialSolarSurveyDraft(task: SolarSurveyTaskData | undefined): SolarSurveyDraft {
  const data = task?.surveyData || {};
  const draft = (data.solarDraft || {}) as Partial<SolarSurveyDraft>;
  const bom = Array.isArray(data.materialsBOM) ? data.materialsBOM as SolarBomItem[] : [];
  const inverter = bomItem(bom, /inverter/i);
  const panels = bomItem(bom, /solar array|panel/i);
  const battery = bomItem(bom, /battery/i);
  const combinerBox = bomItem(bom, /combiner/i);
  const houseWire = bom.find((item) => /house wire/i.test(item.item || '') && !/conductor/i.test(item.item || ''));
  const redWire = bomItem(bom, /red conductor/i);
  const blackWire = bomItem(bom, /black conductor/i);
  const earthWire = bomItem(bom, /earth conductor/i);
  const solarCable = bom.find((item) => /solar cable/i.test(`${item.category || ''} ${item.item || ''}`) && !/red|black conductor/i.test(item.item || ''));
  const batteryCable = bom.find((item) => /battery cable/i.test(`${item.category || ''} ${item.item || ''}`) && !/red|black conductor/i.test(item.item || ''));
  const solarRedCable = bom.find((item) => /solar cable/i.test(item.category || '') && /^red conductor$/i.test(item.item || ''));
  const solarBlackCable = bom.find((item) => /solar cable/i.test(item.category || '') && /^black conductor$/i.test(item.item || ''));
  const batteryRedCable = bom.find((item) => /battery cable/i.test(item.category || '') && /^red conductor$/i.test(item.item || ''));
  const batteryBlackCable = bom.find((item) => /battery cable/i.test(item.category || '') && /^black conductor$/i.test(item.item || ''));
  const trunking = bomItem(bom, /terminal|trunking/i);
  const conduit = bomItem(bom, /conduit/i);
  const report = (data.solarReport || task?.solarReport || {}) as { photos?: SolarReportPhoto[] };
  const legacyPhotos = Array.isArray(report.photos) ? report.photos : [];

  return {
    ...defaultDraft,
    coordinates: task?.location || data.location || '',
    peakLoad: String(data.peakLoad || ''),
    structureArea: String(data.structureArea || ''),
    roofingSpec: String(data.roofingSpec || ''),
    inverterName: inverter?.item || '',
    inverterSpecs: inverter?.specs || '',
    inverterQty: quantity(inverter?.qty, defaultDraft.inverterQty),
    panelName: panels?.item || '',
    panelSpecs: panels?.specs || '',
    panelQty: quantity(panels?.qty, defaultDraft.panelQty),
    batteryName: battery?.item || '',
    batterySpecs: battery?.specs || '',
    batteryQty: quantity(battery?.qty, defaultDraft.batteryQty),
    combinerBoxType: combinerBox?.item || '',
    combinerBoxSpecs: combinerBox?.specs || '',
    combinerBoxQty: quantity(combinerBox?.qty, defaultDraft.combinerBoxQty),
    pvStringCount: Number(draft.pvStringCount ?? defaultDraft.pvStringCount),
    houseWireSize: houseWire?.item?.match(/\(([^)]+)\)/)?.[1] || '',
    houseWireLength: String(houseWire?.qty || '').replace(/m$/i, '').trim(),
    houseWireRedSize: redWire?.specs || '',
    houseWireRedLength: String(redWire?.qty || '').replace(/m$/i, '').trim(),
    houseWireBlackSize: blackWire?.specs || '',
    houseWireBlackLength: String(blackWire?.qty || '').replace(/m$/i, '').trim(),
    houseWireEarthSize: earthWire?.specs || '',
    houseWireEarthLength: String(earthWire?.qty || '').replace(/m$/i, '').trim(),
    solarCableSize: solarCable?.specs || solarCable?.item?.match(/\(([^)]+)\)/)?.[1] || '',
    solarCableLength: String(solarCable?.qty || '').replace(/m$/i, '').trim(),
    solarCableRedSize: solarRedCable?.specs || '',
    solarCableRedLength: String(solarRedCable?.qty || '').replace(/m$/i, '').trim(),
    solarCableBlackSize: solarBlackCable?.specs || '',
    solarCableBlackLength: String(solarBlackCable?.qty || '').replace(/m$/i, '').trim(),
    batteryCableSize: batteryCable?.specs || batteryCable?.item?.match(/\(([^)]+)\)/)?.[1] || '',
    batteryCableLength: String(batteryCable?.qty || '').replace(/m$/i, '').trim(),
    batteryCableRedSize: batteryRedCable?.specs || '',
    batteryCableRedLength: String(batteryRedCable?.qty || '').replace(/m$/i, '').trim(),
    batteryCableBlackSize: batteryBlackCable?.specs || '',
    batteryCableBlackLength: String(batteryBlackCable?.qty || '').replace(/m$/i, '').trim(),
    trunkingName: trunking?.item || '',
    trunkingSpecs: trunking?.specs || '',
    conduitName: conduit?.item || '',
    conduitSpecs: conduit?.specs || '',
    additionalMaterials: String(draft.additionalMaterials ?? data.solarReport?.additionalMaterials ?? ''),
    ...draft,
    photos: draft.photos || legacyPhotos,
  };
}

export function buildSolarBom(draft: SolarSurveyDraft): SolarBomItem[] {
  const items: SolarBomItem[] = [];
  const addEquipment = (category: string, item: string, qty: number, specs: string, unit: string) => {
    if (!item.trim() || qty <= 0) return;
    items.push({ category, item: item.trim(), qty: `${qty} ${qty === 1 ? unit : `${unit}s`}`, specs: specs.trim() });
  };
  const addCable = (category: string, label: string, size: string, length: string) => {
    if (!size.trim() && !length.trim()) return;
    items.push({ category, item: label, qty: length.trim() ? `${length.trim()} m` : '', specs: size.trim() });
  };
  addEquipment('Inverter', draft.inverterName, draft.inverterQty, draft.inverterSpecs, 'unit');
  addEquipment('Solar Array', draft.panelName, draft.panelQty, draft.panelSpecs, 'unit');
  addEquipment('Battery Storage', draft.batteryName, draft.batteryQty, draft.batterySpecs, 'unit');
  const combiner = draft.combinerBoxType === 'Not required' ? null : getCombinerBoxRecommendation(draft.pvStringCount);
  if (combiner) {
    const specs = [
      `PV strings: ${draft.pvStringCount}`,
      `Arrangement: ${combiner.arrangement}`,
      combiner.alternativeArrangement !== combiner.arrangement ? `Alternative: ${combiner.alternativeArrangement}` : '',
      draft.combinerBoxSpecs.trim(),
    ].filter(Boolean).join(' · ');
    addEquipment('Combiner Box', combiner.type, combiner.quantity, specs, 'unit');
  }
  const hasColorCodedHouseWires = Boolean(draft.houseWireRedSize || draft.houseWireRedLength || draft.houseWireBlackSize || draft.houseWireBlackLength || draft.houseWireEarthSize || draft.houseWireEarthLength);
  if (!hasColorCodedHouseWires) addCable('Cabling — House Wire', 'House wire (AC)', draft.houseWireSize, draft.houseWireLength);
  addCable('Cabling — House Wire (AC)', 'Red conductor', draft.houseWireRedSize, draft.houseWireRedLength);
  addCable('Cabling — House Wire (AC)', 'Black conductor', draft.houseWireBlackSize, draft.houseWireBlackLength);
  addCable('Cabling — House Wire (AC)', 'Earth conductor', draft.houseWireEarthSize, draft.houseWireEarthLength);
  const hasColorCodedSolarCables = Boolean(draft.solarCableRedSize || draft.solarCableRedLength || draft.solarCableBlackSize || draft.solarCableBlackLength);
  if (!hasColorCodedSolarCables) addCable('Cabling — Solar Cable', 'Solar cable (DC)', draft.solarCableSize, draft.solarCableLength);
  addCable('Cabling — Solar Cable (DC)', 'Red conductor', draft.solarCableRedSize, draft.solarCableRedLength);
  addCable('Cabling — Solar Cable (DC)', 'Black conductor', draft.solarCableBlackSize, draft.solarCableBlackLength);
  const hasColorCodedBatteryCables = Boolean(draft.batteryCableRedSize || draft.batteryCableRedLength || draft.batteryCableBlackSize || draft.batteryCableBlackLength);
  if (!hasColorCodedBatteryCables) addCable('Cabling — Battery Cable', 'Battery cable', draft.batteryCableSize, draft.batteryCableLength);
  addCable('Cabling — Battery Cable', 'Red conductor', draft.batteryCableRedSize, draft.batteryCableRedLength);
  addCable('Cabling — Battery Cable', 'Black conductor', draft.batteryCableBlackSize, draft.batteryCableBlackLength);
  if (draft.trunkingName.trim()) items.push({ category: 'Terminals & Trunking', item: draft.trunkingName.trim(), qty: '', specs: draft.trunkingSpecs.trim() });
  if (draft.conduitName.trim()) items.push({ category: 'Conduit Run', item: draft.conduitName.trim(), qty: '', specs: draft.conduitSpecs.trim() });
  return items;
}
