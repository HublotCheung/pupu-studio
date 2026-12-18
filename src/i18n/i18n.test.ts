/* Hublot_Cheung */
import { describe, expect, it } from 'vitest';
import { DICTIONARIES, LOCALES, translate } from './index';

describe('i18n', () => {
  const baseKeys = Object.keys(DICTIONARIES['zh-CN']).sort();

  it('supports Simplified Chinese, Traditional Chinese and English', () => {
    expect(LOCALES.map((l) => l.id)).toEqual(['zh-CN', 'zh-TW', 'en']);
  });

  it('has identical, non-empty keys in every locale', () => {
    for (const locale of ['zh-TW', 'en'] as const) {
      const keys = Object.keys(DICTIONARIES[locale]).sort();
      expect(keys).toEqual(baseKeys);
      for (const key of keys) {
        expect(DICTIONARIES[locale][key as keyof typeof DICTIONARIES.en].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('interpolates variables', () => {
    expect(translate('zh-CN', 'mock.tempo', { bpm: 96 })).toContain('96');
    expect(translate('zh-TW', 'mock.tempo', { bpm: 96 })).toContain('96');
    expect(translate('en', 'mock.tempo', { bpm: 96 })).toContain('96');
    expect(translate('en', 'mock.arrangement', { style: 'lofi', bars: 16, bpm: 90 })).toContain('16-bar lofi');
  });

  it('returns the key when a translation is missing', () => {
    expect(translate('en', 'missing.key')).toBe('missing.key');
  });

  it('localizes the same key differently across locales', () => {
    expect(translate('zh-CN', 'transport.play')).toBe('播放');
    expect(translate('zh-TW', 'transport.play')).toBe('播放');
    expect(translate('en', 'transport.play')).toBe('Play');
    expect(translate('zh-CN', 'tabs.pianoRoll')).toBe('钢琴卷帘');
    expect(translate('zh-TW', 'tabs.pianoRoll')).toBe('鋼琴卷簾');
    expect(translate('en', 'tabs.pianoRoll')).toBe('Piano Roll');
  });
});
