/* Hublot_Cheung */
// 只用用户本轮文字确定权限边界，不把附件、模型输出当作提交工程的授权。
export function requestIntent(text:string):'advice'|'create'|'other'{
  const s=text.trim().toLowerCase();
  if(/(?:只|仅|僅)分析|不要改|do not edit/.test(s))return 'advice';
  if(/^(?:请|請)?(?:分析|识别|識別)|^(?:analyze|analyse|study|identify)\s/.test(s)&&!/(?:然后|然後|再|并|並|and|then).*(?:写|寫|复刻|復刻|生成|重建|compose|create|rebuild|recreate|add)/.test(s))return 'advice';
  if(/\b(?:what|how|why)\b.{0,48}\?|不要(?:写入|套用|应用)|不要動|不要动|不修改|只讨论|只討論|just (?:discuss|explain)|no (?:changes|edits)\b/.test(s))return 'advice';
  if(/^(?:开始吧|開始吧|按(?:照)?(?:这个|這個|上述|刚才|剛才)(?:计划|計劃|方案)(?:执行|執行|做)|go ahead|do it|apply (?:the |that )?plan)[.!。！\s]*$/.test(s))return 'create';
  if(/^(?:\d{2,3}\s*bpm|(?:再)?(?:快|慢)一[点點]|(?:增加|加入|补上|補上|添加|降低|提高|静音|靜音|延长|延長|转调|轉調)|(?:\d+[- ](?:bar|bars)\b))/.test(s))return 'create';
  if(/(?:先别|先別|暂不|暫不|不要|别|別|不用|不必)(?:直接|实际|實際)?(?:动|動|改|执行|執行|创作|創作|生成|写入|寫入)|(?:只|仅|僅)(?:给|給|要|需|想|做)?(?:建议|建議|方案|解释|解釋|分析)|(?:如何|怎么|怎麼|为什么|為什麼|介绍|介紹|解释|解釋)|建议|建議|\b(?:how (?:do|can|should|would|to)|why|explain|advice|suggestions?|plan only|do not (?:edit|change|apply)|don.t (?:edit|change|apply))\b/.test(s))return 'advice';
  if(/变奏|變奏|人性化|移调|移調|續寫|\b(?:vary|extend|humanize|transpose)\b/.test(s))return 'create';
  if(/(?:和弦|和声|和聲).{0,24}(?:配一|加一|补一|補一)|(?:配|加|写|寫).{0,12}(?:贝斯|貝斯|旋律)/.test(s))return 'create';
  if(/(?:第\s*\d+\s*小[节節]|bar\s*\d+)\s*(?:歌词|歌詞|lyrics?|cue)\s*[:：]/i.test(s))return 'create';
  if(/编曲|編曲|写|寫|制作|製作|创作|創作|加上|加一|做一|生成|来一|來一|改为|改為|改成|调到|調到|再快|再慢|放慢|加快|混音|来点|來點|(?:把|将|將|请|請).*(?:改|调|調|做|加|降|升)|\b(?:arrange|compose|create|write|make|generate|set|change|add|remove|mute|unmute|mix|adjust|speed up|slow down|build)\b/i.test(s))return 'create';
  return 'other';
}
