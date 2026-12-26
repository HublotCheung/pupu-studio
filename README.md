# Pupu Studio

**English** | [简体中文](README.zh-CN.md)

**[Open Pupu Studio →](https://hublotcheung.github.io/pupu-studio/)** · [Listen to the demo](docs/audio/saltwater-postcard.mp3) · [中文使用说明](README.zh-CN.md)

Describe a track, listen to a few takes, then open your favorite and edit the notes. The local arranger works without an account or key. You can also use the on-device Qwen model or a configured model service. Projects, takes and conversations are saved in the current browser.

## Producer workspace and the Pulse Pair identity

**[Sing a melody](https://hublotcheung.github.io/pupu-studio/#sing)** renders a MIDI melody and Mandarin or English lyrics as a local synthetic vocal guide. Preview it, download the WAV, lyric-event MIDI and timing sheet, or add a separate track. In Producer chat you can attach a recording and say “Sing this recording. Lyrics: Soft winds cross the bay”. No model key or GPU is required. Compare the same words on two tunes: [Tide A](public/examples/tide-vocal-a.wav) · [Tide B](public/examples/tide-vocal-b.wav).

**To copy a tune, start in the [Studio AI Producer](https://hublotcheung.github.io/pupu-studio/#studio).** Attach a recording, paste a direct audio URL, or search for a recording and select a result. Ask “Transcribe the melody”. Compare the source and synthesized score, inspect note times, and download MIDI. “Add accompaniment to the melody” retains the measured performance. Transcription does not require a model key.

[Test recording](public/examples/pitch-source.wav) · [MIDI downloaded from the chat](public/examples/pitch-score.mid) · [Synthesized playback](public/examples/pitch-render.mp3) · [Transcription measurements (中文)](docs/旋律转写验收.md)

Choose **Try a section brief** to compose twelve bars in D minor at 96 BPM: four bars of piano, four adding bass, then a full-band chorus. In Studio, ask “Make the chorus drums softer”, then “Even softer again”. The producer remembers the committed target across a refresh. Compare the affected bars with **A Before / B After**, undo the edit or keep a separate take. An interrupted batch returns as a reviewable draft without replaying model calls.

[Hear Counterpulse, composed by on-device Qwen](public/examples/counterpulse.mp3) · [Editable project](public/examples/counterpulse.pupu.json) · [Research and implementation prompts](docs/制作人智能体与新品牌-开发提示词.md) · [Download the brand kit](public/brand/pupu-brand-kit.zip)

[![New Create desk: brief, producer engine, current-session player and saved takes](docs/screenshots/pulse-create-en.webp)](docs/screenshots/pulse-create-en.webp)

## Hear what the producer actually learned

**[Open Reference lab](https://hublotcheung.github.io/pupu-studio/#reference)** and choose **Try the 16-second demo**. The supplied recording has a 120 BPM pulse, C major harmony and a C–F–G–C progression. Spectrum analysis estimates these from the samples; **Basic Pitch** runs a local neural model for polyphonic notes. You can correct the tempo, key and individual chords, click a section and listen to the result.

[Original recording](public/examples/reference-cadence.wav) · [Matching multitrack MIDI](public/examples/reference-cadence.mid) · [Reconstructed score, rendered as MP3](public/examples/reference-reconstructed.mp3) · [A new composition on the same harmony](public/examples/reference-variation.mp3).

- **Rebuild or write something new:** “Analyze the reference” is read-only. “Rebuild this reference” uses the measured notes. “Write a new melody inspired by the reference” composes a different hook over the reference’s harmony and form. Ask for a bass that follows the current chords to add one track without replacing the others.
- **Compare by ear:** A synthesized score does not reproduce a singer, room or mix. Include the optional muted original for an A/B switch. If you have separate time-aligned stems, import them together to keep the actual recordings alongside the individual transcriptions. Full-score MIDI export preserves track names, programs, percussion and performance timing. The project bundle carries the analysis; the source recording is embedded only if explicitly added as a track.
- **Direct the producer:** Choose texture and energy arc in Create desk. Learn a personal composition style from references: the local model learns note and chord transitions and accents, can be exported, and can generate a new take. This is a statistical model of musical events, not a trained voice or timbre model.
- **Switch to a language-model composer:** Browser Qwen uses constrained generation to choose six melody degrees, four harmonic roots and texture; the arranger develops these into an editable score. Configured tool-capable cloud/local LLMs can also supply original MIDI phrases and revise individual parts.
- **Seek while editing:** Drag the song-position bar in Create desk or Studio. The handle previews the position during the drag; releasing it reschedules the actual audio. Arrow keys nudge a quarter beat, Shift+arrow moves a bar, Home/End go to the endpoints.
- **Deliver a performance:** Export the actual MIDI, lyrics and a production brief for a singer or another workstation. A returned recording goes on its own track.
- **Review and delivery:** Tools also includes two decks with cue points, tempo sync, crossfade and mix recording; ear-training examples; an exportable release calendar; and a portable listening-page ZIP containing a real rendered MP3 and timed lyrics.

Audio analysis uses up to 20 minutes per selected window; the attachment/original limit remains 4 GiB. Mixed audio has no ground-truth instrumentation or fixed meter: the local audio analyzer assumes a steady 4/4 grid, estimates roles and labels, and displays evidence rather than promising a bit-identical master. [Research, development prompts, coverage and test evidence](docs/参考曲识别与原创制作人-开发提示词.md).

## From a brief to a mix

[![Create desk with the Saltwater Postcard session and two takes of Midnight ferry at 118 BPM](docs/screenshots/create-desk-en.webp)](docs/screenshots/create-desk-en.webp)

1. **Create desk:** Write a brief such as “Midnight ferry. Eight bars of house in D major at 118 BPM.” Choose one to three versions and click **Generate takes**. Add a MIDI melody or a recording of a single-note hum to guide the lead. A saved **Sound profile** can reuse an earlier session’s patches, effects, tempo and key.
2. **Takes:** Audition the opening bars of A and B, star a version and open it as a new project. Generating, comparing and reopening takes leaves the original session intact. Each take identifies its source; a local fallback is labeled.
3. **Studio:** Right-click a MIDI clip or use **Clip lab**. Set **From beat** and **To beat** relative to the clip, then ask the producer to “Humanize the current selection.” You can inspect the tool result, hear the range, export it as MIDI/WAV or undo the turn. Audio clips support range audition and WAV export.
4. **Tools:** Extend the ending, pin lyrics to bars, place an image or a muted video against the session mix, then export the whole song or a range. Choose WAV (44.1/48 kHz, 16/24-bit PCM), MP3, MIDI, track stems or a lyric video. Export a project bundle to reopen the referenced audio and pictures on another device.

[![The Midnight ferry Keys clip in Studio, with beats 1–3 selected and a completed humanize turn in the producer panel](docs/screenshots/clip-lab-en.webp)](docs/screenshots/clip-lab-en.webp)

**Listen before you edit.** Press **Play session** on a fresh desk for *Saltwater Postcard*: 80 bars at 114 BPM (2:48), with 12 instrumental parts and 20 coastal foley packs. Saved sessions take precedence. [Piano roll](docs/screenshots/02-piano.png) · [Mixer](docs/screenshots/03-mix.png) · [Mobile desk](docs/screenshots/create-mobile.webp).

**Working with another creator.** In **Tools → Two-person session**, exchange an invitation and an answer. The guest edits a local copy. Conflicting changes pause synchronization; exchange a bundle separately for original media. Direct WebRTC connectivity is required.

**Service requirements:** Text-based song and effect generation and separation of mixed recordings have optional ElevenLabs adapters. These require the corresponding account permissions. Local MIDI, arrangement and track export do not. See the [setup and resource checklist (中文)](docs/服务与资源清单.md).

## Highlights

- **Apple-style design system**: SF-style system typography, 8pt spacing rhythm, generous whitespace, restrained accents, frosted glass materials, unified radii/shadows/controls and subtle micro-motion, with keyboard focus rings, `prefers-reduced-motion` support and responsive layouts.
- **Settings drafts**: theme, layout, language, devices, provider, imports and resets take effect only after **Save & apply**. Closing, cancelling or pressing Escape discards the draft. A model test uses the unsaved values without committing them.
- **Projects and conversations**: open **Projects** to organize work into nested folders, search, rename, move, duplicate or import/export. `.pupu.json` stores the arrangement; `.pupu.zip` also embeds referenced user audio and picture-lane media. Install custom packs separately. Import always creates a fresh project. Each project has a local conversation list with create, switch, rename and delete. Refresh restores messages and outstanding proposals.
- **Layout presets**: Classic workstation, Focus arrangement, Mixer first and Minimal, plus panel show/hide, AI panel left/right position, adjustable track/AI panel widths, compact/comfortable density, and save/restore/reset layout.
- **Practical settings**: language & region format, audio output device / buffer size / latency mode, MIDI input device & channel, autosave interval, default project BPM & quantization, shortcut enable/disable, AI default provider and complete settings export/import.
- **Fixed project export/import**: the export dropdown is no longer clipped; project JSON downloads reliably and can be re-imported to restore the full project.
- **Expanded Instrument Library**: 202 entries with only the built-in pack, up to **440 entries** when all 8 packs are installed (400 presets, 22 multi-sample instruments, 18 drum kits), with search, category/source/kind filters, favorites, audition and one-click load to the selected or a new track.
- **Multi-vendor AI providers**: OpenAI, Anthropic Claude, Google Gemini, DeepSeek, Qwen (通义千问), Kimi, Zhipu GLM, Doubao, MiniMax, xAI Grok, Mistral, Ollama and custom OpenAI-compatible endpoints, with editable Base URL / model / optional proxy URL; API keys stay in local browser storage only.
- **Phase 5–7 completion**: audio clip editing (fade in/out, normalize, reverse, slice into 8), filter automation, local folder Pack import, user-saved presets, pack covers/previews, API-key backend proxy, settings import/export, feedback link, Tauri desktop scaffold and a 16-track × 32-bar stress test.

## Features

### DAW & editing
- Multi-track projects with sections (intro / verse / chorus / bridge / outro), BPM, key, scale and length
- Arrangement timeline: select, drag to move, drag right edge to trim, split at playhead, duplicate, delete, loop playback, animated playhead
- Piano roll / step editor: click to add notes, click notes to delete, drum tracks laid out by pad, in-scale highlighting, octave switching
- Automation editor: per-track volume / pan / filter cutoff / bus-send lanes, click to add points, drag points, delete points; applied in real-time playback and offline export
- Audio clip editing: fade in/out in beats, normalize, reverse, slice into 8 clips, plus trim/split/duplicate
- Audio recording from microphone, local audio import, MIDI file import; recorded/imported audio is stored in IndexedDB
- 1/4-beat snapping, 50-step undo/redo, localStorage autosave
- Shortcuts: `Space` play/stop, `Ctrl/⌘+Z` undo, `Shift+Ctrl/⌘+Z` / `Ctrl+Y` redo, `Ctrl/⌘+K` command palette

### Instruments, effects & mixer
- 4 instruments: `drum.sampler`, `synth.subtractive`, `synth.fm`, `sampler.multi` (multi-zone + velocity layers)
- 21 effects: 3-band EQ, filter, compressor, limiter, convolution reverb, delay, chorus, saturation, bitcrusher, phaser, tremolo, stereo widener, gain/pan utility, convolver, noise gate, flanger, auto filter, sidechain ducking, spectrum analyzer, loudness meter, tuner
- Mixer: per-track insert chains, volume, pan, mute/solo, master volume and limiter, master level meter, send/return buses with insert chains, per-track bus sends
- Presets: 171 built-in presets + 247 pack presets (418 total) with search, category filters, user-saved presets and one-click apply
- Export: WAV, MP3 (via `@breezystack/lamejs`, LGPL-3.0), per-track stems ZIP, MIDI, project JSON import/export
- Time stretch: built-in WSOLA time-stretch for tempo-synced loops and pitch-shifted clips, shared by playback and export
- Web MIDI keyboard input preview for the selected track

### Instrument Library
- Unified modal with kind tabs (All / Presets / Multi-sample / Drum Kits / Favorites), search, category filter, source filter (Built-in / Pack) and target-track selector
- Audition any preset, multi-sample instrument or drum kit directly in the browser
- One-click load into the selected track or a new track; integrates with built-in presets, pack presets, multi-sample instruments, drum kits and user-saved presets
- Accessible from the header ("Instruments") and by clicking any track's preset pill

### Asset packs & asset factory
- Unified `pack.json` / `catalog.json` schema (Zod), checksums, loudness/peak metadata, cover SVG, preview audio, attribution mark enforcement
- **28 packs, 1,325 assets**:
  - `starter-core` (built-in, 165 assets): 60 one-shots, 12 SFX, 20 loops, 6 IRs, 4 drum kits, 1 multi-sample instrument, 16 MIDI, 30 presets, 12 FX chains, 4 templates
  - 7 downloadable themed packs (160 assets each): `lofi-essentials`, `house-essentials`, `trap-essentials`, `synthwave-essentials`, `cinematic-essentials`, `world-essentials`, `sfx-transitions`
  - 20 new coastal foley packs, each with two synthesized takes. Wave breaks, footsteps, birds, shell chimes and harbour bells are sequenced in the opening track. Their `Owned` license and authorship are recorded in each pack.
- Asset Library UI: pack list with covers, install/uninstall with Cache Storage, search/type filters, audition, one-click use
- Local Pack import: `.zip` or local folder containing `pack.json` (validated, stored in IndexedDB, marked as local; example: `public/examples/example-local-pack.zip`)
- Asset factory (`scripts/asset-factory/`): pure TypeScript DSP renders original WAV assets, authored by Pupu Studio and released under CC0-1.0
- `npm run pack:lint` enforces license allowlist (`CC0-1.0` / `Owned` / `CC-BY-4.0`), author/source fields, file existence, SHA-256 checksums, duplicate audio, clipping, loop metadata, cover/preview presence and the `Hublot_Cheung` attribution mark in every asset file
- In-app "Licenses & Credits" page with per-pack license, author, source and item-level tables

### AI Producer & multi-vendor providers
- In the composer, select reasoning **per model**. For example, ChatECNU `ecnu-max` offers Off, Low, High and Maximum; GPT-5.4 also supports Extra high; Gemini 2.5 shows token budgets. OpenRouter reads the named model’s published effort options. **Model default** sends no override. Your selection is remembered by provider, endpoint and model; unverified models use their default.
- Long arrangements can use as many tool batches as needed: there is no studio limit of 6 rounds or 15 calls. See live tool progress and stop at any time. Repeated identical operations with no progress pause; completed edits remain reviewable after a stop or service interruption. Provider limits, usage charges and context windows still apply.
- Attach up to four files, **4 GiB per file** (4,294,967,296 bytes). Large originals are saved in browser storage in 8 MiB chunks; **Local originals** lets you reuse, download or delete them. Available disk quota still applies. Chat shows what the model receives: supported media, a text excerpt, a PDF page, an image thumbnail, a short audio excerpt/measurement or file information. Models can request additional text ranges, PDF pages and audio measurements from originals attached to that turn. File information alone does not let the model see or hear the original.
- **Creation activity** shows the tools selected, their results and verified changes. An actionable request that gets only prose gets a second chance to execute. For supported simple requests the studio arranger can take over and is identified in the activity. Unfinished turns stay as drafts; advice does not change the project.
- With a directly configured Google Gemini API key, supported large media and PDFs up to **2 GB** can optionally be uploaded in full to the official Files API. The **Upload original to Gemini** action asks first, sends chunks, and uses the returned file URI. Above Google's limit, use excerpts. Other providers do not receive the full large original.
- Copy, edit and resend, withdraw or delete messages. Editing from an earlier turn replaces later conversation; withdrawing affects this local chat, not the provider's records or edits already applied to a project.
- Troubleshooting: **Settings → AI Model → Test model and tools** runs a two-request check without editing your project. Try the [example beach-arranger skill](docs/skills/beach-arranger/SKILL.md) using **Skill** in the composer.
- [See a four-track house arrangement produced and applied with a local Qwen3 model](docs/screenshots/ai-arrangement.png).
- Fresh profiles default to **on-device Qwen**, a real language model that chooses musical notes and harmonic roots. The first submitted composition downloads about 429 MB; **Instant arranger** works immediately with no download. Existing provider configurations remain selected.
- **OpenRouter** offers browser authorization in AI settings. Complete authorization, test the draft, then save. Other cloud profiles continue to use the selected provider or explicit proxy. On a failed request, the original message can be run in Quick composer or browser Qwen without replacing the saved cloud configuration. No automatic retry or paid-provider switch.
- Extensible provider layer, including ChatECNU and OpenRouter:
  - OpenAI-compatible protocol: OpenAI, DeepSeek, Qwen (通义千问), Kimi (Moonshot), Zhipu GLM, Doubao (Volcengine Ark), MiniMax, xAI Grok, Mistral, Ollama (local), custom OpenAI-compatible
  - Native Anthropic Messages API: Anthropic Claude
  - Native Google Gemini API: Google Gemini
- Settings UI: provider cards, editable Base URL / model / API key, optional API proxy URL, configuration import/export (API key excluded from export), API key stored locally only
- `write_phrase` lets the model compose exact MIDI pitches, timing, duration and velocity on a track alongside the existing arrangement, instrument and mixing tools. `read_reference` is available when local source files are attached.
- Validated edits are committed once per successful creation turn. Cancellation, conflicting edits and interrupted runs keep their results in preview instead.
- Asset-aware: `generate_arrangement(useAssets=true)` picks installed kits, presets and FX chains; `search_assets` returns only real `packId:itemId` entries
- Music-theory guard: generated melodies are corrected to the current scale
- Optional API-key proxy: `server/proxy.mjs` (zero dependencies) serves the built app and forwards `/api/proxy/*` to an upstream provider using server-side environment variables

### Appearance, layout & preferences
- **Surface material**: choose Frosted glass (default), Brushed metal, Fine paper or Solid color in **Settings → Appearance & Themes**. Materials work independently of the palette, survive a reload and travel with exported settings.
- **Appearance**: 7 complete themes (Light, Dark, System, Midnight Indigo, Sunset Clay, Forest Sage, Graphite), 6 accent colors + "theme default", and motion preference (System / Full / Reduced). Theme changes preview live and persist.
- **Layout**: 4 presets (Classic workstation, Focus arrangement, Mixer first, Minimal), independent show/hide for track panel / AI panel / transport bar, AI panel left/right position, panel width sliders (track 200–340px, AI 280–460px), density (Comfortable / Compact), Save current layout, Restore saved layout, Reset to defaults.
- **General**: language, region format, autosave interval (Immediate / 5s / 15s / 30s / 60s), default project BPM, default quantization (1/4, 1/2, 1 beat).
- **Audio & MIDI**: audio output device selection (where the browser supports `setSinkId`), buffer size (128–2048 samples), latency mode (Interactive / Balanced / Playback), shared Web MIDI manager with enable toggle, device selection, channel filter and device refresh.
- **Shortcuts & Data**: enable/disable keyboard shortcuts, full shortcut reference, settings JSON export/import (API key excluded), reset all settings, version & copyright information.
- All preferences persist locally in `localStorage` and are applied immediately.

### Localization & UX
- Simplified Chinese (`zh-CN`), Traditional Chinese (`zh-TW`) and English (`en`), auto-detected, switchable and persisted; tests guarantee identical dictionary keys
- Onboarding guide, 6 built-in style templates + demo/blank projects + 60 pack templates, command palette, shortcut help
- Error boundary, autosave badge, toast notifications, feedback link to GitHub Issues, responsive layout
- Accessibility: visible focus rings, reduced-motion support (system media query or manual preference), semantic buttons/roles for switches and navigation

## Live demo & deployment

- GitHub Pages: **https://hublotcheung.github.io/pupu-studio/**
- `vite.config.ts` sets `base: '/pupu-studio/'`; all catalog/manifest/asset fetches use a base-path helper, so sub-path hosting works
- `public/404.html` redirects unknown sub-paths back to `/pupu-studio/` for refresh safety
- Deployed to the `gh-pages` branch with `npm run deploy:pages` (after `npm run build`); `npm test` and `npm run build` automatically run pack lint/publish first

## Tech stack

Vite 5 · React 18 · TypeScript 5 · Tone.js 14 · Zustand 4 · Zod 3 · Vitest 2 · fflate · @breezystack/lamejs (LGPL-3.0) · plain CSS · optional Tauri 2 desktop shell

## Quick start

Requirements: Node.js 24 (or Node 22.18+ with native TypeScript execution), npm.

```bash
npm install
npm run dev          # predev publishes packs, then starts Vite at http://localhost:5173/pupu-studio/
npm run build        # prebuild publishes packs, then typecheck + production build
npm test             # validate packs, then run the test suite
```

Asset & maintenance scripts:

```bash
npm run assets:build    # regenerate packs-src (8 packs, 1,285 assets) with the asset factory
npm run pack:build      # validate, publish to public/packs and write catalog.json
npm run pack:lint       # license/attribution/checksum/quality checks only
npm run examples:build  # build public/examples/example-local-pack.zip for local pack import testing
npm run watermark:apply # apply the Hublot_Cheung attribution mark to source/config/docs files
npm run deploy:pages    # publish dist/ to the gh-pages branch
npm run proxy           # optional static + API-key proxy server (see below)
npm run tauri:dev       # optional Tauri desktop dev (requires Rust + Tauri CLI)
npm run tauri:build     # optional Tauri desktop build (requires Rust + Tauri CLI)
```

> `public/packs` is a generated artifact (not tracked in git); `predev` and `prebuild` regenerate it automatically from `packs-src`.

## AI configuration & optional API-key proxy

For **ChatECNU**, select the preset (the same API base and `ecnu-max` default as [Agile SOFL Studio](https://github.com/HublotCheung/agile-sofl-toolchain/blob/66d5414881da9c9dc5bd23c3c8b7bc400bca8075/packages/studio/src/main/services/llm/chatEcnu.ts)), enter your own key, enable **Use studio HTTPS relay**, test, then save. For other supported providers that block browser access, choose **Retry same model via HTTPS relay** on the failed turn. This explicitly authorizes the studio relay to pass your key and request to that provider; it stores neither in the application. The relay accepts only approved API paths, not arbitrary custom servers. Keys, credits and tool support still belong to the selected provider.

No connector is required for those web routes. If you specifically want to relay through your own machine, use **Advanced: local connector** and [download the optional script](public/connect/pupu-bridge.mjs). `node pupu-bridge.mjs` requires Node.js 22+. Previously saved connector preferences no longer cause Pages to contact localhost unless you opt in again.

The standalone connector serves the published frontend; in a repository checkout, `npm run build && npm run studio` serves the local build. Standard provider endpoints and local Ollama are allowed. For another endpoint, set `PUPU_MODEL_BASE` to its exact base URL before starting. Set `PUPU_STUDIO_ORIGIN` only to an additional frontend origin you trust. Explicit managed proxy URLs take precedence and do not receive the personal key from the browser.

1. Choose **Configure model** in AI Producer (or **Settings → AI Model**) and select your provider.
2. Base URL and a default model are filled automatically; both remain editable. Enter your API key (stored only in this browser) or leave it empty for Ollama.
3. Optional proxy: run the included zero-dependency proxy so the real key stays on the server:

```bash
UPSTREAM_BASE_URL=https://api.openai.com/v1 \
UPSTREAM_API_KEY=sk-... \
UPSTREAM_AUTH_STYLE=bearer \
PORT=8787 \
node server/proxy.mjs
```

Then set **API proxy URL** in Settings to `http://localhost:8787/api/proxy` (supported auth styles: `bearer`, `x-api-key`, `query-key`). The proxy also serves `dist/` at `http://localhost:8787/pupu-studio/`.

4. Settings → **Export settings / Import settings** backs up or restores provider, proxy, locale and transport preferences as JSON (API key excluded).

## Optional Tauri desktop shell

`src-tauri/` contains a minimal Tauri 2 configuration that wraps the built web app as a desktop window (title `Pupu Studio — Hublot_Cheung`). Building it requires the Rust toolchain and Tauri CLI (`npm run tauri:build`). The scaffold is included and validated in code review, but was not compiled in this environment because `cargo` is not installed; local Pack `.zip`/folder import and offline operation work inside the desktop WebView.

## Asset pack licenses

- All shipped assets are generated by `scripts/asset-factory`, authored by Pupu Studio, licensed `CC0-1.0`, with no third-party samples.
- Policy: built-in/catalog packs may only use `CC0-1.0`, `Owned` or `CC-BY-4.0` (with attribution). `CC-BY-NC-*`, `CC-BY-ND-*`, raw subscription-library files and commercial recordings are rejected.
- The attribution mark `Hublot_Cheung` is included in source headers, documentation, generated asset metadata and the user interface; `pack:lint` fails if any pack asset or manifest lacks it.

## Project structure

```
pupu-studio/
├─ docs/                      # Development prompt handbook
├─ packs-src/                 # Asset pack sources, including the 20 coastal foley packs
├─ public/                    # 404 fallback, example local pack (packs generated at build time)
├─ server/                    # Optional zero-dependency API-key proxy + static server
├─ scripts/                   # Asset factory, pack-build, pack-lint, example pack, watermark, deploy
├─ src-tauri/                 # Optional Tauri 2 desktop shell + icons
├─ src/
│  ├─ core/                   # Schema, theory, project ops, generators, presets, user presets, devices, templates
│  ├─ audio/                  # Engine, devices, loader, audition, stretch, WAV/MP3/MIDI, audio import/clip ops
│  ├─ packs/                  # Manifest, registry, search, user pack zip/folder storage
│  ├─ agent/                  # Tools, prompts, provider presets, providers (mock/OpenAI/Anthropic/Gemini), runner
│  ├─ store/                  # Zustand stores (project / app / packs / agent)
│  ├─ i18n/                   # zh-CN / zh-TW / en dictionaries & hook
│  └─ components/             # Header, Transport, TrackPanel, Arrangement, PianoRoll, Mixer, Automation, InstrumentLibrary, PackBrowser, AIPanel, Modals, CommandPalette
├─ README.md / README.zh-CN.md
```

## Roadmap status (per docs/AI音乐制作工作室-开发提示词.md)

| Phase | Status | Notes |
| --- | --- | --- |
| Phase 0 Bootstrap & audio | ✅ Complete | Vite/React/TS/Tone.js, play/stop/BPM/metronome |
| Phase 1 DAW core | ✅ Complete | Schema, timeline, piano roll/step editor, undo/redo, persistence, WAV export |
| Phase 2 Devices/effects/presets | ✅ Complete | 4 instruments, 21 effects, insert chains, 171 built-in presets, user presets, preset browser |
| Phase 3 Asset packs & factory | ✅ Complete | Pack spec/build/lint, Starter Core, downloadable packs, library UI, credits page, covers/previews |
| Phase 4 AI Producer | ✅ Complete | Multi-vendor providers, arrangement and note tools, direct edits, preview, undo and source references |
| Phase 5 Advanced production | ✅ Complete | Automation (volume/pan/filter/send), buses/sends, sidechain & effects, recording, audio import, audio clip fade/normalize/reverse/slice, Web MIDI, MIDI import/export, WSOLA stretch, stems ZIP, MP3, 16-track × 32-bar stress test |
| Phase 6 Content scale | ✅ Complete | 8 packs / 1,285 assets, 22 multi-sample instruments, 418 presets, 96 FX chains, 60 templates, 20 IRs, 548 MIDI, zip + folder local Pack import, onboarding, pack templates, command palette, trilingual |
| Phase 7 Quality & release | ✅ Complete | Automated tests, pack lint, production build, browser verification, GitHub Pages deployment, error boundary, feedback link, full settings system, API-key proxy and Tauri scaffold (requires Rust to compile) |

## Tests

```bash
npm test
```

The test suite covers the demo arrangements, sample references, offline rendering, project edits, real-provider protocol fixtures, model-specific controls, localization and pack validation. Use `python3 scripts/beach-sound-library.py` to regenerate the coastal foley.

## Copyright & license

Copyright © 2026 Hublot_Cheung. All rights reserved.

本项目版权归 Hublot_Cheung 所有。本项目仅供互相学习交流，不可用于商业用途，侵权必究。欢迎更多软件开发者一起加入开发。

This project is provided solely for mutual learning and exchange. It may not be used for commercial purposes. Infringement will be pursued. More software developers are welcome to join the development.

See [LICENSE](LICENSE) and [NOTICE](NOTICE) for full terms.
