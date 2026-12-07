export interface SolarBomItem {
  category?: string;
  item?: string;
  qty?: string | number;
  specs?: string;
}

export interface SolarReportPhoto {
  id: string;
  name: string;
  category?: string;
  caption: string;
  dataUrl?: string;
  storagePath?: string;
}

export interface SolarReportContent {
  scopeOfWork: string;
  notes: string;
  additionalMaterials?: string;
  photos: SolarReportPhoto[];
  status?: 'Draft' | 'Submitted' | 'Needs changes' | 'Approved';
  reviewNote?: string;
  editVersion?: number;
  updatedBy?: string;
  updatedAt?: string;
}

export function getSurveyReviewStatus(taskStatus?: string, reportStatus?: SolarReportContent['status']): NonNullable<SolarReportContent['status']> {
  if (reportStatus === 'Needs changes' || reportStatus === 'Draft') return reportStatus;
  if (reportStatus === 'Approved' || ['APPROVED', 'Ready for Sales'].includes(taskStatus || '')) return 'Approved';
  if (reportStatus === 'Submitted' || ['PENDING_REVIEW', 'Pending Review'].includes(taskStatus || '')) return 'Submitted';
  return 'Draft';
}

const scopeByCategory: Array<[RegExp, (item: SolarBomItem) => string]> = [
  [/combiner/i, (item) => `Supply, mount, label, and connect ${item.qty || "the specified quantity of"} ${item.item || "combiner box"}${item.specs ? ` (${item.specs})` : ""}, with its configuration and protection confirmed by the responsible engineer.`],
  [/inverter/i, (item) => `Supply, mount, configure, and connect ${item.qty || "the specified quantity of"} ${item.item || "solar inverter"}${item.specs ? ` (${item.specs})` : ""}.`],
  [/solar array|panel/i, (item) => `Install and align ${item.qty || "the specified quantity of"} ${item.item || "solar panels"}${item.specs ? ` (${item.specs})` : ""} on the surveyed mounting area.`],
  [/battery storage|battery bank/i, (item) => `Install and connect ${item.qty || "the specified quantity of"} ${item.item || "battery storage"}${item.specs ? ` (${item.specs})` : ""}.`],
  [/cabling|cable|wire/i, (item) => {
    const category = item.category || '';
    const cableRun = /solar cable/i.test(category)
      ? 'solar PV DC cable'
      : /battery cable/i.test(category)
        ? 'battery interconnect cable'
        : /house wire/i.test(category)
          ? 'AC house wire'
          : 'cable run';
    return `Route and terminate ${item.qty || "the specified quantity of"} ${item.item || "conductor"} for the ${cableRun}${item.specs ? ` (${item.specs})` : ""} between the relevant system equipment.`;
  }],
  [/terminal|trunking/i, (item) => `Provide and install ${item.qty || "the specified quantity of"} ${item.item || "terminals and trunking"}${item.specs ? ` (${item.specs})` : ""} for cable management and termination.`],
  [/conduit/i, (item) => `Install ${item.qty || "the specified quantity of"} ${item.item || "conduit"}${item.specs ? ` (${item.specs})` : ""} along the required cable routes.`],
];

export function buildSolarScopeFromBom(bom: SolarBomItem[] = []): string {
  const generated = bom.flatMap((item) => {
    const matcher = scopeByCategory.find(([pattern]) => pattern.test(`${item.category || ""} ${item.item || ""}`));
    return matcher ? [matcher[1](item)] : [];
  });

  return [...new Set(generated)].join("\n");
}

export function getSolarReportContent(
  report: Partial<SolarReportContent> | undefined,
  bom: SolarBomItem[] = [],
): SolarReportContent {
  return {
    scopeOfWork: report?.scopeOfWork || buildSolarScopeFromBom(bom),
    notes: report?.notes || "",
    additionalMaterials: report?.additionalMaterials || "",
    photos: report?.photos || [],
    status: report?.status || 'Draft',
    reviewNote: report?.reviewNote || '',
    editVersion: report?.editVersion || 0,
    updatedBy: report?.updatedBy,
    updatedAt: report?.updatedAt,
  };
}
