import type { LoadedDataset } from './loader.js';
import { buildIndex, type IndexedStore } from './indexer.js';

function deepFreeze<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  Object.freeze(obj);
  for (const value of Object.values(obj as Record<string, unknown>)) {
    deepFreeze(value);
  }
  return obj;
}

export class SnapshotStore {
  private readonly pristine: LoadedDataset;
  private active: IndexedStore;

  constructor(dataset: LoadedDataset) {
    this.pristine = deepFreeze(structuredClone(dataset));
    this.active = buildIndex(structuredClone(this.pristine));
  }

  getActive(): IndexedStore {
    return this.active;
  }

  resetStore(): void {
    this.active = buildIndex(structuredClone(this.pristine));
  }

  getDanglingRefs(): string[] {
    return [...this.active.danglingRefs];
  }
}
