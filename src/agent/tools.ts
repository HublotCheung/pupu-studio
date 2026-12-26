/* Hublot_Cheung */
import { z } from 'zod';
import { defaultParams } from '../core/devices';
import {
  buildArrangement,
  chordProgression,
  generateBassNotes,
  generateChordNotes,
  generateDrumNotes,
  generateMelodyNotes,
  styleConfigFor,
  type StyleId,
} from '../core/generators';
import { makeId } from '../core/id';
import { resolvePreset } from '../core/presets';
import {
  addClip,
  addEffect,
  addSection,
  addTrack,
  addUsedPacks,
  cloneProject,
  createAudioClip,
  createEffectSlot,
  createMidiClip,
  packIdOfAsset,
  replaceArrangement,
  setTrackPreset,
  trimClip,
  updateMaster,
  updateProjectMeta,
  updateTrack,
  writeNotes,
} from '../core/project';
import type { EffectSlot, Note, ParamValue, Project, Section, Track } from '../core/schema';
import { getAssetById, getDrumKit, getFxChain, getInstrumentDef, getMidiPattern, getPackPreset, getRegistry, getTemplateDef } from '../packs/registry';
import { filterAssets } from '../packs/search';
import type { AssetCandidate, ToolResult, ToolSpec } from './types';
import {editRegion,extendProject} from '../core/studioEdits';
import {composeScore} from '../core/composition';
import {sheetSchema,shapeSection,ops,parts} from './productionSheet';
import {sessionReport,matchingPart} from './sessionMusician';

export const TOOL_SPECS: ToolSpec[] = [
  {name:'shape_section_part',description:'Edit the actual MIDI events of exactly one instrument in one existing section. Use real track and section IDs, never global volume. softer/louder affect velocity, sparser/busier change rhythm, lift develops accents, rest removes the part only here.',parameters:{type:'object',properties:{trackId:{type:'string'},sectionId:{type:'string'},operation:{type:'string',enum:[...ops]},amount:{type:'number',minimum:.05,maximum:.85},seed:{type:'integer'}},required:['trackId','sectionId','operation']}},
  {name:'analyze_session_score',description:'Read the actual sounding MIDI events, arrangement, chords, rhythmic density and key of this project. Reports audio lanes separately; does not edit.',parameters:{type:'object',properties:{locale:{type:'string',enum:['en','zh-CN','zh-TW']}}}},
  {name:'add_matching_part',description:'Compose a new part fitted to the current project’s actual chord/section map and timing. Adds one new instrument track and preserves earlier takes.',parameters:{type:'object',properties:{role:{type:'string',enum:['lead','harmony','bass','drums']},seed:{type:'integer'}},required:['role']}},
  {name:'write_section_cues',description:'Write original lyrics or timed arrangement notes into the current project. Each beat is absolute; use existing sections and keep all existing cues. Does not synthesize vocals.',parameters:{type:'object',properties:{lines:{type:'array',items:{type:'object',properties:{beat:{type:'number',minimum:0},text:{type:'string'}},required:['beat','text']}}},required:['lines']}},
  {name:'edit_clip_range',description:'Vary, humanize or transpose only a range of one selected MIDI clip. from/to are beats relative to the clip; preserve all material outside the range.',parameters:{type:'object',properties:{trackId:{type:'string'},clipId:{type:'string'},from:{type:'number'},to:{type:'number'},mode:{type:'string',enum:['variation','humanize','transpose']},semitones:{type:'integer'},seed:{type:'integer'}},required:['trackId','clipId','from','to','mode']}},
  {name:'extend_song',description:'Continue the current arrangement with a new tail based on its last musical phrase. Never overwrite existing bars.',parameters:{type:'object',properties:{bars:{type:'integer',minimum:1,maximum:64},seed:{type:'integer'}},required:['bars']}},
  {name:'share_creative_brief',description:'Optional public-facing musical direction for the creator: one concrete musical choice and its intended audible effect. Do not provide internal reasoning. This does not edit any notes. Pair it with the actual editing tools.',
    parameters:{type:'object',properties:{choice:{type:'string',description:'Concise musical choice in the user language'},effect:{type:'string',description:'What the creator should hear'}},required:['choice','effect']}},
  {
    name:'write_phrase',description:'Compose your own exact MIDI notes (not a style template). Add a new MIDI clip on an existing track at startBeat. Note onsets are relative to the clip. Multiple clips can form a call and response; avoid unintended overlaps.',
    parameters:{type:'object',properties:{trackId:{type:'string'},startBeat:{type:'number',minimum:0},lengthBeats:{type:'number',minimum:0.25},notes:{type:'array',items:{type:'object',properties:{pitch:{type:'integer',minimum:0,maximum:127},beat:{type:'number',minimum:0},length:{type:'number',exclusiveMinimum:0},velocity:{type:'number',minimum:0,maximum:1}},required:['pitch','beat','length']},minItems:1}},required:['trackId','startBeat','lengthBeats','notes']}
  },
  {
    name: 'update_project',
    description: 'Update project-level settings: bpm, key, scale, lengthBeats.',
    parameters: {
      type: 'object',
      properties: {
        bpm: { type: 'number', description: 'Tempo in BPM (40-240)' },
        key: { type: 'string', description: 'Root key, e.g. C, D, F#' },
        scale: { type: 'string', enum: ['major', 'minor', 'dorian', 'pentatonic'] },
        lengthBeats: { type: 'number', description: 'Project length in beats' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'add_track',
    description: 'Create a uniquely named empty track, or return its existing ID. A full arrangement already has Drums, Keys, Bass and Lead; update those tracks instead.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        kind: { type: 'string', enum: ['drum', 'instrument', 'audio'] },
        device: { type: 'string', enum: ['drum.sampler', 'synth.subtractive', 'synth.fm', 'sampler.multi'] },
        preset: { type: 'string', description: 'Namespaced preset id, e.g. builtin:warm-keys' },
      },
      required: ['name', 'kind', 'device'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_track',
    description: 'Update a track: volume, pan, mute, solo, or instrument preset.',
    parameters: {
      type: 'object',
      properties: {
        trackId: { type: 'string' },
        volume: { type: 'number', minimum: 0, maximum: 1 },
        pan: { type: 'number', minimum: -1, maximum: 1 },
        mute: { type: 'boolean' },
        solo: { type: 'boolean' },
        preset: { type: 'string' },
      },
      required: ['trackId'],
      additionalProperties: false,
    },
  },
  {
    name: 'generate_drum_pattern',
    description: 'Generate a drum pattern for a style and put it on a drum track.',
    parameters: {
      type: 'object',
      properties: {
        style: { type: 'string', enum: ['lofi', 'house', 'trap', 'synthwave', 'cinematic', 'world'] },
        bars: { type: 'number', minimum: 1, maximum: 64 },
        density: { type: 'number', minimum: 0, maximum: 1 },
        swing: { type: 'number', minimum: 0, maximum: 1 },
        trackId: { type: 'string' },
        seed: { type: 'number' },
        kitId: { type: 'string', description: 'Asset id of a drum-kit, e.g. starter-core:drumkit_lofi_01' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'generate_chord_progression',
    description: 'Generate diatonic chord notes and place them on a keys track.',
    parameters: {
      type: 'object',
      properties: {
        style: { type: 'string', enum: ['lofi', 'house', 'trap', 'synthwave', 'cinematic', 'world'] },
        key: { type: 'string' },
        scale: { type: 'string', enum: ['major', 'minor', 'dorian', 'pentatonic'] },
        bars: { type: 'number', minimum: 1, maximum: 64 },
        complexity: { type: 'number', minimum: 1, maximum: 3 },
        trackId: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'generate_bassline',
    description: 'Generate a bass line following the style chord progression.',
    parameters: {
      type: 'object',
      properties: {
        style: { type: 'string', enum: ['lofi', 'house', 'trap', 'synthwave', 'cinematic', 'world'] },
        key: { type: 'string' },
        scale: { type: 'string', enum: ['major', 'minor', 'dorian', 'pentatonic'] },
        bars: { type: 'number', minimum: 1, maximum: 64 },
        trackId: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'generate_melody',
    description: 'Generate a melody over the style chord progression on a lead track.',
    parameters: {
      type: 'object',
      properties: {
        style: { type: 'string', enum: ['lofi', 'house', 'trap', 'synthwave', 'cinematic', 'world'] },
        key: { type: 'string' },
        scale: { type: 'string', enum: ['major', 'minor', 'dorian', 'pentatonic'] },
        bars: { type: 'number', minimum: 1, maximum: 64 },
        seed: { type: 'number' },
        trackId: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'generate_arrangement',
    description: 'Generate a complete multi-track arrangement (drums, keys, bass, lead) with sections. Use useAssets=true to pull kits, presets and FX chains from installed asset packs.',
    parameters: {
      type: 'object',
      properties: {
        style: { type: 'string', enum: ['lofi', 'house', 'trap', 'synthwave', 'cinematic', 'world'] },
        bars: { type: 'number', minimum: 1, maximum: 64 },
        mood: { type: 'string' },
        form:{type:'array',description:'Ordered section orchestration. Only listed parts may sound in each section.',items:{type:'object',properties:{name:{type:'string',enum:['intro','verse','chorus','bridge','outro']},bars:{type:'integer',minimum:1},parts:{type:'array',items:{type:'string',enum:[...parts]}},energy:{type:'number',minimum:0,maximum:1}},required:['name','bars','parts']}},
        bpm:{type:'number',minimum:40,maximum:240,description:'Explicit tempo for this composition, overriding style default.'},
        motif:{type:'array',items:{type:'integer',minimum:-7,maximum:14},description:'Original hook as zero-based scale degrees; developed across sections.'},
        degrees:{type:'array',items:{type:'integer',minimum:0,maximum:6},description:'Choose harmonic scale degrees for the song.'},
        rhythm:{type:'array',items:{type:'number',minimum:0,exclusiveMaximum:1},description:'Relative onsets in one bar for the hook, e.g. [0,0.375,0.75].'},
        texture:{type:'string',enum:['sparse','balanced','driving']},arc:{type:'string',enum:['build','waves','release']},
        key:{type:'string',description:'Requested root note, e.g. D or F#'},
        scale:{type:'string',enum:['major','minor','dorian','pentatonic']},
        seed: { type: 'number' },
        useAssets: { type: 'boolean' },
      },
      required: ['style', 'bars'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_assets',
    description: 'Search installed asset packs for loops, one-shots, drum kits, instruments, MIDI, presets, FX chains, IRs and templates. Only asset ids returned here may be used.',
    parameters: {
      type: 'object',
      properties: {
        types: { type: 'array', items: { type: 'string' } },
        tags: { type: 'array', items: { type: 'string' } },
        category: { type: 'string' },
        query: { type: 'string' },
        packId: { type: 'string' },
        bpmRange: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 },
        key: { type: 'string' },
        limit: { type: 'number', minimum: 1, maximum: 20 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'add_asset_to_track',
    description: 'Use an asset from the library: add a loop/one-shot/SFX as an audio clip, apply a preset or FX chain, load a drum kit or instrument, insert MIDI, or load a template.',
    parameters: {
      type: 'object',
      properties: {
        assetId: { type: 'string', description: 'Namespaced id "packId:itemId" from search_assets' },
        trackId: { type: 'string' },
        startBeat: { type: 'number', minimum: 0 },
        bars: { type: 'number', minimum: 1 },
        gain: { type: 'number', minimum: 0, maximum: 2 },
      },
      required: ['assetId'],
      additionalProperties: false,
    },
  },
  {
    name: 'load_preset',
    description: 'Apply an instrument preset to a track.',
    parameters: {
      type: 'object',
      properties: {
        trackId: { type: 'string' },
        presetId: { type: 'string' },
      },
      required: ['trackId', 'presetId'],
      additionalProperties: false,
    },
  },
  {
    name: 'apply_fx_chain',
    description: 'Apply an FX chain preset to a track or the master bus.',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['track', 'master'] },
        trackId: { type: 'string' },
        chainId: { type: 'string' },
      },
      required: ['target', 'chainId'],
      additionalProperties: false,
    },
  },
  {
    name: 'add_section',
    description: 'Add a song section marker.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', enum: ['intro', 'verse', 'chorus', 'bridge', 'outro'] },
        startBeat: { type: 'number', minimum: 0 },
        lengthBeats: { type: 'number', minimum: 1 },
      },
      required: ['name', 'startBeat', 'lengthBeats'],
      additionalProperties: false,
    },
  },
  {
    name: 'suggest_mix',
    description: 'Analyze track levels/panning and suggest (or apply) mix improvements such as limiter, compressor and reverb.',
    parameters: {
      type: 'object',
      properties: {
        apply: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'render_preview',
    description: 'Note a beat range to audition in the app.',
    parameters: {
      type: 'object',
      properties: {
        fromBeat: { type: 'number', minimum: 0 },
        toBeat: { type: 'number', minimum: 0 },
      },
      required: ['fromBeat', 'toBeat'],
      additionalProperties: false,
    },
  },
];

const ok = (summary: string, extra: Partial<ToolResult> = {}): ToolResult => ({
  ok: true,
  summary,
  ...extra,
});
const fail = (error: string, hint?: string): ToolResult => ({ ok: false, summary: error, error, hint });

function upsertClipNotes(
  project: Project,
  trackId: string,
  notes: Note[],
  lengthBeats: number,
): Project {
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return project;
  const existing = track.clips.find((c) => c.kind === 'midi');
  if (existing && existing.kind === 'midi') {
    let next = writeNotes(project, trackId, existing.id, notes);
    if (Math.abs(existing.lengthBeats - lengthBeats) > 0.001) {
      next = trimClip(next, trackId, existing.id, lengthBeats);
    }
    return next;
  }
  return addClip(project, trackId, createMidiClip(0, lengthBeats, notes));
}

function getOrCreateTrack(
  project: Project,
  trackId: string | undefined,
  fallback: { name: string; kind: Track['kind']; device: string; preset: string; params?: Record<string, ParamValue> },
): { project: Project; trackId: string } {
  if (trackId && project.tracks.some((t) => t.id === trackId)) {
    return { project, trackId };
  }
  const byName = project.tracks.find(
    (t) => t.name.toLowerCase() === fallback.name.toLowerCase() && t.kind === fallback.kind,
  );
  if (byName) return { project, trackId: byName.id };
  if (fallback.kind === 'drum') {
    const drum = project.tracks.find((t) => t.kind === 'drum');
    if (drum) return { project, trackId: drum.id };
  }
  const next = addTrack(project, fallback);
  return { project: next, trackId: next.tracks[next.tracks.length - 1].id };
}

function slotsFromChain(chainId: string): EffectSlot[] | null {
  const chain = getFxChain(chainId);
  if (!chain) return null;
  return chain.chain.map((entry) => createEffectSlot(entry.device, { ...defaultParams(entry.device), ...entry.params }));
}

function findPackPresetForRole(
  style: StyleId,
  role: 'drums' | 'bass' | 'keys' | 'lead',
): { presetId: string; packId: string; name: string } | undefined {
  const registry = getRegistry();
  if (!registry) return undefined;
  const installedPacks = new Set(registry.assets.filter((a) => a.installed).map((a) => a.packId));
  const styleConfig = styleConfigFor(style);
  const styleTags = new Set([style, ...styleConfig.tags.map((t) => t.toLowerCase())]);
  const roleCats: Record<string, string[]> = {
    drums: ['drums'],
    bass: ['bass'],
    keys: ['keys', 'pad', 'sampler'],
    lead: ['lead', 'pluck'],
  };
  const candidates = registry.presets.filter((preset) => {
    const packId = preset.id.split(':')[0];
    if (!installedPacks.has(packId)) return false;
    if (preset.category === 'fx') return false;
    const hasStyle = preset.tags.some((t) => styleTags.has(t.toLowerCase()));
    return hasStyle && roleCats[role].includes(preset.category);
  });
  const picked = candidates[0];
  if (!picked) return undefined;
  const packId = picked.id.split(':')[0];
  return { presetId: picked.id, packId, name: picked.name };
}

function pickPackInfo(style: StyleId): {
  presetOverrides: Partial<Record<'drums' | 'bass' | 'keys' | 'lead', string>>;
  kitId?: string;
  chainId?: string;
  packs: string[];
  names: string[];
} {
  const registry = getRegistry();
  if (!registry) return { presetOverrides: {}, packs: [], names: [] };
  const installedAssets = registry.assets.filter((a) => a.installed);
  const styleConfig = styleConfigFor(style);
  const styleTags = new Set([style, ...styleConfig.tags.map((t) => t.toLowerCase())]);
  const presetOverrides: Partial<Record<'drums' | 'bass' | 'keys' | 'lead', string>> = {};
  const packs = new Set<string>();
  const names: string[] = [];

  for (const role of ['drums', 'bass', 'keys', 'lead'] as const) {
    const found = findPackPresetForRole(style, role);
    if (found) {
      presetOverrides[role] = found.presetId;
      packs.add(found.packId);
      names.push(found.name);
    }
  }

  let kitId: string | undefined;
  const kitAsset = installedAssets.find(
    (a) => a.item.type === 'drum-kit' && a.item.tags.some((t) => styleTags.has(t.toLowerCase())),
  );
  if (kitAsset) {
    kitId = `${kitAsset.packId}:${kitAsset.item.id}`;
    packs.add(kitAsset.packId);
    names.push(kitAsset.item.name);
  }

  const chainAsset = installedAssets.find(
    (a) => a.item.type === 'fx-chain' && a.item.tags.some((t) => styleTags.has(t.toLowerCase())),
  );
  const chainId = chainAsset ? `${chainAsset.packId}:${chainAsset.item.id}` : undefined;
  if (chainAsset) {
    packs.add(chainAsset.packId);
    names.push(chainAsset.item.name);
  }

  return { presetOverrides, kitId, chainId, packs: [...packs], names };
}

function applyArrangement(project: Project, style: StyleId, bars: number, seed: number, useAssets: boolean, key?:string,scale?:Project['scale']) {
  const packInfo = useAssets ? pickPackInfo(style) : { presetOverrides: {}, packs: [], names: [] as string[] };
  const result = buildArrangement({
    style,
    bars,
    seed,
    key,scale,
    presetOverrides: packInfo.presetOverrides,
    kitId: packInfo.kitId,
  });
  let next = replaceArrangement(project, {
    tracks: result.tracks,
    sections: result.sections,
    bpm: result.bpm,
    key: result.key,
    scale: result.scale,
    lengthBeats: result.lengthBeats,
  });
  if (useAssets && 'chainId' in packInfo && packInfo.chainId) {
    const slots = slotsFromChain(packInfo.chainId);
    const keysTrack = result.tracks.find((t) => t.name === 'Keys');
    if (slots && keysTrack) {
      next = updateTrack(next, keysTrack.id, { inserts: [...keysTrack.inserts, ...slots] });
    }
  }
  if (packInfo.packs.length > 0) {
    next = addUsedPacks(next, packInfo.packs);
  }
  return { project: next, result, packInfo };
}

const styleEnum = z.enum(['lofi', 'house', 'trap', 'synthwave', 'cinematic', 'world']);
const scaleEnum = z.enum(['major', 'minor', 'dorian', 'pentatonic']);
const sectionEnum = z.enum(['intro', 'verse', 'chorus', 'bridge', 'outro']);

export function executeTool(
  name: string,
  rawArgs: Record<string, unknown>,
  inputProject: Project,
): { project: Project; result: ToolResult } {
  let project = inputProject;
  try {
    switch (name) {
      case 'shape_section_part':{const a=z.object({trackId:z.string(),sectionId:z.string(),operation:z.enum(ops),amount:z.number().min(.05).max(.85).optional(),seed:z.number().int().optional()}).parse(rawArgs);
        const next=shapeSection(project,a.trackId,a.sectionId,a.operation,a.amount,a.seed);
        return {project:next,result:ok(a.operation+' · '+project.tracks.find(t=>t.id===a.trackId)!.name+' / '+(project.sections.find(s=>s.id===a.sectionId)?.name??'song'),{meta:{kind:'section',trackId:a.trackId,sectionId:a.sectionId,operation:a.operation}})};}
      case 'analyze_session_score':{const l=z.enum(['en','zh-CN','zh-TW']).catch('en').parse(rawArgs.locale);return {project,result:ok(sessionReport(project,l),{meta:{kind:'reference'}})};}
      case 'add_matching_part':{const a=z.object({role:z.enum(['bass','lead','harmony','drums']),seed:z.number().int().default(42)}).parse(rawArgs);return {project:matchingPart(project,a.role,a.seed),result:ok(`Composed ${a.role} against the current harmony and sections`,{meta:{kind:'reference'}})};}
      case 'write_section_cues': {
        const a=z.object({lines:z.array(z.object({beat:z.number().finite().min(0).max(project.lengthBeats-.0001),text:z.string().trim().min(1).max(2000)})).min(1).max(256)}).parse(rawArgs);
        return {project:{...project,cues:[...project.cues??[],...a.lines.map(l=>({...l,id:makeId('cue')}))]},result:ok(`Added ${a.lines.length} timed cues`)};
      }
      case 'edit_clip_range':{
        const a=z.object({trackId:z.string(),clipId:z.string(),from:z.number(),to:z.number(),mode:z.enum(['variation','humanize','transpose']),semitones:z.number().int().optional(),seed:z.number().int().default(42)}).parse(rawArgs);
        return {project:editRegion(project,a,a.mode,a.seed,a.semitones),result:ok(`Edited ${a.clipId}, beats ${a.from}–${a.to} (${a.mode})`)};
      }
      case 'extend_song':{
        const a=z.object({bars:z.number().int().min(1).max(64),seed:z.number().int().default(42)}).parse(rawArgs);
        return {project:extendProject(project,a.bars,a.seed),result:ok(`Added ${a.bars} bars after beat ${project.lengthBeats}`)};
      }
      case 'share_creative_brief': {
        const a=z.object({choice:z.string().trim().min(1).max(300),effect:z.string().trim().min(1).max(300)}).parse(rawArgs);
        return {project,result:ok(`${a.choice} · ${a.effect}`)};
      }
      case 'write_phrase': {
        const n=z.number().finite();
        const a=z.object({trackId:z.string(),startBeat:n.nonnegative(),lengthBeats:n.min(.25),notes:z.array(z.object({pitch:n.int().min(0).max(127),beat:n.nonnegative(),length:n.positive(),velocity:n.min(0).max(1).default(.78)})).min(1)}).parse(rawArgs);
        if(!project.tracks.some(t=>t.id===a.trackId&&t.kind!=='audio'))return {project,result:fail('Select an existing MIDI instrument or drum track.')};
        if(a.notes.some(v=>v.beat+v.length>a.lengthBeats+1e-6))return {project,result:fail('A note extends past the end of the clip. Adjust lengthBeats or note lengths.')};
        const clip=createMidiClip(a.startBeat,a.lengthBeats,a.notes.map(v=>({id:makeId('note'),pitch:v.pitch,startBeat:v.beat,durationBeats:v.length,velocity:v.velocity})));
        const p=addClip(project,a.trackId,clip);
        return {project:p.lengthBeats<a.startBeat+a.lengthBeats?updateProjectMeta(p,{lengthBeats:a.startBeat+a.lengthBeats}):p,result:ok(`Wrote ${a.notes.length} notes at beat ${a.startBeat} (${a.lengthBeats} beats)`,{meta:{clipId:clip.id}})};
      }
      case 'update_project': {
        const args = z
          .object({
            bpm: z.number().min(40).max(240).optional(),
            key: z.string().min(1).optional(),
            scale: scaleEnum.optional(),
            lengthBeats: z.number().min(1).max(1024).optional(),
          })
          .parse(rawArgs);
        project = updateProjectMeta(project, args);
        return {
          project,
          result: ok(`Updated project: ${Object.entries(args).map(([k, v]) => `${k}=${v}`).join(', ')}`, {
            meta: { kind: 'tempo', bpm: args.bpm ?? project.bpm },
          }),
        };
      }

      case 'add_track': {
        const args = z
          .object({
            name: z.string().min(1),
            kind: z.enum(['drum', 'instrument', 'audio']),
            device: z.enum(['drum.sampler', 'synth.subtractive', 'synth.fm', 'sampler.multi']),
            preset: z.string().optional(),
          })
          .parse(rawArgs);
        const defaultPreset: Record<string, string> = {
          'drum.sampler': 'builtin:synth-kit',
          'synth.subtractive': 'builtin:warm-keys',
          'synth.fm': 'builtin:fm-keys',
          'sampler.multi': 'builtin:sampler-keys',
        };
        const existing=project.tracks.find(t=>t.name.trim().toLowerCase()===args.name.trim().toLowerCase());
        if(existing)return {project,result:ok(`Track "${existing.name}" exists. Use ${existing.id} for edits.`,{meta:{trackId:existing.id}})};
        project = addTrack(project, {
          name: args.name,
          kind: args.kind,
          device: args.device,
          preset: args.preset ?? defaultPreset[args.device],
        });
        const track = project.tracks[project.tracks.length - 1];
        return { project, result: ok(`Added track "${track.name}" (${track.id})`, { meta: { kind: 'done' } }) };
      }

      case 'update_track': {
        const args = z
          .object({
            trackId: z.string(),
            volume: z.number().min(0).max(1).optional(),
            pan: z.number().min(-1).max(1).optional(),
            mute: z.boolean().optional(),
            solo: z.boolean().optional(),
            preset: z.string().optional(),
          })
          .parse(rawArgs);
        const track = project.tracks.find((t) => t.id === args.trackId);
        if (!track) return { project, result: fail(`Track not found: ${args.trackId}`) };
        if (args.preset) {
          const preset = resolvePreset(args.preset, getRegistry()?.presets ?? []);
          if (!preset) return { project, result: fail(`Preset not found: ${args.preset}`) };
          project = setTrackPreset(project, args.trackId, preset.device, args.preset);
        }
        const { preset: _preset, trackId, ...patch } = args;
        void _preset;
        if (Object.keys(patch).length > 0) {
          project = updateTrack(project, trackId, patch);
        }
        return { project, result: ok(`Updated track "${track.name}"`, { meta: { kind: 'done' } }) };
      }

      case 'generate_drum_pattern': {
        const args = z
          .object({
            style: styleEnum.optional(),
            bars: z.number().int().min(1).max(64).optional(),
            density: z.number().min(0).max(1).optional(),
            swing: z.number().min(0).max(1).optional(),
            trackId: z.string().optional(),
            seed: z.number().optional(),
            kitId: z.string().optional(),
          })
          .parse(rawArgs);
        const styleId = args.style ?? 'lofi';
        const styleConfig = { ...styleConfigFor(styleId), ...(args.swing !== undefined ? { swing: args.swing } : {}) };
        const bars = args.bars ?? 4;
        const notes = generateDrumNotes(styleConfig, bars, args.density ?? 1, args.seed ?? 42, 1);
        const ensured = getOrCreateTrack(project, args.trackId, {
          name: 'Drums',
          kind: 'drum',
          device: 'drum.sampler',
          preset: styleConfig.presets.drums,
          params: args.kitId ? { kit: args.kitId } : undefined,
        });
        project = upsertClipNotes(ensured.project, ensured.trackId, notes, bars * 4);
        return {
          project,
          result: ok(`Generated ${bars}-bar ${styleId} drum pattern (${notes.length} notes)`, {
            meta: { kind: 'pattern', bars, style: styleId },
          }),
        };
      }

      case 'generate_chord_progression': {
        const args = z
          .object({
            style: styleEnum.optional(),
            key: z.string().optional(),
            scale: scaleEnum.optional(),
            bars: z.number().int().min(1).max(64).optional(),
            complexity: z.number().min(1).max(3).optional(),
            trackId: z.string().optional(),
          })
          .parse(rawArgs);
        const styleId = args.style ?? 'lofi';
        const styleConfig = styleConfigFor(styleId);
        const key = args.key ?? styleConfig.key;
        const scale = (args.scale ?? styleConfig.scale) as Project['scale'];
        const bars = args.bars ?? 4;
        const seventh = styleConfig.seventh || args.complexity === 3;
        const chords = chordProgression(styleConfig, bars, key, scale, seventh);
        const notes = generateChordNotes(styleConfig, chords);
        const ensured = getOrCreateTrack(project, args.trackId, {
          name: 'Keys',
          kind: 'instrument',
          device: 'synth.subtractive',
          preset: styleConfig.presets.keys,
        });
        project = upsertClipNotes(ensured.project, ensured.trackId, notes, bars * 4);
        return {
          project,
          result: ok(`Generated ${bars}-bar ${styleId} chord progression in ${key} ${scale}`, {
            meta: { kind: 'chords', bars },
          }),
        };
      }

      case 'generate_bassline': {
        const args = z
          .object({
            style: styleEnum.optional(),
            key: z.string().optional(),
            scale: scaleEnum.optional(),
            bars: z.number().int().min(1).max(64).optional(),
            trackId: z.string().optional(),
          })
          .parse(rawArgs);
        const styleId = args.style ?? 'lofi';
        const styleConfig = styleConfigFor(styleId);
        const key = args.key ?? styleConfig.key;
        const scale = (args.scale ?? styleConfig.scale) as Project['scale'];
        const bars = args.bars ?? 4;
        const chords = chordProgression(styleConfig, bars, key, scale, false);
        const notes = generateBassNotes(styleConfig, chords, key, scale);
        const ensured = getOrCreateTrack(project, args.trackId, {
          name: 'Bass',
          kind: 'instrument',
          device: 'synth.subtractive',
          preset: styleConfig.presets.bass,
        });
        project = upsertClipNotes(ensured.project, ensured.trackId, notes, bars * 4);
        return {
          project,
          result: ok(`Generated ${bars}-bar ${styleId} bass line`, { meta: { kind: 'bass', bars } }),
        };
      }

      case 'generate_melody': {
        const args = z
          .object({
            style: styleEnum.optional(),
            key: z.string().optional(),
            scale: scaleEnum.optional(),
            bars: z.number().int().min(1).max(64).optional(),
            seed: z.number().optional(),
            trackId: z.string().optional(),
          })
          .parse(rawArgs);
        const styleId = args.style ?? 'lofi';
        const styleConfig = styleConfigFor(styleId);
        const key = args.key ?? styleConfig.key;
        const scale = (args.scale ?? styleConfig.scale) as Project['scale'];
        const bars = args.bars ?? 4;
        const chords = chordProgression(styleConfig, bars, key, scale, styleConfig.seventh);
        const notes = generateMelodyNotes(styleConfig, chords, key, scale, args.seed ?? 42, styleConfig.melodyDensity);
        const ensured = getOrCreateTrack(project, args.trackId, {
          name: 'Lead',
          kind: 'instrument',
          device: 'synth.subtractive',
          preset: styleConfig.presets.lead,
        });
        project = upsertClipNotes(ensured.project, ensured.trackId, notes, bars * 4);
        return {
          project,
          result: ok(`Generated ${bars}-bar ${styleId} melody (${notes.length} notes)`, {
            meta: { kind: 'melody', bars },
          }),
        };
      }

      case 'generate_arrangement': {
        const args = z
          .object({
            style: styleEnum,
            bars: z.number().int().min(1).max(64),
            mood: z.string().optional(),
            form:sheetSchema.optional(),
            bpm:z.number().min(40).max(240).optional(),
            motif:z.array(z.number().int().min(-7).max(14)).min(2).max(16).optional(),degrees:z.array(z.number().int().min(0).max(6)).min(1).max(16).optional(),texture:z.enum(['sparse','balanced','driving']).optional(),arc:z.enum(['build','waves','release']).optional(),
            rhythm:z.array(z.number().min(0).lt(1)).min(2).max(16).optional(),
            key:z.string().regex(/^[A-G](?:#|b)?$/).optional(), scale:scaleEnum.optional(),
            seed: z.number().optional(),
            useAssets: z.boolean().optional(),
          })
          .parse(rawArgs);
        const { project: next, result, packInfo } = applyArrangement(
          project,
          args.style,
          args.bars,
          args.seed ?? 42,
          Boolean(args.useAssets),
          args.key,args.scale,
        );
        project = composeScore(next,args.style,args.bars,args.seed??42,args.mood??'',args);
        if(args.bpm!==undefined){project={...project,bpm:args.bpm};result.bpm=args.bpm;}
        const assetNames = 'names' in packInfo ? packInfo.names : [];
        return {
          project,
          result: ok(
            `Generated ${args.bars}-bar ${args.style} arrangement at ${result.bpm} BPM: ${project.tracks.map(t=>t.name).join(', ')}${
              assetNames.length ? ` using ${assetNames.join(', ')}` : ''
            }`,
            {
              meta: {
                kind: 'arrangement',
                style: args.style,
                bars: args.bars,
                bpm: result.bpm,
                assets: assetNames.join(', '),
                tracks:project.tracks.map(t=>`${t.name}: ${t.id}`).join('; '),
              },
            },
          ),
        };
      }

      case 'search_assets': {
        const args = z
          .object({
            types: z.array(z.string()).optional(),
            tags: z.array(z.string()).optional(),
            category: z.string().optional(),
            query: z.string().optional(),
            packId: z.string().optional(),
            bpmRange: z.tuple([z.number(), z.number()]).optional(),
            key: z.string().optional(),
            limit: z.number().int().min(1).max(20).optional(),
          })
          .parse(rawArgs);
        const registry = getRegistry();
        if (!registry) return { project, result: fail('Asset registry is not loaded') };
        const installedAssets = registry.assets.filter((a) => a.installed);
        const matched = filterAssets(installedAssets, {
          types: args.types as never,
          tags: args.tags,
          category: args.category,
          query: args.query,
          packId: args.packId,
          bpmRange: args.bpmRange,
          key: args.key,
          limit: args.limit ?? 10,
        });
        const candidates: AssetCandidate[] = matched.map((asset) => ({
          assetId: `${asset.packId}:${asset.item.id}`,
          type: asset.item.type,
          name: asset.item.name,
          packId: asset.packId,
          category: asset.item.category,
          tags: asset.item.tags,
          bpm: asset.item.bpm,
          key: asset.item.key,
          bars: asset.item.bars,
          device: asset.item.device,
        }));
        return {
          project,
          result: ok(`Found ${candidates.length} asset(s)`, {
            candidates,
            meta: { kind: 'search', count: candidates.length },
          }),
        };
      }

      case 'add_asset_to_track': {
        const args = z
          .object({
            assetId: z.string(),
            trackId: z.string().optional(),
            startBeat: z.number().min(0).optional(),
            bars: z.number().min(1).optional(),
            gain: z.number().min(0).max(2).optional(),
          })
          .parse(rawArgs);
        const asset = getAssetById(args.assetId);
        if (!asset) return { project, result: fail(`Asset not found: ${args.assetId}`, 'Use search_assets to get valid asset ids.') };
        if (!asset.installed) return { project, result: fail(`Pack for ${args.assetId} is not installed`, 'Install the pack in the Asset Library first.') };
        const item = asset.item;
        const packId = asset.packId;
        const startBeat = args.startBeat ?? 0;
        const gain = args.gain ?? 1;

        if (item.type === 'loop' || item.type === 'one-shot' || item.type === 'sfx') {
          const lengthBeats =
            args.bars !== undefined
              ? args.bars * 4
              : item.bars
                ? item.bars * 4
                : item.durationSec
                  ? Math.max(1, Math.ceil((item.durationSec * project.bpm) / 60))
                  : 4;
          let trackId = args.trackId;
          if (!trackId || !project.tracks.some((t) => t.id === trackId)) {
            const created = getOrCreateTrack(project, undefined, {
              name: item.name,
              kind: 'audio',
              device: 'drum.sampler',
              preset: 'builtin:synth-kit',
            });
            project = created.project;
            trackId = created.trackId;
          }
          project = addClip(
            project,
            trackId,
            createAudioClip(args.assetId, startBeat, lengthBeats, { gain, loop: false }),
          );
          project = addUsedPacks(project, [packId]);
          return {
            project,
            result: ok(`Added ${item.type} "${item.name}" to project`, {
              meta: { kind: 'asset', asset: item.name, assetId: args.assetId },
            }),
          };
        }

        if (item.type === 'preset') {
          const preset = getPackPreset(args.assetId) ?? resolvePreset(args.assetId);
          if (!preset) return { project, result: fail(`Preset data missing: ${args.assetId}`) };
          let trackId = args.trackId;
          if (!trackId || !project.tracks.some((t) => t.id === trackId)) {
            const existing = project.tracks.find((t) => t.instrument.device === preset.device);
            if (existing) trackId = existing.id;
            else {
              const created = getOrCreateTrack(project, undefined, {
                name: item.name,
                kind: preset.device === 'drum.sampler' ? 'drum' : 'instrument',
                device: preset.device,
                preset: args.assetId,
              });
              project = created.project;
              trackId = created.trackId;
            }
          }
          project = setTrackPreset(project, trackId!, preset.device, args.assetId);
          project = addUsedPacks(project, [packId]);
          return {
            project,
            result: ok(`Applied preset "${item.name}"`, {
              meta: { kind: 'asset', asset: item.name, assetId: args.assetId },
            }),
          };
        }

        if (item.type === 'fx-chain') {
          const slots = slotsFromChain(args.assetId);
          if (!slots) return { project, result: fail(`FX chain data missing: ${args.assetId}`) };
          if (args.trackId && project.tracks.some((t) => t.id === args.trackId)) {
            const track = project.tracks.find((t) => t.id === args.trackId)!;
            project = updateTrack(project, track.id, { inserts: [...track.inserts, ...slots] });
          } else {
            project = updateMaster(project, { inserts: [...project.master.inserts, ...slots] });
          }
          project = addUsedPacks(project, [packId]);
          return {
            project,
            result: ok(`Applied FX chain "${item.name}"`, {
              meta: { kind: 'asset', asset: item.name, assetId: args.assetId },
            }),
          };
        }

        if (item.type === 'drum-kit') {
          if (!getDrumKit(args.assetId)) return { project, result: fail(`Drum kit data missing: ${args.assetId}`) };
          const ensured = getOrCreateTrack(project, args.trackId, {
            name: 'Drums',
            kind: 'drum',
            device: 'drum.sampler',
            preset: 'builtin:synth-kit',
            params: { kit: args.assetId },
          });
          project = updateTrack(ensured.project, ensured.trackId, {
            instrument: {
              device: 'drum.sampler',
              preset: 'builtin:synth-kit',
              params: { kit: args.assetId },
            },
          });
          project = addUsedPacks(project, [packId]);
          return {
            project,
            result: ok(`Loaded drum kit "${item.name}"`, {
              meta: { kind: 'asset', asset: item.name, assetId: args.assetId },
            }),
          };
        }

        if (item.type === 'instrument') {
          const def = getInstrumentDef(args.assetId);
          if (!def) return { project, result: fail(`Instrument data missing: ${args.assetId}`) };
          const ensured = getOrCreateTrack(project, args.trackId, {
            name: item.name,
            kind: 'instrument',
            device: 'sampler.multi',
            preset: 'builtin:sampler-keys',
          });
          project = setTrackPreset(ensured.project, ensured.trackId, 'sampler.multi', 'builtin:sampler-keys', {
            instrumentId: args.assetId,
            sampleAssetId: def.sampleAssetId,
            rootNote: def.rootNote,
            ...(def.params ?? {}),
          });
          project = addUsedPacks(project, [packId]);
          return {
            project,
            result: ok(`Loaded instrument "${item.name}"`, {
              meta: { kind: 'asset', asset: item.name, assetId: args.assetId },
            }),
          };
        }

        if (item.type === 'midi') {
          const pattern = getMidiPattern(args.assetId);
          if (!pattern) return { project, result: fail(`MIDI data missing: ${args.assetId}`) };
          const isDrum = pattern.notes.some((n) => typeof n.pitch === 'string');
          const ensured = getOrCreateTrack(project, args.trackId, {
            name: isDrum ? 'Drums' : 'Keys',
            kind: isDrum ? 'drum' : 'instrument',
            device: isDrum ? 'drum.sampler' : 'synth.subtractive',
            preset: isDrum ? 'builtin:synth-kit' : 'builtin:warm-keys',
          });
          const notes: Note[] = pattern.notes.map((n) => ({
            id: makeId('n'),
            pitch: n.pitch,
            startBeat: n.startBeat,
            durationBeats: n.durationBeats,
            velocity: n.velocity,
          }));
          project = addClip(ensured.project, ensured.trackId, createMidiClip(startBeat, pattern.bars * 4, notes));
          project = addUsedPacks(project, [packId]);
          return {
            project,
            result: ok(`Added MIDI pattern "${item.name}"`, {
              meta: { kind: 'asset', asset: item.name, assetId: args.assetId },
            }),
          };
        }

        if (item.type === 'template') {
          const template = getTemplateDef(args.assetId);
          if (!template) return { project, result: fail(`Template data missing: ${args.assetId}`) };
          const { project: next, result } = applyArrangement(
            project,
            template.style,
            template.bars,
            template.seed,
            false,
          );
          project = addUsedPacks(next, [packId]);
          return {
            project,
            result: ok(`Loaded template "${item.name}"`, {
              meta: { kind: 'arrangement', style: template.style, bars: template.bars, bpm: result.bpm, assets: item.name },
            }),
          };
        }

        if (item.type === 'ir') {
          const slot = createEffectSlot('fx.convolver', { irAssetId: args.assetId, wet: 0.3 });
          if (args.trackId && project.tracks.some((t) => t.id === args.trackId)) {
            const track = project.tracks.find((t) => t.id === args.trackId)!;
            project = updateTrack(project, track.id, { inserts: [...track.inserts, slot] });
          } else {
            project = updateMaster(project, { inserts: [...project.master.inserts, slot] });
          }
          project = addUsedPacks(project, [packId]);
          return {
            project,
            result: ok(`Added convolution reverb with IR "${item.name}"`, {
              meta: { kind: 'asset', asset: item.name, assetId: args.assetId },
            }),
          };
        }

        return { project, result: fail(`Unsupported asset type: ${item.type}`) };
      }

      case 'load_preset': {
        const args = z.object({ trackId: z.string(), presetId: z.string() }).parse(rawArgs);
        if (!project.tracks.some((t) => t.id === args.trackId)) {
          return { project, result: fail(`Track not found: ${args.trackId}`) };
        }
        const preset = resolvePreset(args.presetId, getRegistry()?.presets ?? []);
        if (!preset) return { project, result: fail(`Preset not found: ${args.presetId}`) };
        project = setTrackPreset(project, args.trackId, preset.device, args.presetId);
        const packId = packIdOfAsset(args.presetId);
        if (packId) project = addUsedPacks(project, [packId]);
        return {
          project,
          result: ok(`Loaded preset "${preset.name}"`, { meta: { kind: 'asset', asset: preset.name, assetId: args.presetId } }),
        };
      }

      case 'apply_fx_chain': {
        const args = z
          .object({
            target: z.enum(['track', 'master']),
            trackId: z.string().optional(),
            chainId: z.string(),
          })
          .parse(rawArgs);
        const slots = slotsFromChain(args.chainId);
        if (!slots) return { project, result: fail(`FX chain not found: ${args.chainId}`) };
        if (args.target === 'master') {
          project = updateMaster(project, { inserts: [...project.master.inserts, ...slots] });
        } else {
          if (!args.trackId || !project.tracks.some((t) => t.id === args.trackId)) {
            return { project, result: fail(`Track not found: ${args.trackId ?? '(missing)'}`) };
          }
          const track = project.tracks.find((t) => t.id === args.trackId)!;
          project = updateTrack(project, track.id, { inserts: [...track.inserts, ...slots] });
        }
        const packId = packIdOfAsset(args.chainId);
        if (packId) project = addUsedPacks(project, [packId]);
        const chain = getFxChain(args.chainId);
        return {
          project,
          result: ok(`Applied FX chain "${chain?.name ?? args.chainId}"`, {
            meta: { kind: 'asset', asset: chain?.name ?? args.chainId, assetId: args.chainId },
          }),
        };
      }

      case 'add_section': {
        const args = z
          .object({
            name: sectionEnum,
            startBeat: z.number().min(0),
            lengthBeats: z.number().min(1),
          })
          .parse(rawArgs);
        project = addSection(project, args.name as Section['name'], args.startBeat, args.lengthBeats);
        return { project, result: ok(`Added ${args.name} section`, { meta: { kind: 'done' } }) };
      }

      case 'suggest_mix': {
        const args = z.object({ apply: z.boolean().optional() }).parse(rawArgs);
        const apply = Boolean(args.apply);
        const suggestions: string[] = [];
        let next = project;
        const anySolo = next.tracks.some((t) => t.solo);
        for (const track of next.tracks) {
          if (track.volume > 0.88) {
            suggestions.push(`Lower "${track.name}" volume to 0.80`);
            if (apply) next = updateTrack(next, track.id, { volume: 0.8 });
          }
          if (track.pan === 0 && !anySolo) {
            const lower = track.name.toLowerCase();
            if (lower.includes('key') || lower.includes('pad')) {
              suggestions.push(`Pan "${track.name}" slightly left (-0.12)`);
              if (apply) next = updateTrack(next, track.id, { pan: -0.12 });
            } else if (lower.includes('lead') || lower.includes('melody')) {
              suggestions.push(`Pan "${track.name}" slightly right (0.12)`);
              if (apply) next = updateTrack(next, track.id, { pan: 0.12 });
            }
          }
        }
        const drumTrack = next.tracks.find((t) => t.kind === 'drum');
        if (drumTrack && !drumTrack.inserts.some((fx) => fx.device === 'fx.compressor')) {
          suggestions.push(`Add a compressor to "${drumTrack.name}" for punch`);
          if (apply) {
            next = addEffect(next, { trackId: drumTrack.id }, 'fx.compressor', {
              threshold: -16,
              ratio: 3,
              attack: 0.01,
              release: 0.15,
            });
          }
        }
        const keysTrack = next.tracks.find((t) => t.name.toLowerCase().includes('key'));
        if (keysTrack && !keysTrack.inserts.some((fx) => fx.device === 'fx.reverb')) {
          suggestions.push(`Add subtle reverb to "${keysTrack.name}"`);
          if (apply) {
            next = addEffect(next, { trackId: keysTrack.id }, 'fx.reverb', {
              roomSize: 0.65,
              dampening: 3600,
              wet: 0.18,
            });
          }
        }
        if (!next.master.inserts.some((fx) => fx.device === 'fx.limiter')) {
          suggestions.push('Add a limiter on the master output');
          if (apply) {
            next = addEffect(next, { master: true }, 'fx.limiter', { threshold: -1 });
          }
        }
        project = next;
        return {
          project,
          result: ok(
            suggestions.length > 0 ? suggestions.join('; ') : 'Mix is balanced; no changes suggested.',
            { meta: { kind: 'mix', applied: apply ? suggestions.length : 0 } },
          ),
        };
      }

      case 'render_preview': {
        const args = z.object({ fromBeat: z.number().min(0), toBeat: z.number().min(0) }).parse(rawArgs);
        return {
          project,
          result: ok(`Preview range ${args.fromBeat}-${args.toBeat} beats`, {
            meta: { kind: 'preview', fromBeat: args.fromBeat, toBeat: args.toBeat },
          }),
        };
      }

      default:
        return { project, result: fail(`Unknown tool: ${name}`) };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { project, result: fail(`Tool ${name} failed: ${message}`) };
  }
}

export function summarizeProject(project: Project): string {
  const summary = {
    composition:project.composition?{...project.composition,energy:project.composition.energy.slice(0,32)}:undefined,
    beatsPerBar:project.timeSignature[0]*4/project.timeSignature[1],
    name: project.name,
    bpm: project.bpm,
    key: project.key,
    scale: project.scale,
    lengthBeats: project.lengthBeats,
    sections: project.sections.map((s) => ({ name: s.name, startBeat: s.startBeat, lengthBeats: s.lengthBeats })),
    tracks: project.tracks.map((t) => ({
      id: t.id,
      name: t.name,
      kind: t.kind,
      device: t.instrument.device,
      preset: t.instrument.preset,
      volume: t.volume,
      pan: t.pan,
      mute: t.mute,
      solo: t.solo,
      inserts: t.inserts.map((fx) => fx.device),
      clipCount:t.clips.length,
      clips: t.clips.slice(0,4).map((c) =>
        c.kind === 'midi'
          ? { id: c.id, kind: c.kind, startBeat: c.startBeat, lengthBeats: c.lengthBeats, notes: c.notes.length,opening:c.notes.slice(0,10).map(n=>[n.pitch,+n.startBeat.toFixed(2),+n.durationBeats.toFixed(2)]) }
          : { id: c.id, kind: c.kind, startBeat: c.startBeat, lengthBeats: c.lengthBeats, assetId: c.assetId },
      ),
    })),
    masterInserts: project.master.inserts.map((fx) => fx.device),
    usedPacks: project.usedPacks,
  };
  return JSON.stringify(summary);
}

export function cloneDraft(project: Project): Project {
  return cloneProject(project);
}

export { filterAssets };
