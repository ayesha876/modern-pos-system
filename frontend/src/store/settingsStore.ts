import { create } from 'zustand';
import axios from 'axios';

// Base URL for the public endpoint (no auth interceptor needed)
const API_BASE = '/api/v1';

interface BusinessSettings {
  storeName: string;
  storeAddress: string | null;
  storePhone: string | null;
  storeEmail: string | null;
  logoUrl: string | null;
  currency: string;
  timezone: string;
}

interface SettingsState extends BusinessSettings {
  loaded: boolean;
  fetchPublic: () => Promise<void>;
  setBusiness: (data: Partial<BusinessSettings>) => void;
}

const DEFAULTS: BusinessSettings = {
  storeName: 'POS System',
  storeAddress: null,
  storePhone: null,
  storeEmail: null,
  logoUrl: null,
  currency: 'USD',
  timezone: 'UTC',
};

export const useSettingsStore = create<SettingsState>((set) => ({
  ...DEFAULTS,
  loaded: false,
  fetchPublic: async () => {
    try {
      const res = await axios.get(`${API_BASE}/settings/public`);
      const d = res.data?.data ?? {};
      set({ ...DEFAULTS, ...d, loaded: true });
    } catch {
      set({ loaded: true });
    }
  },
  setBusiness: (data) => set((s) => ({ ...s, ...data })),
}));
