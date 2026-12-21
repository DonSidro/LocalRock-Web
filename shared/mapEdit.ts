import { newFeatureBit } from './codes.js';
import type { MapPoint, MapZone, ParsedMap } from './map.js';

/*
 * Rules for when map edits may be saved, ported from LocalRock's MapEditCommands.kt. Shared so the
 * editor in the browser and the server refuse exactly the same things.
 */

/**
 * The map index map edits need. A robot with exactly one map edits that map (the first captured case).
 * A robot with several edits the one it has loaded, as long as that is one of its saved maps: the
 * editor draws the loaded map, and the robot applies room and zone edits to it. `loadedFlag` is
 * map_status >> 2, undefined while unknown; a new map that is not saved yet names no saved map.
 * Confirmed on a Qrevo S Pro (a326, firmware 02.49.24) holding two maps.
 */
export function saveMapIndex(floorMaps: { mapFlag: number }[], loadedFlag?: number): number | null {
  if (floorMaps.length === 1) return floorMaps[0]!.mapFlag;
  return loadedFlag !== undefined && floorMaps.some((m) => m.mapFlag === loadedFlag) ? loadedFlag : null;
}

/**
 * Map edits name the map they change by its mapFlag (save_map's [100, n], and "map_index": n on carpets,
 * thresholds and removed areas). That map need not be map 0: a robot that once had a second floor can
 * keep its only map as map 1.
 */
export function mapIndexBlocker(mapIndex: number | null): string | null {
  return mapIndex === null ? "Couldn't tell which saved map is loaded. Load a saved map, then edit it." : null;
}

/**
 * Why edits made on one map can't be saved now that the robot has another loaded, or null. The editor
 * keeps the map its unsaved shapes were drawn on, so a map loaded mid-edit never receives them.
 */
export function mapSwitchedBlocker(editedMapIndex: number | null, loadedMapIndex: number | null): string | null {
  return editedMapIndex !== null && loadedMapIndex !== null && editedMapIndex !== loadedMapIndex
    ? 'The robot loaded another map while you were editing. Nothing was saved. Discard these changes, then edit the map it has loaded.'
    : null;
}

/** How long map editing waits after the robot loads another map: some robots keep sending the previous map for up to a minute. */
export const MAP_SWITCH_WAIT_MS = 90_000;
export const MAP_SWITCH_MESSAGE = 'The robot just loaded another map. Map editing is available again in about a minute.';

export type UnsupportedKind = 'CARPET' | 'THRESHOLD' | 'ERASER';

/** The most removed areas app_set_beautify_blocks is sent with, until the robot shows it keeps fewer. */
export const MAX_ERASER_ZONES = 10;

/**
 * How many removed areas the robot kept, when it kept fewer than were sent, or null. A Qrevo S Pro
 * (a326, firmware 02.49.24) answers ok to three areas and stores the first two; that count is its limit.
 */
export function keptEraserLimit(sent: MapZone[], onMap: MapZone[], same: (a: MapZone[], b: MapZone[]) => boolean): number | null {
  const n = onMap.length;
  return n > 0 && n < sent.length && same(sent.slice(0, n), onMap) ? n : null;
}

export function eraserLimitMessage(limit: number): string {
  return `This robot keeps at most ${limit} removed area${limit === 1 ? '' : 's'}. Delete the extra ones, or make one area cover more.`;
}

/** How near the dock a removed area may come, in mm. LocalRock's Remove tool uses the same distance; the official app's own number is not known. */
export const ERASER_DOCK_CLEARANCE_MM = 300;

/** True when a removed area covers the dock or comes within the clearance of it. An unknown dock blocks nothing. */
export function eraserTooCloseToDock(zones: MapZone[], dock: MapPoint | null): boolean {
  if (!dock) return false;
  return zones.some((z) => {
    if (z.kind !== 'ERASER') return false;
    const xs = [z.x0, z.x1, z.x2, z.x3];
    const ys = [z.y0, z.y1, z.y2, z.y3];
    return dock.x >= Math.min(...xs) - ERASER_DOCK_CLEARANCE_MM && dock.x <= Math.max(...xs) + ERASER_DOCK_CLEARANCE_MM
      && dock.y >= Math.min(...ys) - ERASER_DOCK_CLEARANCE_MM && dock.y <= Math.max(...ys) + ERASER_DOCK_CLEARANCE_MM;
  });
}

export const ERASER_DOCK_MESSAGE = 'A removed area is too close to the dock. Move it at least 30 cm away.';

/** The removed areas that are not on the robot's map yet: only those are held to the dock rule, so a map that already has one near the dock stays editable. */
export function newEraserZones(zones: MapZone[], onMap: MapZone[]): MapZone[] {
  const key = (z: MapZone) => [z.x0, z.y0, z.x1, z.y1, z.x2, z.y2, z.x3, z.y3].join(',');
  const have = new Set(onMap.map(key));
  return zones.filter((z) => z.kind === 'ERASER' && !have.has(key(z)));
}

/** new_feature_info bit for drawing carpet areas (python-roborock is_map_carpet_add_support). */
const MAP_CARPET_ADD_BIT = 30;
/** new_feature_info_str bit for the map eraser (python-roborock NewFeatureStrBit). */
const MAP_ERASER_BIT = 71;
/** Masks over the last 8 characters of new_feature_info_str for thresholds (is_support_custom_door_sill / smart_door_sill). */
const CUSTOM_DOOR_SILL_MASK = 32;
const SMART_DOOR_SILL_MASK = 1024;

/**
 * Kinds the robot's own flags say it can't store, so the editor can grey their tools out before
 * anything is drawn. An S7 on 02.16.12 reports neither carpet areas nor thresholds, and answers both
 * commands with unknown_method. An unknown flag blocks nothing, and neither does a kind the map already
 * holds: the robot plainly stores those.
 */
/** True when the hex flags are long enough to hold bit 71 and that bit is off. A missing or short flag blocks nothing. */
function eraserBitOff(newFeatureInfoStr: string | null): boolean {
  if (!newFeatureInfoStr || !/^[0-9a-fA-F]+$/.test(newFeatureInfoStr)) return false;
  if (newFeatureInfoStr.length < 1 + Math.floor(MAP_ERASER_BIT / 4)) return false;
  return !newFeatureBit(newFeatureInfoStr, MAP_ERASER_BIT);
}

export function advertisedUnsupportedMapEdits(
  newFeatureInfo: string | null, newFeatureInfoStr: string | null, mapHasCarpets: boolean, mapHasThresholds: boolean, mapHasErasers: boolean,
): UnsupportedKind[] {
  const out: UnsupportedKind[] = [];
  if (newFeatureInfo !== null && /^\d+$/.test(newFeatureInfo) && ((BigInt(newFeatureInfo) >> BigInt(MAP_CARPET_ADD_BIT)) & 1n) === 0n && !mapHasCarpets) out.push('CARPET');
  const low = newFeatureInfoStr && newFeatureInfoStr.length >= 8 ? parseInt(newFeatureInfoStr.slice(-8), 16) : NaN;
  if (!Number.isNaN(low) && (low & (CUSTOM_DOOR_SILL_MASK | SMART_DOOR_SILL_MASK)) === 0 && !mapHasThresholds) out.push('THRESHOLD');
  if (eraserBitOff(newFeatureInfoStr) && !mapHasErasers) out.push('ERASER');
  return out;
}

function unsupportedKindsText(kinds: UnsupportedKind[]): string {
  return [kinds.includes('CARPET') ? 'carpet areas' : null, kinds.includes('THRESHOLD') ? 'thresholds' : null, kinds.includes('ERASER') ? 'removed areas' : null].filter(Boolean).join(' or ');
}

/** What to tell the user after a save in which the robot refused `refused`. */
export function unsupportedMapEditMessage(refused: UnsupportedKind[], savedOther: boolean): string {
  return `This robot doesn't support ${unsupportedKindsText(refused)}, so they were not saved.${savedOther ? ' Your other changes were saved.' : ''}`;
}

/** Note for the editor when the robot doesn't support some kinds, or null. */
export function unsupportedMapEditNote(unsupported: UnsupportedKind[]): string | null {
  const text = unsupportedKindsText(unsupported);
  return text ? `This robot doesn't support ${text}.` : null;
}

const MOP_ONLY_AREAS_BLOCK = 23;

/**
 * Why the map's restrictions can't be saved safely, or null. save_map replaces the robot's whole
 * set, so anything on the map this app can't write back must block it.
 */
export function restrictionSaveBlocker(map: ParsedMap, mapIndex: number | null): string | null {
  const indexProblem = mapIndexBlocker(mapIndex);
  if (indexProblem) return indexProblem;
  if (map.noMopZones.length > 0) {
    return "This map has no-mop zones. LocalRock can't write them back yet, so saving here could delete them.";
  }
  if (map.unmodeledRestrictionBlocks.includes(MOP_ONLY_AREAS_BLOCK)) {
    return "This map has mop-only areas. LocalRock can't write them back yet, so saving here could delete them.";
  }
  return null;
}

/** Why the map can't be edited right now, or null. */
export function editBlockedReason(map: ParsedMap | null, busy: boolean, mapSwitching = false): string | null {
  if (busy) return 'The robot is busy. Dock it or let it finish before editing the map.';
  if (!map) return 'The map has not loaded yet';
  // The map on screen can still be the previous floor's, so an edit could land on the wrong map.
  if (mapSwitching) return MAP_SWITCH_MESSAGE;
  if (map.format !== 'LEGACY') return "Map editing is not supported for this robot's map format yet";
  return null;
}
