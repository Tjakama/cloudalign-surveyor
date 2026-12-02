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
  dataUrl: string;
}

export interface SolarReportContent {
  scopeOfWork: string;
  notes: string;
  photos: SolarReportPhoto[];
  updatedBy?: string;
  updatedAt?: string;
}

const scopeByCategory: Array<[RegExp, (item: SolarBomItem) => string]> = [
  [/inverter/i, (item) => `Supply, mount, configure, and connect ${item.qty || "the specified quantity of"} ${item.item || "solar inverter"}${item.specs ? ` (${item.specs})` : ""}.`],
  [/solar array|panel/i, (item) => `Install and align ${item.qty || "the specified quantity of"} ${item.item || "solar panels"}${item.specs ? ` (${item.specs})` : ""} on the surveyed mounting area.`],
  [/battery/i, (item) => `Install and connect ${item.qty || "the specified quantity of"} ${item.item || "battery storage"}${item.specs ? ` (${item.specs})` : ""}.`],
  [/cabling|cable|wire/i, (item) => `Route and terminate ${item.qty || "the specified quantity of"} ${item.item || "cabling"}${item.specs ? ` (${item.specs})` : ""} between the relevant system equipment.`],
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
    photos: report?.photos || [],
    updatedBy: report?.updatedBy,
    updatedAt: report?.updatedAt,
  };
}
