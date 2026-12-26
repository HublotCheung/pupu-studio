/* Hublot_Cheung */
const labels:Record<string,[string,string,string]>={
  takeRejected:['这个候选未通过简报核对，未加入作品版本。可调整简报或切换制作人后重试。','此候選未通過簡報核對，未加入作品版本。可調整簡報或切換製作人後重試。','This take did not pass the brief checks and was not added to Takes. Adjust the brief or choose another producer.'],
  locate:['定位修改','定位變更','Locate edit'],clipActions:['编辑片段','編輯片段','Clip actions'],fit:['全曲','全曲','Fit song'],
  prepared:['已从当前工程导出 {count} 个 MIDI 音符，整理了调性、速度和已有歌词。可检查演唱任务后再提交；尚未上传或计费。','已從目前專案匯出 {count} 個 MIDI 音符，整理調性、速度與現有歌詞。確認後才提交；尚未上傳或計費。','Prepared {count} MIDI notes, key, tempo and existing lyrics from this score. Review the vocal production job before submitting. Nothing has been uploaded or charged.'],toPerformance:['检查演唱任务','檢查演唱工作','Review vocal production'],scoreReady:['来自制作人的乐谱','來自製作人的樂譜','Score from Producer'],
  form:['编排结构','編排結構','Arrangement form'],
  receipt:['已写入 {bars} 小节，{bpm} BPM，{key}。按实际音符核对了各段配器：{form}。','已寫入 {bars} 小節，{bpm} BPM，{key}。已按音符核對各段配器：{form}。','Verified {bars} bars at {bpm} BPM in {key}. The notes match the requested instrumentation: {form}.'],
  before:['修改前','修改前','Before'],after:['修改后','修改後','After'],keepTake:['保留版本','保留版本','Keep take'],brandKit:['下载品牌素材','下載品牌素材','Download brand kit'],
  question:['今天想写什么音乐？','今天想寫什麼音樂？','What are we making?'],intro:['写下音乐构想，听听不同版本，再把喜欢的一版带进工作室。','寫下音樂構想，聽聽不同版本，再把喜歡的一版帶進工作室。','Describe a track, audition its takes, and bring your favorite into Studio.'],
  options:['旋律参考与制作选项','旋律參考與製作選項','References & production options'],engine:['制作人引擎','製作人引擎','Producer engine'],webEngine:['本机 AI · Qwen','本機 AI · Qwen','On-device AI · Qwen'],quickEngine:['即时编曲 · 无需下载','即時編曲 · 無需下載','Instant arranger · no download'],configure:['配置云端或自选模型…','設定雲端或自選模型…','Configure another model…'],
  download:['首次创作时下载约 429 MB 模型。可切换即时编曲直接开始。','首次創作時下載約 429 MB 模型，可切換即時編曲直接開始。','First composition downloads about 429 MB. Choose Instant arranger to start without a download.'],shape:['编辑目标声部与段落','編輯目標聲部與段落','Edit the targeted part and section'],
  incomplete:['乐谱仍未符合简报，已保留为草稿：','樂譜尚未符合簡報，已保留草稿：','The score still misses part of the brief. Draft retained:'],targetMissing:['请指定已有段落和 MIDI 声部，例如「把副歌的鼓再轻一点」。本轮未改动工程。','請指定現有段落和 MIDI 聲部，例如「把副歌的鼓再輕一點」。本輪未變更專案。','Please name an existing section and MIDI part, for example “Make the chorus drums softer”. No edits were made.'],
  recovered:['上次创作未正常结束。已恢复最后一批完成的修改，请试听或检查后应用。','上次創作未正常結束。已復原最後一批完成的修改，請檢查後套用。','Restored the last completed batch from an interrupted turn. Review the draft before applying it.'],
  group_score:['编曲与歌词','編曲與歌詞','Arrange & write'],group_listen:['对听与练习','對聽與練習','Listen & practice'],group_deliver:['交付与协作','交付與協作','Export & collaborate'],group_connect:['云端制作','雲端製作','Cloud production'],
  example:['写一段 12 小节、96 BPM 的 D 小调伴奏。前奏 4 小节只有钢琴；主歌 4 小节加入贝斯；副歌 4 小节全乐队。','寫一段 12 小節、96 BPM 的 D 小調伴奏。前奏 4 小節只有鋼琴；主歌 4 小節加入貝斯；副歌 4 小節全樂隊。','Compose a 12-bar backing track in D minor at 96 BPM. Intro 4 bars piano only; verse 4 bars add bass; chorus 4 bars full band.'],
  exampleButton:['试用分段简报','試用分段簡報','Try a section brief'], audited:['已核对','已核對','Verified'], target:['本轮修改','本輪變更','Edited this turn'],
};
export const orbitWords=(i:0|1|2)=>Object.fromEntries(Object.entries(labels).map(([k,v])=>['orbit.'+k,v[i]]));
