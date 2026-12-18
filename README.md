# Pupu Studio

**English** | [简体中文](README.zh-CN.md)

> **Live demo:** https://hublotcheung.github.io/pupu-studio/
>
> **Watermark:** `Hublot_Cheung`
>
> **Notice:** This project is for non-commercial use only, for mutual learning and exchange. Infringement will be pursued. More software developers are welcome to join the development.
>
> 本项目非商业用途，仅供互相学习交流，侵权必究，欢迎更多软件开发者一起加入开发。

Pupu Studio is a trilingual (English / Simplified Chinese / Traditional Chinese) AI music production studio that runs entirely in the browser. It combines a full DAW workflow, an extensible asset-pack ecosystem and an AI Producer that edits real project data through tool calls with diff preview, apply/discard and undo.

## Features

### DAW & editing
- Multi-track projects with sections (intro / verse / chorus / bridge / outro), BPM, key, scale and length
- Arrangement timeline: select, drag to move, drag right edge to trim, split at playhead, duplicate, delete, loop playback, animated playhead
- Piano roll / step editor: click to add notes, click notes to delete, drum tracks laid out by pad, in-scale highlighting, octave switching
- Automation editor: per-track volume / pan / bus-send lanes, click to add points, drag points, delete points; automation is applied in both real-time playback and offline export
- 1/4-beat snapping, 50-step undo/redo snapshots, localStorage autosave
- Audio recording from microphone, local audio file import, MIDI file import; recorded/imported audio is stored in IndexedDB
- Keyboard shortcuts: `Space` play/stop, `Ctrl/⌘+Z` undo, `Shift+Ctrl/⌘+Z` / `Ctrl+Y` redo, `Ctrl/⌘+K` command palette

### Instruments, effects & mixer
- 4 instruments: `drum.sampler`, `synth.subtractive`, `synth.fm`, `sampler.multi` (multi-zone + velocity layers)
- 21 effects: 3-band EQ, filter, compressor, limiter, convolution reverb, delay, chorus, saturation, bitcrusher, phaser, tremolo, stereo widener, gain/pan utility, convolver, noise gate, flanger, auto filter, sidechain ducking, spectrum analyzer, loudness meter, tuner
- Mixer: per-track insert chains, volume, pan, mute/solo, master volume and limiter, master level meter, send/return buses with insert chains, per-track bus sends
- Presets: 43 built-in presets + 240 pack presets (283 total) with search, category filters and one-click apply
- Export: WAV, MP3 (via `@breezystack/lamejs`, LGPL-3.0), per-track stems ZIP, MIDI, project JSON import/export
- High-quality time stretching: built-in WSOLA (waveform similarity overlap-add) for tempo-synced loops and pitch-shifted clips, shared by playback and export
- Web MIDI keyboard input preview for the selected track

### Asset packs & asset factory
- Unified `pack.json` / `catalog.json` schema (Zod), checksums, loudness/peak metadata, watermark enforcement
- **8 packs, 1,250 assets**:
  - `starter-core` (built-in, 165 assets): 60 one-shots, 12 SFX, 20 loops, 6 IRs, 4 drum kits, 1 multi-sample instrument, 16 MIDI, 30 presets, 12 FX chains, 4 templates
  - 7 downloadable themed packs (155 assets each): `lofi-essentials`, `house-essentials`, `trap-essentials`, `synthwave-essentials`, `cinematic-essentials`, `world-essentials`, `sfx-transitions`
  - Totals across packs: 240 presets, 96 FX chains, 548 MIDI patterns, 60 templates, 20 IRs, 15 multi-sample instruments with zones and velocity layers
- Asset Library UI: pack list, install/uninstall with Cache Storage, search/type filters, audition, one-click use
- Local user Pack import: import a `.zip` containing `pack.json`; packs are stored in IndexedDB and marked as local (example file: `public/examples/example-local-pack.zip`)
- Asset factory (`scripts/asset-factory/`): pure TypeScript DSP renders original WAV assets, all owned by the project and released under CC0-1.0
- `npm run pack:lint` enforces license allowlist (`CC0-1.0` / `Owned` / `CC-BY-4.0`), author/source fields, file existence, SHA-256 checksums, duplicate audio, clipping, loop metadata and the `Hublot_Cheung` watermark in every asset file
- In-app "Licenses & Credits" page with per-pack license, author, source and item-level tables

### AI Producer
- Default "Demo mode (Mock)" works without an API key
- OpenAI-compatible provider: DeepSeek / OpenAI / Qwen / Kimi / local Ollama (Base URL, API key and model configured in Settings)
- 15 tools: `update_project`, `add_track`, `update_track`, `generate_drum_pattern`, `generate_chord_progression`, `generate_bassline`, `generate_melody`, `generate_arrangement`, `search_assets`, `add_asset_to_track`, `load_preset`, `apply_fx_chain`, `add_section`, `suggest_mix`, `render_preview`
- Transactional edits: tools run on a project draft → Zod and music-theory validation → diff preview → Apply/Discard → undoable
- Asset-aware: `generate_arrangement(useAssets=true)` picks installed kits, presets and FX chains; `search_assets` returns only real `packId:itemId` entries
- Music-theory guard: generated melodies are corrected to the current scale
- API keys stay in browser localStorage only and are never committed

### Localization & UX
- Simplified Chinese (`zh-CN`), Traditional Chinese (`zh-TW`) and English (`en`), auto-detected, switchable and persisted; tests guarantee identical dictionary keys
- Onboarding guide on first visit, 6 built-in style templates + demo/blank projects + pack templates, command palette, shortcut help
- Error boundary, autosave badge, toast notifications, responsive layout

## Live demo & deployment

- GitHub Pages: **https://hublotcheung.github.io/pupu-studio/**
- `vite.config.ts` sets `base: '/pupu-studio/'`; all catalog/manifest/asset fetches go through a base-path helper, so sub-path hosting works
- `public/404.html` redirects unknown sub-paths back to `/pupu-studio/` for refresh safety
- Deployed to the `gh-pages` branch with `npm run deploy:pages` (after `npm run build`); `npm test` / `npm run build` automatically run pack lint and pack publishing first, so the same checks can be wired into any CI

## Tech stack

Vite 5 · React 18 · TypeScript 5 · Tone.js 14 · Zustand 4 · Zod 3 · Vitest 2 · fflate · @breezystack/lamejs (LGPL-3.0) · plain CSS

## Quick start

Requirements: Node.js 24 (or Node 22.18+ with native TypeScript execution), npm.

```bash
npm install
npm run dev          # predev publishes packs, then starts Vite at http://localhost:5173/pupu-studio/
npm run build        # prebuild publishes packs, then typecheck + production build
npm test             # pretest lints packs, then runs 41 tests
```

Asset & maintenance scripts:

```bash
npm run assets:build    # regenerate packs-src (8 packs, 1,250 assets) with the asset factory
npm run pack:build      # validate, publish to public/packs and write catalog.json
npm run pack:lint       # license/watermark/checksum/quality checks only
npm run examples:build  # build public/examples/example-local-pack.zip for local pack import testing
npm run watermark:apply # apply the Hublot_Cheung watermark to source/config/docs files
```

> `public/packs` is a generated artifact (not tracked in git); `predev` and `prebuild` regenerate it automatically from `packs-src`.

## AI configuration

1. Open **Settings** in the header.
2. Keep **Demo mode** for an offline experience without an API key.
3. Choose **OpenAI-compatible API** and fill in Base URL, API key and model, e.g.:
   - DeepSeek: `https://api.deepseek.com/v1` / `deepseek-chat`
   - OpenAI: `https://api.openai.com/v1` / `gpt-4o-mini`
   - Qwen: `https://dashscope.aliyuncs.com/compatible-mode/v1` / `qwen-plus`
   - Ollama: `http://localhost:11434/v1` / `llama3.1`
4. Settings live only in this browser. For production, add a small backend proxy to protect the key (optional Phase 7 item, not included).

## Asset packs, licensing & watermark

- All shipped assets are generated by `scripts/asset-factory`, authored by `Pupu Studio`, licensed `CC0-1.0`, with no third-party samples.
- Policy: built-in/catalog packs may only use `CC0-1.0`, `Owned` or `CC-BY-4.0` (with attribution). `CC-BY-NC-*`, `CC-BY-ND-*`, raw subscription-library files and commercial recordings are rejected.
- Every source file, config file, document, generated WAV (LIST/INFO metadata chunk) and JSON asset carries the watermark `Hublot_Cheung`; `pack:lint` fails if any pack asset or manifest lacks it.
- See [LICENSE](LICENSE) and [NOTICE](NOTICE) for the non-commercial learning license, watermark policy and third-party licenses.

## Project structure

```
pupu-studio/
├─ docs/                      # Development prompt handbook
├─ packs-src/                 # Asset pack sources (8 packs, 1,250 assets)
├─ public/                    # 404 fallback, example local pack (packs generated at build time)
├─ scripts/                   # Asset factory, pack-build, pack-lint, example pack, watermark
├─ src/
│  ├─ core/                   # Schema, theory, project ops, generators, presets, devices, templates
│  ├─ audio/                  # Engine, devices, loader, stretch, WAV/MP3/MIDI export & import, user assets
│  ├─ packs/                  # Manifest, registry, search, user pack zip storage
│  ├─ agent/                  # Tools, prompts, providers (mock / openai-compatible), runner
│  ├─ store/                  # Zustand stores (project / app / packs / agent)
│  ├─ i18n/                   # zh-CN / zh-TW / en dictionaries & hook
│  └─ components/             # Header, Transport, TrackPanel, Arrangement, PianoRoll, Mixer, Automation, PackBrowser, AIPanel, Modals, CommandPalette
├─ README.md / README.zh-CN.md
```

## Roadmap status (per docs/AI音乐制作工作室-开发提示词.md)

| Phase | Status | Notes |
| --- | --- | --- |
| Phase 0 Bootstrap & audio | ✅ Complete | Vite/React/TS/Tone.js, play/stop/BPM/metronome |
| Phase 1 DAW core | ✅ Complete | Schema, timeline, piano roll/step editor, undo/redo, persistence, WAV export |
| Phase 2 Devices/effects/presets | ✅ Complete | 4 instruments, 21 effects, insert chains, built-in presets + browser |
| Phase 3 Asset packs & factory | ✅ Complete | Pack spec/build/lint, Starter Core, downloadable packs, library UI, credits page |
| Phase 4 AI Producer | ✅ Complete | Mock + OpenAI-compatible, 15 tools, diff apply/discard/undo, asset-aware, localized |
| Phase 5 Advanced production | ✅ Complete | Automation UI & playback/export, buses/sends, sidechain & missing effects, recording, audio/MIDI import, Web MIDI, MIDI export, WSOLA stretch, stems ZIP, MP3 |
| Phase 6 Content scale | ✅ Complete | 8 packs / 1,250 assets, 15 multi-sample instruments (zones + velocity layers), 283 presets, 96 FX chains, 60 templates, 20 IRs, 548 MIDI, local pack import, onboarding, pack templates, command palette, trilingual |
| Phase 7 Quality & release | 🟡 Mostly complete | 41 tests, pack lint wired into npm scripts, production build, browser verification, GitHub Pages deployment, error boundary; optional backend API-key proxy and Tauri desktop are not included |

## Tests

```bash
npm test
```

7 test files / 41 test cases cover music theory and scale correction, project mutations/undo/diff, buses/sends/automation, deterministic generators, preset validity, pack manifest lint & watermark checks for all 8 packs, registry/search, user pack zip parsing, Mock Agent end-to-end flows, trilingual dictionary parity, MIDI export/import, WSOLA stretch, MP3 encoding and WAV encoding.

## License

Non-commercial learning license — see [LICENSE](LICENSE) and [NOTICE](NOTICE).

本项目非商业用途，仅供互相学习交流，侵权必究，欢迎更多软件开发者一起加入开发。
This project is for non-commercial use only, for mutual learning and exchange. Infringement will be pursued. More software developers are welcome to join the development.

Watermark: **Hublot_Cheung**
