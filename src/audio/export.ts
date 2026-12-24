/* Hublot_Cheung */
import { zipSync } from 'fflate';
import type { Project } from '../core/schema';
import { encodeWav, downloadBlob } from './wav';
import { renderProject, renderTrackStems } from './engine';
import { projectToMidi } from './midi';
import { encodeMp3Buffer } from './mp3';
import {downloadScoreMidi} from './referenceMidi';

export async function exportWavBlob(project: Project): Promise<Blob> {
  const buffer = await renderProject(project);
  return encodeWav(buffer, 16);
}

export async function downloadWav(project: Project): Promise<void> {
  const blob = await exportWavBlob(project);
  downloadBlob(blob, `${safeFileName(project.name || 'pupu-project')}.wav`);
}

export async function exportMp3Blob(project: Project): Promise<Blob> {
  const buffer = await renderProject(project);
  const bytes = await encodeMp3Buffer(buffer, 192);
  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  return new Blob([arrayBuffer], { type: 'audio/mpeg' });
}

export async function downloadMp3(project: Project): Promise<void> {
  const blob = await exportMp3Blob(project);
  downloadBlob(blob, `${safeFileName(project.name || 'pupu-project')}.mp3`);
}

export async function downloadStemsZip(project: Project): Promise<void> {
  const stems = await renderTrackStems(project);
  const files: Record<string, Uint8Array> = {};
  let index = 0;
  for (const stem of stems) {
    index += 1;
    const wavBlob = encodeWav(stem.buffer, 16);
    const wavBytes = new Uint8Array(await wavBlob.arrayBuffer());
    const prefix = String(index).padStart(2, '0');
    files[`${prefix}_${safeFileName(stem.name || `track_${index}`)}.wav`] = wavBytes;
  }
  const zipped = zipSync(files, { level: 6 });
  const arrayBuffer = zipped.buffer.slice(
    zipped.byteOffset,
    zipped.byteOffset + zipped.byteLength,
  ) as ArrayBuffer;
  downloadBlob(
    new Blob([arrayBuffer], { type: 'application/zip' }),
    `${safeFileName(project.name || 'pupu-project')}_stems.zip`,
  );
}

export function downloadProjectJson(project: Project): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `${safeFileName(project.name || 'pupu-project')}.pupu.json`);
}

export function downloadMidi(project: Project): void {
  if(project.referenceLink){downloadScoreMidi(project);return;}
  const bytes = projectToMidi(project);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([buffer], { type: 'audio/midi' });
  downloadBlob(blob, `${safeFileName(project.name || 'pupu-project')}.mid`);
}

export function safeFileName(name: string): string {
  return name.replace(/[^\w\u4e00-\u9fa5-]+/g, '_').slice(0, 60) || 'project';
}
