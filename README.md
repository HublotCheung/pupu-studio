# Pupu Studio

> 浏览器里的 AI 音乐制作工作室 · AI Music Production Studio in your browser

---

## 简体中文

### 项目简介

Pupu Studio 是一个运行在浏览器中的 AI 音乐制作工作室，按照 [开发提示词文档](docs/AI音乐制作工作室-开发提示词.md) 实现：

- **完整创作管线**：编排时间线 → 钢琴卷帘/步进编辑 → 音色预设 → 效果器与混音台 → 导出 WAV / MIDI / 工程文件。
- **丰富素材体系**：统一的 Pack 规范与素材工厂，内置 2 个素材包、186 个可追溯授权的资产。
- **AI 制作人**：用自然语言生成编曲、搜索并使用素材库、套用预设与效果链、给出混音建议；每次修改先展示差异（diff），确认后应用并支持撤销。
- **三语言界面**：简体中文、繁體中文、English，可随时切换并持久化。

### 已实现功能

**DAW 与编辑**
- 多轨工程、段落（intro/verse/chorus/bridge/outro）、BPM/调性/音阶/长度
- 编排时间线：片段选中、拖拽移动、右侧拖拽裁剪、拆分、复制、删除、循环播放、播放头跟随
- 钢琴卷帘 / 步进编辑：点击添加音符、点击音符删除、鼓轨按鼓垫排列、音阶高亮、八度切换
- 16 步鼓机可通过鼓轨钢琴卷帘完成；支持 1/4 拍吸附、撤销/重做（50 步快照）、localStorage 自动保存
- 键盘快捷键：空格播放/停止，`Ctrl/Cmd+Z` 撤销，`Shift+Ctrl/Cmd+Z` / `Ctrl+Y` 重做

**音源、效果器与预设**
- 音源（4）：`drum.sampler`、`synth.subtractive`、`synth.fm`、`sampler.multi`
- 效果器（14）：`fx.eq3`、`fx.filter`、`fx.compressor`、`fx.limiter`、`fx.reverb`、`fx.delay`、`fx.chorus`、`fx.saturation`、`fx.bitcrusher`、`fx.phaser`、`fx.tremolo`、`fx.stereo`、`fx.utility`、`fx.convolver`
- 混音台：每轨插入链、音量、声像、静音/独奏、主输出音量与限幅、参数实时平滑更新
- 预设：43 个内置音色预设 + 32 个素材包预设，支持搜索、分类筛选、套用
- 导出：离线渲染 WAV、Type-0 MIDI、工程 JSON 导入/导出

**素材包与素材工厂**
- 统一 `pack.json` / `catalog.json` 规范（Zod 校验）、校验和、响度/峰值元数据
- 内置 `starter-core`（165 个资产）：60 个 one-shots、12 个 SFX、20 个 loops、6 个 IR、4 个鼓组、1 个多采样乐器、16 个 MIDI、30 个预设、12 条效果链、4 个工程模板
- 可下载 `lofi-essentials`（21 个资产）：one-shots、SFX、loops、预设、效果链、鼓组、MIDI、模板，支持安装/卸载与 Cache Storage 缓存
- 素材库 UI：Pack 列表、资产搜索/类型筛选、试听、一键使用（loop/one-shot 生成音频片段、预设/效果链/鼓组/乐器/MIDI/模板应用）
- 素材工厂（`scripts/asset-factory/`）：纯 TypeScript DSP 自产 WAV，全部为自有版权并按 CC0-1.0 发布
- `npm run pack:lint` 强制检查：许可证白名单（仅 CC0-1.0 / Owned / CC-BY-4.0）、来源/作者字段、文件存在性、SHA-256 校验、重复音频、削波、loop 元数据
- 应用内「许可与致谢」页：按 Pack 展示许可证、作者、来源与逐项资产清单

**AI 制作人**
- 默认「演示模式（Mock）」：无需 API Key 即可体验完整流程
- 支持 OpenAI 兼容接口：DeepSeek / OpenAI / 通义千问 / Kimi / 本地 Ollama 等（设置面板配置 Base URL、API Key、模型）
- 15 个工具：`update_project`、`add_track`、`update_track`、`generate_drum_pattern`、`generate_chord_progression`、`generate_bassline`、`generate_melody`、`generate_arrangement`、`search_assets`、`add_asset_to_track`、`load_preset`、`apply_fx_chain`、`add_section`、`suggest_mix`、`render_preview`
- 事务式修改：在工程副本上执行工具 → Zod/乐理校验 → 生成 diff 预览 → 用户「应用 / 放弃」→ 应用后可撤销
- 素材感知：`generate_arrangement(useAssets=true)` 自动从已安装素材包挑选鼓组、预设与效果链；`search_assets` 只返回真实存在的 `packId:itemId`
- 音乐理论兜底：生成旋律自动纠正到当前调式音阶
- API Key 仅保存在本机浏览器 localStorage，不写入源码仓库

**多语言**
- 简体中文（`zh-CN`）、繁體中文（`zh-TW`）、English（`en`）
- 默认根据浏览器语言检测，右上角语言选择器切换，全部界面文案来自统一字典（测试保证三语言 key 完全一致）
- AI 演示模式与系统提示词会跟随当前界面语言回复

### 技术栈

Vite 5 · React 18 · TypeScript 5 · Tone.js 14 · Zustand 4 · Zod 3 · Vitest 2 · 原生 CSS

### 快速开始

环境要求：Node.js 24（或支持直接运行 TypeScript 的 Node 22.18+）、npm。

```bash
npm install
npm run dev          # 启动开发服务器 http://localhost:5173
npm run build        # 类型检查 + 生产构建
npm test             # 运行 36 个单元/集成测试
npm run pack:lint    # 校验 packs-src 中所有素材包的许可证与质量
```

素材相关脚本（仓库已包含构建产物 `public/packs`，一般无需重新生成）：

```bash
npm run assets:build   # 运行素材工厂生成 packs-src/starter-core 与 lofi-essentials
npm run pack:build     # 校验、复制到 public/packs 并生成 catalog.json
npm run pack:lint      # 只做许可证/元数据/哈希/质量校验
```

### AI 模型配置

1. 点击右上角「设置」。
2. 选择「演示模式（无需 API Key）」即可离线体验。
3. 选择「OpenAI 兼容接口」，填写 Base URL、API Key 与模型名称，例如：
   - DeepSeek：`https://api.deepseek.com/v1` / `deepseek-chat`
   - OpenAI：`https://api.openai.com/v1` / `gpt-4o-mini`
   - 通义千问：`https://dashscope.aliyuncs.com/compatible-mode/v1` / `qwen-plus`
   - Ollama：`http://localhost:11434/v1` / `llama3.1`
4. 配置只保存在当前浏览器，不会提交到仓库；生产环境建议增加后端代理保护 Key。

### 素材包结构与授权

```
packs-src/starter-core/
├─ pack.json        # 清单（Zod Schema：src/packs/manifest.ts）
├─ LICENSE.txt      # CC0-1.0 说明
├─ CREDITS.md       # 逐项署名清单
├─ samples/  loops/  sfx/  ir/
└─ presets/  chains/  kits/  instruments/  midi/  templates/
```

- 当前内置与目录素材全部由 `scripts/asset-factory` 生成，作者 `Pupu Studio`，许可证 `CC0-1.0`，无第三方采样。
- 合规策略：内置/目录 Pack 仅允许 `CC0-1.0`、`Owned`、`CC-BY-4.0`（需署名）；`CC-BY-NC-*`、`CC-BY-ND-*`、订阅制素材库原始文件、商业歌曲切片均不允许进入构建。
- 任何新增素材必须通过 `npm run pack:lint`（许可证白名单、来源、作者、哈希、重复检测、削波检查、loop 元数据）。

### 目录结构

```
pupu-studio/
├─ docs/                      # 开发提示词手册
├─ packs-src/                 # 素材包源文件（音频、JSON、许可证、Credits）
├─ public/packs/              # 构建后的素材包与 catalog.json
├─ scripts/                   # 素材工厂、pack-build、pack-lint
├─ src/
│  ├─ core/                   # Schema、乐理、工程操作、生成器、预设、设备元数据、模板
│  ├─ audio/                  # 引擎、设备、SampleLoader、WAV 编码、MIDI 导出、试听
│  ├─ packs/                  # manifest、registry、search
│  ├─ agent/                  # 工具、系统提示词、Provider（mock / openai-compatible）、Runner
│  ├─ store/                  # Zustand stores（project / app / packs / agent）
│  ├─ i18n/                   # zh-CN / zh-TW / en 字典与 hook
│  └─ components/             # Header、Transport、TrackPanel、Arrangement、PianoRoll、Mixer、PackBrowser、AIPanel、Modals
└─ README.md
```

### 与开发路线图的对应状态

| 阶段 | 状态 | 说明 |
| --- | --- | --- |
| Phase 0 工程骨架与发声 | ✅ 完成 | Vite/React/TS/Tone.js、播放/停止/BPM/节拍器 |
| Phase 1 DAW 编辑内核 | ✅ 完成 | Schema、时间线编辑、钢琴卷帘/步进、撤销重做、保存恢复、WAV 导出 |
| Phase 2 设备/效果器/预设 | ✅ 完成 | 4 音源、14 效果器、混音插入链、43 内置预设 + 预设浏览器 |
| Phase 3 素材包与素材工厂 | ✅ 完成 | Pack 规范/构建/lint、Starter Core 165 资产、可下载 Pack、素材库 UI、许可页 |
| Phase 4 AI 制作人 | ✅ 完成 | Mock + OpenAI 兼容、15 工具、diff 应用/放弃/撤销、素材感知、多语言回复 |
| Phase 5 进阶制作 | 🟡 部分 | 已有 MIDI 导出、总线/发送引擎与数据模型、额外效果器；**未完成**：自动化 UI 与回放、音频录制/导入、Web MIDI、分轨/MP3 导出、高保真 WASM 时间拉伸 |
| Phase 6 内容规模化 | 🟡 部分 | 已有 2 Pack/186 资产/多采样器基础/三语言/模板与示例工程；**未完成**：8+ 主题 Pack 与 1200+ 资产目标、用户本地 Pack 导入 UI、中英命令面板 |
| Phase 7 质量与发布 | 🟡 部分 | 已通过 36 项测试、生产构建、四步浏览器实测；**未完成**：线上部署、可选后端代理、Tauri 桌面端、CI |

后续可按文档第 6 章继续推进：先补齐 Phase 5 的自动化/录音/音频导入，再扩充素材工厂与主题 Pack，最后做部署与桌面端。

### 测试

```bash
npm test
```

当前共 6 个测试文件、36 个测试用例，覆盖：乐理与音阶纠正、工程增删改/撤销/差异计算、曲风生成器可复现性、43 个内置预设合法性、Pack 清单校验与 lint、素材注册表/搜索、Mock Agent 端到端（含素材感知编曲）、三语言字典一致性、MIDI/WAV 编码。

### 许可

项目代码可用于学习与二次开发。内置素材由本项目素材工厂生成并以 CC0-1.0 发布；引入第三方依赖与素材前请自行确认其许可证。

---

## English

### Overview

Pupu Studio is an AI music production studio that runs entirely in the browser. It follows the project's [development prompt handbook](docs/AI音乐制作工作室-开发提示词.md):

- **Complete production pipeline**: arrangement timeline → piano roll / step editing → instrument presets → effects and mixer → WAV / MIDI / project export.
- **Rich asset system**: a unified Pack specification plus an asset factory, shipping 2 packs and 186 license-traceable assets.
- **AI Producer**: generate arrangements, search and use library assets, apply presets and FX chains, and get mix suggestions in natural language. Every change is shown as a diff first, applied only after confirmation, and can be undone.
- **Trilingual UI**: Simplified Chinese (`zh-CN`), Traditional Chinese (`zh-TW`) and English (`en`), switchable at any time and persisted.

### Features

**DAW & Editing**
- Multi-track projects, sections (intro/verse/chorus/bridge/outro), BPM/key/scale/length
- Arrangement timeline: select clips, drag to move, drag right edge to trim, split, duplicate, delete, loop playback, animated playhead
- Piano roll / step editor: click to add notes, click notes to delete, drum tracks laid out by pad, in-scale highlighting, octave switching
- 1/4-beat snapping, 50-step undo/redo snapshots, localStorage autosave
- Shortcuts: Space play/stop, `Ctrl/Cmd+Z` undo, `Shift+Ctrl/Cmd+Z` or `Ctrl+Y` redo

**Instruments, Effects & Presets**
- 4 instruments: `drum.sampler`, `synth.subtractive`, `synth.fm`, `sampler.multi`
- 14 effects: `fx.eq3`, `fx.filter`, `fx.compressor`, `fx.limiter`, `fx.reverb`, `fx.delay`, `fx.chorus`, `fx.saturation`, `fx.bitcrusher`, `fx.phaser`, `fx.tremolo`, `fx.stereo`, `fx.utility`, `fx.convolver`
- Mixer: per-track insert chains, volume, pan, mute/solo, master volume and limiter, smooth real-time parameter updates
- Presets: 43 built-in presets + 32 pack presets with search, category filter and one-click apply
- Export: offline-rendered WAV, Type-0 MIDI, project JSON import/export

**Asset Packs & Asset Factory**
- Unified `pack.json` / `catalog.json` schemas (Zod), checksums, loudness/peak metadata
- Built-in `starter-core` (165 assets): 60 one-shots, 12 SFX, 20 loops, 6 IRs, 4 drum kits, 1 multi-sample instrument, 16 MIDI patterns, 30 presets, 12 FX chains, 4 templates
- Downloadable `lofi-essentials` (21 assets) with install/uninstall and Cache Storage caching
- Asset Library UI: pack list, search/type filters, audition, one-click use (loops/one-shots become audio clips; presets, FX chains, kits, instruments, MIDI and templates are applied to the project)
- Asset factory (`scripts/asset-factory/`): pure TypeScript DSP that renders original WAV assets, all owned and released under CC0-1.0
- `npm run pack:lint` enforces license allowlist (CC0-1.0 / Owned / CC-BY-4.0), author/source fields, file existence, SHA-256 checksums, duplicate audio, clipping and loop metadata
- In-app "Licenses & Credits" page with per-pack license, author, source and item-level tables

**AI Producer**
- Default "Demo mode (Mock)" works without an API key
- OpenAI-compatible provider: DeepSeek / OpenAI / Qwen / Kimi / local Ollama (Base URL, API key and model in Settings)
- 15 tools: `update_project`, `add_track`, `update_track`, `generate_drum_pattern`, `generate_chord_progression`, `generate_bassline`, `generate_melody`, `generate_arrangement`, `search_assets`, `add_asset_to_track`, `load_preset`, `apply_fx_chain`, `add_section`, `suggest_mix`, `render_preview`
- Transactional edits: tools run on a project draft → Zod & music-theory validation → diff preview → Apply/Discard → undoable
- Asset-aware: `generate_arrangement(useAssets=true)` picks installed kits, presets and FX chains; `search_assets` returns only real `packId:itemId` entries
- Music-theory guard: generated melodies are corrected to the current scale
- API keys stay in browser localStorage only and are never committed

**Localization**
- Simplified Chinese, Traditional Chinese and English
- Auto-detected from browser language, switchable from the header, persisted, with a test guaranteeing identical keys across all locales
- The Mock AI provider and system prompt reply in the active UI language

### Tech Stack

Vite 5 · React 18 · TypeScript 5 · Tone.js 14 · Zustand 4 · Zod 3 · Vitest 2 · plain CSS

### Quick Start

Requirements: Node.js 24 (or Node 22.18+ with native TypeScript execution), npm.

```bash
npm install
npm run dev          # dev server at http://localhost:5173
npm run build        # typecheck + production build
npm test             # 36 unit/integration tests
npm run pack:lint    # validate licenses and quality of packs in packs-src
```

Asset scripts (built output is already committed under `public/packs`):

```bash
npm run assets:build   # regenerate packs-src/starter-core and lofi-essentials
npm run pack:build     # validate, publish to public/packs and write catalog.json
npm run pack:lint      # license/metadata/hash/quality checks only
```

### AI Configuration

1. Open **Settings** in the header.
2. Keep **Demo mode** for an offline experience without an API key.
3. Choose **OpenAI-compatible API** and fill in Base URL, API key and model, e.g.:
   - DeepSeek: `https://api.deepseek.com/v1` / `deepseek-chat`
   - OpenAI: `https://api.openai.com/v1` / `gpt-4o-mini`
   - Qwen: `https://dashscope.aliyuncs.com/compatible-mode/v1` / `qwen-plus`
   - Ollama: `http://localhost:11434/v1` / `llama3.1`
4. Settings live only in this browser. For production, add a small backend proxy to protect the key.

### Asset Packs & Licensing

- All shipped assets are generated by `scripts/asset-factory`, authored by `Pupu Studio`, licensed `CC0-1.0`, with no third-party samples.
- Policy: built-in/catalog packs may only use `CC0-1.0`, `Owned`, or `CC-BY-4.0` (with attribution). `CC-BY-NC-*`, `CC-BY-ND-*`, raw files from subscription libraries and commercial recordings are rejected.
- Every new asset must pass `npm run pack:lint` before it can be published.

### Roadmap Status

| Phase | Status | Notes |
| --- | --- | --- |
| Phase 0 Bootstrap & audio | ✅ Done | Vite/React/TS/Tone.js, play/stop/BPM/metronome |
| Phase 1 DAW core | ✅ Done | Schema, timeline editing, piano roll/step editor, undo/redo, persistence, WAV export |
| Phase 2 Devices/effects/presets | ✅ Done | 4 instruments, 14 effects, insert chains, 43 built-in presets + browser |
| Phase 3 Asset packs & factory | ✅ Done | Pack spec/build/lint, 165-asset Starter Core, downloadable pack, library UI, credits page |
| Phase 4 AI Producer | ✅ Done | Mock + OpenAI-compatible, 15 tools, diff apply/discard/undo, asset-aware, localized replies |
| Phase 5 Advanced production | 🟡 Partial | MIDI export, bus/send engine & schema, extra effects done; **not yet**: automation UI/playback, audio recording/import, Web MIDI, stems/MP3 export, high-quality WASM time-stretch |
| Phase 6 Content scale | 🟡 Partial | 2 packs / 186 assets / basic multi-sampler / trilingual UI / templates & demo done; **not yet**: 8+ themed packs and 1200+ assets, user local pack import UI, command palette |
| Phase 7 Quality & release | 🟡 Partial | 36 tests, production build and browser verification pass; **not yet**: online deployment, optional backend proxy, Tauri desktop, CI |

### Tests

```bash
npm test
```

6 test files, 36 test cases covering music theory and scale correction, project mutations/undo/diff, deterministic generators, built-in preset validity, pack manifest lint, registry/search, Mock Agent end-to-end flows (including asset-aware arrangements), trilingual dictionary parity, and MIDI/WAV encoding.

### License

Project code is available for learning and further development. Built-in assets are generated by this project's asset factory and released under CC0-1.0. Verify the licenses of any third-party dependencies or assets you add.
