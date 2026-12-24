/* Hublot_Cheung */
import { z } from 'zod';

export const NOTE_PITCH = z.union([z.number().int().min(0).max(127), z.string().min(1)]);

export const NoteSchema = z.object({
  id: z.string(),
  pitch: NOTE_PITCH,
  startBeat: z.number().min(0),
  durationBeats: z.number().positive(),
  velocity: z.number().min(0).max(1),
});
export type Note = z.infer<typeof NoteSchema>;

export const MidiClipSchema = z.object({
  id: z.string(),
  kind: z.literal('midi'),
  startBeat: z.number().min(0),
  lengthBeats: z.number().positive(),
  notes: z.array(NoteSchema),
});

export const AudioClipSchema = z.object({
  id: z.string(),
  kind: z.literal('audio'),
  startBeat: z.number().min(0),
  lengthBeats: z.number().positive(),
  assetId: z.string(),
  offsetBeat: z.number().min(0),
  gain: z.number().min(0).max(2),
  fadeInBeats: z.number().min(0),
  fadeOutBeats: z.number().min(0),
  pitchSemitones: z.number().min(-24).max(24),
  loop: z.boolean(),
});

export const ClipSchema = z.discriminatedUnion('kind', [MidiClipSchema, AudioClipSchema]);
export type MidiClip = z.infer<typeof MidiClipSchema>;
export type AudioClip = z.infer<typeof AudioClipSchema>;
export type Clip = z.infer<typeof ClipSchema>;

export const EffectSlotSchema = z.object({
  id: z.string(),
  device: z.string(),
  preset: z.string().optional(),
  params: z.record(z.union([z.number(), z.string(), z.boolean()])),
  bypass: z.boolean(),
});
export type EffectSlot = z.infer<typeof EffectSlotSchema>;

export const ParamValueSchema = z.union([z.number(), z.string(), z.boolean()]);
export type ParamValue = z.infer<typeof ParamValueSchema>;

export const TrackSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['instrument', 'audio', 'drum']),
  instrument: z.object({
    device: z.string(),
    preset: z.string(),
    params: z.record(ParamValueSchema).optional(),
  }),
  inserts: z.array(EffectSlotSchema),
  sends: z.array(z.object({ busId: z.string(), level: z.number().min(0).max(1) })),
  volume: z.number().min(0).max(1),
  pan: z.number().min(-1).max(1),
  mute: z.boolean(),
  solo: z.boolean(),
  clips: z.array(ClipSchema),
});
export type Track = z.infer<typeof TrackSchema>;

export const BusSchema = z.object({
  id: z.string(),
  name: z.string(),
  volume: z.number().min(0).max(1),
  pan: z.number().min(-1).max(1),
  inserts: z.array(EffectSlotSchema),
});
export type Bus = z.infer<typeof BusSchema>;

export const SectionNameSchema = z.enum(['intro', 'verse', 'chorus', 'bridge', 'outro']);
export const SectionSchema = z.object({
  id: z.string(),
  name: SectionNameSchema,
  startBeat: z.number().min(0),
  lengthBeats: z.number().positive(),
});
export type Section = z.infer<typeof SectionSchema>;

export const AutomationLaneSchema = z.object({
  id: z.string(),
  target: z.object({ trackId: z.string(), param: z.string() }),
  points: z.array(z.object({ beat: z.number().min(0), value: z.number() })),
});
export type AutomationLane = z.infer<typeof AutomationLaneSchema>;

export const ScaleSchema = z.enum(['major', 'minor', 'dorian', 'pentatonic']);
export type ScaleName = z.infer<typeof ScaleSchema>;

export const ProjectSchema = z.object({
  referenceLink:z.string().optional(),
  composition:z.object({motif:z.array(z.number()),degrees:z.array(z.number()),texture:z.string(),energy:z.array(z.number()),seed:z.number()}).optional(),
  visuals:z.array(z.object({id:z.string(),assetId:z.string().startsWith('visual:'),name:z.string(),kind:z.enum(['image','video']),startBeat:z.number().nonnegative(),lengthBeats:z.number().positive(),offsetSec:z.number().nonnegative()})).optional(),
  cues:z.array(z.object({id:z.string(),beat:z.number().nonnegative(),text:z.string().max(2000)})).optional(),
  id: z.string(),
  name: z.string(),
  bpm: z.number().min(40).max(240),
  timeSignature: z.tuple([z.number().int().min(1).max(16), z.number().int().min(1).max(16)]),
  key: z.string(),
  scale: ScaleSchema,
  lengthBeats: z.number().positive(),
  tracks: z.array(TrackSchema),
  buses: z.array(BusSchema),
  sections: z.array(SectionSchema),
  automation: z.array(AutomationLaneSchema),
  master: z.object({
    volume: z.number().min(0).max(1),
    inserts: z.array(EffectSlotSchema),
  }),
  usedPacks: z.array(z.string()),
  version: z.number().int(),
});
export type Project = z.infer<typeof ProjectSchema>;

export const PROJECT_VERSION = 1;

export function validateProject(input: unknown): Project {
  return ProjectSchema.parse(input);
}

export function safeParseProject(input: unknown) {
  return ProjectSchema.safeParse(input);
}
