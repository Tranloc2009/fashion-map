import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import type {
  AppUser,
  Area,
  Category,
  Shop,
  StyleTag,
  UserRoleName,
} from '../types/domain';

const ROLE_PRESETS: Record<UserRoleName, AppUser> = {
  guest: {
    id: 'guest-session',
    email: '',
    displayName: 'Guest Explorer',
    handle: 'guest',
    role: 'guest',
    city: 'Ho Chi Minh City',
    isDemoSession: true,
  },
  user: {
    id: 'user-shopper-02',
    email: 'linh.pham@localfit.vn',
    displayName: 'Linh Pham',
    handle: 'linhpham',
    role: 'user',
    city: 'Ho Chi Minh City',
    isDemoSession: true,
  },
  contributor: {
    id: 'user-contributor-01',
    email: 'minh.khanh@localfit.vn',
    displayName: 'Minh Khanh',
    handle: 'minhkhanh.scout',
    role: 'contributor',
    city: 'Ho Chi Minh City',
    isDemoSession: true,
  },
  shop_owner: {
    id: 'user-owner-01',
    email: 'studio@tinhtram.vn',
    displayName: 'Tinh Tram Studio',
    handle: 'tinhtram',
    role: 'shop_owner',
    city: 'Ho Chi Minh City',
    isDemoSession: true,
  },
  moderator: {
    id: 'user-mod-01',
    email: 'mod@localfit.vn',
    displayName: 'Lan Anh (Moderator)',
    handle: 'lananh.mod',
    role: 'moderator',
    city: 'Ho Chi Minh City',
    isDemoSession: true,
  },
  admin: {
    id: 'user-admin-01',
    email: 'ops@localfit.vn',
    displayName: 'Operations Admin',
    handle: 'localfit.ops',
    role: 'admin',
    city: 'Ho Chi Minh City',
    isDemoSession: true,
  },
};

interface AppStateContextValue {
  user: AppUser;
  setDemoRole: (role: UserRoleName) => void;
  signInDemo: (email: string, role?: UserRoleName) => void;
  signOutDemo: () => void;
  shops: Shop[];
  categories: Category[];
  styles: StyleTag[];
  areas: Area[];
  loadingCatalog: boolean;
  catalogError: string | null;
  reloadCatalog: () => Promise<void>;
  savedShopSlugs: string[];
  toggleSaveShop: (slug: string) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser>(ROLE_PRESETS.guest);
  const [shops, setShops] = useState<Shop[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [styles, setStyles] = useState<StyleTag[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [savedShopSlugs, setSavedShopSlugs] = useState<string[]>([
    'khu-14-vintage-archive',
    'tinh-tram-studio',
  ]);

  const reloadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const [shopsRes, taxRes] = await Promise.all([api.getShops(), api.getTaxonomy()]);
      setShops(shopsRes.shops);
      setCategories(taxRes.categories);
      setStyles(taxRes.styles);
      setAreas(taxRes.areas);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load shop catalog.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void reloadCatalog();
  }, [reloadCatalog]);

  const setDemoRole = useCallback((role: UserRoleName) => {
    setUser(ROLE_PRESETS[role]);
  }, []);

  const signInDemo = useCallback((email: string, role: UserRoleName = 'user') => {
    const base = ROLE_PRESETS[role];
    const cleanName = email.split('@')[0]?.replace(/[._-]+/g, ' ') || base.displayName;
    setUser({
      ...base,
      email,
      displayName: cleanName.replace(/\b\w/g, (m) => m.toUpperCase()),
      handle: email.split('@')[0] || base.handle,
    });
  }, []);

  const signOutDemo = useCallback(() => {
    setUser(ROLE_PRESETS.guest);
  }, []);

  const toggleSaveShop = useCallback((slug: string) => {
    setSavedShopSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  }, []);

  return (
    <AppStateContext.Provider
      value={{
        user,
        setDemoRole,
        signInDemo,
        signOutDemo,
        shops,
        categories,
        styles,
        areas,
        loadingCatalog,
        catalogError,
        reloadCatalog,
        savedShopSlugs,
        toggleSaveShop,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
