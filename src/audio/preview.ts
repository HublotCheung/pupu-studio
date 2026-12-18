/* Hublot_Cheung */
import { getAssetPlayableUrl } from './loader';

let current: HTMLAudioElement | null = null;
let currentId: string | null = null;

export function stopPreview(): void {
  if (current) {
    current.pause();
    current.src = '';
    current = null;
  }
  currentId = null;
}

export function getPreviewingId(): string | null {
  return currentId;
}

export function togglePreview(assetId: string, onEnd?: () => void): boolean {
  if (currentId === assetId) {
    stopPreview();
    onEnd?.();
    return false;
  }
  stopPreview();
  const url = getAssetPlayableUrl(assetId);
  if (!url) return false;
  const audio = new Audio(url);
  current = audio;
  currentId = assetId;
  audio.onended = () => {
    if (currentId === assetId) {
      currentId = null;
      current = null;
      onEnd?.();
    }
  };
  audio.onerror = () => {
    if (currentId === assetId) {
      currentId = null;
      current = null;
      onEnd?.();
    }
  };
  void audio.play().catch(() => {
    if (currentId === assetId) {
      currentId = null;
      current = null;
      onEnd?.();
    }
  });
  return true;
}
