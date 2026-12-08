import type { IntensityLevel, OutputFormat, OutputLanguage } from '../../domain';
import type { PromptModelAdapter } from './types';

export const UNIVERSAL_ADAPTER_ID = 'universal';

export const universalModelAdapter: PromptModelAdapter = {
  id: UNIVERSAL_ADAPTER_ID,
  name: '通用模型无关适配器 (Universal)',
  description: '不绑定任何特定生图模型语法，使用标准自然程度修饰与通用结构化标记。',

  formatIntensity(
    phrase: string,
    intensity: IntensityLevel,
    format: OutputFormat,
    language: OutputLanguage,
    includeWeights: boolean,
  ): string {
    if (intensity === 'normal') return phrase;

    if (format === 'natural') {
      if (language === 'en') {
        return intensity === 'strong' ? `strongly pronounced ${phrase}` : `subtle ${phrase}`;
      }
      if (language === 'zh') {
        return intensity === 'strong' ? `鲜明突出的${phrase}` : `微妙克制的${phrase}`;
      }
      if (language === 'bilingual') {
        return intensity === 'strong'
          ? `鲜明突出 / strongly pronounced: ${phrase}`
          : `微妙克制 / subtle: ${phrase}`;
      }
      // zh_subject_en_terms -> terms are in English
      return intensity === 'strong' ? `strongly pronounced ${phrase}` : `subtle ${phrase}`;
    }

    // keywords & structured modes
    if (includeWeights) {
      const weight = intensity === 'strong' ? '1.25' : '0.75';
      return `(${phrase}:${weight})`;
    }

    if (language === 'zh') {
      return intensity === 'strong' ? `[强] ${phrase}` : `[微] ${phrase}`;
    }
    return intensity === 'strong' ? `[strong] ${phrase}` : `[subtle] ${phrase}`;
  },

  formatNegativeBlock(
    negativeItems: string[],
    format: OutputFormat,
    language: OutputLanguage,
  ): string {
    if (negativeItems.length === 0) return '';

    const hasZhGroupedScope = negativeItems.some((item) => item.includes('：') && item.includes('、'));
    const hasEnGroupedScope = negativeItems.some((item) => item.includes(': ') && item.includes(', '));

    if (format === 'natural') {
      if (language === 'en') {
        return `Exclude and avoid: ${negativeItems.join(hasEnGroupedScope ? '; ' : ', ')}.`;
      }
      if (language === 'zh') {
        return `画面中应明确排除：${negativeItems.join(hasZhGroupedScope ? '；' : '、')}。`;
      }
      if (language === 'bilingual') {
        return `明确排除 / Avoid: ${negativeItems.join('; ')}.`;
      }
      return `画面中应明确排除：${negativeItems.join(hasEnGroupedScope ? '; ' : ', ')}。`;
    }

    if (format === 'structured') {
      const sep =
        language === 'zh'
          ? hasZhGroupedScope
            ? '，'
            : '、'
          : hasEnGroupedScope
            ? '; '
            : ', ';
      return negativeItems.join(sep);
    }

    // keywords mode
    const label =
      language === 'en'
        ? 'Negative'
        : language === 'zh'
          ? '排除项'
          : language === 'bilingual'
            ? '排除项 / Negative'
            : 'Negative / 排除项';
    const kwSep =
      language === 'zh'
        ? hasZhGroupedScope
          ? '；'
          : '、'
        : hasEnGroupedScope
          ? '; '
          : ', ';
    return `${label}: ${negativeItems.join(kwSep)}`;
  },
};
