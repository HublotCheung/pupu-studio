# Pupu Studio — AI 音乐制作工作室 · 项目开发提示词手册

> 版本：v2.0（围绕「功能齐全 + 素材/音效包丰富」重构，替代 v0.1）
> 用途：作为 TRAE / AI 编程助手的项目总上下文，以及分阶段任务提示词模板。
> 产品一句话：浏览器里的「完整 AI 音乐制作工作室」——完整创作管线 + 可扩展的素材/音效包生态 + 能调用素材库的 AI 制作人。

---

## 0. 如何使用本文档

1. **首次启动项目**：把第 1～5 章作为项目背景发给 AI 编程助手（或粘贴到 TRAE 的项目规则 / 自定义指令），让它先读完再动手。
2. **每次迭代**：在第 6 章找到当前阶段 → 复制对应「阶段提示词」→ 用第 9 章「任务卡模板」拆成一次只做一件事的小任务。
3. **每完成一个阶段**：用该阶段的「验收标准」逐项检查，全部通过才进入下一阶段。
4. **当 AI 跑偏时**：把它拉回第 2 章「核心设计原则」和第 11 章「禁止事项」。

> 给初学者的一句话：不要一次性把整本手册丢给 AI 说"帮我做完"。按阶段、按任务卡推进，每次只让 AI 改一小块，并亲自运行验收、提交 git。

> 关于"功能最齐全、素材最丰富"的现实说明：FL Studio 是二十多年、上百人团队的积累，不可能一步复刻。本手册的做法是：**先把完整生产管线打通（能从头到尾做出一首完整作品），再用统一 Pack 格式持续扩充音源、预设、loops、one-shots、效果链和模板**。功能按优先级分批补齐，素材按"工厂自产 + 合规精选"两条腿扩充，每一批都要求可试听、可追溯、可验证。

---

## 1. 产品定位与目标

| 项目 | 内容 |
| --- | --- |
| 一句话 | 在浏览器里用自然语言和 AI 一起完成**可编辑**的完整音乐制作，并拥有丰富、合规、持续增长的素材与音效包库。 |
| 产品形态 | Web 应用（后期可用 Tauri 打包桌面端）。 |
| 目标用户 | 短视频 / BGM 创作者、音乐爱好者与初学者、独立音乐人、需要快速出 demo 的制作人。 |
| 核心场景 | 输入"用 lo-fi 鼓组和电钢，做一段 90 BPM、16 小节的伴奏" → AI 自动选素材、建轨、编曲 → 用户在时间线 / 钢琴卷帘 / 混音台里精修 → 导出 WAV / 分轨 / MIDI。 |
| 三大支柱 | ① **完整 DAW 管线**：创作 → 编曲 → 音色设计 → 混音 → 母带 → 导出；② **丰富素材/音效包体系**：loops、one-shots、鼓组、多采样乐器、MIDI、音源预设、效果链预设、IR、工程模板、SFX；③ **AI 制作人**：直接操作工程、能搜索和调用素材包、可预览可撤销、多模型可插拔。 |
| "功能齐全"的定义 | 覆盖完整生产管线的关键能力，不是一次性复刻 FL Studio 所有边角功能。P0 = 首个可用版本必备；P1 = 尽早补齐；P2 = 进阶增强；P3 = 远期评估。 |
| v1 明确不做 | VST/AU 插件宿主、硬件控制器深度映射、多人实时协作、模型训练、完整 FL Studio 复刻、爬取或切片商业音乐。 |

### 1.1 成功标准（阶段验收之外的产品级标准）

- 新用户不用看文档，能通过引导或一句话完成一首 16 小节以上的完整作品并导出。
- 工程覆盖"鼓 + 贝斯 + 和弦 + 旋律 + 混音 + 导出"全链路，且每个环节可手动编辑。
- 素材库有清晰的分类、搜索、试听、安装与许可信息；所有内置素材可追溯来源与许可证。
- AI 的每次修改可预览、可撤销；AI 选用的素材一定来自素材库真实条目，不编造 ID。
- 刷新页面工程不丢；导出音频无削波；常见浏览器无明显音频中断。

---

## 2. 核心设计原则

1. **Project JSON 是唯一事实来源**：一首曲子 = 一份可序列化的工程数据；UI、音频引擎、AI、导出全部读写它。
2. **AI 改"乐谱"而不是"波形"**：LLM 只通过工具调用修改符号化数据（音符 / 参数 / 段落 / 素材引用），音频由确定性引擎渲染。可撤销、可手改、可测试、成本低。
3. **素材即数据（Pack First）**：音源预设、效果链、loop、one-shot、鼓组、乐器采样、MIDI、模板统一用 Pack 格式描述；内置素材和下载素材走**同一套加载路径**，不写特例。
4. **授权先于素材**：没有明确许可证和来源记录的素材不入库；打包脚本强制校验许可证字段，不合规直接构建失败。
5. **质量优于数量**：每个素材必须可试听、响度/峰值达标、标签完整、无重复哈希、无削波；宁可 100 个精品，不要 1000 个垃圾。
6. **先打通管线，再横向扩充**：Phase 0–2 先把 DAW 内核和音源/效果器做稳；素材体系从 Phase 1 就在 schema 里预留，Phase 3 正式落地。
7. **人在回路 + 约束兜底**：AI 修改先生成 diff 预览；Zod Schema + 音乐理论校验 + 曲风模板三层兜底。
8. **小步可验证、简单优先**：每个任务有可勾选验收标准；能用一个文件解决就不拆三个；不提前抽象。

---

## 3. 功能全景与优先级矩阵

### 3.1 完整生产管线

```
① 灵感/新建 → ② 写音符/鼓点 → ③ 编排段落 → ④ 选音色/调预设 → ⑤ 混音与效果 → ⑥ 母带 → ⑦ 导出/分享
        ↑                                    ↑
     素材包/模板                         音源与效果器预设包
        └────────────── AI 制作人（贯穿全流程，调用工程与素材工具） ──────────────┘
```

### 3.2 功能优先级矩阵

> 优先级：P0 首个可用版本必备 / P1 尽早补齐 / P2 进阶增强 / P3 远期评估。

| 模块 | 能力 | 优先级 | 阶段 |
| --- | --- | --- | --- |
| 工程与传输 | BPM、拍号、调式、节拍器、预备拍、循环播放、吸附/网格、undo/redo、自动保存 | P0 | 0–1 |
| 工程与传输 | 多工程管理、曲风模板、版本快照、命令面板、快捷键体系 | P1 | 1 / 6 |
| 编曲编辑 | 16 步鼓机音序器、基础钢琴卷帘（画/移/改长度/力度）、时间线编排（移动/裁剪/拆分/复制/循环） | P0 | 1 |
| 编曲编辑 | 量化、humanize、音阶高亮、和弦工具、琶音器、段落标记、clip 复用 | P1 | 1–2 |
| 编曲编辑 | 自动化曲线（音量/声像/滤波/发送）、交叉淡化、pattern 实例化 | P1/P2 | 5 |
| 音频编辑 | 音频 clip 波形显示、裁剪、淡入淡出、归一化、反转、切片到采样器 | P1 | 3 / 5 |
| 音频编辑 | 时间拉伸/移调、录音、音频导入 | P1 | 5 |
| 音源 | 鼓采样器（16 垫、调音、衰减、声像、choke）、减法合成器、基础多采样器 | P0 | 2 |
| 音源 | FM 合成器、贝斯/单音合成、MIDI 琶音器与和弦效果器 | P1 | 2 |
| 音源 | 波表/粒子合成、物理建模 | P3 | 远期 |
| 效果器 | EQ、滤波、压缩、限幅、混响、延迟、合唱、饱和度 | P0 | 2 |
| 效果器 | 噪声门、镶边、相位、颤音、比特压缩、自动滤波、立体声扩展、Utility、频谱/电平表、调音器、LUFS 表 | P1 | 5 |
| 效果器 | 侧链闪避、效果器并行/发送、A/B 对比 | P1 | 5 |
| 混音 | 每轨插入链、音量、声像、静音、独奏、主输出限幅 | P0 | 2 |
| 混音 | 发送/返回、总线/分组、母带链与母带预设 | P1 | 5 |
| 导出与导入 | WAV 导出（离线渲染）、工程保存/恢复 | P0 | 1 |
| 导出与导入 | 分轨 WAV、MIDI、MP3、工程文件导入导出、分享链接 | P1 | 5–6 |
| 素材体系 | Pack 标准格式、catalog、安装/卸载/缓存、搜索筛选、试听、拖入工程、内置 Starter Pack、素材工厂 v1、许可页 | P0 | 3 |
| 素材体系 | 精选主题包、多采样乐器、MIDI 包、模板包、音效包（SFX + 效果链 + IR）、用户本地导入 | P1 | 6 |
| 素材体系 | 社区市场、评分/评论、云端素材同步 | P3 | 远期 |
| AI | 对话副驾驶、工程工具调用、diff 预览/应用/放弃、多模型 Provider、素材感知搜索与调用、曲风编曲 | P0 | 4 |
| AI | 混音/母带建议、AI 音色设计（文本→预设参数）、AI 解释与教学 | P1 | 4–5 |
| AI | 参考曲分析、分轨分离、音频转 MIDI、多智能体乐队 | P3 | 远期 |
| 体验与平台 | 新手引导、示例工程、中英双语、错误边界、离线可用 | P1 | 6 |
| 体验与平台 | 云同步、桌面端（Tauri）、移动端适配 | P2/P3 | 7 / 远期 |

### 3.3 内置音源与效果器清单（设备 ID 规划）

| 设备 ID | 类型 | 关键能力 | 阶段 |
| --- | --- | --- | --- |
| `drum.sampler` | 音源 | 16 垫；每垫采样/音高/衰减/声像/增益/choke；鼓组预设 | 2 |
| `synth.subtractive` | 音源 | 双振荡器 + 噪声；滤波器（LP/HP/BP）；滤波包络 + 音量包络；LFO；滑音；齐奏 | 2 |
| `synth.fm` | 音源 | 4 算子；比例/电平/包络；反馈 | 2 |
| `sampler.multi` | 音源 | 键区映射、力度分层、根音、循环点、微调、round-robin | 2（基础）/ 6（完整） |
| `midi.arpeggiator` / `midi.chord` | MIDI 效果 | 琶音模式、速率、八度；和弦生成 | 2 |
| `fx.eq3` / `fx.eq8` | 效果 | 三段 / 八段参数均衡 | 2 / 5 |
| `fx.filter` | 效果 | 自动滤波（包络/LFO 调制） | 2 |
| `fx.compressor` | 效果 | 阈值/比率/启动/释放/补偿增益 | 2 |
| `fx.limiter` | 效果 | 主输出限幅、峰值控制 | 2 |
| `fx.reverb` | 效果 | 算法混响 + 卷积（加载 IR 包） | 2 / 3 |
| `fx.delay` | 效果 | 单声道/立体声/乒乓延迟、反馈、滤波 | 2 |
| `fx.chorus` | 效果 | 多声部合唱、速率、深度、混合 | 2 |
| `fx.saturation` | 效果 | 软削波/硬削波/电子管风格饱和 | 2 |
| `fx.gate` / `fx.bitcrusher` | 效果 | 噪声门、比特/采样率降低 | 5 |
| `fx.flanger` / `fx.phaser` / `fx.tremolo` | 效果 | 镶边、相位、颤音 | 5 |
| `fx.sidechain` | 效果 | 侧链闪避（ducking） | 5 |
| `fx.stereo` / `fx.utility` | 效果 | 立体声宽度/单声道检查；增益/声像工具 | 5 |
| `fx.analyzer` / `fx.loudness` / `fx.tuner` | 分析与工具 | 频谱、电平、LUFS、调音 | 5 |

> 设备统一抽象：`DeviceDefinition`（参数 Schema + 工厂）→ `DeviceInstance`（`update(params)` 平滑更新、`dispose()`）。UI 只渲染参数面板，不直接操作底层 AudioNode。

### 3.4 预设体系

- 每个音源/效果器预设是一个 JSON：`{ id, name, device, category, tags, params, macros? }`。
- 支持**宏控制**（如 Tone → 同时驱动滤波截止与延迟混合），方便素材包做"一键风格预设"。
- 预设分三类：内置出厂预设（代码内）、Pack 预设（可下载/可卸载）、用户自存预设（本地）。
- 命名空间统一：`builtin:<id>` / `<packId>:<presetId>` / `user:<id>`，解析函数 `resolvePreset()` 统一处理。

### 3.5 明确后置（避免范围膨胀）

- VST/AU 宿主、硬件合成器编辑器、视频导出、乐谱打印、完整音频母带套件（只做预设化母带链）、多人实时协作、移动端 App。
- 任何"因为看起来酷但当前阶段用不上"的功能，先写进第 12 章扩展清单，不进入当前 Phase。

---

## 4. 素材包与音效包体系（核心章节）

### 4.1 资产类型定义

| type | 说明 | 例子 | 在工程中的使用位置 |
| --- | --- | --- | --- |
| `loop` | 带 BPM / 调性 / 小节数标签的音频循环 | 4 小节 lo-fi 鼓 loop、8 小节和弦 loop | 时间线音频 clip |
| `one-shot` | 单次触发采样 | kick、snare、clap、hat、perc、bass hit | 鼓垫、切片器、音频 clip |
| `drum-kit` | one-shot 映射到鼓垫的配置 | Lo-fi Kit、House Kit | 鼓采样器预设 |
| `instrument` | 多采样乐器映射（键区/力度层/根音/循环点） | 电钢琴、弦乐、贝斯 | `sampler.multi` 预设 |
| `midi` | MIDI 片段 / 和弦进行 / 鼓型 | 16 小节和弦进行、鼓型 | 拖入时间线成为 MIDI clip |
| `preset` | 音源或效果器预设 | Warm Keys、Sub Bass、Punchy Comp | 轨道设备 / 插入槽 |
| `fx-chain` | 一串效果器的预设链 | Lo-fi 通道条、EDM Drop 链、母带链 | 轨道插入链 / 主输出链 |
| `ir` | 脉冲响应（卷积混响 / 箱体） | 大厅、房间、板式、磁带空间 | 卷积混响 |
| `sfx` | 非音乐性音效 | riser、impact、downlifter、transition、Foley、UI 音效 | 时间线 / 鼓垫 / 预览 |
| `template` | 工程模板 | Lo-fi 16 小节起始工程 | 新建工程 |

### 4.2 Pack 标准格式

每个 Pack 是一个目录 + 一个 `pack.json` 清单，构建后放到 `public/packs/<packId>/`，并汇总进 `catalog.json`。

```
packs-src/
└─ starter-core/
   ├─ pack.json              # 清单（核心）
   ├─ LICENSE.txt            # 许可证原文/说明
   ├─ CREDITS.md             # 署名清单（构建时校验/生成）
   ├─ samples/               # wav / mp3
   ├─ loops/
   ├─ midi/
   ├─ presets/
   ├─ chains/
   ├─ kits/
   ├─ instruments/
   ├─ ir/
   └─ templates/
```

`pack.json` 示例（字段必须与 Zod Schema 一致）：

```json
{
  "schemaVersion": 1,
  "id": "starter-core",
  "name": "Starter Core",
  "version": "1.0.0",
  "description": "内置起步素材包：鼓组、one-shots、loops、预设、效果链与模板",
  "author": "Pupu Studio",
  "license": "CC0-1.0",
  "sourceUrl": "https://pupu.studio/packs/starter-core",
  "attribution": "Pupu Studio Asset Factory",
  "tags": ["starter", "lofi", "house", "synthwave"],
  "builtIn": true,
  "cover": "cover.webp",
  "preview": "preview.mp3",
  "minAppVersion": "0.1.0",
  "sizeBytes": 48234496,
  "items": [
    {
      "id": "kick_soft_01",
      "type": "one-shot",
      "name": "Soft Kick 01",
      "path": "samples/kick_soft_01.wav",
      "category": "kick",
      "tags": ["kick", "soft", "lofi"],
      "format": "wav",
      "sampleRate": 44100,
      "channels": 1,
      "durationSec": 0.42,
      "peakDb": -1.0,
      "loudnessLufs": -14.0,
      "checksum": "sha256:<hash>",
      "license": "CC0-1.0",
      "author": "Pupu Studio",
      "sourceUrl": "asset-factory://kick_soft_01"
    },
    {
      "id": "loop_dusty_drums_4bar",
      "type": "loop",
      "name": "Dusty Drums 4 Bars",
      "path": "loops/dusty_drums_4bar.mp3",
      "category": "drum-loop",
      "tags": ["lofi", "swing", "dusty"],
      "format": "mp3",
      "sampleRate": 44100,
      "channels": 2,
      "durationSec": 10.67,
      "bpm": 90,
      "key": "Cm",
      "bars": 4,
      "loopable": true,
      "checksum": "sha256:<hash>",
      "license": "CC0-1.0",
      "author": "Pupu Studio",
      "sourceUrl": "asset-factory://loop_dusty_drums_4bar"
    },
    {
      "id": "preset_warm_keys",
      "type": "preset",
      "name": "Warm Keys",
      "path": "presets/warm_keys.json",
      "category": "keys",
      "device": "synth.subtractive",
      "tags": ["lofi", "warm", "keys"],
      "checksum": "sha256:<hash>",
      "license": "CC0-1.0",
      "author": "Pupu Studio",
      "sourceUrl": "asset-factory://preset_warm_keys"
    },
    {
      "id": "chain_lofi_strip",
      "type": "fx-chain",
      "name": "Lo-fi Channel Strip",
      "path": "chains/lofi_strip.json",
      "category": "channel-strip",
      "tags": ["lofi", "warm", "vintage"],
      "checksum": "sha256:<hash>",
      "license": "CC0-1.0",
      "author": "Pupu Studio",
      "sourceUrl": "asset-factory://chain_lofi_strip"
    }
  ]
}
```

`catalog.json`（应用启动时拉取，决定展示哪些包）：

```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-18T00:00:00Z",
  "packs": [
    {
      "id": "starter-core",
      "name": "Starter Core",
      "version": "1.0.0",
      "description": "内置起步素材包",
      "builtIn": true,
      "license": "CC0-1.0",
      "tags": ["starter", "lofi", "house"],
      "assetCount": 180,
      "sizeBytes": 48234496,
      "manifestUrl": "/packs/starter-core/pack.json"
    }
  ]
}
```

### 4.3 资产元数据与命名规范

- **命名**：`<类别>_<风格/音色>_<序号>.<ext>`，全小写 + 下划线，如 `kick_soft_01.wav`、`loop_lofi_drums_90bpm_4bar.mp3`。
- **必填元数据**：`id`、`type`、`name`、`path`、`category`、`tags`、`license`、`author`、`sourceUrl`、`checksum`。
- **音频必填**：`format`、`sampleRate`、`channels`、`durationSec`、`peakDb`；`loop` 额外必填 `bpm`、`bars`、`loopable`（`key` 可选但强烈建议）；`one-shot` 必填 `category`（kick/snare/clap/hat/perc/fx 等）。
- **ID 规则**：全局唯一、稳定、不复用；工程只引用 `packId + itemId`，不引用文件路径。
- **响度目标**：one-shot / sfx 峰值约 `-1 dBFS`；loop 综合响度约 `-16 ~ -14 LUFS`；所有素材不得削波、不得有长段静音、首尾需短淡入淡出。
- **格式策略**：one-shot / 短 SFX 用 16-bit WAV（解码快、体积可控）；loop / 预览可用 MP3（跨浏览器兼容优先；OGG 在 Safari 需实测）；所有文件带 `checksum` 防篡改与去重。

### 4.4 内置音源与预设规划

- **起步内置**（随代码打包，不依赖下载）：`drum.sampler`（合成鼓）、`synth.subtractive`、`synth.fm`、`sampler.multi`，出厂预设 ≥ 40 个（贝斯、键盘/铺底、主音/拨弦、鼓组、效果音）。
- **预设包（Pack）**：按风格组织，如 Lo-fi Keys、House Bass、Trap 808、Synthwave Pads；每个预设含分类、标签、宏控制。
- **多采样乐器**：Phase 6 基于 CC0 开源采样（如 VSCO 2 CE，需核对随包许可证）或自产采样，构建 `instrument` 映射（键区、力度层、根音、循环点）。
- **目标数量**（渐进达成，非一次性承诺）：
  - Phase 2：出厂预设 ≥ 40，设备 ≥ 8。
  - Phase 3：`starter-core` ≥ 150 个资产（one-shots ≥ 60、loops ≥ 16、鼓组 ≥ 4、MIDI ≥ 12、预设 ≥ 30、效果链 ≥ 10、IR ≥ 3、模板 ≥ 3）。
  - Phase 6：目录累计 ≥ 1200 个资产 / ≥ 8 个主题 Pack；多采样乐器 ≥ 4、效果链 ≥ 40、模板 ≥ 15。

### 4.5 音效包体系（三层）

"音效包"在本项目中拆成三层，统一纳入 Pack 体系：

1. **SFX 采样包**（`type: "sfx"` + `one-shot`）：riser、downlifter、impact、whoosh/transition、sub drop、反向镲、Foley（雨声、黑胶噪声、磁带底噪、房间氛围）、UI 音效。用于段落过渡、氛围铺底、短视频卡点。
2. **效果链预设包**（`type: "fx-chain"`）：把多个效果器按顺序打包成可一键加载的链，例如：
   - `lofi_strip`：滤波 → 饱和度 → 压缩 → 合唱 → 延迟
   - `vocal_chain`：EQ → 压缩 → 去齿音（后期）→ 混响发送
   - `edm_drop`：EQ → 压缩 → 侧链 → 饱和度 → 限幅
   - `master_warm` / `master_streaming`：均衡 → 压缩 → 限幅（目标 -14 LUFS）
3. **IR 包**（`type: "ir"`）：大厅、房间、板式、弹簧、磁带空间等卷积混响脉冲响应，以及箱体模拟（后期）。

效果链预设格式：

```json
{
  "id": "lofi_strip",
  "name": "Lo-fi Channel Strip",
  "category": "channel-strip",
  "tags": ["lofi", "warm"],
  "chain": [
    { "device": "fx.filter", "params": { "type": "lowpass", "cutoff": 4200, "resonance": 0.3 } },
    { "device": "fx.saturation", "params": { "drive": 0.35, "mode": "soft" } },
    { "device": "fx.compressor", "params": { "threshold": -18, "ratio": 3, "attack": 0.01, "release": 0.15 } },
    { "device": "fx.chorus", "params": { "rate": 0.6, "depth": 0.35, "mix": 0.25 } },
    { "device": "fx.delay", "params": { "time": 0.375, "feedback": 0.25, "mix": 0.15 } }
  ]
}
```

### 4.6 素材加载、缓存、搜索与使用

- **启动**：加载内置 `catalog.json`；内置 Starter Pack 随应用静态资源提供，离线可用；其余 Pack 按需下载。
- **安装/缓存**：点击安装 → 拉取 `pack.json` → 逐项下载到 Cache Storage（或 IndexedDB）→ 记录安装状态与占用空间；支持卸载与清理；显示存储配额与下载进度。
- **解码与复用**：`SampleLoader` 统一负责 `assetId → AudioBuffer`，带 LRU 缓存；同一采样被多个 clip / 鼓垫引用时只解码一次。
- **搜索与筛选**：先做本地元数据过滤（type、category、tags、pack、BPM 区间、调性、时长、许可证）；语义搜索/向量检索放到 Phase 6 之后评估。
- **试听**：Pack 浏览器里点击即试听（独立预览播放器，不打断工程播放）。
- **使用方式**：
  - loop → 拖到时间线生成音频 clip；若 loop BPM 与工程不同，Phase 3 明确提示并用 `Tone.GrainPlayer` 做基础拉伸（标注质量有限），高保真拉伸放 Phase 5。
  - one-shot → 拖到鼓垫或时间线；drum-kit → 一键套用到鼓采样器轨。
  - preset → 套用到选中音源；fx-chain → 套用到轨道插入链或主输出链。
  - midi → 拖入时间线生成 MIDI clip；template → 新建工程。
- **工程可移植性**：Project 记录 `usedPacks: string[]`；打开工程时若缺 Pack，提示一键安装或降级显示缺失项。

### 4.7 素材工厂（自产素材管线，零版权风险）

这是"素材丰富"的主力来源：用我们自己的代码批量生成素材，版权完全自有，且可无限扩展变体。

```
scripts/asset-factory/
├─ dsp/                 # 纯 TS 合成/处理：振荡器、噪声、包络、滤波、延迟、简单混响
├─ wav.ts               # 16/24-bit WAV 编码器（无外部依赖）
├─ generators/
│  ├─ drums.ts          # kick / snare / clap / hat / perc
│  ├─ sfx.ts            # riser / downlifter / impact / whoosh / sub drop / 黑胶噪声
│  ├─ loops.ts          # 鼓 loop / 和弦 loop / 贝斯 loop（按 BPM/小节生成）
│  └─ ir.ts             # 合成脉冲响应（衰减噪声 + 滤波）
├─ presets/             # 合成器预设、效果链预设生成器
├─ midi/                # 和弦进行、旋律、鼓型 MIDI 生成
└─ build-pack.ts        # 读取 packs-src → 校验 → 归一化 → 计算哈希 → 输出 public/packs + catalog.json
```

- 命令：`npm run pack:build -- --pack starter-core`、`npm run pack:lint`。
- 归一化：裁剪静音、短淡入淡出、峰值/响度归一、必要时用本机 `ffmpeg` 转 MP3（可选依赖，缺失时输出 WAV 并提示）。
- 元数据：由生成器同时写出 `bpm / key / bars / category / tags / license=CC0-1.0 / sourceUrl=asset-factory://...`，避免手工维护出错。
- 分析增强（可选）：Python + `librosa` 脚本检测 BPM/调性并写入元数据；仅在批量导入外部素材时使用。
- 质量抽检：每批随机抽听 10%，不合格参数回炉调整生成器。

### 4.8 素材来源与授权合规

**来源优先级（从高到低）：**

| 来源 | 适用类型 | 许可证策略 | 使用方式与注意事项 |
| --- | --- | --- | --- |
| Pupu Studio 素材工厂（自产） | 全部类型 | 自有版权，随包声明 CC0-1.0 或自有许可 | 首选；保留生成脚本与源文件；可无限扩展变体 |
| CC0 公共领域素材（Freesound 仅选 CC0、Kenney.nl、OpenGameArt 的 CC0 条目等） | one-shots、SFX、Foley、IR | CC0-1.0 | 筛选 + 人工试听 + 记录原始 URL/作者/下载日期；不要批量爬取 |
| CC0 开源乐器采样（如 VSCO 2 Community Edition，需核对随包 LICENSE） | 多采样乐器 | CC0（以随包许可为准） | 按需裁剪、构建 zones；记录来源与版本 |
| CC-BY 4.0 素材（逐条确认） | 乐器采样、loop、SFX | CC-BY-4.0 | 可商用但**必须署名**；自动写入 Credits 与许可页 |
| 其他开源采样库 / SoundFont | 乐器采样 | 逐个核对（可能禁止商用或再分发） | 先读许可证再决定，不默认 GPL/MIT 覆盖素材本身 |
| 用户本地导入 | 任意 | 用户声明（默认 `User-Provided`） | 仅存本地、不上传云端、不随应用分发；导入时展示授权提醒 |
| 付费订阅库（Splice、Loopmasters 等） | loops / 采样 | 订阅协议 | **禁止**直接打包再分发；只能引导用户导入自己已获授权的文件 |
| 商业歌曲、流媒体、YouTube 音频 | 任意 | 版权保留 | **禁止**爬取、切片、内置或作为 AI 训练/参考素材分发 |
| AI 生成音频 | loop / SFX | 取决于模型权重与平台条款（部分非商用） | 默认不进入内置包；如使用需逐项确认商用授权并标注来源 |

**许可证字段与放行规则：**

| 许可证标识 | 可否内置/进目录 | 要求 |
| --- | --- | --- |
| `CC0-1.0` | ✅ | 保留来源记录即可 |
| `Owned`（Pupu 自产） | ✅ | 保留生成脚本 |
| `CC-BY-4.0` | ✅（需署名） | 自动生成署名与许可页 |
| `CC-BY-SA-4.0` | ⚠️ 谨慎（默认不进内置包） | 评估传染性后再定 |
| `CC-BY-NC-*` / `CC-BY-ND-*` | ❌ | 非商用/禁止演绎，不进入内置与目录 |
| `Royalty-Free-EULA`（自定义协议） | ⚠️ 仅限书面确认可再分发 | 保存协议原文与链接 |
| `User-Provided` | 仅本地 | 不随应用分发、不上传 |
| 缺失/不明 | ❌ | 构建脚本直接报错 |

**合规机制（必须落地）：**

1. `pack:lint` 强制校验：每个 item 必须有 `license / author / sourceUrl`；内置/目录 Pack 的许可证必须在放行名单；不通过则构建失败。
2. 自动生成 `CREDITS.md`（包级）与应用内「许可与致谢」页面（汇总所有已安装 Pack 的署名、许可证原文链接）。
3. `packs-src/<pack>/licenses/` 保存原始许可证文本；`sourceUrl` 指向原始页面（非直链文件）。
4. 发布前合规清单：逐 Pack 检查来源、许可证、署名、是否修改过素材（如裁剪/转码需在 Credits 注明）。
5. 用户导入的 Pack 打 `User-Provided` 标记，仅本机可见；未来社区分享功能必须带许可证声明与审核。
6. 不把 AI 生成内容当作"无版权"默认放行；涉及商用模型时先确认条款。

### 4.9 素材质量门槛（入目录前逐项检查）

- [ ] 无削波、无直流偏移、无长段静音、首尾已做淡入淡出。
- [ ] 响度/峰值符合类型目标；时长与元数据一致。
- [ ] 标签完整（风格、类别、乐器、情绪至少各 1 个）；loop 带 BPM/小节数/调性。
- [ ] 文件哈希不重复；命名符合规范；预览可播放。
- [ ] 许可证与来源字段完整；署名已生成。
- [ ] 人工试听通过（每批抽检 + 新来源全检）。

---

## 5. 技术栈、架构与目录结构

### 5.1 技术栈

- 构建：Vite + React + TypeScript
- 样式：Tailwind CSS（或 CSS Modules，二选一）
- 状态：Zustand（配快照栈实现 undo / redo）
- 音频：Tone.js + 原生 Web Audio API；自定义 DSP 用 AudioWorklet（Phase 5 起按需）
- 校验：Zod（Project、Pack Manifest、工具参数、预设）
- 存储：localStorage（工程与设置）；Cache Storage / IndexedDB（素材包缓存与解码缓存）
- 压缩包：`fflate`（如需 zip 导入导出用户 Pack）
- 测试：Vitest；浏览器手动音频验收
- AI：OpenAI 兼容协议（fetch 或 Vercel AI SDK），自建 Provider 适配层
- 桌面端（可选）：Tauri
- 部署：Vercel / Netlify（纯静态）；后期加轻量代理保护 API Key

### 5.2 分层架构

```
UI（React 组件：Transport / Arrangement / PianoRoll / Mixer / PackBrowser / ChatPanel）
   ↓ 只读状态 + dispatch 动作
Store（Zustand：project / transport / packs / agent / undo 栈）
   ↓ 订阅
Core（纯逻辑：schema / project / theory / pack 解析 / 搜索 / 模板）
   ↓
Audio（Engine 调度 → Device 工厂（音源/效果）→ SampleLoader → 输出）
   ↑
Packs（catalog → manifest → 下载/缓存 → 解码 → 素材引用解析）
   ↑
Agent（Provider → 工具调用 → 事务修改 Project → diff → 用户确认）
```

分层约束：`core/` 不依赖 React 与 Tone；`audio/` 不依赖 React；`agent/` 是 AI 修改工程的唯一入口；`components/` 不直接操作音频节点或存储。

### 5.3 目录结构

```
pupu-studio/
├─ docs/                          # 文档（本文件）
├─ packs-src/                     # 素材包源目录（进 git）
│  └─ starter-core/               # pack.json + 原始素材 + 许可证
├─ public/
│  └─ packs/                      # 构建产物：catalog.json + 各 Pack 目录
├─ scripts/
│  ├─ asset-factory/              # 素材工厂（自产素材）
│  ├─ pack-build.ts               # 校验 + 归一化 + 哈希 + 生成 catalog
│  └─ pack-lint.ts                # 许可证/元数据/质量检查
├─ src/
│  ├─ core/
│  │  ├─ schema.ts                # Project / Track / Clip / Note / Section Zod
│  │  ├─ project.ts               # 工程增删改查 + 快照 undo/redo
│  │  ├─ theory.ts                # 音阶 / 和弦 / 音高 / 时值
│  │  ├─ presets.ts               # 预设解析与宏展开
│  │  └─ templates/               # 曲风模板与工程模板
│  ├─ audio/
│  │  ├─ engine.ts                # Transport 调度、播放/停止/循环
│  │  ├─ devices/                 # 音源与效果器 DeviceDefinition
│  │  │  ├─ drumSampler.ts / subtractive.ts / fm.ts / multiSampler.ts
│  │  │  └─ eq.ts / compressor.ts / reverb.ts / delay.ts / ...
│  │  ├─ loader.ts                # SampleLoader：assetId → AudioBuffer + LRU
│  │  └─ export.ts                # OfflineAudioContext 渲染 WAV / 分轨
│  ├─ packs/
│  │  ├─ manifest.ts              # Pack / Item Zod Schema
│  │  ├─ catalog.ts               # catalog 拉取与安装状态
│  │  ├─ storage.ts               # Cache Storage / IndexedDB 缓存与配额
│  │  ├─ search.ts                # 本地筛选与搜索
│  │  └─ resolve.ts               # assetId / presetId 解析
│  ├─ agent/
│  │  ├─ tools.ts                 # 工具定义与执行（含素材工具）
│  │  ├─ prompts.ts               # 系统提示词
│  │  ├─ providers/               # openai-compatible.ts / mock.ts
│  │  └─ runner.ts                # 对话循环、事务、diff
│  ├─ store/                      # Zustand stores
│  ├─ components/                 # UI 组件
│  └─ test/                       # 单元 / 集成测试
├─ package.json / vite.config.ts / tsconfig.json
```

### 5.4 数据模型扩展（在 v0.1 基础上）

```ts
type Project = {
  id: string;
  name: string;
  bpm: number;                      // 60–200
  timeSignature: [number, number];  // 默认 [4, 4]
  key: string;                      // "C" | "D" | ...
  scale: "major" | "minor" | "dorian" | "pentatonic";
  lengthBeats: number;
  tracks: Track[];
  buses: Bus[];                     // 发送/返回总线（Phase 5 启用）
  sections: Section[];
  automation: AutomationLane[];     // Phase 5 启用
  master: { volume: number; inserts: EffectSlot[] };
  usedPacks: string[];              // 工程依赖的素材包
  version: number;
};

type Track = {
  id: string;
  name: string;
  kind: "instrument" | "audio" | "drum";
  instrument: { device: string; preset: string; params?: Record<string, number> };
  inserts: EffectSlot[];
  sends: { busId: string; level: number }[];
  volume: number;                   // 0–1
  pan: number;                      // -1–1
  mute: boolean;
  solo: boolean;
  clips: Clip[];
};

type Clip =
  | { id: string; kind: "midi"; startBeat: number; lengthBeats: number; notes: Note[] }
  | {
      id: string; kind: "audio"; startBeat: number; lengthBeats: number;
      assetId: string;              // 指向 Pack item（音频）
      offsetBeat: number; gain: number;
      fadeInBeats: number; fadeOutBeats: number;
      pitchSemitones: number;
    };

type Note = {
  id: string;
  pitch: number | string;           // 旋律：MIDI 音高；鼓：one-shot 键或采样键
  startBeat: number;
  durationBeats: number;
  velocity: number;                 // 0–1
};

type EffectSlot = {
  id: string;
  device: string;                   // "fx.reverb" 等
  preset?: string;                  // "packId:presetId" 或 "builtin:..."
  params: Record<string, number | string | boolean>;
  bypass: boolean;
};

type Bus = { id: string; name: string; volume: number; pan: number; inserts: EffectSlot[] };
type Section = { id: string; name: "intro" | "verse" | "chorus" | "bridge" | "outro"; startBeat: number; lengthBeats: number };
type AutomationLane = { id: string; target: { trackId: string; param: string }; points: { beat: number; value: number }[] };
```

数据规则：

- 所有写入必须经过 `core/project.ts` 或 `agent/tools.ts`，写入前 Zod 校验；变更前保存快照。
- 工程不存音频文件本体，只存 `assetId` / 预设命名空间 ID；由 Pack 层解析。
- 新建或应用素材时自动维护 `usedPacks`。
- 音频 clip 的时间以拍为单位；拉伸/移调参数写进 clip，导出时与播放走同一套计算。

### 5.5 多模型适配接口

```ts
interface ChatProvider {
  name: string;
  chat(req: {
    system: string;
    messages: Message[];
    tools: ToolSpec[];
    signal?: AbortSignal;
  }): Promise<ChatResponse>;
}
```

- `providers/openai-compatible.ts`：`baseURL + apiKey + model` 可配置，兼容 DeepSeek、通义千问、Kimi、OpenAI、Ollama 等。
- `providers/mock.ts`：规则化固定返回，供测试与无 Key 演示。
- 模型分级：意图解析/参数修改用便宜模型，编曲/多轨生成用强模型（可配置）。
- API Key 仅本地保存（开发期），上线后加轻量后端代理。

### 5.6 可选开发工具（按需获取，不强制）

- `ffmpeg`：素材转码（MP3/OGG）与响度分析；缺失时素材工厂输出 WAV。
- Python + `librosa`（可选）：批量分析外部素材的 BPM/调性。
- 浏览器自动化（Playwright / TRAE 浏览器工具）：验证播放、导出、下载与素材加载流程。
- 以上工具或插件均可从 GitHub 开源项目或 TRAE 插件市场获取，但引入前确认许可证与体积成本。

---

## 6. 分阶段路线图与可复制提示词

> 每个阶段结束必须逐项勾选验收标准；未通过不进入下一阶段。

### Phase 0 — 工程骨架 + 最小可发声

**目标**：环境、测试、构建、发声链路全部跑通。

**验收标准**：
- [ ] 点击播放能听到稳定 4/4 节拍；停止立即静音；改 BPM 实时生效。
- [ ] 首次播放由用户点击触发（遵守浏览器自动播放策略）。
- [ ] 控制台无报错；`npm run build`、`npm test` 通过。

**复制提示词**：

```
你是我的编程搭档。我们在开发 Pupu Studio（浏览器端完整 AI 音乐制作工作室），技术栈 Vite + React + TypeScript + Tone.js。
现在只做 Phase 0：工程骨架 + 最小可发声。
要求：
1. 初始化 Vite React TS 项目，安装 tone、zod、zustand、vitest，配置 ESLint / Prettier；初始化 git 与 .gitignore。
2. 新建 src/audio/engine.ts，用 Tone.js 实现 play() / stop() / setBpm()：播放 4/4 节拍器 + 一个简单 kick 循环（无采样文件时用 Tone.MembraneSynth 合成）。
3. 页面提供 播放 / 停止 按钮、BPM 滑块（60–180）、当前拍数显示。
4. 首次播放必须由用户点击触发。
5. 不要做 UI 美化、不要做 AI、不要引入其他依赖。
验收标准：
- npm run dev 后点击播放能听到稳定 4/4 节拍；停止立即静音；改 BPM 实时生效；控制台无报错。
- npm run build 和 npm test 通过（至少 1 个节拍换算的单元测试）。
完成后：列出改动文件、贴出命令运行结果、给出下一步建议。
```

### Phase 1 — DAW 编辑内核（预留素材引用）

**目标**：不依赖 AI 和外部素材，能做出 4～8 小节 loop 并导出。

**验收标准**：
- [ ] 完成 Project / Track / Clip / Note / Section Zod Schema（预留 `assetId`、`usedPacks`、`inserts` 字段）。
- [ ] 16 步鼓机音序器 + 基础钢琴卷帘（画/移/改长度/力度）。
- [ ] 时间线编排：clip 移动、裁剪、拆分、复制、循环；段落标记。
- [ ] 播放 / 停止 / 循环 / BPM / 预备拍 / 网格吸附；undo / redo。
- [ ] 至少 2 个临时内置合成器预设；localStorage 自动保存与刷新恢复。
- [ ] 离线渲染导出 WAV（非静音、时长正确、无削波）；基础快捷键。
- [ ] schema、时间换算、undo 有单元测试。

**复制提示词**：

```
进入 Phase 1：DAW 编辑内核（不做 AI、不做素材包下载）。
请先阅读 docs/AI音乐制作工作室-开发提示词.md 第 3、4、5 章，然后按以下顺序分小步实现，每步完成后运行测试并汇报：
1. src/core/schema.ts：Zod 定义 Project / Track / Clip / Note / Section / EffectSlot（按第 5.4 节，预留 assetId、usedPacks、inserts 字段）。
2. src/core/project.ts：纯函数实现 addTrack / updateTrack / addClip / moveClip / trimClip / splitClip / writeNotes / removeNote，以及快照式 undo / redo。
3. src/audio/engine.ts：按 Project 调度 MIDI 音符播放（先支持内置合成器鼓组与 2 个合成器预设），支持 play / stop / loop / BPM / 预备拍。
4. src/components：Transport、TrackList、StepSequencer（16 步）、PianoRoll（基础网格）、Arrangement 时间线（移动/裁剪/拆分/复制）、Section 标记。
5. src/store：Zustand 管理 project / transport / undo；localStorage 自动保存与恢复；基础快捷键（空格播放、Ctrl+Z/Y）。
6. src/audio/export.ts：用 OfflineAudioContext 离线渲染当前工程为 WAV 并下载。
约束：core 不依赖 React/Tone；audio 不依赖 React；所有 Project 写入必须经过 Zod 校验；单个文件不超过约 300 行。
验收标准：能做出 4 小节鼓 + 和弦 + 旋律 loop，可编辑、可撤销、刷新恢复、导出 WAV 可正常播放；npm test 与 npm run build 通过。
完成后：列出改动文件、测试结果、遗留问题和下一步建议。
```

### Phase 2 — 设备内核：音源、效果器与预设体系

**目标**：从"能出声"升级为"有音色、有质感、有预设"。

**验收标准**：
- [ ] Device 抽象落地：`DeviceDefinition`（参数 Schema + 工厂）与 `DeviceInstance`（平滑 update / dispose）。
- [ ] 音源：`drum.sampler`、`synth.subtractive`、`synth.fm`、基础 `sampler.multi`（支持键区映射，为 Phase 3 做准备）；`midi.arpeggiator`。
- [ ] 效果器 ≥ 8：EQ、滤波、压缩、限幅、混响、延迟、合唱、饱和度。
- [ ] 混音基础：每轨插入链、音量、声像、静音、独奏、主输出限幅；效果器可旁通。
- [ ] 预设系统：JSON 预设 + 宏控制 + 分类浏览 + 用户自存；出厂预设 ≥ 40。
- [ ] 设备参数与预设加载有单元测试；导出 WAV 仍正确。

**复制提示词**：

```
进入 Phase 2：设备内核（音源、效果器、预设体系）。
背景：Project 的 Track.instrument 和 EffectSlot 引用设备 ID 与预设 ID；设备统一通过 DeviceDefinition 注册。
要求：
1. src/audio/devices/device.ts：定义 DeviceDefinition / DeviceInstance 接口与注册表，参数用 Zod 校验，update 时做平滑过渡避免爆音。
2. 实现音源：drum.sampler（16 垫，每垫音高/衰减/声像/增益/choke）、synth.subtractive（双振荡器+噪声+滤波器+双包络+LFO+滑音）、synth.fm（4 算子简化版）、sampler.multi（基础键区/力度映射，采样源暂时可为内置合成素材）；实现 midi.arpeggiator。
3. 实现效果器：fx.eq3、fx.filter、fx.compressor、fx.limiter、fx.reverb（算法混响，预留 IR 卷积接口）、fx.delay、fx.chorus、fx.saturation；统一支持 bypass 与参数平滑。
4. 混音基础：轨道插入链渲染、音量/声像/静音/独奏、主输出限幅；确保实时播放与离线导出走同一套设备构建逻辑。
5. src/core/presets.ts：预设 JSON 结构（id/name/device/category/tags/params/macros），支持 builtin/pack/user 命名空间解析；提供 ≥ 40 个出厂预设（覆盖 bass/keys/pad/lead/pluck/drums）。
6. UI：设备参数面板（按 Schema 自动渲染滑块/开关/下拉）、预设浏览器（分类/搜索/收藏）、插入链编辑器。
约束：UI 不直接操作 AudioNode；效果器与音源不得写死在 engine 里，必须通过注册表创建。
验收标准：能给 4 轨工程分别套用预设与效果链，调节实时生效且无明显爆音；旁通/撤销正常；40 个预设可加载；测试与构建通过。
完成后：列出改动文件、测试结果、已知限制。
```

### Phase 3 — 素材包与音效包体系（Starter Pack + 素材工厂 v1）

**目标**：Pack 体系端到端可用，内置素材开箱即用。

**验收标准**：
- [ ] `pack.json` / `catalog.json` 的 Zod Schema 与校验通过；`npm run pack:lint` 可拦截缺失许可证、缺文件、哈希不符、重复素材。
- [ ] `scripts/asset-factory` 可批量生成 one-shots / SFX / loops / IR / 预设 / 效果链 / MIDI，并输出 `starter-core` Pack（≥ 150 资产）。
- [ ] Pack 加载器：catalog 拉取、安装/卸载、Cache Storage 缓存、配额与进度展示、离线可用（内置包）。
- [ ] Pack 浏览器 UI：按类型/标签/BPM/调性/包筛选；试听；拖入时间线/鼓垫/轨道。
- [ ] 音频 clip 支持：时间线波形显示、移动/裁剪/淡入淡出、循环；loop BPM 不一致时给出明确处理提示。
- [ ] 应用内「许可与致谢」页展示所有已安装素材的来源与许可证。
- [ ] 新装环境离线可完成"用 Starter Pack 素材拼一段 4 小节 loop 并导出"。

**复制提示词**：

```
进入 Phase 3：素材包与音效包体系（Starter Pack + 素材工厂 v1）。
请先阅读 docs/AI音乐制作工作室-开发提示词.md 第 4 章，然后分小步实现：
1. src/packs/manifest.ts：用 Zod 定义 Pack / Item / Catalog Schema（字段见 4.2）；实现 pack-lint 校验逻辑。
2. scripts/asset-factory：纯 TS DSP（振荡器/噪声/包络/滤波/简单混响）+ WAV 编码器；生成器覆盖 kick/snare/clap/hat/perc、riser/impact/downlifter/whoosh/黑胶噪声、鼓 loop 与和弦 loop、合成 IR、合成器预设、效果链预设、MIDI 鼓型与和弦进行。输出到 packs-src/starter-core/，并写出 pack.json 与 CREDITS.md。
3. scripts/pack-build.ts 与 scripts/pack-lint.ts：校验、响度/峰值归一化、裁剪静音与淡入淡出、计算 sha256、复制到 public/packs/、生成 catalog.json；接入 npm scripts（pack:build / pack:lint）。
4. src/packs：catalog 加载、安装/卸载、Cache Storage 缓存与配额、src/audio/loader.ts 的 SampleLoader（assetId → AudioBuffer + LRU）。
5. Project 与音频 clip 支持：Track.kind="audio"、Clip.kind="audio"、assetId 解析、usedPacks 维护；时间线渲染波形（预计算峰值）与基本淡入淡出。
6. Pack 浏览器 UI：列表/筛选/搜索/试听/安装/卸载/拖拽使用；loop 与工程 BPM 不一致时用 Tone.GrainPlayer 做基础拉伸并提示质量限制。
7. 许可与致谢页：从已安装 Pack 的 manifest 自动汇总；另提供用户本地导入 Pack 的最小入口（标记 User-Provided，仅本机）。
约束：素材加载必须走统一 SampleLoader；工程只存 assetId 不存路径；所有内置素材 license 必须为 CC0-1.0 或 Owned；不要引入大型 UI 库。
验收标准：npm run pack:build 生成 starter-core ≥ 150 个资产且 lint 通过；离线状态下可浏览、试听并拖入素材做出 4 小节 loop 并导出；缺失许可证的测试 Pack 会被 lint 拦截；单元测试覆盖 manifest 校验与 assetId 解析；npm run build 通过。
完成后：列出改动文件、资产统计（按类型）、测试结果与下一步建议。
```

### Phase 4 — AI 制作人（素材感知 + 多模型）

**目标**：一句话调用素材库并生成可编辑工程。

**验收标准**：
- [ ] Provider 适配层 + mock Provider；设置面板可配置至少 2 个 OpenAI 兼容服务（如 DeepSeek、通义千问、Ollama）。
- [ ] 工具框架：事务式修改（副本执行）→ 校验 → diff 预览 → 应用/放弃 → undo。
- [ ] 核心工具 ≥ 12：`update_project`、`add_track`、`update_track`、`generate_drum_pattern`、`generate_chord_progression`、`generate_bassline`、`generate_melody`、`generate_arrangement`、`search_assets`、`add_asset_to_track`、`load_preset`、`apply_fx_chain`、`suggest_mix`、`render_preview`。
- [ ] AI 只能从 `search_assets` 返回的真实 assetId 中选用；编造 ID 会被拒绝并返回候选。
- [ ] 输入"用 lo-fi 鼓组和电钢，做一段 90 BPM、16 小节的伴奏"能完成：搜索素材 → 建轨 → 套预设/效果链 → 生成段落与音符 → diff → 应用后可播放。
- [ ] 非法音符被理论引擎纠正；工具失败自动重试 ≤ 2 次并兜底；mock 集成测试通过；API Key 不硬编码。

**复制提示词**：

```
进入 Phase 4：AI 制作人（素材感知 + 多模型）。
请先阅读文档第 4、5、8 章，并沿用现有 Project 与 Pack 体系。
要求：
1. agent/providers：ChatProvider 接口 + openai-compatible.ts（baseURL/apiKey/model 可配）+ mock.ts（供测试）。
2. agent/tools.ts：实现以下工具（Zod 参数校验，统一返回 { ok, summary, diffCount, warnings?, error? }）：
   update_project、add_track、update_track、generate_drum_pattern、generate_chord_progression、generate_bassline、generate_melody、generate_arrangement、search_assets（按 type/tags/bpm/key/category/pack 过滤，返回候选列表）、add_asset_to_track（loop→音频 clip，one-shot→鼓垫或采样轨，midi→MIDI clip）、load_preset、apply_fx_chain、suggest_mix、render_preview。
3. 事务机制：工具在 Project 副本上执行；全部完成后生成 diff（按轨道/片段/参数摘要），用户点「应用」才提交 store 并记入 undo 栈。
4. core/theory.ts：音阶、和弦构造、音高工具、合法性校验；生成音符必须落在调内，非法音符自动纠正并在 warnings 说明。
5. agent/runner.ts：对话循环、流式/非流式均可、工具重试最多 2 次、失败回退规则模板；系统提示词放 agent/prompts.ts（见第 8 章），强调"只能使用 search_assets 返回的 assetId，禁止编造"。
6. ChatPanel：消息流、工具执行状态、diff 预览卡片（应用/放弃）、错误提示；Settings 面板配置 Provider。
7. 测试：mock Provider 驱动完整流程（搜索素材→建轨→生成→diff），断言 assetId 均来自 catalog、音符在调内、结构完整。
约束：AI 不得直接写 store；不得直接操作音频节点；所有工程修改必须经过 tools；不要在组件里拼接系统提示词。
验收标准：真实 Provider 下输入"用 lo-fi 鼓组和电钢，做一段 90 BPM、16 小节的伴奏"可生成含鼓/贝斯/和弦/旋律的工程并播放；应用后可撤销；mock 集成测试与构建通过。
完成后：列出改动文件、测试结果、已支持工具清单与限制。
```

### Phase 5 — 进阶制作能力（补齐 DAW 功能）

**目标**：补齐自动化、发送/总线、录音、音频编辑、时间拉伸、MIDI 等关键能力。

**验收标准**：
- [ ] 自动化曲线：支持音量/声像/滤波/发送量等参数，曲线编辑、播放与导出生效。
- [ ] 发送/返回与总线：创建总线、轨道发送、返回轨效果；侧链闪避可用。
- [ ] 音频录制（麦克风）与音频导入；音频 clip 支持裁剪、淡入淡出、归一化、反转、切片到鼓垫。
- [ ] 时间拉伸/移调：loop 跟随工程 BPM（接入 WASM 拉伸库，选型前确认许可证）；导出与播放一致。
- [ ] Web MIDI 键盘输入；MIDI 文件导入/导出。
- [ ] 新增效果器：噪声门、镶边、相位、颤音、比特压缩、自动滤波、立体声扩展、Utility、频谱/电平表、调音器、LUFS 表。
- [ ] 导出：WAV 分轨、MIDI、MP3（编码器许可证确认）；工程 JSON 导入导出。
- [ ] 自动化、总线、导出、时间换算测试通过；16 轨 × 32 小节播放稳定。

**复制提示词**：

```
进入 Phase 5：进阶制作能力。
请按小步实现，每步单独验收：
1. 自动化：Project.automation 落地（轨道参数与发送量），时间线自动化泳道（添加/拖动/删除点），播放与离线导出都按曲线插值。
2. 总线与发送：Project.buses、Track.sends 落地；创建/重命名总线，返回轨插入链，轨道发送电平；实现 fx.sidechain 侧链闪避。
3. 音频能力：麦克风录制（用户手势触发、显示电平、录到音频 clip）；本地音频文件导入；音频 clip 裁剪/淡入淡出/归一化/反转/切片到鼓垫；波形编辑。
4. 时间拉伸与移调：选型并接入 WASM 时间拉伸库（先确认许可证与体积），实现 loop 跟随工程 BPM 与 pitchSemitones；高保真模式下实时与导出保持一致。
5. MIDI：Web MIDI 键盘输入到选中轨道；MIDI 文件导入为 MIDI clip、导出当前工程为 MIDI。
6. 新效果器：fx.gate、fx.flanger、fx.phaser、fx.tremolo、fx.bitcrusher、fx.filter（自动滤波增强）、fx.stereo、fx.utility、fx.analyzer、fx.tuner、fx.loudness（LUFS 近似计算）。
7. 导出扩展：分轨 WAV、MP3（确认编码器许可证）、工程 JSON 导入导出；导出设置面板（采样率/位深/范围）。
约束：实时播放与离线导出共用同一套设备构建与自动化计算；新设备必须通过注册表；不要引入未确认许可证的库。
验收标准：自动化听感与导出曲线一致；发送总线与侧链生效；能录制 4 小节音频并放入时间线；导入 loop 可跟随 120 BPM；MIDI 键盘可演奏选中音源；分轨相加与整曲一致；16 轨 × 32 小节播放稳定；测试与构建通过。
完成后：列出改动文件、测试结果、已知限制与下一步建议。
```

### Phase 6 — 内容规模化与生态

**目标**：把素材库从"够用"做到"丰富且可持续"，补齐多采样乐器、主题包、模板与用户导入。

**验收标准**：
- [ ] 素材工厂 v2：新增更多鼓/合成器/loop/SFX 生成器，支持批量变体、响度分析、去重；可复现（seed）。
- [ ] 目录累计 ≥ 1200 资产 / ≥ 8 个主题 Pack（如 lo-fi、house、trap、synthwave、cinematic、city pop、guofeng、SFX transitions）。
- [ ] 多采样乐器 ≥ 4（如电钢、弦乐、贝斯、氛围 pad），支持键区/力度层/根音/循环点，来源合规（自产或 CC0，附署名）。
- [ ] 预设 ≥ 150、效果链 ≥ 40、模板 ≥ 15、IR ≥ 15、MIDI ≥ 100。
- [ ] 用户本地导入 Pack 流程完整（选择目录/zip → 校验 → 展示许可 → 本机使用）；不合规素材给出明确错误。
- [ ] 新手引导 + ≥ 5 个示例工程；中英双语界面；命令面板；示例工程可直接播放与导出。
- [ ] 许可与致谢页覆盖全部 Pack；`pack:lint` 在 CI 中通过；性能满足 16 轨 × 32 小节无音频中断。

**复制提示词**：

```
进入 Phase 6：内容规模化与生态。
请按以下小步推进，每步先交付最小可用再扩展：
1. 素材工厂 v2：扩展 scripts/asset-factory 生成器与变体（seed 可复现），加入响度/峰值检查、重复哈希检测、批量报告；新增若干主题 Pack 的配置（风格参数、鼓组、loop、预设、效果链、模板）。
2. 多采样乐器：完善 sampler.multi 的 zones/velocity/rootNote/loopPoints/roundRobin；用自产或明确 CC0 的采样构建 ≥ 4 个乐器 Pack（记录来源、许可证与署名）；提供乐器编辑器查看映射。
3. 主题 Pack 与音效包：完成 ≥ 8 个 Pack（含 SFX transitions 与效果链包、IR 包、MIDI 包、模板包），每个 Pack 必须有封面、预览、许可证、Credits；运行 pack:lint 确保全部通过。
4. 用户导入：支持选择 zip/文件夹导入本地 Pack，校验 manifest、哈希与许可证声明，标记 User-Provided（仅本机），展示导入结果与失败原因。
5. 体验：新手引导（3 个一键示例 + 操作提示）、≥ 5 个示例工程、中英双语（i18n 字典）、命令面板与快捷键帮助。
6. 测试与性能：素材加载/搜索/解析单元测试；16 轨 × 32 小节压力测试；统计各 Pack 资产数量并更新 catalog。
约束：任何新增内置素材必须通过 pack:lint（许可证白名单、元数据、质量门槛）；不要把第三方付费/订阅素材打包；不要引入体积过大的依赖。
验收标准：目录 ≥ 1200 资产 / ≥ 8 Pack / ≥ 4 多采样乐器 / 预设 ≥ 150 / 效果链 ≥ 40 / 模板 ≥ 15；用户导入可用且不合规 Pack 被拒；新手引导可完成第一首作品；全部测试与构建通过。
完成后：输出资产统计表、许可证汇总、测试结果与遗留项。
```

### Phase 7 — 质量、发布与可选桌面端

**目标**：可交付真实用户，稳定、可访问、可部署。

**验收标准**：
- [ ] 性能优化：按需加载 Pack 与设备模块、解码缓存命中率、内存占用可控、长时间使用无泄漏。
- [ ] 跨浏览器实测 Chrome / Safari / Firefox / Edge；修复音频自动播放、解码、导出兼容问题。
- [ ] 错误边界与友好提示；可选隐私友好的使用统计；反馈入口。
- [ ] 部署上线（静态站点）；可选后端代理保护 API Key；设置页支持导入/导出配置。
- [ ] 可选：Tauri 桌面端打包，支持本地 Pack 目录与离线使用。
- [ ] 发布前完成合规清单：所有内置/目录 Pack 许可证、署名、许可页核对无误。

**复制提示词**：

```
进入 Phase 7：质量、发布与可选桌面端。
要求：
1. 性能：路由/组件与设备按需加载；Pack 资源懒加载；SampleLoader LRU 与卸载清理；排查长会话内存增长；目标 16 轨 × 32 小节稳定播放。
2. 兼容性：在 Chrome / Safari / Firefox / Edge 实测播放、导出、素材加载、MIDI、录音；修复发现的问题并记录。
3. 健壮性：React 错误边界、音频上下文异常恢复、网络失败重试与离线提示、存储配额不足提示。
4. 发布：构建部署到静态托管；可选实现最小后端代理转发 OpenAI 兼容请求（API Key 仅存服务端环境变量）；提供部署说明。
5. 可选桌面端：用 Tauri 打包，支持本地 Pack 目录读写与离线运行；评估体积与构建复杂度后再决定是否纳入默认发布。
6. 发布检查：运行 pack:lint、全部测试与构建；核对许可与致谢页；写一份简短的版本说明。
验收标准：四浏览器核心流程无阻断问题；长时间使用无崩溃/明显内存泄漏；线上可访问且核心流程（新建→素材→AI→混音→导出）可用；测试与构建通过。
完成后：输出测试矩阵结果、性能记录、部署地址与后续路线建议。
```

---

## 7. AI 编程助手协作协议（项目规则，可直接复制到 TRAE 规则 / 自定义指令）

```markdown
# Pupu Studio 协作规则

## 角色
你是本项目的编程搭档，目标是用最小改动、可验证的方式推进当前阶段任务。项目背景见 docs/AI音乐制作工作室-开发提示词.md。

## 开始前
1. 先阅读与任务相关的现有文件，不要凭猜测写代码。
2. 如果任务涉及超过 3 个文件、需要新增依赖、或需求有歧义：先给出不超过 10 行的实施计划，等我确认后再动手。
3. 明确本次任务属于哪个 Phase，不实现超出当前 Phase 的功能；不擅自引入未列入规划的素材来源。

## 修改原则
- 最小改动，复用现有模块与命名；不重构无关代码，不删除现有测试。
- 分层约束：core/ 只放纯逻辑（不依赖 React / Tone）；audio/ 只放音频；agent/ 是 AI 修改工程的唯一入口；packs/ 统一管理素材；components/ 不直接操作音频对象或存储。
- 所有 Project / Pack / 工具参数写入必须经过 Zod 校验；AI 产生的修改必须走事务 + diff。
- 素材相关改动必须遵守第 4 章：许可证字段完整、来源可追溯、质量门槛达标；禁止打包未授权素材。
- 新增依赖前说明理由并等待确认；禁止引入体积大或维护停滞的库。
- 不硬编码 API Key、密钥或本地绝对路径。
- 注释与回复使用中文，代码标识符使用英文。

## 验证与汇报
- 每次改动后运行 `npm test` 和 `npm run build`；涉及素材时额外运行 `npm run pack:lint`。
- 完成后按以下格式汇报：
  1. 改动摘要（按文件）
  2. 验证结果（贴关键输出）
  3. 风险 / 已知限制 / 建议的下一步

## 禁止事项
- 禁止一次性大重构、禁止"顺手"实现未要求的功能、禁止生成无法运行的伪代码。
- 禁止跳过验收标准宣称完成；不确定时先提问。
- 禁止爬取商业音乐、禁止打包订阅制素材库原始文件、禁止使用许可证不明的素材。
```

---

## 8. 内置 AI 音乐智能体设计（产品内 Agent）

### 8.1 系统提示词（放在 `agent/prompts.ts`，可直接使用）

```text
你是 Pupu Studio 内置的 AI 音乐制作人，帮助用户完成编曲、选素材、改曲、音色设计与混音建议。

工作方式：
1. 先理解用户意图；风格、速度、长度不明确时，最多追问 1 个最关键的问题，否则使用合理默认值（90 BPM、lo-fi、16 小节、4/4 拍、C 小调）并在回复中说明。
2. 只能通过提供的工具修改工程，绝不直接输出或编造工程 JSON。
3. 需要音频素材、鼓组、乐器或效果链时，先调用 search_assets 获取候选，只能使用返回结果中的 assetId；找不到合适素材就如实说明并改用合成方案。
4. 生成前先在心里规划结构（如 intro 4 小节 + verse 8 小节 + chorus 4 小节），再按顺序调用工具。
5. 所有音符必须落在当前调式音阶内（经过音需极少且合理）；鼓点对齐 1/16 网格；力度在 0.3–1.0。
6. 每次工具调用后检查返回结果；若返回错误，修正参数后重试，最多 2 次，仍失败则如实告知用户。
7. 完成后用不超过 3 句中文说明：用了哪些素材/预设、改了什么、可以继续怎么调整。不要复述工具参数。

约束：
- 正常编曲不设固定工具次数或模型轮数上限；完整处理每批请求，支持手动停止与无进展重复检测。
- 不编造工具不存在的功能，不编造素材 ID 或素材名称。
- 不讨论与音乐制作无关的话题。
```

### 8.2 工具清单（参数用 Zod 定义，返回统一结构）

| 工具 | 作用 | 关键参数 |
| --- | --- | --- |
| `update_project` | 修改工程级参数 | `bpm?`, `key?`, `scale?`, `lengthBeats?` |
| `add_track` / `update_track` | 增改音轨 | `name`, `kind`, `device`, `preset?`, `volume?`, `pan?` |
| `generate_drum_pattern` | 生成鼓型 | `style`, `bars`, `density(0-1)`, `swing(0-1)`, `kitId?` |
| `generate_chord_progression` | 生成和弦进行 | `key`, `scale`, `bars`, `style`, `complexity(1-3)` |
| `generate_bassline` | 根据和弦生成贝斯线 | `chords`, `style`, `octave` |
| `generate_melody` | 根据和弦生成旋律 | `chords`, `style`, `register`, `rhythm` |
| `generate_arrangement` | 一句话生成多轨编曲 | `style`, `bars`, `mood?`, `seed?`, `useAssets?` |
| `search_assets` | 搜索素材库 | `types?`, `tags?`, `category?`, `bpmRange?`, `key?`, `packId?`, `limit?` |
| `add_asset_to_track` | 把素材放入工程 | `assetId`, `trackId?`, `startBeat`, `bars?`, `gain?` |
| `load_preset` | 套用音源/效果预设 | `trackId`, `presetId` |
| `apply_fx_chain` | 套用效果链 | `target("track"\|"master")`, `trackId?`, `chainId` |
| `add_section` | 添加段落 | `name`, `startBeat`, `lengthBeats` |
| `suggest_mix` | 混音建议（可应用） | `apply` |
| `render_preview` | 试听片段 | `fromBeat`, `toBeat` |

统一返回结构：

```ts
type ToolResult =
  | { ok: true; summary: string; diffCount: number; warnings?: string[] }
  | { ok: false; error: string; hint?: string };
```

`search_assets` 返回示例（供模型选择）：

```json
{
  "ok": true,
  "summary": "找到 6 个候选素材",
  "candidates": [
    { "assetId": "starter-core:drumkit_lofi_01", "type": "drum-kit", "name": "Lo-fi Kit 01", "tags": ["lofi"] },
    { "assetId": "starter-core:preset_warm_keys", "type": "preset", "name": "Warm Keys", "device": "synth.subtractive" },
    { "assetId": "starter-core:loop_dusty_drums_4bar", "type": "loop", "name": "Dusty Drums 4 Bars", "bpm": 90, "bars": 4 }
  ]
}
```

### 8.3 执行流程

1. Runner 把系统提示词、历史消息、工具定义发给 Provider。
2. 收到工具调用 → 在 Project 副本上执行 → Zod 校验 → 理论校验 → 素材 ID 校验（必须来自 catalog/search 结果）→ 记录 diff。
3. 连续工具调用完成后，将「diff 列表 + 模型说明」展示在聊天面板；用户点「应用」才提交到 store（可撤销），点「放弃」丢弃副本。
4. 失败自动重试最多 2 次；仍失败则回退规则引擎（曲风模板 + 内置素材）并告知用户。
5. 用户未安装所需 Pack 时，先提示并请求确认安装（或使用已安装的替代素材）。

### 8.4 少样本示例（素材感知）

```text
用户：用素材库里的 lo-fi 鼓组和电钢，做一段 90 BPM、16 小节的伴奏，开头 4 小节只要鼓和氛围。

（模型工具调用序列）
update_project({ bpm: 90, key: "C", scale: "minor", lengthBeats: 64 })
search_assets({ types: ["drum-kit"], tags: ["lofi"], limit: 5 })
search_assets({ types: ["preset", "instrument"], tags: ["lofi", "keys"], limit: 5 })
add_track({ name: "Drums", kind: "drum", device: "drum.sampler", preset: "starter-core:drumkit_lofi_01" })
add_track({ name: "Keys", kind: "instrument", device: "synth.subtractive", preset: "starter-core:preset_warm_keys" })
generate_arrangement({ style: "lofi", bars: 16, mood: "warm", seed: 42, useAssets: true })
add_section({ name: "intro", startBeat: 0, lengthBeats: 16 })
render_preview({ fromBeat: 0, toBeat: 16 })

回复：已用素材库的 Lo-fi Kit 01 和 Warm Keys 电钢做好 16 小节 90 BPM 伴奏，开头 4 小节只有鼓和铺底氛围，之后进入完整段落。可以继续加贝斯线，或把鼓的 swing 调大一些。
```

---

## 9. 任务卡模板与常用提示词

### 9.1 任务卡模板

```markdown
【任务卡 #N】<一句话标题>
所属阶段：Phase X
背景：<为什么做、当前状态>
目标（只做一件事）：<可验证的结果>
涉及文件 / 模块：<列出路径或"由你判断">
约束：<必须遵守的边界；素材任务需注明许可证与质量要求>
验收标准：
- [ ] <可观察、可运行验证的条件 1>
- [ ] <条件 2>
不要做：<明确排除项>
完成后请：运行测试、构建（素材任务加 pack:lint）并贴结果；列出改动文件；说明风险与下一步建议。
```

### 9.2 常用提示词片段

- **只做计划**：`先不要写代码。阅读 <文件>，针对 <需求> 给出不超过 10 行的实施计划、涉及文件和风险点，等我确认。`
- **小步实现**：`按计划第 <N> 步实现，只改相关文件；完成后运行 npm test、npm run build（素材相关加 npm run pack:lint）并贴出结果。`
- **代码评审**：`请 review 当前 git diff：重点看分层是否被破坏、是否有未校验的 Project/Pack 写入、是否有素材许可证缺失、是否有性能或内存问题、测试是否覆盖关键路径。按严重程度列出问题，先不要改代码。`
- **修 Bug**：`现象：<...>；复现步骤：<...>；期望：<...>；报错/日志：<...>。请先定位根因并说明，再给最小修复和回归测试。`
- **写测试**：`为 <模块> 补充单元测试：覆盖 <正常路径 / 边界 / 非法输入>，使用 Vitest，不修改生产代码。`
- **新增素材包**：`按第 4 章 Pack 规范新增主题包 <名称>：先列素材清单与来源/许可证方案，确认后再生成；完成后运行 pack:lint 并输出资产统计与 Credits。`
- **阶段复盘**：`对照 docs/AI音乐制作工作室-开发提示词.md 中 Phase <X> 的验收标准逐条检查当前代码，列出未完成项和下一步任务卡建议，更新文档中的进度勾选。`

---

## 10. 测试与验收清单

### 10.1 自动化测试

- **核心逻辑**：音阶/和弦构造、拍与时间换算、schema 校验（合法/非法）、project 增删改与 undo/redo、随机种子可复现。
- **素材体系**：manifest 校验、catalog 解析、assetId/presetId 命名空间解析、搜索筛选、哈希去重、许可证 lint（合规通过 / 缺失拦截）。
- **设备与预设**：参数 Schema 范围、预设加载与宏展开、效果链实例化、离线导出长度与峰值。
- **AI**：mock Provider 驱动完整工具流程；断言素材 ID 均来自 catalog、音符在调内、diff 与应用/放弃行为正确。
- **构建检查**：`npm test`、`npm run build`、`npm run pack:lint` 全部通过。

### 10.2 手动音频验收（每次发版前）

- [ ] 点击播放出声，停止立即静音，循环点准确，无爆音/卡顿。
- [ ] 修改 BPM、静音/独奏、效果旁通、自动化在播放中实时生效。
- [ ] 音频 clip 波形正确、裁剪/淡入淡出/移调与试听一致。
- [ ] loop 在工程 BPM 下同步正确；时间拉伸听感可接受。
- [ ] 导出 WAV 非静音、时长正确、无削波；分轨之和与整曲听感一致。
- [ ] 刷新页面后工程恢复；undo/redo 覆盖所有 AI 与手动操作。
- [ ] Pack 安装/卸载/离线使用正常；缺失 Pack 的工程能正确提示。
- [ ] Chrome / Safari / Firefox / Edge 核心流程无阻断问题。

### 10.3 素材与合规验收

- [ ] 每个内置/目录 Pack 的 `pack:lint` 通过；许可证均为白名单类型。
- [ ] 每个素材有来源、作者、许可证、哈希；`CREDITS.md` 与应用内许可页一致。
- [ ] 无削波、无重复素材、无长段静音；响度/峰值符合类型目标。
- [ ] 无商业歌曲切片、无订阅制素材库原始文件、无许可证不明素材。
- [ ] 用户导入 Pack 标记正确，仅本机存储。

### 10.4 性能与安全

- [ ] 16 轨 × 32 小节播放无明显掉帧或音频中断；素材切换无长时间卡顿。
- [ ] 存储占用与缓存可清理；配额不足时有提示。
- [ ] API Key 不出现在源码、日志、提交记录中；分享链接不携带 Key。
- [ ] 用户输入、模型输出、导入的 Pack 均经过校验，异常输入不导致页面崩溃。

---

## 11. 风险、禁止事项与决策记录

### 11.1 主要风险与对策

| 风险 | 对策 |
| --- | --- |
| 范围膨胀（想一次做完 FL Studio + 海量素材） | 严格按 Phase 与优先级矩阵推进；每张任务卡只做一件事；素材按 Pack 分批交付，每批过质量门槛。 |
| 素材版权/授权风险 | 授权先于素材；以自产素材工厂为主；外部素材只用 CC0/CC-BY 等白名单；pack:lint 强制拦截；保留来源与许可证原文。 |
| 素材"多而烂"、体积失控 | 质量门槛 + 响度/去重/试听抽检；懒加载与缓存；one-shot 用 WAV、loop 用 MP3；按需下载，不预载全库。 |
| 浏览器存储配额与内存 | Cache Storage/IndexedDB 管理 + 配额提示 + LRU 解码缓存 + 卸载清理；大 Pack 分片按需拉取。 |
| 音频调度不稳、爆音 | 统一用 Tone.js Transport 调度；参数平滑；实时与离线导出共用构建逻辑；循环点对齐音频时间。 |
| 时间拉伸质量差 | Phase 3 用 GrainPlayer 基础拉伸并明示限制；Phase 5 接入 WASM 拉伸库前确认许可证。 |
| LLM 输出跑调 / 编造素材 ID | Zod 校验 + 理论约束 + 素材 ID 白名单校验 + 工具重试 + 规则模板兜底。 |
| API 成本失控 | mock Provider 跑测试；工具调用次数上限；便宜模型做意图解析；显示 token/费用。 |
| API Key 泄露 | 开发期仅本地保存；上线用后端代理；.env 不入库。 |
| 初学者被大任务淹没 | 一次只推进一张任务卡；先跑通再优化；每完成一项 git commit。 |

### 11.2 禁止事项

- 禁止爬取、切片、内置商业歌曲或流媒体音频。
- 禁止把 Splice、Loopmasters 等订阅制素材库的原始文件打包进内置 Pack 或公开目录。
- 禁止引入许可证缺失或禁止再分发的素材/采样库/音频模型输出。
- 禁止未经确认就新增重型依赖、音频编码器或 WASM 库。
- 禁止跳过 schema 校验、理论校验、diff 预览直接修改工程。
- 禁止用"素材数量"替代质量验收。

### 11.3 决策记录（轻量 ADR，随项目补充）

| 日期 | 决策 | 理由 | 备选方案 |
| --- | --- | --- | --- |
| 初始 | 采用 Web + Tone.js 而非 JUCE/C++ | 学习成本低、迭代快、易接 AI | JUCE 桌面端、Python 音频库 |
| 初始 | AI 只改符号化 Project JSON | 可撤销、可编辑、可测试、成本低 | 直接生成音频波形 |
| 初始 | 先做迷你 DAW 再做 AI | 音频内核是地基 | 先做聊天生成 Demo |
| v2.0 | 素材统一 Pack 格式，内置与下载同路径 | 避免特例、便于扩展与授权管理 | 内置素材写死资源目录 |
| v2.0 | 素材以自产工厂为主、外部 CC0/CC-BY 精选为辅 | 零版权风险、可规模化、质量可控 | 直接采集第三方素材包 |
| v2.0 | 功能按 P0/P1/P2 分批，先打通完整管线 | 避免"功能多但都不可用" | 一次性铺开全部功能 |

---

## 12. 附录：参考项目、素材来源与学习路径

### 12.1 参考开源项目与库（使用前确认许可证）

- 音频与合成：Tone.js、Web Audio API（MDN）、Surge XT、Vital、Web Audio Modules（WAM）
- DAW 参考实现：OpenDAW、LMMS、Zrythm、Ardour（读架构即可）
- 素材与乐器：VSCO 2 Community Edition（CC0，核对随包 LICENSE）、Kenney.nl（CC0）、Freesound（仅选 CC0）、OpenGameArt（仅选 CC0 条目）
- 音乐 AI（远期评估）：Magenta.js、MusicGen（注意权重许可）、Stable Audio Open、ACE-Step、Demucs（分轨）
- 前端与 AI 工程：Zustand、Zod、Vercel AI SDK、Vitest、Vite、fflate、Tauri

### 12.2 许可证速查

- 可放心内置：`CC0-1.0`、自有版权（`Owned`）、`CC-BY-4.0`（必须署名）。
- 需谨慎：`CC-BY-SA-4.0`、自定义 `Royalty-Free-EULA`（确认可再分发）。
- 禁止内置：`CC-BY-NC-*`、`CC-BY-ND-*`、订阅制素材原始文件、许可证不明、商业歌曲/流媒体音频。
- 任何第三方素材都要记录：来源 URL、作者、许可证、下载日期、是否修改（裁剪/转码）。

### 12.3 初学者学习顺序

1. TypeScript 基础（类型、接口、泛型入门）→ 2. React 基础（组件、状态、Hooks）→ 3. Web Audio / Tone.js 入门（Transport、Synth、Effect、Offline 渲染）→ 4. 按本手册 Phase 0 → 7 逐步推进，每阶段独立验收；素材相关工作从 Phase 3 开始接触，先跑通一条生成器再扩展。

---

*本文档是活文档：每完成一个阶段，回到第 6 章勾选验收项，并在第 11.3 节补充决策记录；新增素材包时同步更新 4.4 节数量统计与许可信息。*


---

<sub>Watermark: Hublot_Cheung — 本项目非商业用途，仅供互相学习交流，侵权必究，欢迎更多软件开发者一起加入开发。</sub>
