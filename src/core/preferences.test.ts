/* Hublot_Cheung */
import { describe, expect, it } from 'vitest';
import {
  ACCENTS,
  DEFAULT_LAYOUT,
  LAYOUT_PRESETS,
  THEMES,
  defaultPreferences,
  resolveTheme,
  sanitizePreferences,
} from './preferences';

describe('preferences', () => {
  it('migrates old skins and preserves material and reminder choices in exported preferences', () => {
    for (const material of [undefined, 'unknown', null]) {
      const prefs = sanitizePreferences({ theme: 'midnight', material, hideModelReminder: 'false' });
      expect([prefs.theme, prefs.material, prefs.hideModelReminder]).toEqual(['midnight', 'glass', false]);
    }
    for (const material of ['glass', 'metal', 'paper', 'solid']) {
      const prefs = sanitizePreferences(JSON.parse(JSON.stringify({ theme: 'forest', material, hideModelReminder: true })));
      expect([prefs.theme, prefs.material, prefs.hideModelReminder]).toEqual(['forest', material, true]);
    }
  });
  it('provides multiple complete themes and accents', () => {
    const themeIds = THEMES.map((theme) => theme.id);
    expect(themeIds).toEqual(['light', 'dark', 'system', 'midnight', 'sunset', 'forest', 'graphite']);
    expect(ACCENTS.map((accent) => accent.id)).toEqual([
      'theme',
      'blue',
      'violet',
      'green',
      'orange',
      'pink',
      'graphite',
    ]);
    for (const theme of THEMES) {
      expect(theme.preview.bg).toBeTruthy();
      expect(theme.preview.surface).toBeTruthy();
      expect(theme.preview.accent).toBeTruthy();
    }
  });

  it('provides layout presets and sensible defaults', () => {
    expect(Object.keys(LAYOUT_PRESETS)).toEqual(['classic', 'focus', 'mixer', 'minimal']);
    expect(DEFAULT_LAYOUT.preset).toBe('classic');
    expect(LAYOUT_PRESETS.focus.showTrackPanel).toBe(false);
    expect(LAYOUT_PRESETS.focus.showAiPanel).toBe(false);
    expect(LAYOUT_PRESETS.mixer.activeTab).toBe('mixer');
    expect(LAYOUT_PRESETS.minimal.density).toBe('compact');
    const defaults = defaultPreferences();
    expect(defaults.theme).toBe('system');
    expect(defaults.autosaveIntervalSec).toBeGreaterThan(0);
    expect(defaults.quantize).toBe(0.25);
  });

  it('sanitizes invalid imported preferences', () => {
    const clean = sanitizePreferences({
      theme: 'neon-unknown',
      accent: 'invalid',
      motion: 'weird',
      layout: {
        preset: 'custom',
        showTrackPanel: false,
        showAiPanel: true,
        showTransport: false,
        aiPanelSide: 'left',
        trackPanelWidth: 9999,
        aiPanelWidth: 50,
        density: 'compact',
      },
      defaultBpm: 999,
      quantize: 0.3,
      autosaveIntervalSec: -5,
      audio: { outputDeviceId: 'x', bufferSize: 256, latencyHint: 'playback' },
      midi: { enabled: true, inputId: 'dev1', channel: 3 },
      shortcutsEnabled: false,
    });
    expect(clean.theme).toBe('system');
    expect(clean.accent).toBe('theme');
    expect(clean.motion).toBe('system');
    expect(clean.layout.showTrackPanel).toBe(false);
    expect(clean.layout.aiPanelSide).toBe('left');
    expect(clean.layout.trackPanelWidth).toBeLessThanOrEqual(340);
    expect(clean.layout.aiPanelWidth).toBeGreaterThanOrEqual(280);
    expect(clean.defaultBpm).toBe(100);
    expect(clean.quantize).toBe(0.25);
    expect(clean.audio.bufferSize).toBe(256);
    expect(clean.audio.latencyHint).toBe('playback');
    expect(clean.midi.channel).toBe(3);
    expect(clean.shortcutsEnabled).toBe(false);
  });

  it('resolves the system theme', () => {
    expect(resolveTheme('light')).toBe('light');
    expect(resolveTheme('dark')).toBe('dark');
    expect(['light', 'dark']).toContain(resolveTheme('system'));
  });
});
