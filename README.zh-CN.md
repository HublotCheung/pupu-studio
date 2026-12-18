# Pupu Studio

[English](README.md) | **简体中文**

> **在线体验：** https://hublotcheung.github.io/pupu-studio/
>
> **水印：** `Hublot_Cheung`
>
> **声明：** 本项目非商业用途，仅供互相学习交流，侵权必究，欢迎更多软件开发者一起加入开发。
>
> This project is for non-commercial use only, for mutual learning and exchange. Infringement will be pursued. More software developers are welcome to join the development.

Pupu Studio 是一个运行在浏览器中的三语言（简体中文 / 繁體中文 / English）AI 音乐制作工作室。它把完整 DAW 工作流、可扩展的素材包生态与 AI 制作人结合在一起：AI 通过工具调用直接修改真实工程数据，所有修改先展示差异，确认后应用并支持撤销。

## 功能

### DAW 与编辑
- 多轨工程、段落（前奏/主歌/副歌/桥段/尾奏）、BPM、调性、音阶与长度
- 编排时间线：选中、拖拽移动、右侧拖拽裁剪、在播放头处拆分、复制、删除、循环播放、播放头动画
- 钢琴卷帘 / 步进编辑：点击添加音符、点击音符删除、鼓轨按鼓垫排列、音阶高亮、八度切换
- 自动化编辑器：按音轨编辑音量 / 声像 / 总线发送量曲线，点击添加控制点、拖拽调整、删除控制点；实时播放与离线导出均生效
- 1/4 拍吸附、50 步撤销/重做快照、localStorage 自动保存
- 麦克风录音、本地音频导入、MIDI 文件导入；录音与导入音频保存在 IndexedDB
- 快捷键：`空格` 播放/停止、`Ctrl/⌘+Z` 撤销、`Shift+Ctrl/⌘+Z` 或 `Ctrl+Y` 重做、`Ctrl/⌘+K` 命令面板

### 音源、效果器与混音台
- 4 个音源：`drum.sampler`、`synth.subtractive`、`synth.fm`、`sampler.multi`（支持键区映射与力度分层）
- 21 个效果器：三段均衡、滤波、压缩、限幅、卷积混响、延迟、合唱、饱和度、比特压缩、相位器、颤音、立体声扩展、增益/声像、卷积器、噪声门、镶边、自动滤波、侧链闪避、频谱分析、响度表、调音器
- 混音台：每轨插入链、音量、声像、静音/独奏、主输出音量与限幅、主输出电平表、发送/返回总线（总线带插入链）、每轨总线发送量
- 预设：43 个内置预设 + 240 个素材包预设（共 283 个），支持搜索、分类筛选与一键套用
- 导出：WAV、MP3（通过 `@breezystack/lamejs`，LGPL-3.0）、分轨 WAV ZIP、MIDI、工程 JSON 导入/导出
- 高保真时间拉伸：内置 WSOLA（波形相似重叠相加）时间拉伸，循环素材可跟随工程 BPM，音频片段可移调，播放与导出一致
- Web MIDI 键盘输入：演奏选中音轨的音色预览

### 素材包与素材工厂
- 统一的 `pack.json` / `catalog.json` 规范（Zod 校验）、校验和、响度/峰值元数据与水印强制检查
- **8 个素材包、1250 个资产**：
  - `starter-core`（内置，165 个资产）：60 个 one-shots、12 个 SFX、20 个 loops、6 个 IR、4 个鼓组、1 个多采样乐器、16 个 MIDI、30 个预设、12 条效果链、4 个模板
  - 7 个可下载主题包（每个 155 个资产）：`lofi-essentials`、`house-essentials`、`trap-essentials`、`synthwave-essentials`、`cinematic-essentials`、`world-essentials`、`sfx-transitions`
  - 合计：240 个预设、96 条效果链、548 个 MIDI、60 个模板、20 个 IR、15 个带键区/力度层的多采样乐器
- 素材库界面：Pack 列表、安装/卸载与 Cache Storage 缓存、搜索/类型筛选、试听、一键使用
- 用户本地 Pack 导入：导入包含 `pack.json` 的 `.zip` 文件，保存在 IndexedDB 并标记为本地素材包（示例文件：`public/examples/example-local-pack.zip`）
- 素材工厂（`scripts/asset-factory/`）：纯 TypeScript DSP 生成自有版权 WAV 素材，全部以 CC0-1.0 发布
- `npm run pack:lint` 强制检查：许可证白名单（仅 `CC0-1.0` / `Owned` / `CC-BY-4.0`）、作者/来源字段、文件存在性、SHA-256 校验、重复音频、削波、loop 元数据，以及每个资产文件必须包含 `Hublot_Cheung` 水印
- 应用内「许可与致谢」页：按 Pack 展示许可证、作者、来源与逐项资产清单

### AI 制作人
- 默认「演示模式（Mock）」：无需 API Key 即可体验完整流程
- 支持 OpenAI 兼容接口：DeepSeek / OpenAI / 通义千问 / Kimi / 本地 Ollama（在设置面板配置 Base URL、API Key、模型）
- 15 个工具：`update_project`、`add_track`、`update_track`、`generate_drum_pattern`、`generate_chord_progression`、`generate_bassline`、`generate_melody`、`generate_arrangement`、`search_assets`、`add_asset_to_track`、`load_preset`、`apply_fx_chain`、`add_section`、`suggest_mix`、`render_preview`
- 事务式修改：在工程副本上执行工具 → Zod/乐理校验 → 生成 diff 预览 → 用户「应用 / 放弃」→ 应用后可撤销
- 素材感知：`generate_arrangement(useAssets=true)` 自动从已安装素材包挑选鼓组、预设与效果链；`search_assets` 只返回真实存在的 `packId:itemId`
- 音乐理论兜底：生成旋律自动纠正到当前调式音阶
- API Key 仅保存在本机浏览器 localStorage，不写入源码仓库

### 多语言与体验
- 简体中文、繁體中文、English；自动检测浏览器语言，可随时切换并持久化，测试保证三语言字典 key 完全一致
- 首次访问新手引导、6 个内置曲风模板 + 示例/空白工程 + 素材包模板、命令面板、快捷键帮助
- 错误边界、自动保存提示、Toast 通知、响应式布局

## 在线体验与部署

- GitHub Pages：**https://hublotcheung.github.io/pupu-studio/**
- `vite.config.ts` 设置 `base: '/pupu-studio/'`；catalog、manifest 与素材加载均通过 base 路径辅助函数解析，支持子路径部署
- `public/404.html` 将未知子路径重定向回 `/pupu-studio/`，保证刷新不丢页面
- 通过 `npm run deploy:pages` 将构建产物发布到 `gh-pages` 分支（先执行 `npm run build`）；`npm test` 与 `npm run build` 会自动先运行素材包校验与发布，便于接入任意 CI

## 技术栈

Vite 5 · React 18 · TypeScript 5 · Tone.js 14 · Zustand 4 · Zod 3 · Vitest 2 · fflate · @breezystack/lamejs（LGPL-3.0）· 原生 CSS

## 快速开始

环境要求：Node.js 24（或支持直接运行 TypeScript 的 Node 22.18+）、npm。

```bash
npm install
npm run dev          # predev 自动发布素材包，然后启动 Vite：http://localhost:5173/pupu-studio/
npm run build        # prebuild 自动发布素材包，然后类型检查 + 生产构建
npm test             # pretest 自动执行素材包校验，然后运行 41 个测试
```

素材与维护脚本：

```bash
npm run assets:build    # 用素材工厂重新生成 packs-src（8 个 Pack、1250 个资产）
npm run pack:build      # 校验、发布到 public/packs 并生成 catalog.json
npm run pack:lint       # 仅执行许可证/水印/校验和/质量检查
npm run examples:build  # 生成 public/examples/example-local-pack.zip 用于测试本地 Pack 导入
npm run watermark:apply # 为源码/配置/文档补充 Hublot_Cheung 水印
```

> `public/packs` 是构建产物（不纳入 git）；`predev` 与 `prebuild` 会从 `packs-src` 自动生成。

## AI 模型配置

1. 点击右上角「设置」。
2. 选择「演示模式（无需 API Key）」即可离线体验。
3. 选择「OpenAI 兼容接口」，填写 Base URL、API Key 与模型名称，例如：
   - DeepSeek：`https://api.deepseek.com/v1` / `deepseek-chat`
   - OpenAI：`https://api.openai.com/v1` / `gpt-4o-mini`
   - 通义千问：`https://dashscope.aliyuncs.com/compatible-mode/v1` / `qwen-plus`
   - Ollama：`http://localhost:11434/v1` / `llama3.1`
4. 配置只保存在当前浏览器；生产环境建议增加后端代理保护 Key（Phase 7 可选项，当前未包含）。

## 素材包、授权与水印

- 所有内置素材均由 `scripts/asset-factory` 生成，作者 `Pupu Studio`，许可证 `CC0-1.0`，无第三方采样。
- 合规策略：内置/目录 Pack 仅允许 `CC0-1.0`、`Owned`、`CC-BY-4.0`（需署名）；`CC-BY-NC-*`、`CC-BY-ND-*`、订阅制素材库原始文件与商业歌曲切片均不允许进入构建。
- 每个源码文件、配置文件、文档、生成的 WAV（LIST/INFO 元数据块）与 JSON 资产均包含 `Hublot_Cheung` 水印；任意素材包资产或清单缺少水印都会导致 `pack:lint` 失败。
- 非商业学习授权、水印政策与第三方依赖许可证见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。

## 目录结构

```
pupu-studio/
├─ docs/                      # 开发提示词手册
├─ packs-src/                 # 素材包源文件（8 个 Pack、1250 个资产）
├─ public/                    # 404 回退页、本地 Pack 示例（packs 在构建时生成）
├─ scripts/                   # 素材工厂、pack-build、pack-lint、示例包、水印脚本
├─ src/
│  ├─ core/                   # Schema、乐理、工程操作、生成器、预设、设备元数据、模板
│  ├─ audio/                  # 引擎、设备、加载器、时间拉伸、WAV/MP3/MIDI 导入导出、用户音频
│  ├─ packs/                  # manifest、registry、search、用户 Pack zip 存储
│  ├─ agent/                  # 工具、系统提示词、Provider（mock / openai-compatible）、Runner
│  ├─ store/                  # Zustand stores（project / app / packs / agent）
│  ├─ i18n/                   # zh-CN / zh-TW / en 字典与 hook
│  └─ components/             # Header、Transport、TrackPanel、Arrangement、PianoRoll、Mixer、Automation、PackBrowser、AIPanel、Modals、CommandPalette
├─ README.md / README.zh-CN.md
```

## 与开发路线图的对应状态（对照 docs/AI音乐制作工作室-开发提示词.md）

| 阶段 | 状态 | 说明 |
| --- | --- | --- |
| Phase 0 工程骨架与发声 | ✅ 完成 | Vite/React/TS/Tone.js、播放/停止/BPM/节拍器 |
| Phase 1 DAW 编辑内核 | ✅ 完成 | Schema、时间线、钢琴卷帘/步进、撤销重做、保存恢复、WAV 导出 |
| Phase 2 设备/效果器/预设 | ✅ 完成 | 4 音源、21 效果器、插入链、内置预设 + 预设浏览器 |
| Phase 3 素材包与素材工厂 | ✅ 完成 | Pack 规范/构建/lint、Starter Core、可下载 Pack、素材库 UI、许可页 |
| Phase 4 AI 制作人 | ✅ 完成 | Mock + OpenAI 兼容、15 工具、diff 应用/放弃/撤销、素材感知、多语言回复 |
| Phase 5 进阶制作 | ✅ 完成 | 自动化 UI 与回放/导出、总线发送、侧链与缺失效果器、录音、音频/MIDI 导入、Web MIDI、MIDI 导出、WSOLA 时间拉伸、分轨 ZIP、MP3 |
| Phase 6 内容规模化 | ✅ 完成 | 8 Pack / 1250 资产、15 个多采样乐器（键区+力度层）、283 预设、96 效果链、60 模板、20 IR、548 MIDI、本地 Pack 导入、新手引导、素材包模板、命令面板、三语言 |
| Phase 7 质量与发布 | 🟡 基本完成 | 41 个测试、pack 校验已接入 npm 脚本、生产构建、浏览器实测、GitHub Pages 部署、错误边界；可选的 API Key 后端代理与 Tauri 桌面端未包含 |

## 测试

```bash
npm test
```

7 个测试文件 / 41 个测试用例，覆盖：乐理与音阶纠正、工程增删改/撤销/差异、总线/发送/自动化、曲风生成器可复现性、预设合法性、8 个素材包清单与 lint/水印检查、注册表/搜索、用户 Pack zip 解析、Mock Agent 端到端（含素材感知编曲）、三语言字典一致性、MIDI 导出/导入、WSOLA 时间拉伸、MP3 编码与 WAV 编码。

## 许可

非商业学习授权 —— 详见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。

本项目非商业用途，仅供互相学习交流，侵权必究，欢迎更多软件开发者一起加入开发。
This project is for non-commercial use only, for mutual learning and exchange. Infringement will be pursued. More software developers are welcome to join the development.

水印：**Hublot_Cheung**
