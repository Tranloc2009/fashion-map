import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { isDemoRoleSimulationAllowed } from '../config/env';
import { api } from '../services/api';
import type {
  AppUser,
  Area,
  Category,
  Collection,
  Deal,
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

const INITIAL_USER_COLLECTIONS: Collection[] = [
  {
    id: 'ucol-01',
    slug: 'weekend-d1-shortlist',
    title: 'Weekend District 1 Shortlist',
    description: 'Upstairs vintage rooms and raw denim studios to hit Saturday morning.',
    curatorName: 'My List',
    shopSlugs: ['khu-14-vintage-archive', 'tinh-tram-studio', 'lau-ba-thrift-loft'],
    isPublic: false,
    updatedAt: '2026-11-28',
  },
];

const SAVED_SHOPS_STORAGE_KEY = 'localfit:saved-shops:v1';
const DEFAULT_SAVED_SHOP_SLUGS = ['khu-14-vintage-archive', 'tinh-tram-studio'];

function readPersistedSavedShops(): string[] {
  if (typeof window === 'undefined') return DEFAULT_SAVED_SHOP_SLUGS;
  try {
    const raw = window.localStorage.getItem(SAVED_SHOPS_STORAGE_KEY);
    if (!raw) return DEFAULT_SAVED_SHOP_SLUGS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_SAVED_SHOP_SLUGS;
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return DEFAULT_SAVED_SHOP_SLUGS;
  }
}

interface AppStateContextValue {
  user: AppUser;
  demoSimulationAllowed: boolean;
  setDemoRole: (role: UserRoleName) => boolean;
  signInDemo: (email: string, role?: UserRoleName) => void;
  signOutDemo: () => void;
  shops: Shop[];
  shopBySlugMap: ReadonlyMap<string, Shop>;
  deals: Deal[];
  dealsByShopSlug: ReadonlyMap<string, Deal>;
  categories: Category[];
  styles: StyleTag[];
  areas: Area[];
  loadingCatalog: boolean;
  catalogError: string | null;
  reloadCatalog: () => Promise<void>;
  savedShopSlugs: string[];
  savedShopSet: ReadonlySet<string>;
  toggleSaveShop: (slug: string) => void;
  userCollections: Collection[];
  createUserCollection: (title: string, description?: string, initialShopSlug?: string) => Collection;
  toggleShopInCollection: (collectionId: string, shopSlug: string) => void;
  likedCheckinIds: string[];
  likedCheckinSet: ReadonlySet<string>;
  toggleLocalCheckinLike: (checkinId: string) => boolean;
  claimedTaskIds: string[];
  claimedTaskSet: ReadonlySet<string>;
  toggleClaimTask: (taskId: string) => boolean;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const demoSimulationAllowed = isDemoRoleSimulationAllowed();

  const [user, setUser] = useState<AppUser>(ROLE_PRESETS.guest);
  const [shops, setShops] = useState<Shop[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [styles, setStyles] = useState<StyleTag[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [savedShopSlugs, setSavedShopSlugs] = useState<string[]>(() => readPersistedSavedShops());
  const [userCollections, setUserCollections] = useState<Collection[]>(INITIAL_USER_COLLECTIONS);
  const [likedCheckinIds, setLikedCheckinIds] = useState<string[]>([]);
  const [claimedTaskIds, setClaimedTaskIds] = useState<string[]>(['task-02']);

  // Memoized O(1) lookup structures (vercel-react-best-practices: js-set-map-lookups)
  const shopBySlugMap = useMemo(
    () => new Map<string, Shop>(shops.map((shop) => [shop.slug, shop])),
    [shops]
  );
  const dealsByShopSlug = useMemo(
    () => new Map<string, Deal>(deals.map((deal) => [deal.shopSlug, deal])),
    [deals]
  );
  const savedShopSet = useMemo(() => new Set(savedShopSlugs), [savedShopSlugs]);
  const likedCheckinSet = useMemo(() => new Set(likedCheckinIds), [likedCheckinIds]);
  const claimedTaskSet = useMemo(() => new Set(claimedTaskIds), [claimedTaskIds]);

  // Refs keep return-value toggle callbacks referentially stable across state changes
  const likedCheckinSetRef = useRef<ReadonlySet<string>>(likedCheckinSet);
  likedCheckinSetRef.current = likedCheckinSet;

  const claimedTaskSetRef = useRef<ReadonlySet<string>>(claimedTaskSet);
  claimedTaskSetRef.current = claimedTaskSet;

  const reloadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const [shopsRes, taxRes, dealsRes] = await Promise.all([
        api.getShops(),
        api.getTaxonomy(),
        api.getDeals().catch(() => ({ deals: [] as Deal[] })),
      ]);
      setShops(shopsRes.shops);
      setDeals(dealsRes.deals);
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

  const setDemoRole = useCallback(
    (role: UserRoleName) => {
      // Strictly block privileged demo role simulation in production builds
      if (!demoSimulationAllowed && role !== 'guest') {
        return false;
      }
      setUser(ROLE_PRESETS[role]);
      return true;
    },
    [demoSimulationAllowed]
  );

  const signInDemo = useCallback(
    (email: string, role: UserRoleName = 'user') => {
      const safeRole: UserRoleName =
        !demoSimulationAllowed && (role === 'admin' || role === 'moderator') ? 'user' : role;
      const base = ROLE_PRESETS[safeRole];
      const cleanName = email.split('@')[0]?.replace(/[._-]+/g, ' ') || base.displayName;
      setUser({
        ...base,
        email,
        displayName: cleanName.replace(/\b\w/g, (m) => m.toUpperCase()),
        handle: email.split('@')[0] || base.handle,
      });
    },
    [demoSimulationAllowed]
  );

  const signOutDemo = useCallback(() => {
    setUser(ROLE_PRESETS.guest);
  }, []);

  const toggleSaveShop = useCallback((slug: string) => {
    setSavedShopSlugs((prev) => {
      const next = prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug];
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(SAVED_SHOPS_STORAGE_KEY, JSON.stringify(next));
        }
      } catch {
        // Ignore storage quota or private-mode errors
      }
      return next;
    });
  }, []);

  const createUserCollection = useCallback(
    (title: string, description = '', initialShopSlug?: string): Collection => {
      const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
      const created: Collection = {
        id: `ucol-${Date.now()}`,
        slug,
        title: title.trim(),
        description: description.trim() || 'Custom Ho Chi Minh City shopping list.',
        curatorName: user.displayName,
        shopSlugs: initialShopSlug ? [initialShopSlug] : [],
        isPublic: false,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      setUserCollections((prev) => [created, ...prev]);
      return created;
    },
    [user.displayName]
  );

  const toggleShopInCollection = useCallback((collectionId: string, shopSlug: string) => {
    setUserCollections((prev) =>
      prev.map((col) => {
        if (col.id !== collectionId) return col;
        const exists = col.shopSlugs.includes(shopSlug);
        return {
          ...col,
          shopSlugs: exists
            ? col.shopSlugs.filter((s) => s !== shopSlug)
            : [...col.shopSlugs, shopSlug],
          updatedAt: new Date().toISOString().slice(0, 10),
        };
      })
    );
  }, []);

  const toggleLocalCheckinLike = useCallback((checkinId: string) => {
    const alreadyLiked = likedCheckinSetRef.current.has(checkinId);
    setLikedCheckinIds((prev) =>
      prev.includes(checkinId) ? prev.filter((id) => id !== checkinId) : [...prev, checkinId]
    );
    return !alreadyLiked;
  }, []);

  const toggleClaimTask = useCallback((taskId: string) => {
    const isClaimed = claimedTaskSetRef.current.has(taskId);
    setClaimedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
    return !isClaimed;
  }, []);

  const value = useMemo<AppStateContextValue>(
    () => ({
      user,
      demoSimulationAllowed,
      setDemoRole,
      signInDemo,
      signOutDemo,
      shops,
      shopBySlugMap,
      deals,
      dealsByShopSlug,
      categories,
      styles,
      areas,
      loadingCatalog,
      catalogError,
      reloadCatalog,
      savedShopSlugs,
      savedShopSet,
      toggleSaveShop,
      userCollections,
      createUserCollection,
      toggleShopInCollection,
      likedCheckinIds,
      likedCheckinSet,
      toggleLocalCheckinLike,
      claimedTaskIds,
      claimedTaskSet,
      toggleClaimTask,
    }),
    [
      user,
      demoSimulationAllowed,
      setDemoRole,
      signInDemo,
      signOutDemo,
      shops,
      shopBySlugMap,
      deals,
      dealsByShopSlug,
      categories,
      styles,
      areas,
      loadingCatalog,
      catalogError,
      reloadCatalog,
      savedShopSlugs,
      savedShopSet,
      toggleSaveShop,
      userCollections,
      createUserCollection,
      toggleShopInCollection,
      likedCheckinIds,
      likedCheckinSet,
      toggleLocalCheckinLike,
      claimedTaskIds,
      claimedTaskSet,
      toggleClaimTask,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
