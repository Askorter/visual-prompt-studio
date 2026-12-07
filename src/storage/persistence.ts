import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { HistoryRecord, PromptConfig } from '../domain';
import { promptConfigSchema } from '../domain';
import type { UserInteractionPrefs } from '../interaction';

const DB_NAME = 'visual-prompt-studio-db';
const DB_VERSION = 1;
const WORKSPACE_STORE = 'workspace';
const HISTORY_STORE = 'history';
const ACTIVE_CONFIG_KEY = 'active_config';
const INTERACTION_PREFS_KEY = 'interaction_prefs';

const LS_ACTIVE_KEY = 'vps_active_config_v1';
const LS_HISTORY_KEY = 'vps_history_records_v1';
const LS_PREFS_KEY = 'vps_interaction_prefs_v2';
const MAX_HISTORY_RECORDS = 50;

export const DEFAULT_INTERACTION_PREFS: UserInteractionPrefs = {
  activeWorkspaceId: 'general',
  favoriteEntryIds: [],
  recentEntryIds: [],
  usageCounts: {},
  customWorkspaces: [],
  customPresets: [],
};

interface StudioDBSchema extends DBSchema {
  workspace: {
    key: string;
    value: PromptConfig | UserInteractionPrefs;
  };
  history: {
    key: string;
    value: HistoryRecord;
    indexes: { 'by-savedAt': number };
  };
}

export interface StudioStorage {
  backend: 'indexeddb' | 'localstorage' | 'memory';
  loadActiveConfig(): Promise<PromptConfig | null>;
  saveActiveConfig(config: PromptConfig): Promise<void>;
  loadInteractionPrefs(): Promise<UserInteractionPrefs>;
  saveInteractionPrefs(prefs: UserInteractionPrefs): Promise<void>;
  listHistory(): Promise<HistoryRecord[]>;
  saveHistoryRecord(record: HistoryRecord): Promise<HistoryRecord[]>;
  deleteHistoryRecord(id: string): Promise<HistoryRecord[]>;
  clearHistory(): Promise<void>;
}

async function tryOpenStudioDB(dbName = DB_NAME): Promise<IDBPDatabase<StudioDBSchema> | null> {
  if (typeof indexedDB === 'undefined') {
    return null;
  }
  try {
    return await openDB<StudioDBSchema>(dbName, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(WORKSPACE_STORE)) {
          db.createObjectStore(WORKSPACE_STORE);
        }
        if (!db.objectStoreNames.contains(HISTORY_STORE)) {
          const store = db.createObjectStore(HISTORY_STORE, { keyPath: 'id' });
          store.createIndex('by-savedAt', 'savedAt');
        }
      },
    });
  } catch {
    return null;
  }
}

function readLocalStorageJson<T>(key: string): T | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeLocalStorageJson(key: string, value: unknown): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function normalizePrefs(raw: unknown): UserInteractionPrefs {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_INTERACTION_PREFS);
  const obj = raw as Partial<UserInteractionPrefs>;
  return {
    activeWorkspaceId: typeof obj.activeWorkspaceId === 'string' ? obj.activeWorkspaceId : 'general',
    favoriteEntryIds: Array.isArray(obj.favoriteEntryIds) ? obj.favoriteEntryIds : [],
    recentEntryIds: Array.isArray(obj.recentEntryIds) ? obj.recentEntryIds : [],
    usageCounts: obj.usageCounts && typeof obj.usageCounts === 'object' ? obj.usageCounts : {},
    customWorkspaces: Array.isArray(obj.customWorkspaces) ? obj.customWorkspaces : [],
    customPresets: Array.isArray(obj.customPresets) ? obj.customPresets : [],
  };
}

export function createStudioStorage(dbName = DB_NAME): StudioStorage {
  let dbPromise: Promise<IDBPDatabase<StudioDBSchema> | null> | null = null;
  let memoryActive: PromptConfig | null = null;
  let memoryPrefs: UserInteractionPrefs = structuredClone(DEFAULT_INTERACTION_PREFS);
  let memoryHistory: HistoryRecord[] = [];
  let detectedBackend: 'indexeddb' | 'localstorage' | 'memory' =
    typeof indexedDB !== 'undefined'
      ? 'indexeddb'
      : typeof localStorage !== 'undefined'
        ? 'localstorage'
        : 'memory';

  const getDB = async () => {
    if (!dbPromise) {
      dbPromise = tryOpenStudioDB(dbName);
    }
    const db = await dbPromise;
    if (!db) {
      detectedBackend = typeof localStorage !== 'undefined' ? 'localstorage' : 'memory';
    }
    return db;
  };

  return {
    get backend() {
      return detectedBackend;
    },

    async loadActiveConfig(): Promise<PromptConfig | null> {
      const db = await getDB();
      if (db) {
        try {
          const stored = await db.get(WORKSPACE_STORE, ACTIVE_CONFIG_KEY);
          if (stored) {
            const parsed = promptConfigSchema.safeParse(stored);
            if (parsed.success) return parsed.data;
          }
        } catch {
          // Fall through to localStorage
        }
      }

      const lsRaw = readLocalStorageJson<unknown>(LS_ACTIVE_KEY);
      if (lsRaw) {
        const parsed = promptConfigSchema.safeParse(lsRaw);
        if (parsed.success) return parsed.data;
      }

      return memoryActive;
    },

    async saveActiveConfig(config: PromptConfig): Promise<void> {
      memoryActive = config;
      const db = await getDB();
      if (db) {
        try {
          await db.put(WORKSPACE_STORE, config, ACTIVE_CONFIG_KEY);
          return;
        } catch {
          // Fallback to localStorage
        }
      }
      writeLocalStorageJson(LS_ACTIVE_KEY, config);
    },

    async loadInteractionPrefs(): Promise<UserInteractionPrefs> {
      const db = await getDB();
      if (db) {
        try {
          const stored = await db.get(WORKSPACE_STORE, INTERACTION_PREFS_KEY);
          if (stored) {
            return normalizePrefs(stored);
          }
        } catch {
          // Fall through
        }
      }

      const lsRaw = readLocalStorageJson<unknown>(LS_PREFS_KEY);
      if (lsRaw) return normalizePrefs(lsRaw);

      return structuredClone(memoryPrefs);
    },

    async saveInteractionPrefs(prefs: UserInteractionPrefs): Promise<void> {
      memoryPrefs = structuredClone(prefs);
      const db = await getDB();
      if (db) {
        try {
          await db.put(WORKSPACE_STORE, prefs, INTERACTION_PREFS_KEY);
          return;
        } catch {
          // Fallback
        }
      }
      writeLocalStorageJson(LS_PREFS_KEY, prefs);
    },

    async listHistory(): Promise<HistoryRecord[]> {
      const db = await getDB();
      if (db) {
        try {
          const all = await db.getAll(HISTORY_STORE);
          return all.sort((a, b) => b.savedAt - a.savedAt);
        } catch {
          // Fallback
        }
      }

      const ls = readLocalStorageJson<HistoryRecord[]>(LS_HISTORY_KEY);
      if (Array.isArray(ls)) {
        return ls.sort((a, b) => b.savedAt - a.savedAt);
      }
      return [...memoryHistory].sort((a, b) => b.savedAt - a.savedAt);
    },

    async saveHistoryRecord(record: HistoryRecord): Promise<HistoryRecord[]> {
      const db = await getDB();
      if (db) {
        try {
          await db.put(HISTORY_STORE, record);
          const all = (await db.getAll(HISTORY_STORE)).sort((a, b) => b.savedAt - a.savedAt);
          if (all.length > MAX_HISTORY_RECORDS) {
            const toDelete = all.slice(MAX_HISTORY_RECORDS);
            for (const item of toDelete) {
              await db.delete(HISTORY_STORE, item.id);
            }
            return all.slice(0, MAX_HISTORY_RECORDS);
          }
          return all;
        } catch {
          // Fallback
        }
      }

      const existing = readLocalStorageJson<HistoryRecord[]>(LS_HISTORY_KEY) ?? memoryHistory;
      const merged = [record, ...existing.filter((r) => r.id !== record.id)]
        .sort((a, b) => b.savedAt - a.savedAt)
        .slice(0, MAX_HISTORY_RECORDS);
      memoryHistory = merged;
      writeLocalStorageJson(LS_HISTORY_KEY, merged);
      return merged;
    },

    async deleteHistoryRecord(id: string): Promise<HistoryRecord[]> {
      const db = await getDB();
      if (db) {
        try {
          await db.delete(HISTORY_STORE, id);
          const all = await db.getAll(HISTORY_STORE);
          return all.sort((a, b) => b.savedAt - a.savedAt);
        } catch {
          // Fallback
        }
      }

      const existing = readLocalStorageJson<HistoryRecord[]>(LS_HISTORY_KEY) ?? memoryHistory;
      const next = existing.filter((r) => r.id !== id);
      memoryHistory = next;
      writeLocalStorageJson(LS_HISTORY_KEY, next);
      return next;
    },

    async clearHistory(): Promise<void> {
      memoryHistory = [];
      const db = await getDB();
      if (db) {
        try {
          await db.clear(HISTORY_STORE);
          return;
        } catch {
          // Fallback
        }
      }
      writeLocalStorageJson(LS_HISTORY_KEY, []);
    },
  };
}

export const defaultStorage = createStudioStorage();
