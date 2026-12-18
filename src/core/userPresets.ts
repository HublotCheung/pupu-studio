/* Hublot_Cheung */
import type { ParamValue } from './schema';
import type { Preset, PresetCategory } from './presets';

const KEY = 'pupu.userPresets.v1';

export function loadUserPresets(): Preset[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Preset[];
    return Array.isArray(parsed) ? parsed.filter((p) => p && typeof p.id === 'string' && p.params) : [];
  } catch {
    return [];
  }
}

export function saveUserPreset(input: {
  name: string;
  device: string;
  category: PresetCategory;
  params: Record<string, ParamValue>;
}): Preset {
  const preset: Preset = {
    id: `user:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    name: input.name,
    device: input.device,
    category: input.category,
    tags: ['user'],
    params: input.params,
    source: 'user',
  };
  const list = loadUserPresets();
  list.push(preset);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
  return preset;
}
