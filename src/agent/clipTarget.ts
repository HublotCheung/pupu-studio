/* Hublot_Cheung */
import type {ChatRequest} from './types';

/** Explicit beat coordinates take precedence over the visible Clip Lab range. */
export function clipTarget(text:string,selection:ChatRequest['selection']){
  const explicit=/(?:\bbeats?\s*|拍\s*|第\s*)(\d+(?:\.\d+)?)\s*(?:[-–—至到]|\bto\b)\s*(\d+(?:\.\d+)?)/i.exec(text)
    ?? /(\d+(?:\.\d+)?)\s*[-–—至到]\s*(\d+(?:\.\d+)?)\s*拍/.exec(text);
  if(!selection)return;
  return {trackId:selection.trackId,clipId:selection.clipId,from:explicit?Number(explicit[1]):selection.from??0,to:explicit?Number(explicit[2]):selection.to??selection.lengthBeats};
}

export function isClipRequest(text:string,selection:ChatRequest['selection']){
  if(/(?:当前|當前|目前|所选|所選|这[个段]|這[個段])\s*(?:选区|選區|片段)|选区|選區|\b(?:this|current|selected)\s+(?:clip|range|selection)\b/i.test(text))return true;
  return !!selection&&/变奏|變奏|人性化|移调|移調|\b(?:vary|humanize|transpose)\b/i.test(text)
    &&!/整曲|整首|全曲|\b(?:whole|entire|full)\s+(?:song|project|arrangement)\b/i.test(text);
}
