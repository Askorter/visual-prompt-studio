import type { PromptModelAdapter } from './types';
import { UNIVERSAL_ADAPTER_ID, universalModelAdapter } from './universalAdapter';

const ADAPTER_REGISTRY = new Map<string, PromptModelAdapter>([
  [UNIVERSAL_ADAPTER_ID, universalModelAdapter],
]);

export function registerModelAdapter(adapter: PromptModelAdapter): void {
  ADAPTER_REGISTRY.set(adapter.id, adapter);
}

export function getModelAdapter(adapterId?: string): PromptModelAdapter {
  if (adapterId && ADAPTER_REGISTRY.has(adapterId)) {
    return ADAPTER_REGISTRY.get(adapterId)!;
  }
  return universalModelAdapter;
}

export function listModelAdapters(): PromptModelAdapter[] {
  return [...ADAPTER_REGISTRY.values()];
}

export type { PromptModelAdapter } from './types';
export { UNIVERSAL_ADAPTER_ID, universalModelAdapter } from './universalAdapter';
