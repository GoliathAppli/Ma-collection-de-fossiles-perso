import { Fossil, TechnicalSheetRow } from '../types';

export const UNKNOWN_PROVENANCE_LABEL = 'Provenance inconnue';
export const UNKNOWN_DISCOVERY_DATE_LABEL = 'Date de découverte inconnue';

/**
 * Checks whether a provenance string represents an empty or unknown value.
 */
export function isUnknownProvenance(value?: string | null): boolean {
  if (!value) return true;
  const v = value.trim().toLowerCase();
  return (
    v === '' ||
    v === 'inconnu' ||
    v === 'inconnue' ||
    v === 'provenance inconnue' ||
    v === 'non renseigné' ||
    v === 'non renseignée' ||
    v === '—' ||
    v === '-'
  );
}

/**
 * Checks whether a discovery date string represents an empty or unknown value.
 */
export function isUnknownDiscoveryDate(value?: string | null): boolean {
  if (!value) return true;
  const v = value.trim().toLowerCase();
  return (
    v === '' ||
    v === 'inconnu' ||
    v === 'inconnue' ||
    v === 'date inconnue' ||
    v === 'date inconnu' ||
    v === 'date de découverte inconnue' ||
    v === 'date de decouverte inconnue' ||
    v === 'non renseigné' ||
    v === 'non renseignée' ||
    v === '—' ||
    v === '-'
  );
}

/**
 * Builds the canonical geographic provenance string from a fossil's geographic fields.
 * Returns '' if no valid geographic location is known.
 */
export function getGeographicProvenance(fossil?: Partial<Fossil> | null): string {
  if (!fossil) return '';
  const parts = [
    fossil.provenanceFormation,
    fossil.provenanceVille,
    fossil.provenancePays,
  ]
    .map((p) => (p || '').trim())
    .filter((p) => p && !isUnknownProvenance(p));

  if (parts.length > 0) {
    return parts.join(' • ');
  }

  const provName = (fossil.provenanceName || '').trim();
  if (!isUnknownProvenance(provName)) {
    return provName;
  }

  return '';
}

/**
 * Strips any legacy newline + discovery date from a provenanceDate field.
 * Returns '' if the value is empty or represents an unknown provenance.
 */
export function cleanLegacyProvenanceValue(value?: string | null): string {
  if (!value) return '';
  const lines = value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return '';
  const firstLine = lines[0];
  return isUnknownProvenance(firstLine) ? '' : firstLine;
}

/**
 * Extracts a discovery date from a legacy multi-line provenanceDate field
 * (e.g. "Rompon / France\n2025" -> "2025").
 */
export function extractDiscoveryDateFromLegacy(value?: string | null): string {
  if (!value || !/\r?\n/.test(value)) return '';
  const lines = value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (let i = 1; i < lines.length; i++) {
    if (!isUnknownDiscoveryDate(lines[i])) {
      return lines[i];
    }
  }
  return '';
}

/**
 * Checks whether a provenance string was explicitly marked as "Provenance inconnue"
 * (e.g. via the "Provenance inconnue" checkbox).
 */
export function isExplicitlyUnknownProvenance(value?: string | null): boolean {
  if (!value) return false;
  return value.trim().toLowerCase() === UNKNOWN_PROVENANCE_LABEL.toLowerCase();
}

/**
 * Returns the raw editable provenance location (without converting empty to "Provenance inconnue").
 * Preserves explicit "Provenance inconnue" if set via checkbox; otherwise defaults to geographic provenance.
 */
export function getRawProvenanceLocation(
  fossil?: Partial<Fossil> | null,
  sheet?: Partial<TechnicalSheetRow> | null,
  preferSheet = false
): string {
  const geo = getGeographicProvenance(fossil);
  const sheetExplicitUnknown = isExplicitlyUnknownProvenance(sheet?.provenanceDate);
  const fossilExplicitUnknown = isExplicitlyUnknownProvenance(fossil?.provenanceDate);

  const sheetVal = cleanLegacyProvenanceValue(sheet?.provenanceDate);
  const fossilVal = cleanLegacyProvenanceValue(fossil?.provenanceDate);

  // If the stored value is a legacy multiline string, prefer the clean geographic provenance
  const sheetIsLegacy = Boolean(sheet?.provenanceDate && /\r?\n/.test(sheet.provenanceDate));
  const fossilIsLegacy = Boolean(fossil?.provenanceDate && /\r?\n/.test(fossil.provenanceDate));

  if (preferSheet) {
    if (sheetExplicitUnknown) return UNKNOWN_PROVENANCE_LABEL;
    if (sheetVal && !sheetIsLegacy) return sheetVal;
    if (fossilExplicitUnknown) return UNKNOWN_PROVENANCE_LABEL;
    if (geo) return geo;
    if (fossilVal && !fossilIsLegacy) return fossilVal;
    return sheetVal || fossilVal || '';
  }

  if (fossilExplicitUnknown) return UNKNOWN_PROVENANCE_LABEL;
  if (fossilVal && !fossilIsLegacy) return fossilVal;
  if (sheetExplicitUnknown) return UNKNOWN_PROVENANCE_LABEL;
  if (geo) return geo;
  if (sheetVal && !sheetIsLegacy) return sheetVal;
  return fossilVal || sheetVal || '';
}

/**
 * Returns the provenance location for display.
 * Defaults to the fossil's geographic provenance, or "Provenance inconnue" if unknown.
 */
export function getEffectiveProvenance(
  fossil?: Partial<Fossil> | null,
  sheet?: Partial<TechnicalSheetRow> | null,
  preferSheet = false
): string {
  const raw = getRawProvenanceLocation(fossil, sheet, preferSheet);
  return raw || UNKNOWN_PROVENANCE_LABEL;
}

/**
 * Returns the raw editable discovery date ('' if empty or unknown).
 */
export function getRawDiscoveryDate(
  fossil?: Partial<Fossil> | null,
  sheet?: Partial<TechnicalSheetRow> | null,
  preferSheet = false
): string {
  const sheetDate = (sheet?.dateDecouverte || '').trim();
  const fossilDate = (fossil?.dateDecouverte || '').trim();

  if (preferSheet) {
    if (sheetDate && !isUnknownDiscoveryDate(sheetDate)) return sheetDate;
    if (fossilDate && !isUnknownDiscoveryDate(fossilDate)) return fossilDate;
  } else {
    if (fossilDate && !isUnknownDiscoveryDate(fossilDate)) return fossilDate;
    if (sheetDate && !isUnknownDiscoveryDate(sheetDate)) return sheetDate;
  }

  const legacyFromSheet = extractDiscoveryDateFromLegacy(sheet?.provenanceDate);
  if (legacyFromSheet) return legacyFromSheet;

  const legacyFromFossil = extractDiscoveryDateFromLegacy(fossil?.provenanceDate);
  if (legacyFromFossil) return legacyFromFossil;

  return '';
}

/**
 * Returns the discovery date for display.
 * If empty or unknown, returns "Date de découverte inconnue".
 */
export function getEffectiveDiscoveryDate(
  fossil?: Partial<Fossil> | null,
  sheet?: Partial<TechnicalSheetRow> | null,
  preferSheet = false
): string {
  const raw = getRawDiscoveryDate(fossil, sheet, preferSheet);
  return raw || UNKNOWN_DISCOVERY_DATE_LABEL;
}
