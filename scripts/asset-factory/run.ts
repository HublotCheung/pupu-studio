/* Hublot_Cheung */
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  durationSec,
  peakDb,
  rmsDb,
  sha256Buffer,
  sha256File,
  WATERMARK,
  writeWav,
  type AudioData,
} from './dsp.ts';
import {
  makeBassHit,
  makeBassSample,
  makeClap,
  makeCrash,
  makeDownlifter,
  makeHat,
  makeImpact,
  makeIr,
  makeKeysSample,
  makeKick,
  makePadSample,
  makePerc,
  makeRim,
  makeRiser,
  makeSnare,
  makeSubDrop,
  makeTom,
  makeVinylNoise,
  makeWhoosh,
  renderBassLoop,
  renderChordLoop,
  renderDrumLoop,
} from './generators.ts';
import {
  STARTER_CHAINS,
  STARTER_KITS,
  STARTER_MIDI,
  STARTER_PRESETS,
  STARTER_TEMPLATES,
} from './content.ts';
import {
  chordRootMidi,
  correctToScale,
  diatonicChord,
} from '../../src/core/theory.ts';

const ROOT = process.cwd();
const PACKS_ROOT = join(ROOT, 'packs-src');
const AUTHOR = 'Pupu Studio';
const LICENSE = 'CC0-1.0';
const NOTICE = `${WATERMARK} — 本项目非商业用途，仅供互相学习交流，侵权必究，欢迎更多软件开发者一起加入开发。`;

type ItemType =
  | 'loop'
  | 'one-shot'
  | 'drum-kit'
  | 'instrument'
  | 'midi'
  | 'preset'
  | 'fx-chain'
  | 'ir'
  | 'sfx'
  | 'template';

interface ItemMeta {
  type: ItemType;
  category?: string;
  tags: string[];
  device?: string;
  bpm?: number;
  bars?: number;
  key?: string;
  loopable?: boolean;
}

interface BuiltItem {
  id: string;
  type: ItemType;
  name: string;
  path: string;
  category?: string;
  tags: string[];
  format?: string;
  sampleRate?: number;
  channels?: number;
  durationSec?: number;
  peakDb?: number;
  loudnessLufs?: number;
  bpm?: number;
  key?: string;
  bars?: number;
  loopable?: boolean;
  device?: string;
  checksum: string;
  license: string;
  author: string;
  sourceUrl: string;
}

const round = (value: number, digits = 2) => Number(value.toFixed(digits));
const pad2 = (value: number) => String(value).padStart(2, '0');

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createPackContext(packId: string) {
  const dir = join(PACKS_ROOT, packId);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const items: BuiltItem[] = [];
  const files: string[] = [];

  function addAudio(id: string, name: string, relPath: string, audio: AudioData, meta: ItemMeta) {
    const fullPath = join(dir, relPath);
    writeWav(fullPath, audio);
    files.push(relPath);
    items.push({
      id,
      type: meta.type,
      name,
      path: relPath,
      category: meta.category,
      tags: meta.tags,
      format: 'wav',
      sampleRate: audio.sampleRate,
      channels: audio.channels.length,
      durationSec: round(durationSec(audio), 3),
      peakDb: round(peakDb(audio), 2),
      loudnessLufs: round(rmsDb(audio), 2),
      bpm: meta.bpm,
      key: meta.key,
      bars: meta.bars,
      loopable: meta.loopable,
      device: meta.device,
      checksum: `sha256:${sha256File(fullPath)}`,
      license: LICENSE,
      author: AUTHOR,
      sourceUrl: `asset-factory://${packId}/${id}`,
    });
  }

  function addJson(id: string, name: string, relPath: string, data: unknown, meta: ItemMeta) {
    const fullPath = join(dir, relPath);
    mkdirSync(dirname(fullPath), { recursive: true });
    const payload = { ...(data as Record<string, unknown>), watermark: WATERMARK };
    const content = JSON.stringify(payload, null, 2);
    writeFileSync(fullPath, content, 'utf8');
    files.push(relPath);
    items.push({
      id,
      type: meta.type,
      name,
      path: relPath,
      category: meta.category,
      tags: meta.tags,
      device: meta.device,
      bpm: meta.bpm,
      bars: meta.bars,
      key: meta.key,
      checksum: `sha256:${sha256Buffer(content)}`,
      license: LICENSE,
      author: AUTHOR,
      sourceUrl: `asset-factory://${packId}/${id}`,
    });
  }

  function finalize(manifestBase: {
    name: string;
    version: string;
    description: string;
    tags: string[];
    builtIn: boolean;
  }) {
    const safeTitle = manifestBase.name.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const coverSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#eef2ff"/>
      <stop offset="0.5" stop-color="#f5f5f7"/>
      <stop offset="1" stop-color="#e0f2fe"/>
    </linearGradient>
  </defs>
  <rect width="480" height="480" rx="36" fill="url(#g)"/>
  <circle cx="360" cy="120" r="92" fill="#0071e3" opacity="0.10"/>
  <circle cx="110" cy="380" r="120" fill="#af52de" opacity="0.08"/>
  <text x="48" y="230" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="34" font-weight="700" fill="#1d1d1f">${safeTitle}</text>
  <text x="48" y="266" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="15" fill="#6e6e73">Pupu Studio Asset Pack</text>
  <text x="48" y="432" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="13" fill="#6e6e73">${WATERMARK} · CC0-1.0</text>
</svg>
`;
    writeFileSync(join(dir, 'cover.svg'), coverSvg, 'utf8');
    files.push('cover.svg');
    const previewItem =
      items.find((item) => item.type === 'loop') ??
      items.find((item) => item.type === 'sfx') ??
      items.find((item) => item.type === 'one-shot');
    const sizeBytes = files.reduce((sum, rel) => sum + statSync(join(dir, rel)).size, 0);
    const manifest = {
      schemaVersion: 1,
      id: packId,
      name: manifestBase.name,
      version: manifestBase.version,
      description: manifestBase.description,
      author: AUTHOR,
      license: LICENSE,
      sourceUrl: `asset-factory://${packId}`,
      attribution: 'Pupu Studio Asset Factory',
      tags: manifestBase.tags,
      builtIn: manifestBase.builtIn,
      minAppVersion: '1.0.0',
      cover: 'cover.svg',
      preview: previewItem?.path,
      sizeBytes,
      watermark: WATERMARK,
      notice: NOTICE,
      items,
    };
    writeFileSync(join(dir, 'pack.json'), JSON.stringify(manifest, null, 2), 'utf8');
    writeFileSync(
      join(dir, 'LICENSE.txt'),
      [
        'Pupu Studio Asset Pack License',
        '',
        'All audio, presets, MIDI patterns, FX chains, kits, instruments and templates in this pack are',
        'original works generated by the Pupu Studio Asset Factory and are released under',
        'CC0 1.0 Universal (Public Domain Dedication).',
        '',
        'No third-party samples, commercial recordings or subscription-library files are included.',
        '',
        `Watermark: ${WATERMARK}`,
        NOTICE,
        '',
        'Source: asset-factory://' + packId,
        '',
      ].join('\n'),
      'utf8',
    );
    const credits = [
      `# Credits — ${manifestBase.name}`,
      '',
      `- Watermark: ${WATERMARK}`,
      `- Notice: ${NOTICE}`,
      `- Pack: ${manifestBase.name} (${packId} v${manifestBase.version})`,
      `- Author: ${AUTHOR}`,
      `- License: ${LICENSE}`,
      `- Assets: ${items.length}`,
      '',
      '| Item | Type | License | Author | Source |',
      '| --- | --- | --- | --- | --- |',
      ...items.map(
        (item) =>
          `| ${item.id} — ${item.name} | ${item.type} | ${item.license} | ${item.author} | ${item.sourceUrl} |`,
      ),
      '',
    ].join('\n');
    writeFileSync(join(dir, 'CREDITS.md'), credits, 'utf8');
    return { manifest, count: items.length, sizeBytes };
  }

  return { addAudio, addJson, finalize, dir };
}

// ---------------------------------------------------------------------------
// Starter Core (built-in, 165 assets)
// ---------------------------------------------------------------------------

function buildStarterCore() {
  const pack = createPackContext('starter-core');

  const oneShot = (
    id: string,
    name: string,
    category: string,
    tags: string[],
    audio: AudioData,
    extra: Partial<ItemMeta> = {},
  ) => {
    pack.addAudio(id, name, `samples/${id}.wav`, audio, {
      type: 'one-shot',
      category,
      tags,
      ...extra,
    });
  };

  for (let i = 1; i <= 4; i += 1) {
    oneShot(`kick_soft_0${i}`, `Soft Kick 0${i}`, 'kick', ['kick', 'soft', 'lofi'], makeKick({ freqStart: 140 + i * 4, freqEnd: 46 + i, decay: 0.24 + i * 0.015, click: 0.25, drive: 1.3, seed: 100 + i }));
  }
  for (let i = 1; i <= 3; i += 1) {
    oneShot(`kick_punch_0${i}`, `Punch Kick 0${i}`, 'kick', ['kick', 'punchy', 'house'], makeKick({ freqStart: 185 + i * 6, freqEnd: 54 + i, decay: 0.17 + i * 0.01, click: 0.5, drive: 1.8, seed: 110 + i }));
  }
  for (let i = 1; i <= 3; i += 1) {
    oneShot(`kick_sub_0${i}`, `Sub Kick 0${i}`, 'kick', ['kick', 'sub', 'trap'], makeKick({ freqStart: 118 + i * 4, freqEnd: 38 + i, decay: 0.36 + i * 0.03, click: 0.12, drive: 1.2, seed: 120 + i }));
  }
  for (let i = 1; i <= 3; i += 1) {
    oneShot(`snare_dusty_0${i}`, `Dusty Snare 0${i}`, 'snare', ['snare', 'dusty', 'lofi'], makeSnare({ tone: 176 + i * 4, decay: 0.08, noiseDecay: 0.16 + i * 0.01, bright: 1500, seed: 130 + i }));
  }
  for (let i = 1; i <= 3; i += 1) {
    oneShot(`snare_tight_0${i}`, `Tight Snare 0${i}`, 'snare', ['snare', 'tight', 'house'], makeSnare({ tone: 196 + i * 4, decay: 0.05, noiseDecay: 0.09, bright: 2400, seed: 140 + i }));
  }
  for (let i = 1; i <= 2; i += 1) {
    oneShot(`snare_fat_0${i}`, `Fat Snare 0${i}`, 'snare', ['snare', 'fat', 'synthwave'], makeSnare({ tone: 158 + i * 6, decay: 0.1, noiseDecay: 0.18, bright: 1700, seed: 150 + i }));
  }
  for (let i = 1; i <= 3; i += 1) {
    oneShot(`clap_wide_0${i}`, `Wide Clap 0${i}`, 'clap', ['clap', 'wide'], makeClap(160 + i, 0.14 + i * 0.01));
  }
  for (let i = 1; i <= 3; i += 1) {
    oneShot(`clap_tight_0${i}`, `Tight Clap 0${i}`, 'clap', ['clap', 'tight', 'house'], makeClap(170 + i, 0.085 + i * 0.005));
  }
  for (let i = 1; i <= 8; i += 1) {
    oneShot(`hat_closed_0${i}`, `Closed Hat 0${i}`, 'hat', ['hat', 'closed'], makeHat({ open: false, seed: 180 + i, decay: 0.024 + (i % 4) * 0.004 }));
  }
  for (let i = 1; i <= 4; i += 1) {
    oneShot(`hat_open_0${i}`, `Open Hat 0${i}`, 'openhat', ['hat', 'open'], makeHat({ open: true, seed: 190 + i, decay: 0.14 + i * 0.025 }));
  }
  for (let i = 1; i <= 3; i += 1) {
    oneShot(`perc_click_0${i}`, `Perc Click 0${i}`, 'perc', ['perc', 'click'], makePerc({ freq: 620 + i * 120, decay: 0.05, seed: 200 + i }));
  }
  for (let i = 1; i <= 3; i += 1) {
    oneShot(`perc_tom_0${i}`, `Perc Tom 0${i}`, 'perc', ['perc', 'tom'], makePerc({ freq: 150 + i * 35, decay: 0.16, seed: 210 + i }));
  }
  for (let i = 1; i <= 2; i += 1) {
    oneShot(`perc_shaker_0${i}`, `Shaker 0${i}`, 'perc', ['perc', 'shaker'], makePerc({ freq: 1200 + i * 180, decay: 0.035, seed: 220 + i }));
  }
  for (let i = 1; i <= 2; i += 1) {
    oneShot(`tom_low_0${i}`, `Low Tom 0${i}`, 'tom', ['tom', 'low'], makeTom(92 + i * 12, 230 + i));
  }
  for (let i = 1; i <= 2; i += 1) {
    oneShot(`tom_high_0${i}`, `High Tom 0${i}`, 'tom', ['tom', 'high'], makeTom(148 + i * 14, 240 + i));
  }
  const bassMidis: [string, number][] = [
    ['bass_hit_01', 36],
    ['bass_hit_02', 40],
    ['bass_hit_03', 43],
    ['bass_hit_04', 45],
    ['bass_hit_05', 48],
    ['bass_hit_06', 50],
    ['bass_hit_07', 41],
    ['bass_hit_08', 55],
  ];
  bassMidis.forEach(([id, midi], index) => {
    oneShot(id, `Bass Hit ${index + 1}`, 'bass', ['bass', 'one-shot'], makeBassHit(midi, 0.3 + (index % 3) * 0.05, 560 + index * 60, 250 + index));
  });
  oneShot('keys_ep_c4', 'Electric Piano C4', 'keys', ['keys', 'ep', 'sampled'], makeKeysSample(60));
  oneShot('rim_01', 'Rim Shot', 'perc', ['rim', 'perc'], makeRim(260));
  oneShot('crash_01', 'Crash Cymbal', 'cymbal', ['crash', 'cymbal'], makeCrash(261));
  oneShot('sub_drop_01', 'Sub Drop', 'fx', ['sub', 'drop'], makeSubDrop(262));

  const sfx = (id: string, name: string, category: string, tags: string[], audio: AudioData) => {
    pack.addAudio(id, name, `sfx/${id}.wav`, audio, { type: 'sfx', category, tags });
  };
  [1.2, 1.6, 2.0, 2.4].forEach((dur, i) => {
    sfx(`sfx_riser_0${i + 1}`, `Riser 0${i + 1}`, 'riser', ['riser', 'transition', 'build'], makeRiser(dur, 300 + i));
  });
  [1.4, 1.8, 2.2].forEach((dur, i) => {
    sfx(`sfx_impact_0${i + 1}`, `Impact 0${i + 1}`, 'impact', ['impact', 'transition', 'hit'], makeImpact(dur, 320 + i));
  });
  [1.1, 1.4].forEach((dur, i) => {
    sfx(`sfx_downlifter_0${i + 1}`, `Downlifter 0${i + 1}`, 'downlifter', ['downlifter', 'transition'], makeDownlifter(dur, 340 + i));
  });
  [0.8, 1.0].forEach((dur, i) => {
    sfx(`sfx_whoosh_0${i + 1}`, `Whoosh 0${i + 1}`, 'whoosh', ['whoosh', 'transition'], makeWhoosh(dur, 360 + i));
  });
  sfx('sfx_vinyl_noise_01', 'Vinyl Noise Loop', 'ambience', ['vinyl', 'noise', 'lofi', 'ambience'], makeVinylNoise(4, 370));

  const irs: [string, string, number, number, number][] = [
    ['ir_small_room', 'Small Room IR', 0.45, 5000, 400],
    ['ir_plate', 'Plate IR', 0.9, 6000, 410],
    ['ir_hall', 'Hall IR', 1.3, 3500, 420],
    ['ir_cathedral', 'Cathedral IR', 1.7, 2800, 430],
    ['ir_tape', 'Tape Space IR', 0.7, 2200, 440],
    ['ir_cabinet', 'Cabinet IR', 0.35, 1800, 450],
  ];
  for (const [id, name, decay, damp, seed] of irs) {
    pack.addAudio(id, name, `ir/${id}.wav`, makeIr(decay, damp, seed), {
      type: 'ir',
      category: 'reverb',
      tags: ['ir', 'reverb', 'space'],
    });
  }

  const loop = (
    id: string,
    name: string,
    category: string,
    tags: string[],
    audio: AudioData,
    bpm: number,
    bars: number,
    key: string,
  ) => {
    pack.addAudio(id, name, `loops/${id}.wav`, audio, {
      type: 'loop',
      category,
      tags,
      bpm,
      bars,
      key,
      loopable: true,
    });
  };

  const lofiPattern = (variant: number) => ({
    kick: variant === 1 ? [0, 7, 10] : variant === 2 ? [0, 6, 10] : [0, 3, 10],
    snare: [4, 12],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    perc: variant === 3 ? [3, 11, 14] : [3, 11],
  });
  for (let i = 1; i <= 3; i += 1) {
    loop(`loop_lofi_drums_0${i}`, `Lo-fi Drums 0${i} (90 BPM)`, 'drum-loop', ['lofi', 'drums', 'swing'], renderDrumLoop(90, 2, lofiPattern(i), 500 + i, 0.18), 90, 2, 'Cm');
  }
  const housePattern = {
    kick: [0, 4, 8, 12],
    clap: [4, 12],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    openhat: [2, 6, 10, 14],
  };
  for (let i = 1; i <= 3; i += 1) {
    loop(`loop_house_drums_0${i}`, `House Drums 0${i} (124 BPM)`, 'drum-loop', ['house', 'drums', 'groove'], renderDrumLoop(124, 2, housePattern, 520 + i, 0), 124, 2, 'Am');
  }
  const trapPattern = (variant: number) => ({
    kick: variant === 2 ? [0, 5, 8, 10] : [0, 6, 10, 11],
    snare: [4, 12],
    hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    openhat: [7],
  });
  for (let i = 1; i <= 3; i += 1) {
    loop(`loop_trap_drums_0${i}`, `Trap Drums 0${i} (140 BPM)`, 'drum-loop', ['trap', 'drums', '808'], renderDrumLoop(140, 2, trapPattern(i), 540 + i, 0), 140, 2, 'Fm');
  }
  const synthwavePattern = {
    kick: [0, 8, 10],
    snare: [4, 12],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    tom: [14],
  };
  for (let i = 1; i <= 3; i += 1) {
    loop(`loop_synthwave_drums_0${i}`, `Synthwave Drums 0${i} (110 BPM)`, 'drum-loop', ['synthwave', 'drums', 'retro'], renderDrumLoop(110, 2, synthwavePattern, 560 + i, 0), 110, 2, 'Dm');
  }
  loop('loop_lofi_chords_90', 'Lo-fi Chords (90 BPM, Cm)', 'chord-loop', ['lofi', 'chords', 'warm'], renderChordLoop(90, 2, [[60, 63, 67, 70], [63, 67, 70, 74], [68, 72, 75, 79], [65, 68, 72, 75]], 600), 90, 2, 'Cm');
  loop('loop_house_chords_124', 'House Chords (124 BPM, Am)', 'chord-loop', ['house', 'chords', 'bright'], renderChordLoop(124, 2, [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]], 610), 124, 2, 'Am');
  loop('loop_trap_chords_140', 'Trap Chords (140 BPM, Fm)', 'chord-loop', ['trap', 'chords', 'dark'], renderChordLoop(140, 2, [[65, 68, 72], [60, 63, 67], [56, 60, 63], [58, 62, 65]], 620), 140, 2, 'Fm');
  loop('loop_synthwave_chords_110', 'Synthwave Chords (110 BPM, Dm)', 'chord-loop', ['synthwave', 'chords', 'retro'], renderChordLoop(110, 2, [[62, 65, 69], [58, 62, 65], [65, 69, 72], [60, 64, 67]], 630), 110, 2, 'Dm');
  loop('loop_lofi_bass_90', 'Lo-fi Bass (90 BPM, Cm)', 'bass-loop', ['lofi', 'bass'], renderBassLoop(90, 2, 36, 'sustain', 640), 90, 2, 'Cm');
  loop('loop_house_bass_124', 'House Bass (124 BPM, Am)', 'bass-loop', ['house', 'bass'], renderBassLoop(124, 2, 33, 'offbeat', 650), 124, 2, 'Am');
  loop('loop_trap_bass_140', 'Trap Bass (140 BPM, Fm)', 'bass-loop', ['trap', 'bass'], renderBassLoop(140, 2, 29, 'sustain', 660), 140, 2, 'Fm');
  loop('loop_synthwave_bass_110', 'Synthwave Bass (110 BPM, Dm)', 'bass-loop', ['synthwave', 'bass'], renderBassLoop(110, 2, 38, 'eighth', 670), 110, 2, 'Dm');

  for (const preset of STARTER_PRESETS) {
    pack.addJson(`preset_${preset.id}`, preset.name, `presets/${preset.id}.json`, preset, {
      type: 'preset',
      category: preset.category,
      tags: preset.tags,
      device: preset.device,
    });
  }
  for (const chain of STARTER_CHAINS) {
    pack.addJson(`chain_${chain.id.replace(/^chain_/, '')}`, chain.name, `chains/${chain.id}.json`, chain, {
      type: 'fx-chain',
      category: chain.category,
      tags: chain.tags,
    });
  }
  for (const kit of STARTER_KITS) {
    pack.addJson(kit.id, kit.name, `kits/${kit.id}.json`, kit, {
      type: 'drum-kit',
      category: 'kit',
      tags: ['drums', 'kit'],
    });
  }
  pack.addJson(
    'inst_ep_warm',
    'Warm Electric Piano (Multi-sample)',
    'instruments/ep_warm.json',
    {
      id: 'inst_ep_warm',
      name: 'Warm Electric Piano',
      rootNote: 60,
      sample: 'keys_ep_c4',
      params: { attack: 0.01, release: 0.4, cutoff: 9000, volume: 0.9 },
    },
    { type: 'instrument', category: 'keys', tags: ['ep', 'keys', 'sampled'] },
  );
  for (const midi of STARTER_MIDI) {
    pack.addJson(midi.id, midi.name, `midi/${midi.id}.json`, midi, {
      type: 'midi',
      category: midi.id.includes('drums') ? 'drum-pattern' : midi.id.includes('bass') ? 'bassline' : midi.id.includes('chords') ? 'chords' : 'melody',
      tags: ['midi', midi.key?.toLowerCase() ?? 'general'],
      bpm: midi.bpm,
      bars: midi.bars,
      key: midi.key,
    });
  }
  for (const template of STARTER_TEMPLATES) {
    pack.addJson(template.id, template.name, `templates/${template.id}.json`, template, {
      type: 'template',
      category: template.style,
      tags: ['template', template.style],
      bars: template.bars,
      bpm: template.bpm,
      key: template.key,
    });
  }

  return pack.finalize({
    name: 'Starter Core',
    version: '1.0.0',
    description:
      'Built-in starter pack: 60 one-shots, 12 SFX, 20 loops, 6 IRs, 4 drum kits, 30 presets, 12 FX chains, 16 MIDI patterns, 1 multi-sample instrument and 4 templates.',
    tags: ['starter', 'lofi', 'house', 'trap', 'synthwave', 'drums', 'loops', 'presets', 'sfx'],
    builtIn: true,
  });
}

// ---------------------------------------------------------------------------
// Themed packs (7 downloadable packs, 155 assets each)
// ---------------------------------------------------------------------------

interface ThemeConfig {
  id: string;
  name: string;
  prefix: string;
  description: string;
  bpm: number;
  key: string;
  scale: 'minor' | 'major';
  style: 'lofi' | 'house' | 'trap' | 'synthwave' | 'cinematic' | 'world';
  tags: string[];
  chordDegrees: number[];
  seventh: boolean;
  chordMode: 'sustain' | 'stab' | 'arp';
  bassMode: 'sustain' | 'offbeat' | '808' | 'eighth';
  swing: number;
  drumPattern: Record<string, number[]>;
  seed: number;
}

const THEMES: ThemeConfig[] = [
  {
    id: 'lofi-essentials', name: 'Lo-fi Essentials', prefix: 'lofi', bpm: 88, key: 'C', scale: 'minor', style: 'lofi',
    description: 'Dusty lo-fi one-shots, swung loops, SFX, multi-sample keys/pad instruments, 30 presets, 12 FX chains, 76 MIDI patterns and 8 templates.',
    tags: ['lofi', 'chill', 'warm', 'loops', 'presets'], chordDegrees: [0, 3, 5, 4], seventh: true, chordMode: 'sustain', bassMode: 'sustain', swing: 0.2,
    drumPattern: { kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], perc: [3, 11] }, seed: 700,
  },
  {
    id: 'house-essentials', name: 'House Essentials', prefix: 'house', bpm: 124, key: 'A', scale: 'minor', style: 'house',
    description: 'Four-on-the-floor house drums, offbeat bass and chord loops, SFX, sampled instruments, presets, FX chains and MIDI.',
    tags: ['house', 'dance', 'groove', 'loops', 'presets'], chordDegrees: [0, 5, 3, 4], seventh: false, chordMode: 'stab', bassMode: 'offbeat', swing: 0,
    drumPattern: { kick: [0, 4, 8, 12], clap: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], openhat: [2, 6, 10, 14] }, seed: 800,
  },
  {
    id: 'trap-essentials', name: 'Trap Essentials', prefix: 'trap', bpm: 140, key: 'F', scale: 'minor', style: 'trap',
    description: '808-ready trap drums, dark loops, sub drops, sampled instruments, presets, FX chains and rolling hi-hat MIDI patterns.',
    tags: ['trap', 'dark', '808', 'loops', 'presets'], chordDegrees: [0, 5, 3, 4], seventh: false, chordMode: 'sustain', bassMode: '808', swing: 0,
    drumPattern: { kick: [0, 6, 10, 11], snare: [4, 12], hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], openhat: [7] }, seed: 900,
  },
  {
    id: 'synthwave-essentials', name: 'Synthwave Essentials', prefix: 'synthwave', bpm: 110, key: 'D', scale: 'minor', style: 'synthwave',
    description: 'Retro synthwave loops, analog-style one-shots, risers, sampled pad/keys instruments, presets and arpeggio MIDI packs.',
    tags: ['synthwave', 'retro', 'neon', 'loops', 'presets'], chordDegrees: [0, 5, 3, 4], seventh: false, chordMode: 'arp', bassMode: 'eighth', swing: 0,
    drumPattern: { kick: [0, 8, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], tom: [14] }, seed: 1000,
  },
  {
    id: 'cinematic-essentials', name: 'Cinematic Essentials', prefix: 'cinematic', bpm: 80, key: 'D', scale: 'minor', style: 'cinematic',
    description: 'Cinematic pads, slow drums, wide IRs, sampled instruments, hybrid presets, FX chains and long-form MIDI patterns.',
    tags: ['cinematic', 'epic', 'ambient', 'loops', 'presets'], chordDegrees: [0, 5, 3, 4], seventh: true, chordMode: 'sustain', bassMode: 'sustain', swing: 0,
    drumPattern: { kick: [0, 10], snare: [8, 12], hat: [0, 4, 8, 12], tom: [14, 15], perc: [3] }, seed: 1100,
  },
  {
    id: 'world-essentials', name: 'World Essentials', prefix: 'world', bpm: 100, key: 'G', scale: 'major', style: 'world',
    description: 'Organic world percussion, bright major-key loops, sampled keys/pad instruments, presets, FX chains and MIDI grooves.',
    tags: ['world', 'organic', 'percussion', 'loops', 'presets'], chordDegrees: [0, 3, 5, 4], seventh: false, chordMode: 'arp', bassMode: 'eighth', swing: 0.08,
    drumPattern: { kick: [0, 6, 8], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], perc: [1, 3, 5, 7, 9, 11, 13, 15], tom: [10, 14] }, seed: 1200,
  },
  {
    id: 'sfx-transitions', name: 'SFX & Transitions', prefix: 'sfx', bpm: 120, key: 'C', scale: 'minor', style: 'cinematic',
    description: 'Risers, impacts, downlifters, whooshes, IRs, transition loops, presets, FX chains and MIDI tools for builds and drops.',
    tags: ['sfx', 'transition', 'riser', 'impact', 'loops', 'presets'], chordDegrees: [0, 5, 3, 4], seventh: false, chordMode: 'sustain', bassMode: 'sustain', swing: 0,
    drumPattern: { kick: [0, 8], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] }, seed: 1300,
  },
];

function buildThemePack(theme: ThemeConfig) {
  const pack = createPackContext(theme.id);
  const { prefix, bpm, key, scale, tags, seed } = theme;
  const rng = createRng(seed);
  const keyLabel = `${key}${scale === 'minor' ? 'm' : ''}`;
  const rootMidi = chordRootMidi(key, 4);
  const chords = theme.chordDegrees.map((degree) => diatonicChord(rootMidi, scale, degree, theme.seventh));
  const bassRoot = diatonicChord(chordRootMidi(key, 2), scale, 0, false)[0];
  const shortName = theme.name.replace(/ Essentials$/, '').replace(/ & Transitions$/, '');

  // --- one-shots (8) ---
  const oneShot = (id: string, name: string, category: string, extraTags: string[], audio: AudioData, extra: Partial<ItemMeta> = {}) => {
    pack.addAudio(`${prefix}_${id}`, name, `samples/${prefix}_${id}.wav`, audio, {
      type: 'one-shot',
      category,
      tags: [prefix, category, ...extraTags],
      ...extra,
    });
  };
  oneShot('kick_01', `${shortName} Kick`, 'kick', ['kick'], makeKick({ freqStart: 150 + (seed % 30), freqEnd: 48, decay: 0.24, click: 0.3, drive: 1.5, seed: seed + 1 }));
  oneShot('snare_01', `${shortName} Snare`, 'snare', ['snare'], makeSnare({ tone: 180, decay: 0.07, noiseDecay: 0.14, bright: 1800, seed: seed + 2 }));
  oneShot('clap_01', `${shortName} Clap`, 'clap', ['clap'], makeClap(seed + 3, 0.13));
  oneShot('hat_01', `${shortName} Closed Hat`, 'hat', ['hat'], makeHat({ open: false, seed: seed + 4, decay: 0.03 }));
  oneShot('openhat_01', `${shortName} Open Hat`, 'openhat', ['hat', 'open'], makeHat({ open: true, seed: seed + 5, decay: 0.16 }));
  oneShot('perc_01', `${shortName} Perc`, 'perc', ['perc'], makePerc({ freq: 420 + (seed % 200), decay: 0.08, seed: seed + 6 }));
  oneShot('tom_01', `${shortName} Tom`, 'tom', ['tom'], makeTom(110 + (seed % 40), seed + 7));
  oneShot('bass_01', `${shortName} Bass Hit`, 'bass', ['bass'], makeBassHit(bassRoot, 0.32, 640, seed + 8));

  // --- loops (4) ---
  const loop = (id: string, name: string, category: string, extraTags: string[], audio: AudioData, bars = 2) => {
    pack.addAudio(`${prefix}_${id}`, name, `loops/${prefix}_${id}.wav`, audio, {
      type: 'loop',
      category,
      tags: [prefix, category, ...extraTags],
      bpm,
      bars,
      key: keyLabel,
      loopable: true,
    });
  };
  const variantPattern = {
    ...theme.drumPattern,
    kick: theme.drumPattern.kick,
    perc: theme.drumPattern.perc ? [...theme.drumPattern.perc, 15] : [7, 15],
  };
  loop('loop_drums_01', `${shortName} Drums Loop 01`, 'drum-loop', ['drums', 'loop'], renderDrumLoop(bpm, 2, theme.drumPattern, seed + 20, theme.swing));
  loop('loop_drums_02', `${shortName} Drums Loop 02`, 'drum-loop', ['drums', 'loop'], renderDrumLoop(bpm, 2, variantPattern, seed + 21, theme.swing));
  loop('loop_chords_01', `${shortName} Chords Loop`, 'chord-loop', ['chords', 'loop'], renderChordLoop(bpm, 2, chords, seed + 22));
  loop('loop_bass_01', `${shortName} Bass Loop`, 'bass-loop', ['bass', 'loop'], renderBassLoop(bpm, 2, bassRoot, theme.bassMode === '808' ? 'sustain' : theme.bassMode, seed + 23));

  // --- sfx (4) ---
  const sfx = (id: string, name: string, category: string, extraTags: string[], audio: AudioData) => {
    pack.addAudio(`${prefix}_${id}`, name, `sfx/${prefix}_${id}.wav`, audio, {
      type: 'sfx',
      category,
      tags: [prefix, category, ...extraTags],
    });
  };
  sfx('sfx_riser_01', `${shortName} Riser`, 'riser', ['riser', 'transition', 'build'], makeRiser(1.1, seed + 30));
  sfx('sfx_impact_01', `${shortName} Impact`, 'impact', ['impact', 'transition', 'hit'], makeImpact(1.3, seed + 31));
  sfx('sfx_downlifter_01', `${shortName} Downlifter`, 'downlifter', ['downlifter', 'transition'], makeDownlifter(1.0, seed + 32));
  sfx('sfx_whoosh_01', `${shortName} Whoosh`, 'whoosh', ['whoosh', 'transition'], makeWhoosh(0.85, seed + 33));

  // --- IRs (2) ---
  pack.addAudio(`${prefix}_ir_room_01`, `${shortName} Room IR`, `ir/${prefix}_ir_room_01.wav`, makeIr(0.45, 4200, seed + 40), {
    type: 'ir', category: 'reverb', tags: [prefix, 'ir', 'reverb', 'room'],
  });
  pack.addAudio(`${prefix}_ir_hall_01`, `${shortName} Hall IR`, `ir/${prefix}_ir_hall_01.wav`, makeIr(0.85, 3000, seed + 41), {
    type: 'ir', category: 'reverb', tags: [prefix, 'ir', 'reverb', 'hall'],
  });

  // --- instrument samples (7) ---
  const instSample = (id: string, name: string, audio: AudioData) => {
    pack.addAudio(`${prefix}_${id}`, name, `samples/${prefix}_${id}.wav`, audio, {
      type: 'one-shot',
      category: 'instrument-sample',
      tags: [prefix, 'instrument-sample'],
    });
  };
  instSample('keys_c3', `${shortName} Keys C3`, makeKeysSample(48));
  instSample('keys_c4', `${shortName} Keys C4`, makeKeysSample(60));
  instSample('keys_c5', `${shortName} Keys C5`, makeKeysSample(72));
  instSample('pad_c3_soft', `${shortName} Pad C3 Soft`, makePadSample(48, seed + 42, 0.25));
  instSample('pad_c3_loud', `${shortName} Pad C3 Loud`, makePadSample(48, seed + 43, 0.8));
  instSample('pad_c4_soft', `${shortName} Pad C4 Soft`, makePadSample(60, seed + 44, 0.25));
  instSample('pad_c4_loud', `${shortName} Pad C4 Loud`, makePadSample(60, seed + 45, 0.8));
  instSample('bass_c2', `${shortName} Bass C2`, makeBassSample(36, seed + 46));
  instSample('bass_c3', `${shortName} Bass C3`, makeBassSample(48, seed + 47));
  instSample('bass_c4', `${shortName} Bass C4`, makeBassSample(60, seed + 48));

  // --- kits (2) ---
  const kitPads = {
    kick: `${prefix}_kick_01`,
    snare: `${prefix}_snare_01`,
    clap: `${prefix}_clap_01`,
    hat: `${prefix}_hat_01`,
    openhat: `${prefix}_openhat_01`,
    perc: `${prefix}_perc_01`,
    tom: `${prefix}_tom_01`,
  };
  for (let i = 1; i <= 2; i += 1) {
    const kitId = `drumkit_${prefix}_0${i}`;
    pack.addJson(kitId, `${shortName} Kit 0${i}`, `kits/${kitId}.json`, { id: kitId, name: `${shortName} Kit 0${i}`, pads: kitPads }, {
      type: 'drum-kit', category: 'kit', tags: [prefix, 'drums', 'kit'],
    });
  }

  // --- instruments (3, multi-zone / velocity layers) ---
  const keysInstrumentId = `inst_${prefix}_keys`;
  const padInstrumentId = `inst_${prefix}_pad`;
  const bassInstrumentId = `inst_${prefix}_bass`;
  pack.addJson(
    keysInstrumentId,
    `${shortName} Electric Keys (3 zones)`,
    `instruments/${keysInstrumentId}.json`,
    {
      id: keysInstrumentId,
      name: `${shortName} Electric Keys`,
      rootNote: 60,
      sample: `${prefix}_keys_c4`,
      zones: [
        { sample: `${prefix}_keys_c3`, rootNote: 48, lowNote: 0, highNote: 54, velocityLow: 0, velocityHigh: 127 },
        { sample: `${prefix}_keys_c4`, rootNote: 60, lowNote: 55, highNote: 66, velocityLow: 0, velocityHigh: 127 },
        { sample: `${prefix}_keys_c5`, rootNote: 72, lowNote: 67, highNote: 127, velocityLow: 0, velocityHigh: 127 },
      ],
      params: { attack: 0.01, release: 0.45, cutoff: 9000, volume: 0.9 },
    },
    { type: 'instrument', category: 'keys', tags: [prefix, 'keys', 'sampled', 'multi-sample'] },
  );
  pack.addJson(
    padInstrumentId,
    `${shortName} Pad (zones + velocity layers)`,
    `instruments/${padInstrumentId}.json`,
    {
      id: padInstrumentId,
      name: `${shortName} Pad`,
      rootNote: 60,
      sample: `${prefix}_pad_c4_loud`,
      zones: [
        { sample: `${prefix}_pad_c3_soft`, rootNote: 48, lowNote: 0, highNote: 54, velocityLow: 0, velocityHigh: 80 },
        { sample: `${prefix}_pad_c3_loud`, rootNote: 48, lowNote: 0, highNote: 54, velocityLow: 81, velocityHigh: 127 },
        { sample: `${prefix}_pad_c4_soft`, rootNote: 60, lowNote: 55, highNote: 127, velocityLow: 0, velocityHigh: 80 },
        { sample: `${prefix}_pad_c4_loud`, rootNote: 60, lowNote: 55, highNote: 127, velocityLow: 81, velocityHigh: 127 },
      ],
      params: { attack: 0.05, release: 0.6, cutoff: 8000, volume: 0.85 },
    },
    { type: 'instrument', category: 'pad', tags: [prefix, 'pad', 'sampled', 'multi-sample'] },
  );
  pack.addJson(
    bassInstrumentId,
    `${shortName} Bass (3 zones)`,
    `instruments/${bassInstrumentId}.json`,
    {
      id: bassInstrumentId,
      name: `${shortName} Bass`,
      rootNote: 48,
      sample: `${prefix}_bass_c3`,
      zones: [
        { sample: `${prefix}_bass_c2`, rootNote: 36, lowNote: 0, highNote: 42, velocityLow: 0, velocityHigh: 127 },
        { sample: `${prefix}_bass_c3`, rootNote: 48, lowNote: 43, highNote: 54, velocityLow: 0, velocityHigh: 127 },
        { sample: `${prefix}_bass_c4`, rootNote: 60, lowNote: 55, highNote: 127, velocityLow: 0, velocityHigh: 127 },
      ],
      params: { attack: 0.005, release: 0.3, cutoff: 3600, volume: 0.9 },
    },
    { type: 'instrument', category: 'bass', tags: [prefix, 'bass', 'sampled', 'multi-sample'] },
  );

  // --- presets (30) ---
  const addPreset = (
    suffix: string,
    name: string,
    device: string,
    category: string,
    extraTags: string[],
    params: Record<string, number | string | boolean>,
  ) => {
    const id = `preset_${prefix}_${suffix}`;
    pack.addJson(id, name, `presets/${id}.json`, { id, name, device, category, tags: [prefix, category, ...extraTags], params }, {
      type: 'preset', category, tags: [prefix, category, ...extraTags], device,
    });
  };
  const subBase = {
    osc1: 'saw', osc2: 'square', detune: 6, cutoff: 2400, resonance: 1.2,
    attack: 0.01, decay: 0.25, sustain: 0.55, release: 0.5, envAmount: 1200, lfoRate: 2, lfoDepth: 0, glide: 0,
  };
  const fmBase = {
    harmonicity: 2, modulationIndex: 5, oscType: 'sine',
    attack: 0.01, decay: 0.3, sustain: 0.5, release: 0.6, volume: 0.8,
  };
  for (let i = 1; i <= 4; i += 1) {
    addPreset(`bass_0${i}`, `${shortName} Bass 0${i}`, 'synth.subtractive', 'bass', ['bass'], {
      ...subBase,
      osc1: ['triangle', 'saw', 'square', 'sine'][i - 1],
      osc2: 'sine',
      cutoff: 720 + i * 260,
      envAmount: 500 + i * 420,
      decay: 0.24 + i * 0.04,
      sustain: 0.5 + i * 0.05,
      release: 0.3 + i * 0.05,
      resonance: 0.8 + i * 0.25,
    });
  }
  for (let i = 1; i <= 4; i += 1) {
    addPreset(`keys_0${i}`, `${shortName} Keys 0${i}`, 'synth.subtractive', 'keys', ['keys'], {
      ...subBase,
      osc1: ['triangle', 'sine', 'saw', 'triangle'][i - 1],
      osc2: ['saw', 'triangle', 'sine', 'square'][i - 1],
      cutoff: 1600 + i * 380,
      envAmount: 750 + i * 180,
      attack: 0.012 + i * 0.004,
      decay: 0.45 + i * 0.08,
      sustain: 0.45,
      release: 0.7 + i * 0.08,
      resonance: 0.9,
    });
  }
  for (let i = 1; i <= 6; i += 1) {
    addPreset(`fm_0${i}`, `${shortName} FM 0${i}`, 'synth.fm', i % 2 === 0 ? 'pad' : 'lead', ['fm'], {
      ...fmBase,
      harmonicity: 1.5 + i * 0.4,
      modulationIndex: 3 + i * 0.8,
      attack: i % 2 === 0 ? 0.4 + i * 0.05 : 0.008,
      decay: 0.35 + i * 0.06,
      sustain: 0.5 + (i % 3) * 0.1,
      release: 0.6 + i * 0.08,
    });
  }
  for (let i = 1; i <= 2; i += 1) {
    addPreset(`pad_0${i}`, `${shortName} Pad 0${i}`, 'synth.subtractive', 'pad', ['pad'], {
      ...subBase,
      osc1: 'saw', osc2: 'saw', detune: 14 + i * 6,
      cutoff: 1500 + i * 500, envAmount: 600 + i * 200,
      attack: 0.6 + i * 0.15, decay: 1.1, sustain: 0.82, release: 1.8 + i * 0.3, resonance: 1.0,
    });
    addPreset(`lead_0${i}`, `${shortName} Lead 0${i}`, 'synth.subtractive', 'lead', ['lead'], {
      ...subBase,
      osc1: i === 1 ? 'saw' : 'square', osc2: 'saw', detune: 10,
      cutoff: 3000 + i * 500, envAmount: 1700 + i * 300,
      attack: 0.006, decay: 0.22, sustain: 0.58, release: 0.35, resonance: 1.5, glide: 0.08,
    });
  }
  for (let i = 1; i <= 4; i += 1) {
    addPreset(`pluck_0${i}`, `${shortName} Pluck 0${i}`, 'synth.subtractive', 'pluck', ['pluck'], {
      ...subBase,
      osc1: ['triangle', 'saw', 'sine', 'square'][i - 1], osc2: 'triangle',
      cutoff: 2000 + i * 350, envAmount: 2200,
      attack: 0.003, decay: 0.14 + i * 0.02, sustain: 0.1, release: 0.25 + i * 0.03, resonance: 1.6,
    });
  }
  for (let i = 1; i <= 4; i += 1) {
    addPreset(`drums_0${i}`, `${shortName} Drum Kit 0${i}`, 'drum.sampler', 'drums', ['drums'], {
      kit: `${theme.id}:drumkit_${prefix}_0${(i % 2) + 1}`,
      tune: -2 + i,
      decay: 0.85 + i * 0.08,
      volume: 0.92,
    });
  }
  addPreset('sampler_keys', `${shortName} Sampled Keys`, 'sampler.multi', 'sampler', ['sampler', 'keys'], {
    instrumentId: `${theme.id}:${keysInstrumentId}`,
    sampleAssetId: `${theme.id}:${prefix}_keys_c4`,
    rootNote: 60, attack: 0.01, release: 0.45, cutoff: 9000, volume: 0.9,
  });
  addPreset('sampler_pad', `${shortName} Sampled Pad`, 'sampler.multi', 'sampler', ['sampler', 'pad'], {
    instrumentId: `${theme.id}:${padInstrumentId}`,
    sampleAssetId: `${theme.id}:${prefix}_pad_c4_loud`,
    rootNote: 60, attack: 0.05, release: 0.6, cutoff: 8000, volume: 0.85,
  });
  addPreset('sampler_bass', `${shortName} Sampled Bass`, 'sampler.multi', 'sampler', ['sampler', 'bass'], {
    instrumentId: `${theme.id}:${bassInstrumentId}`,
    sampleAssetId: `${theme.id}:${prefix}_bass_c3`,
    rootNote: 48, attack: 0.005, release: 0.3, cutoff: 3600, volume: 0.9,
  });
  addPreset('fx_filter', `${shortName} Warm Filter`, 'fx.filter', 'fx', ['filter'], {
    type: 'lowpass', cutoff: 3200, resonance: 0.8,
  });
  addPreset('fx_reverb', `${shortName} Plate Reverb`, 'fx.reverb', 'fx', ['reverb'], {
    roomSize: 0.75, dampening: 3800, wet: 0.26,
  });

  // --- FX chains (12) ---
  STARTER_CHAINS.forEach((chain, index) => {
    const id = `chain_${prefix}_${pad2(index + 1)}_${chain.id.replace(/^chain_/, '')}`;
    const name = `${shortName} ${chain.name}`;
    pack.addJson(id, name, `chains/${id}.json`, {
      id,
      name,
      category: chain.category,
      tags: [prefix, ...chain.tags],
      chain: chain.chain,
    }, {
      type: 'fx-chain', category: chain.category, tags: [prefix, ...chain.tags],
    });
  });

  // --- MIDI (76) ---
  const addMidi = (
    id: string,
    name: string,
    category: string,
    bars: number,
    notes: { pitch: number | string; startBeat: number; durationBeats: number; velocity: number }[],
  ) => {
    pack.addJson(id, name, `midi/${id}.json`, { id, name, bars, bpm, key: keyLabel, notes }, {
      type: 'midi', category, tags: [prefix, 'midi', category], bpm, bars, key: keyLabel,
    });
  };
  // 16 chord progressions
  for (let i = 0; i < 16; i += 1) {
    const notes: { pitch: number; startBeat: number; durationBeats: number; velocity: number }[] = [];
    for (let bar = 0; bar < 4; bar += 1) {
      const degree = theme.chordDegrees[(bar + i) % theme.chordDegrees.length];
      const pitches = diatonicChord(rootMidi, scale, degree, theme.seventh || i % 3 === 0);
      for (const pitch of pitches) {
        notes.push({ pitch, startBeat: bar * 4, durationBeats: 3.8, velocity: 0.66 + (i % 3) * 0.03 });
      }
    }
    addMidi(`${prefix}_midi_chords_${pad2(i + 1)}`, `${shortName} Chords ${pad2(i + 1)}`, 'chords', 4, notes);
  }
  // 20 drum patterns
  for (let i = 0; i < 20; i += 1) {
    const notes: { pitch: string; startBeat: number; durationBeats: number; velocity: number }[] = [];
    for (let bar = 0; bar < 2; bar += 1) {
      for (const [pad, steps] of Object.entries(theme.drumPattern)) {
        const core = pad === 'kick' || pad === 'snare' || pad === 'clap';
        for (const step of steps) {
          if (!core && rng() < 0.12) continue;
          const swingOffset = step % 2 === 1 ? theme.swing * 0.12 : 0;
          notes.push({
            pitch: pad,
            startBeat: bar * 4 + step * 0.25 + swingOffset,
            durationBeats: 0.25,
            velocity: step % 4 === 0 ? 0.9 : 0.72,
          });
        }
      }
      if (i % 4 === 3) {
        for (const step of [13, 14, 15]) {
          notes.push({ pitch: 'snare', startBeat: bar * 4 + step * 0.25, durationBeats: 0.25, velocity: 0.55 });
        }
      }
    }
    addMidi(`${prefix}_midi_drums_${pad2(i + 1)}`, `${shortName} Drums ${pad2(i + 1)}`, 'drum-pattern', 2, notes);
  }
  // 20 melodies
  for (let i = 0; i < 20; i += 1) {
    const notes: { pitch: number; startBeat: number; durationBeats: number; velocity: number }[] = [];
    const rootPc = rootMidi % 12;
    let prev = chordRootMidi(key, 5);
    for (let bar = 0; bar < 2; bar += 1) {
      const degree = theme.chordDegrees[(bar + i) % theme.chordDegrees.length];
      const chordPitches = diatonicChord(rootMidi, scale, degree, theme.seventh).map((p) => p + 12);
      const slots = i % 2 === 0 ? [0, 0.5, 1, 1.75, 2.5, 3, 3.5] : [0, 0.75, 1.5, 2, 2.75, 3.25, 3.75];
      for (const slot of slots) {
        if (rng() < 0.15) continue;
        let pitch: number;
        if (rng() < 0.55) {
          pitch = chordPitches[Math.floor(rng() * chordPitches.length) % chordPitches.length];
        } else {
          const step = Math.floor(rng() * 7) - 3;
          pitch = prev + step * (rng() < 0.5 ? 1 : 2);
        }
        pitch = correctToScale(Math.max(60, Math.min(84, pitch)), rootPc, scale);
        prev = pitch;
        notes.push({
          pitch,
          startBeat: bar * 4 + slot,
          durationBeats: rng() < 0.35 ? 0.65 : 0.35,
          velocity: Number((0.62 + rng() * 0.22).toFixed(2)),
        });
      }
    }
    addMidi(`${prefix}_midi_melody_${pad2(i + 1)}`, `${shortName} Melody ${pad2(i + 1)}`, 'melody', 2, notes);
  }
  // 20 basslines
  for (let i = 0; i < 20; i += 1) {
    const notes: { pitch: number; startBeat: number; durationBeats: number; velocity: number }[] = [];
    for (let bar = 0; bar < 2; bar += 1) {
      const degree = theme.chordDegrees[(bar + i) % theme.chordDegrees.length];
      const root = diatonicChord(chordRootMidi(key, 2), scale, degree, false)[0];
      const mode = (i + bar) % 4;
      if (mode === 0) {
        notes.push({ pitch: root, startBeat: bar * 4, durationBeats: 2.4, velocity: 0.85 });
        notes.push({ pitch: root + 7, startBeat: bar * 4 + 2.5, durationBeats: 1.2, velocity: 0.7 });
      } else if (mode === 1) {
        for (const o of [0.5, 1.5, 2.5, 3.5]) {
          notes.push({ pitch: root, startBeat: bar * 4 + o, durationBeats: 0.4, velocity: 0.85 });
        }
      } else if (mode === 2) {
        for (let e = 0; e < 8; e += 1) {
          notes.push({ pitch: e === 7 ? root + 7 : root, startBeat: bar * 4 + e * 0.5, durationBeats: 0.42, velocity: e % 2 === 0 ? 0.85 : 0.7 });
        }
      } else {
        notes.push({ pitch: root, startBeat: bar * 4, durationBeats: 1.4, velocity: 0.86 });
        notes.push({ pitch: root, startBeat: bar * 4 + 1.75, durationBeats: 0.65, velocity: 0.74 });
        notes.push({ pitch: root + 7, startBeat: bar * 4 + 2.75, durationBeats: 0.9, velocity: 0.78 });
      }
    }
    addMidi(`${prefix}_midi_bass_${pad2(i + 1)}`, `${shortName} Bass ${pad2(i + 1)}`, 'bassline', 2, notes);
  }

  // --- templates (8) ---
  const templateBars = [8, 16, 16, 16, 32, 16, 8, 16];
  for (let i = 0; i < 8; i += 1) {
    const id = `${prefix}_template_0${i + 1}`;
    pack.addJson(
      id,
      `${shortName} Template 0${i + 1}`,
      `templates/${id}.json`,
      { id, name: `${shortName} Template 0${i + 1}`, style: theme.style, bars: templateBars[i], seed: seed + 100 + i, bpm, key },
      {
        type: 'template',
        category: theme.style,
        tags: [prefix, 'template', theme.style],
        bars: templateBars[i],
        bpm,
        key,
      },
    );
  }

  return pack.finalize({
    name: theme.name,
    version: '1.0.0',
    description: theme.description,
    tags: theme.tags,
    builtIn: false,
  });
}

// ---------------------------------------------------------------------------
// Build all packs
// ---------------------------------------------------------------------------

const results = [buildStarterCore(), ...THEMES.map((theme) => buildThemePack(theme))];
let totalAssets = 0;
let totalBytes = 0;
for (const result of results) {
  totalAssets += result.count;
  totalBytes += result.sizeBytes;
  console.log(
    `[asset-factory] ${result.manifest.id}: ${result.count} assets, ${(result.sizeBytes / 1024 / 1024).toFixed(2)} MB`,
  );
}
console.log(
  `[asset-factory] TOTAL: ${results.length} packs, ${totalAssets} assets, ${(totalBytes / 1024 / 1024).toFixed(2)} MB. Watermark: ${WATERMARK}`,
);
console.log('[asset-factory] Run `npm run pack:build` to validate and publish packs to public/packs.');
