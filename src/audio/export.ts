import type { Project } from '../core/schema';
import { encodeWav, downloadBlob } from './wav';
import { renderProject } from './engine';
import { projectToMidi } from './midi';

export async function exportWavBlob(project: Project): Promise<Blob> {
  const buffer = await renderProject(project);
  return encodeWav(buffer, 16);
}

export async function downloadWav(project: Project): Promise<void> {
  const blob = await exportWavBlob(project);
  downloadBlob(blob, `${safeFileName(project.name || 'pupu-project')}.wav`);
}

export function downloadProjectJson(project: Project): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `${safeFileName(project.name || 'pupu-project')}.pupu.json`);
}

export function downloadMidi(project: Project): void {
  const bytes = projectToMidi(project);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([buffer], { type: 'audio/midi' });
  downloadBlob(blob, `${safeFileName(project.name || 'pupu-project')}.mid`);
}

export function safeFileName(name: string): string {
  return name.replace(/[^\w\u4e00-\u9fa5-]+/g, '_').slice(0, 60) || 'project';
}
