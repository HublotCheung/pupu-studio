# Pupu Studio

[English](README.md) | **简体中文**

**[打开 Pupu Studio →](https://hublotcheung.github.io/pupu-studio/)** · [试听示范曲](docs/audio/saltwater-postcard.mp3) · [English guide](README.md)

写下想听到的音乐，试听几个版本，再把喜欢的一版送进时间线，逐个音符修改。本机编曲器无需账户或密钥，也可选择浏览器内 Qwen 或自己配置的模型。工程、候选和会话保存在当前浏览器。界面支持简体中文、繁體中文和 English。

## 新版制作人和 Pulse Pair 品牌

**[旋律试唱](https://hublotcheung.github.io/pupu-studio/#sing)** 可把 MIDI 主旋律和歌词在本机合成为导唱。选择旋律轨，逐字对词，试听后下载 WAV、带歌词的 MIDI 或把人声加到时间线。也可以给制作人附上录音，说「试唱这段录音，歌词：晚风海岸」。无需模型密钥或 GPU。听听同词不同曲的[《潮汐》A](public/examples/tide-vocal-a.wav) 与 [B](public/examples/tide-vocal-b.wav)；[使用说明与实测](docs/旋律试唱使用与验收.md)。

**要复刻一段录音，直接进入[工作室的 AI 制作人](https://hublotcheung.github.io/pupu-studio/#studio)**：上传文件或粘贴音频直链，发送「复刻原录音的旋律」。也可搜索公开录音后选中一条。回复里可对听原声和拟谱，查看每个音的时间，下载 MIDI；继续说「给刚才的旋律配伴奏」会保留原旋律。转写不需要 API 密钥。

[原录音](public/examples/pitch-source.wav) · [实际导出的 MIDI](public/examples/pitch-score.mid) · [合成试听](public/examples/pitch-render.mp3) · [逐音验收与误差](docs/旋律转写验收.md)

在创作台点「试用分段简报」，可生成 **12 小节、96 BPM、D 小调**的作品：四小节钢琴前奏，四小节加贝斯的主歌，四小节全乐队副歌。打开后说「把副歌的鼓再轻一点」，刷新后说「再轻一点」，制作人仍会沿用原段落和声部。「A 修改前 / B 修改后」直接试听那一段；一轮修改可以撤销或另存版本。中断的工具批次恢复为待审草稿，不自动重放。

[试听本机 Qwen 创作的《双脉冲》](public/examples/counterpulse.mp3) · [下载可编辑工程](public/examples/counterpulse.pupu.json) · [设计与开源研究提示词](docs/制作人智能体与新品牌-开发提示词.md) · [品牌素材包](public/brand/pupu-brand-kit.zip)

[![新版创作台：音乐简报、模型选择、当前工程播放器和候选版本](docs/screenshots/pulse-create-zh.webp)](docs/screenshots/pulse-create-zh.webp)

## 让制作人先听懂一首曲子

打开 **[参考曲](https://hublotcheung.github.io/pupu-studio/#reference)**，点「试用示范录音（16 秒）」。示范曲的真值是 120 BPM、C 大调、C–F–G–C 和弦进行。「频谱与节奏」从采样测量这些信息；「Basic Pitch 复调转写」在浏览器本地运行神经网络识别同时发声的多个音符。你可以校正速度、调性或单个和弦，再点击某个段落试听。

[原录音 WAV](public/examples/reference-cadence.wav) · [对照四轨 MIDI](public/examples/reference-cadence.mid) · [实际重建试听 MP3](public/examples/reference-reconstructed.mp3) · [同和声原创试听 MP3](public/examples/reference-variation.mp3)。

[![参考曲分析实拍：16 秒录音的能量变化、120.2 BPM、C 大调及逐小节和弦](docs/screenshots/reference-map-zh.webp)](docs/screenshots/reference-map-zh.webp)

- **分析、复刻与原创分开。** 对智能体说「分析参考曲」，只读不改。说「复刻这首参考曲」，把实际识别的音符写入工程。说「沿用参考和声另写新旋律」，保留和声及段落、重写动机。说「按当前和弦配一条新贝斯」，只新增一个声部。
- **听原声和听拟谱可切换。** 重建结果默认只播放合成音轨；也可明确附上静音对照轨，用播放栏 A/B 切换。有独立分轨时可整组导入，各轨原始录音与转写分别保留。MIDI 重建可导出多轨名称、音色编号、鼓道与演奏时值；项目包可带走分析数据，未主动加入轨道的原始录音不会被自动装进包里。
- **原创可配置。** 在创作台设置织体密度和能量走向；从已分析的作品学习音级转移、和声转移与重拍位置，生成新的旋律，也可导出或导入个人风格模型。这是针对音乐事件的本机统计学习，不是歌手声线或录音音色训练。
- **可拖动的全曲播放条。** 创作台和工作室都可拖动；移动时预览时间，松手后音频从目标处播放。方向键移动四分之一拍，Shift 加方向键移动一小节，Home / End 跳到两端。
- **演唱交付。** 下载多轨 MIDI、歌词和制作说明给歌手或其他工作站。收到录音后可加为独立音轨。
- **对听与交付。** 制作工具提供双盘试听、cue 点、速度同步和混音录制，可做音程听辨练习，也可按目标发行日下载日历。试听页 ZIP 包含真实 MP3、封面和时间歌词，解压即可播放。

音频单次分析可选最多 20 分钟，附件和本地原件上限仍为 4 GiB。混音分析以恒速 4/4 网格估计节拍，音区、段落和和弦都可能出错；拟谱不是人声、音色和母带的无损复原。[竞品研究、开发提示词、能力差距与验收证据](docs/参考曲识别与原创制作人-开发提示词.md)。

## 从一句简报到一份混音

[![创作台实拍：当前工程《盐风明信片》仍然保留，右侧出现了同一份简报生成的两个 118 BPM 候选](docs/screenshots/create-desk-zh.webp)](docs/screenshots/create-desk-zh.webp)

1. **创作台：** 输入「午夜渡轮。D 大调，118 BPM，八小节 House，稳一点的底鼓配切分贝斯」，选择 1–3 个版本，点「生成候选」。可附上 MIDI 或单音哼唱作为主旋律；也可提取「我的音色配方」，让新曲沿用旧工程的音色、效果链、速度和调性。
2. **作品版本：** 分别试听 A、B 的开头，收藏喜欢的一版，再点「打开为新工程」。生成和试听都不会改写当前作品；每一版都标明来源，本机编曲器接手也会注明。
3. **多轨工作室：** 右键 MIDI 片段，或点「片段工坊」，设置相对片段开头的起拍和止拍。在聊天框输入「让当前选区更有人性化」，即可查看工具记录、试听结果，一次撤销本轮，也可单独导出选区 MIDI 或 WAV。音频片段支持选区试听与 WAV 导出。
4. **制作工具：** 从结尾续写、给指定小节写歌词、按拍放置图片或静音视频，最后交付整曲或指定小节。支持 WAV（44.1/48 kHz、16/24 位 PCM）、MP3、MIDI、分轨 ZIP 和带工程混音的歌词视频。换设备继续编辑时，导出项目包，把引用的音频和画面原件一起带走。

[![工作室实拍：键盘片段的第 1–3 拍已选中，右侧会话显示人性化处理的结果和撤销入口](docs/screenshots/clip-lab-zh.webp)](docs/screenshots/clip-lab-zh.webp)

**先听示范曲。** 首次打开点「播放工程」，即可试听《盐风明信片》：114 BPM、80 小节、约 2 分 48 秒，含 12 个乐器声部和 20 个原创海岸拟音包。已有工程优先恢复。[钢琴卷帘](docs/screenshots/02-piano.png) · [混音台](docs/screenshots/03-mix.png) · [手机创作台实拍](docs/screenshots/create-mobile.webp)。

**和另一位创作者一起改。** 在「制作工具 → 双人协作」交换邀请与应答，访客会得到本地副本。发生并发冲突时暂停同步，可先归档自己的修改；音频和画面原件另用项目包传递。此功能需要网络允许 WebRTC 直连。

**哪些需要外部服务？** 现有 ElevenLabs 接口可请求歌曲、音效或从混合录音分离声部，需账户开通相应能力。已有工程轨道可直接在本地分别导出。详见[服务与资源清单](docs/服务与资源清单.md)与[独立工作室开发提示词](docs/独立工作室开发提示词.md)。

## 本次优化要点

- **Apple 风格设计系统**：SF 风格系统字体与清晰排版层级、8pt 间距体系、充足留白、克制的强调色与中性色、细腻毛玻璃与侧栏材质、统一圆角/阴影/控件规范、流畅微动效；支持键盘焦点环、减少动态效果偏好与响应式布局。
- **设置草稿**：外观、布局、语言、设备、AI 配置、导入与重置都只在「保存并应用」后生效。取消、关闭或按 Escape 会丢弃草稿；测试模型只验证草稿，不会自动保存。
- **项目与会话**：在「项目管理」新建子目录、搜索、命名、移动、复制或导入导出工程。JSON 保存编曲结构，项目包 `.pupu.zip` 还包含引用的用户音频和画面原件；自装素材包需另行安装。导入始终创建副本。每个项目有独立的会话列表，可新建、切换、重命名和删除；刷新可恢复消息与待确认草稿。
- **页面布局**：经典工作站、专注编曲、混音优先、极简模式 4 套预设；支持音轨面板 / AI 面板 / 播放控制栏显示隐藏、AI 面板左右位置、面板宽度调节、紧凑/舒适密度，以及保存当前布局、恢复已保存布局、恢复默认布局。
- **实用设置**：语言与地区格式、音频输出设备 / 缓冲区 / 延迟策略、MIDI 输入设备与通道、自动保存间隔、新工程默认速度与量化网格、快捷键启用开关、AI 默认服务商、完整设置导出/导入。
- **修复导出工程**：导出下拉菜单不再被裁剪；工程 JSON 可正常下载，并可重新导入恢复完整工程。
- **大幅扩充乐器库**：仅安装内置包时即有 202 个条目；安装全部 8 个素材包后可达 **440 个条目**（400 个预设、22 个多采样乐器、18 个鼓组），支持试听、搜索、分类/来源/类型筛选、收藏与一键加载到当前或新音轨。
- **多厂商 AI 模型兼容**：覆盖 OpenAI、Anthropic Claude、Google Gemini、DeepSeek、通义千问、Kimi、智谱 GLM、豆包、MiniMax、xAI Grok、Mistral、Ollama 以及自定义 OpenAI 兼容接口，支持自定义 Base URL、模型名与可选代理地址；API Key 仅保存在本地浏览器。
- **Phase 5–7 补齐**：音频片段编辑（淡入淡出、归一化、反转、切片为 8 段）、滤波自动化、本地目录 Pack 导入、用户自存预设、素材包封面/预览、API Key 后端代理、设置导入导出、反馈入口、Tauri 桌面端脚手架与 16 轨 × 32 小节压力测试。

## 功能

### DAW 与编辑
- 多轨工程、段落（前奏/主歌/副歌/桥段/尾奏）、BPM、调性、音阶与长度
- 编排时间线：选中、拖拽移动、右侧拖拽裁剪、播放头处拆分、复制、删除、循环播放、播放头动画
- 钢琴卷帘 / 步进编辑：点击添加音符、点击删除、鼓轨按鼓垫排列、音阶高亮、八度切换
- 自动化编辑器：按音轨编辑音量 / 声像 / 滤波截止 / 总线发送量，点击添加、拖拽调整、删除控制点；实时播放与离线导出均生效
- 音频片段编辑：淡入/淡出（拍）、归一化、反转、切片为 8 段，以及裁剪、拆分、复制
- 麦克风录音、本地音频导入、MIDI 文件导入；录音与导入音频保存在 IndexedDB
- 1/4 拍吸附、50 步撤销/重做、localStorage 自动保存
- 快捷键：`空格` 播放/停止、`Ctrl/⌘+Z` 撤销、`Shift+Ctrl/⌘+Z` 或 `Ctrl+Y` 重做、`Ctrl/⌘+K` 命令面板

### 音源、效果器与混音台
- 4 个音源：`drum.sampler`、`synth.subtractive`、`synth.fm`、`sampler.multi`（多键区 + 力度分层）
- 21 个效果器：三段均衡、滤波、压缩、限幅、卷积混响、延迟、合唱、饱和度、比特压缩、相位器、颤音、立体声扩展、增益/声像、卷积器、噪声门、镶边、自动滤波、侧链闪避、频谱分析、响度表、调音器
- 混音台：每轨插入链、音量、声像、静音/独奏、主输出音量与限幅、主输出电平表、发送/返回总线（带插入链）、每轨总线发送量
- 预设：171 个内置预设 + 247 个素材包预设（共 418 个），支持搜索、分类筛选、用户自存预设与一键套用
- 导出：WAV、MP3（通过 `@breezystack/lamejs`，LGPL-3.0）、分轨 WAV ZIP、MIDI、工程 JSON 导入/导出
- 时间拉伸：内置 WSOLA 时间拉伸，循环素材跟随工程 BPM、音频片段可移调，播放与导出一致
- Web MIDI 键盘输入：演奏选中音轨音色预览

### 乐器库
- 统一乐器库弹窗：类型标签（全部 / 音色预设 / 多采样乐器 / 鼓组 / 收藏）、搜索、分类筛选、来源筛选（内置 / 素材包）与目标音轨选择
- 任意预设、多采样乐器或鼓组均可直接试听
- 一键加载到选中音轨或新建音轨，贯通内置预设、素材包预设、多采样乐器、鼓组与用户预设
- 可从顶部「乐器库」或任意音轨的预设按钮进入

### 素材包与素材工厂
- 统一的 `pack.json` / `catalog.json` 规范（Zod 校验）、校验和、响度/峰值元数据、SVG 封面、试听预览与署名标识检查
- **28 个素材包、1325 个资产**：
  - `starter-core`（内置，165 个资产）：60 个 one-shots、12 个 SFX、20 个 loops、6 个 IR、4 个鼓组、1 个多采样乐器、16 个 MIDI、30 个预设、12 条效果链、4 个模板
  - 7 个可下载主题包（每个 160 个资产）：`lofi-essentials`、`house-essentials`、`trap-essentials`、`synthwave-essentials`、`cinematic-essentials`、`world-essentials`、`sfx-transitions`
  - 20 个海岸拟音包，每包两个原创合成版本。浪涌、沙滩脚步、海鸟、贝壳风铃和港口钟声等均在默认工程中实际使用。各包单独记录 `Owned` 许可与作者。
- 素材库界面：带封面的 Pack 列表、安装/卸载与 Cache Storage 缓存、搜索/类型筛选、试听、一键使用
- 本地 Pack 导入：支持包含 `pack.json` 的 `.zip` 或本地目录（校验后存入 IndexedDB 并标记为本地；示例：`public/examples/example-local-pack.zip`）
- 素材工厂（`scripts/asset-factory/`）：纯 TypeScript DSP 生成自有版权 WAV 素材，作者 Pupu Studio，以 CC0-1.0 发布
- `npm run pack:lint` 强制检查：许可证白名单（仅 `CC0-1.0` / `Owned` / `CC-BY-4.0`）、作者/来源字段、文件存在性、SHA-256 校验、重复音频、削波、loop 元数据、封面/预览，以及每个资产文件必须包含 `Hublot_Cheung` 署名标识
- 应用内「许可与致谢」页：按 Pack 展示许可证、作者、来源与逐项资产清单

### AI 制作人与多厂商模型
- 在输入区按具体模型手选思考深度：例如 ChatECNU `ecnu-max` 可关闭或选轻量、深入、最高；GPT-5.4 支持超高；Gemini 2.5 会标明 token 预算。OpenRouter 读取具名模型公布的可选档位。「模型默认」不发送覆盖参数；服务商、接口和模型分别记忆。未知模型保持默认。
- 长编曲不再受工作室原有的 **6 轮 / 15 次工具**限制。可查看执行进度、随时停止；相同操作反复没有新结果才暂停。停止或服务中断后，已完成的修改保留为可预览的草稿。模型服务商自身的限流、费用和上下文窗口仍适用。
- 每条消息最多 4 个附件，**单文件最多 4 GiB（4,294,967,296 字节）**。大文件按 8 MiB 分块保存在浏览器，可从「本地原件」重新引用、下载或删除，实际可用空间取决于浏览器配额。消息标明模型获得的是可直接接收的小文件、文字摘录、PDF 页面、图片缩略图、短音频或测量结果，还是仅文件信息。模型可按需读取本轮原件的其他文字区间、PDF 页面和音频测量；仅收到文件信息时，不能据此声称看过或听过原件。
- 「创作过程」列出计划执行的工具、实际结果与工程差异。明确要求创作但模型只回答文字时，系统会要求它实际执行；能明确匹配的简单指令可由工作室编曲工具接手，过程里会注明。中断保留草稿；仅提建议不改工程。
- 直连官方 Gemini 并配置密钥时，支持的音频、图片和 PDF 可选择「上传原件至 Gemini」：确认后分块上传，模型用云端文件引用读取。Google 的单文件上限为 **2 GB**；更大文件使用摘录。其他服务商不接收整份大文件。
- 消息可复制、编辑重发、撤回或删除。从较早消息重发会替换后续对话；撤回仅影响本地会话，不会删除服务商记录或回滚已应用的工程修改。
- 排查连接：在「设置 → AI 模型」点击「测试模型与工具调用」。它发送两轮小请求，不会改工程。可从会话「技能」加载[海岸编曲示例技能](docs/skills/beach-arranger/SKILL.md)。
- [查看实测截图：本地 Qwen3 通过会话工具生成并应用四轨 House 编曲](docs/screenshots/ai-arrangement.png)。
- **首次使用**：新配置默认使用浏览器内 Qwen，实际选择动机音级与和声。首次发出创作请求时下载约 429 MB；选择「即时编曲」可不下载模型直接生成。已有自选模型配置继续优先。
- **真实设备内推理**：在输入框下选择「Qwen · 浏览器推理」。首次发送从 Hugging Face 下载约 429 MB 的 Qwen2.5-0.5B 权重，经校验后在空间允许时缓存；不会上传聊天。支持整段编曲、鼓、贝斯、旋律、和弦、速度与混音。更复杂的工具与多媒体任务继续使用云模型。
- **网页云模型**：设置中选 OpenRouter，通过网页授权，测试后「保存并应用」，也可手动填密钥。原有云模型配置继续可用。请求失败时可以用原提示词在网页重试，不改写原配置、不自动再次调用付费接口。
- 可扩展的云端和本机服务商适配层：
  - OpenAI 兼容协议：OpenAI、DeepSeek、通义千问 Qwen、Kimi（Moonshot）、智谱 GLM、豆包（火山方舟）、MiniMax、xAI Grok、Mistral、Ollama（本地）、自定义 OpenAI 兼容
  - 原生 Anthropic Messages API：Anthropic Claude
  - 原生 Google Gemini API：Google Gemini
- 设置界面：厂商卡片、可编辑 Base URL / 模型名 / API Key、可选 API 代理地址、配置导入导出（导出不含 API Key），API Key 仅保存在本地浏览器
- 除编曲、音源、素材及混音工具外，模型可用 `write_phrase` 在指定音轨按音高、起拍、时值与力度写入原创 MIDI 乐句。附上本地原件时还可使用 `read_reference`。
- 通过校验的整轮修改只提交一次；取消、中断或工程在创作期间被手动修改时，会保留草稿，不自动覆盖。
- 素材感知：`generate_arrangement(useAssets=true)` 自动从已安装素材包挑选鼓组、预设与效果链；`search_assets` 只返回真实存在的 `packId:itemId`
- 音乐理论兜底：生成旋律自动纠正到当前调式音阶
- 可选 API Key 代理：`server/proxy.mjs`（零依赖）同时提供静态站点与 `/api/proxy/*` 转发，真实 Key 仅保存在服务端环境变量

### 外观、布局与设置
- **界面材质**：在「设置 → 外观与主题」选择磨砂玻璃（默认）、拉丝金属、细纹纸或纯色。材质可与主题自由搭配，刷新后保持，也包含在设置备份中。
- **外观与主题**：7 套完整主题（浅色、深色、跟随系统、午夜靛蓝、暖阳陶土、森林鼠尾草、石墨灰）、6 种强调色 + 跟随主题、动态效果（跟随系统 / 完整 / 减少动态）；点击即时预览并保存。
- **页面布局**：4 套布局预设（经典工作站、专注编曲、混音优先、极简模式）、音轨面板 / AI 面板 / 播放控制栏独立显示隐藏、AI 面板左右位置、面板宽度滑块（音轨 200–340px、AI 280–460px）、界面密度（舒适 / 紧凑）、保存当前布局、恢复已保存布局、恢复默认布局。
- **通用**：语言、地区格式、自动保存间隔（即时 / 5 秒 / 15 秒 / 30 秒 / 60 秒）、新工程默认速度、默认量化网格（1/4 拍、1/2 拍、1 拍）。
- **音频与 MIDI**：音频输出设备（浏览器支持 `setSinkId` 时）、缓冲区大小（128–2048 samples）、延迟策略（交互优先 / 均衡 / 播放稳定优先）、共享 Web MIDI 管理器（启用开关、设备选择、通道过滤、刷新设备）。
- **快捷键与数据**：启用/关闭键盘快捷键、完整快捷键说明、设置 JSON 导出/导入（不含 API Key）、重置所有设置、版本与版权信息。
- 所有偏好保存在本地 `localStorage` 并即时生效。

### 多语言与体验
- 简体中文、繁體中文、English；自动检测、可随时切换并持久化，测试保证三语言字典 key 完全一致
- 新手引导、6 个内置曲风模板 + 示例/空白工程 + 60 个素材包模板、命令面板、快捷键帮助
- 错误边界、自动保存提示、Toast 通知、GitHub Issues 反馈入口、响应式布局
- 可访问性：可见焦点环、减少动态效果（系统媒体查询或手动偏好）、开关与导航使用语义化角色

## 在线体验与部署

- GitHub Pages：**https://hublotcheung.github.io/pupu-studio/**
- `vite.config.ts` 设置 `base: '/pupu-studio/'`；catalog、manifest 与素材加载均通过 base 路径辅助函数解析，支持子路径部署
- `public/404.html` 将未知子路径重定向回 `/pupu-studio/`，保证刷新不丢页面
- 通过 `npm run deploy:pages` 将构建产物发布到 `gh-pages` 分支（先执行 `npm run build`）；`npm test` 与 `npm run build` 会自动先执行素材包校验与发布

## 技术栈

Vite 5 · React 18 · TypeScript 5 · Tone.js 14 · Zustand 4 · Zod 3 · Vitest 2 · fflate · @breezystack/lamejs（LGPL-3.0）· 原生 CSS · 可选 Tauri 2 桌面壳

## 快速开始

环境要求：Node.js 24（或支持直接运行 TypeScript 的 Node 22.18+）、npm。

```bash
npm install
npm run dev          # predev 自动发布素材包，然后启动 Vite：http://localhost:5173/pupu-studio/
npm run build        # prebuild 自动发布素材包，然后类型检查 + 生产构建
npm test             # 先校验素材包，再运行测试
```

素材与维护脚本：

```bash
npm run assets:build    # 用素材工厂重新生成 packs-src（8 个 Pack、1285 个资产）
npm run pack:build      # 校验、发布到 public/packs 并生成 catalog.json
npm run pack:lint       # 仅执行许可证/署名/校验和/质量检查
npm run examples:build  # 生成 public/examples/example-local-pack.zip 用于测试本地 Pack 导入
npm run watermark:apply # 为源码/配置/文档补充 Hublot_Cheung 署名标识
npm run deploy:pages    # 将 dist/ 发布到 gh-pages 分支
npm run proxy           # 可选静态站点 + API Key 代理服务器（见下）
npm run tauri:dev       # 可选 Tauri 桌面开发（需要 Rust 与 Tauri CLI）
npm run tauri:build     # 可选 Tauri 桌面构建（需要 Rust 与 Tauri CLI）
```

> `public/packs` 是构建产物（不纳入 git）；`predev` 与 `prebuild` 会从 `packs-src` 自动生成。

## AI 模型配置与可选 API Key 代理

**ChatECNU 用户**：选 ChatECNU 预设，填写自己的密钥，勾选「使用工作室 HTTPS 转发」，测试模型后保存。默认 API 地址与 `ecnu-max` 模型来自 [Agile SOFL Studio 的实现](https://github.com/HublotCheung/agile-sofl-toolchain/blob/66d5414881da9c9dc5bd23c3c8b7bc400bca8075/packages/studio/src/main/services/llm/chatEcnu.ts)。其他受支持的服务商直连失败时，点击「用同一模型经网页转发重试」，确认后沿用该模型和密钥，不用安装程序。转发程序只访问允许的厂商接口，不记录密钥与会话；厂商账户权限、额度及工具支持仍然适用。自定义服务地址不会被自动转发。

只有明确希望从自己电脑转发时，才需展开「高级：本机连接器」，[下载脚本](public/connect/pupu-bridge.mjs)并运行 `node pupu-bridge.mjs`（Node.js 22+）。旧版连接器开关不再让网页自动请求本机端口。

独立脚本加载已发布的前端；已有源码时可运行 `npm run build && npm run studio` 使用本地构建。默认支持内置服务商及本机 Ollama。自建模型可在启动前用 `PUPU_MODEL_BASE` 指定准确的 API 基址；如需授权额外的前端来源，用 `PUPU_STUDIO_ORIGIN` 指定。填写自建代理地址时优先使用该代理，不向它发送浏览器中的个人密钥。连接器不能修复服务商停机、额度不足或模型权限问题。

1. 在 AI 制作人面板点击「配置模型」，或进入「设置 → AI 模型」，选择要使用的模型服务商。
2. Base URL 与默认模型会自动填入，仍可自由修改；填写 API Key（仅保存在本机浏览器），Ollama 可留空。
3. 可选代理：运行内置零依赖代理，让真实 API Key 仅保存在服务端：

```bash
UPSTREAM_BASE_URL=https://api.openai.com/v1 \
UPSTREAM_API_KEY=sk-... \
UPSTREAM_AUTH_STYLE=bearer \
PORT=8787 \
node server/proxy.mjs
```

然后在设置中把「API 代理地址」填为 `http://localhost:8787/api/proxy`（支持 `bearer`、`x-api-key`、`query-key` 三种鉴权方式）。代理同时会在 `http://localhost:8787/pupu-studio/` 提供 `dist/` 静态站点。

4. 设置 → 「导出设置 / 导入设置」可以以 JSON 备份或恢复厂商、代理、语言与播放偏好（不包含 API Key）。

## 可选 Tauri 桌面端

`src-tauri/` 提供最小 Tauri 2 配置，将构建后的 Web 应用包装为桌面窗口（标题 `Pupu Studio — Hublot_Cheung`）。构建需要安装 Rust 工具链与 Tauri CLI（`npm run tauri:build`）。当前环境未安装 `cargo`，因此脚手架已提供但未在本机构建验证；桌面 WebView 内可离线运行，并支持本地 Pack `.zip`/目录导入。

## 素材包许可

- 所有内置素材均由 `scripts/asset-factory` 生成，作者 Pupu Studio，许可证 `CC0-1.0`，无第三方采样。
- 合规策略：内置/目录 Pack 仅允许 `CC0-1.0`、`Owned`、`CC-BY-4.0`（需署名）；`CC-BY-NC-*`、`CC-BY-ND-*`、订阅制素材库原始文件与商业歌曲切片均不允许进入构建。
- `Hublot_Cheung` 作为作者署名标识出现在源码文件头、文档、生成的素材元数据与界面中；任意素材包资产或清单缺少该标识都会导致 `pack:lint` 失败。

## 目录结构

```
pupu-studio/
├─ docs/                      # 开发提示词手册
├─ packs-src/                 # 素材包源文件，含 20 个海岸拟音包
├─ public/                    # 404 回退页、本地 Pack 示例（packs 在构建时生成）
├─ server/                    # 可选零依赖 API Key 代理 + 静态服务器
├─ scripts/                   # 素材工厂、pack-build、pack-lint、示例包、水印、部署
├─ src-tauri/                 # 可选 Tauri 2 桌面壳与图标
├─ src/
│  ├─ core/                   # Schema、乐理、工程操作、生成器、预设、用户预设、设备元数据、模板
│  ├─ audio/                  # 引擎、设备、加载器、试听、时间拉伸、WAV/MP3/MIDI、音频导入与片段处理
│  ├─ packs/                  # manifest、registry、search、用户 Pack zip/目录存储
│  ├─ agent/                  # 工具、系统提示词、厂商预设、Provider（mock/OpenAI/Anthropic/Gemini）、Runner
│  ├─ store/                  # Zustand stores（project / app / packs / agent）
│  ├─ i18n/                   # zh-CN / zh-TW / en 字典与 hook
│  └─ components/             # Header、Transport、TrackPanel、Arrangement、PianoRoll、Mixer、Automation、InstrumentLibrary、PackBrowser、AIPanel、Modals、CommandPalette
├─ README.md / README.zh-CN.md
```

## 与开发路线图的对应状态（对照 docs/AI音乐制作工作室-开发提示词.md）

| 阶段 | 状态 | 说明 |
| --- | --- | --- |
| Phase 0 工程骨架与发声 | ✅ 完成 | Vite/React/TS/Tone.js、播放/停止/BPM/节拍器 |
| Phase 1 DAW 编辑内核 | ✅ 完成 | Schema、时间线、钢琴卷帘/步进、撤销重做、保存恢复、WAV 导出 |
| Phase 2 设备/效果器/预设 | ✅ 完成 | 4 音源、21 效果器、插入链、171 个内置预设、用户自存预设、预设浏览器 |
| Phase 3 素材包与素材工厂 | ✅ 完成 | Pack 规范/构建/lint、Starter Core、可下载 Pack、素材库 UI、许可页、封面/预览 |
| Phase 4 AI 制作人 | ✅ 完成 | 多厂商模型、编曲与音符工具、直接写入/草稿/撤销、素材与选区上下文、多语言回复 |
| Phase 5 进阶制作 | ✅ 完成 | 自动化（音量/声像/滤波/发送）、总线发送、侧链与效果器、录音、音频导入、音频片段淡入淡出/归一化/反转/切片、Web MIDI、MIDI 导入导出、WSOLA 时间拉伸、分轨 ZIP、MP3、16 轨 × 32 小节压力测试 |
| Phase 6 内容规模化 | ✅ 完成 | 8 Pack / 1285 资产、22 个多采样乐器、418 预设、96 效果链、60 模板、20 IR、548 MIDI、zip 与目录本地 Pack 导入、新手引导、素材包模板、命令面板、三语言 |
| Phase 7 质量与发布 | ✅ 完成 | 自动化测试、素材包校验、生产构建、浏览器实测、GitHub Pages 部署、错误边界、反馈入口、完整设置系统、API Key 代理及 Tauri 桌面端脚手架（需 Rust 编译） |

## 测试

```bash
npm test
```

测试覆盖示范曲段落与素材引用、长曲渲染、工程修改、模型原生协议与思考参数、三语词典和全部素材包。运行 `python3 scripts/beach-sound-library.py` 可重新生成海岸拟音系列。

## 版权与许可

版权所有 © 2026 Hublot_Cheung。保留所有权利。

本项目版权归 Hublot_Cheung 所有，仅供互相学习交流，不可用于商业用途，侵权必究。欢迎更多软件开发者一起加入开发。

Copyright © 2026 Hublot_Cheung. All rights reserved. This project is provided solely for mutual learning and exchange. It may not be used for commercial purposes. Infringement will be pursued. More software developers are welcome to join the development.

完整条款见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。
