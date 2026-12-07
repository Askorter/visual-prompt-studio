import type { IntensityLevel, OutputFormat, OutputLanguage } from '../../domain';

export interface PromptModelAdapter {
  id: string;
  name: string;
  description: string;
  /** Formats a phrase with intensity/weight for the target output mode and language */
  formatIntensity(
    phrase: string,
    intensity: IntensityLevel,
    format: OutputFormat,
    language: OutputLanguage,
    includeWeights: boolean,
  ): string;
  /** Formats the negative/exclusion section for keywords mode */
  formatNegativeBlock(
    negativeItems: string[],
    format: OutputFormat,
    language: OutputLanguage,
  ): string;
}
