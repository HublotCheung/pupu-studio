/* Hublot_Cheung */
import { z } from 'zod';

export const LICENSE_IDS = [
  'CC0-1.0',
  'Owned',
  'CC-BY-4.0',
  'CC-BY-SA-4.0',
  'CC-BY-NC-4.0',
  'CC-BY-ND-4.0',
  'Royalty-Free-EULA',
  'User-Provided',
] as const;

export const LicenseIdSchema = z.enum(LICENSE_IDS);
export type LicenseId = z.infer<typeof LicenseIdSchema>;

/** Licenses that are allowed in built-in or catalog packs. */
export const SHIPPED_LICENSES: LicenseId[] = ['CC0-1.0', 'Owned', 'CC-BY-4.0'];

export const PackItemTypeSchema = z.enum([
  'loop',
  'one-shot',
  'drum-kit',
  'instrument',
  'midi',
  'preset',
  'fx-chain',
  'ir',
  'sfx',
  'template',
]);
export type PackItemType = z.infer<typeof PackItemTypeSchema>;

export const AUDIO_ITEM_TYPES: PackItemType[] = ['loop', 'one-shot', 'sfx', 'ir'];
export const JSON_ITEM_TYPES: PackItemType[] = [
  'drum-kit',
  'instrument',
  'midi',
  'preset',
  'fx-chain',
  'template',
];

export const PackItemSchema = z.object({
  id: z.string().min(1),
  type: PackItemTypeSchema,
  name: z.string().min(1),
  path: z.string().min(1),
  category: z.string().optional(),
  tags: z.array(z.string()),
  format: z.string().optional(),
  sampleRate: z.number().int().positive().optional(),
  channels: z.number().int().positive().optional(),
  durationSec: z.number().nonnegative().optional(),
  peakDb: z.number().optional(),
  loudnessLufs: z.number().optional(),
  bpm: z.number().positive().optional(),
  key: z.string().optional(),
  bars: z.number().positive().optional(),
  loopable: z.boolean().optional(),
  device: z.string().optional(),
  checksum: z.string().min(1),
  license: LicenseIdSchema,
  author: z.string().min(1),
  sourceUrl: z.string().min(1),
});
export type PackItem = z.infer<typeof PackItemSchema>;

export const PackManifestSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  name: z.string().min(1),
  version: z.string().min(1),
  description: z.string().default(''),
  author: z.string().min(1),
  license: LicenseIdSchema,
  sourceUrl: z.string().min(1),
  attribution: z.string().optional(),
  tags: z.array(z.string()),
  builtIn: z.boolean().default(false),
  cover: z.string().optional(),
  preview: z.string().optional(),
  minAppVersion: z.string().optional(),
  sizeBytes: z.number().nonnegative().optional(),
  items: z.array(PackItemSchema).min(1),
});
export type PackManifest = z.infer<typeof PackManifestSchema>;

export const CatalogPackSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  version: z.string().min(1),
  description: z.string(),
  builtIn: z.boolean(),
  license: LicenseIdSchema,
  tags: z.array(z.string()),
  assetCount: z.number().int().nonnegative(),
  sizeBytes: z.number().nonnegative(),
  manifestUrl: z.string().min(1),
});
export type CatalogPack = z.infer<typeof CatalogPackSchema>;

export const CatalogSchema = z.object({
  schemaVersion: z.literal(1),
  updatedAt: z.string(),
  packs: z.array(CatalogPackSchema),
});
export type Catalog = z.infer<typeof CatalogSchema>;

export function parsePackManifest(input: unknown): PackManifest {
  return PackManifestSchema.parse(input);
}

export function parseCatalog(input: unknown): Catalog {
  return CatalogSchema.parse(input);
}

/** Split a namespaced asset id "packId:itemId" into parts. */
export function splitAssetId(assetId: string): { packId: string; itemId: string } | null {
  const idx = assetId.indexOf(':');
  if (idx <= 0 || idx === assetId.length - 1) return null;
  return { packId: assetId.slice(0, idx), itemId: assetId.slice(idx + 1) };
}

export function assetUrl(packId: string, path: string): string {
  const cleanPath = path.replace(/^\/+/, '');
  return `packs/${packId}/${cleanPath}`;
}

export interface FxChainDef {
  id: string;
  name: string;
  category: string;
  tags: string[];
  chain: { device: string; params: Record<string, number | string | boolean> }[];
}

export interface DrumKitDef {
  id: string;
  name: string;
  pads: Record<string, string>; // pad name -> full asset id
}

export interface InstrumentZoneDef {
  sampleAssetId: string;
  rootNote: number;
  lowNote: number;
  highNote: number;
  velocityLow: number;
  velocityHigh: number;
}

export interface InstrumentDef {
  id: string;
  name: string;
  rootNote: number;
  sampleAssetId: string;
  zones?: InstrumentZoneDef[];
  params?: Record<string, number | string | boolean>;
}

export interface MidiPatternDef {
  id: string;
  name: string;
  bars: number;
  bpm?: number;
  key?: string;
  notes: {
    pitch: number | string;
    startBeat: number;
    durationBeats: number;
    velocity: number;
  }[];
}

export interface TemplateDef {
  id: string;
  name: string;
  style: 'lofi' | 'house' | 'trap' | 'synthwave' | 'cinematic' | 'world';
  bars: number;
  seed: number;
  bpm?: number;
  key?: string;
}
