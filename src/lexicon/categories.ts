import type { LexiconCategory } from '../domain';
import categoriesJson from '../../data/lexicon/categories.json';

export const LEXICON_CATEGORIES: LexiconCategory[] =
  categoriesJson.categories as LexiconCategory[];
