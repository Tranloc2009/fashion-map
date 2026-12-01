import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { isDemoRoleSimulationAllowed, isSupabaseConfigured } from '../config/env';
import {
  getSupabaseClient,
  loadSupabaseAppUser,
  registerWithSupabase,
  signInWithSupabase,
  signOutSupabase,
} from '../lib/supabase';
import { DEFAULT_USER_PREFERENCES } from '../lib/authProfileEngine';
import { api } from '../services/api';
import type {
  AppUser,
  Area,
  Category,
  Collection,
  Deal,
  Shop,
  StyleTag,
  UserPreferences,
  UserRoleName,
} from '../types/domain';

const ROLE_PRESETS: Record<UserRoleName, AppUser> = {
  guest: {
    id: 'guest-session',
    email: '',
    displayName: 'Guest Explorer',
    handle: 'guest',
    bio: 'Browsing Ho Chi Minh City boutiques without an account. Saved shops stay on this device.',
    role: 'guest',
    city: 'Ho Chi Minh City',
    avatarColor: '#575752',
    isDemoSession: true,
  },
  user: {
    id: 'user-shopper-02',
    email: 'linh.pham@localfit.vn',
    displayName: 'Linh Pham',
    handle: 'linhpham',
    bio: 'Weekend vintage hunter tracking Japanese selvedge, upstairs apartment studios, and under-300k thrift rooms across District 1 and Phu Nhuan.',
    role: 'user',
    city: 'Ho Chi Minh City',
    avatarColor: '#111111',
    joinedAt: '2026-08-14',
    rememberSession: false,
    isDemoSession: true,
  },
  contributor: {
    id: 'user-contributor-01',
    email: 'minh.khanh@localfit.vn',
    displayName: 'Minh Khanh',
    handle: 'minhkhanh.scout',
    bio: 'Saigon field scout documenting alleyway entrances, real rack prices, and opening-hour shifts in District 1, District 3, and Binh Thanh.',
    role: 'contributor',
    city: 'Ho Chi Minh City',
    avatarColor: '#C83E2B',
    joinedAt: '2026-06-02',
    rememberSession: false,
    isDemoSession: true,
  },
  shop_owner: {
    id: 'user-owner-01',
    email: 'studio@tinhtram.vn',
    displayName: 'Tinh Tram Studio',
    handle: 'tinhtram',
    bio: 'Independent Vietnamese pattern studio on Ly Tu Trong sharing small-batch outerwear releases and archive sample hours.',
    role: 'shop_owner',
    city: 'Ho Chi Minh City',
    avatarColor: '#1F3A32',
    joinedAt: '2026-07-19',
    rememberSession: false,
    isDemoSession: true,
  },
  moderator: {
    id: 'user-mod-01',
    email: 'mod@localfit.vn',
    displayName: 'Lan Anh (Moderator)',
    handle: 'lananh.mod',
    bio: 'Community quality reviewer checking storefront coordinates, price accuracy, and edit suggestions.',
    role: 'moderator',
    city: 'Ho Chi Minh City',
    avatarColor: '#3B2F5C',
    joinedAt: '2026-05-10',
    rememberSession: false,
    isDemoSession: true,
  },
  admin: {
    id: 'user-admin-01',
    email: 'ops@localfit.vn',
    displayName: 'Operations Admin',
    handle: 'localfit.ops',
    bio: 'LOCALFIT Ho Chi Minh City directory operations and scout campaign lead.',
    role: 'admin',
    city: 'Ho Chi Minh City',
    avatarColor: '#111111',
    joinedAt: '2026-04-01',
    rememberSession: false,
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
const SAVED_CHECKINS_STORAGE_KEY = 'localfit:saved-checkins:v1';
const USER_COLLECTIONS_STORAGE_KEY = 'localfit:user-collections:v1';
const USER_PREFS_STORAGE_KEY = 'localfit:user-prefs:v1';
const DEMO_PROFILE_STORAGE_KEY = 'localfit:demo-profile:v1';
const DEFAULT_SAVED_SHOP_SLUGS = ['khu-14-vintage-archive', 'tinh-tram-studio'];

function readPersistedSavedCheckins(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_CHECKINS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return [];
  }
}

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

function readPersistedCollections(): Collection[] {
  if (typeof window === 'undefined') return INITIAL_USER_COLLECTIONS;
  try {
    const raw = window.localStorage.getItem(USER_COLLECTIONS_STORAGE_KEY);
    if (!raw) return INITIAL_USER_COLLECTIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_USER_COLLECTIONS;
    return parsed;
  } catch {
    return INITIAL_USER_COLLECTIONS;
  }
}

function readPersistedPreferences(): UserPreferences {
  if (typeof window === 'undefined') return DEFAULT_USER_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(USER_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_USER_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      privacy: { ...DEFAULT_USER_PREFERENCES.privacy, ...(parsed.privacy ?? {}) },
      notifications: { ...DEFAULT_USER_PREFERENCES.notifications, ...(parsed.notifications ?? {}) },
      location: { ...DEFAULT_USER_PREFERENCES.location, ...(parsed.location ?? {}) },
      account: { ...DEFAULT_USER_PREFERENCES.account, ...(parsed.account ?? {}) },
    };
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}

function readPersistedDemoProfile(allowPrivileged: boolean): AppUser {
  if (typeof window === 'undefined') return ROLE_PRESETS.guest;
  try {
    const raw =
      window.sessionStorage.getItem(DEMO_PROFILE_STORAGE_KEY) ??
      window.localStorage.getItem(DEMO_PROFILE_STORAGE_KEY);
    if (!raw) return ROLE_PRESETS.guest;
    const parsed = JSON.parse(raw) as Partial<AppUser>;
    if (!parsed || typeof parsed.role !== 'string' || !(parsed.role in ROLE_PRESETS)) {
      return ROLE_PRESETS.guest;
    }
    const role = parsed.role as UserRoleName;
    if (!allowPrivileged && role !== 'guest' && role !== 'user') {
      return ROLE_PRESETS.guest;
    }
    const base = ROLE_PRESETS[role];
    return {
      ...base,
      id: typeof parsed.id === 'string' ? parsed.id : base.id,
      email: typeof parsed.email === 'string' ? parsed.email : base.email,
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : base.displayName,
      handle: typeof parsed.handle === 'string' ? parsed.handle : base.handle,
      bio: typeof parsed.bio === 'string' ? parsed.bio : base.bio,
      city: typeof parsed.city === 'string' ? parsed.city : base.city,
      avatarColor: typeof parsed.avatarColor === 'string' ? parsed.avatarColor : base.avatarColor,
      joinedAt: typeof parsed.joinedAt === 'string' ? parsed.joinedAt : base.joinedAt,
      rememberSession: Boolean(parsed.rememberSession),
      isDemoSession: true,
    };
  } catch {
    return ROLE_PRESETS.guest;
  }
}

function persistDemoProfile(nextUser: AppUser) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(DEMO_PROFILE_STORAGE_KEY);
    window.localStorage.removeItem(DEMO_PROFILE_STORAGE_KEY);
    if (nextUser.role === 'guest') return;

    // Persist ONLY non-sensitive display metadata for Demo UI preview (never passwords or secrets)
    const serialized = JSON.stringify({
      id: nextUser.id,
      email: nextUser.email,
      displayName: nextUser.displayName,
      handle: nextUser.handle,
      bio: nextUser.bio,
      role: nextUser.role,
      city: nextUser.city,
      avatarColor: nextUser.avatarColor,
      joinedAt: nextUser.joinedAt,
      rememberSession: Boolean(nextUser.rememberSession),
      isDemoSession: true,
    });
    if (nextUser.rememberSession) {
      window.localStorage.setItem(DEMO_PROFILE_STORAGE_KEY, serialized);
    } else {
      window.sessionStorage.setItem(DEMO_PROFILE_STORAGE_KEY, serialized);
    }
  } catch {
    // Ignore private-mode or quota errors
  }
}

interface AppStateContextValue {
  user: AppUser;
  demoSimulationAllowed: boolean;
  setDemoRole: (role: UserRoleName) => boolean;
  signInDemo: (email: string, role?: UserRoleName, rememberSession?: boolean) => void;
  registerDemo: (params: {
    displayName: string;
    username: string;
    email: string;
    rememberSession?: boolean;
    role?: 'user' | 'contributor';
  }) => void;
  updateProfileInfo: (patch: {
    displayName: string;
    handle: string;
    bio: string;
    city: string;
  }) => void;
  signOutDemo: () => void;
  authReady: boolean;
  supabaseConfigured: boolean;
  signInAccount: (
    email: string,
    password: string
  ) => Promise<{ user: AppUser | null; error: string | null }>;
  registerAccount: (params: {
    displayName: string;
    username: string;
    email: string;
    password: string;
  }) => Promise<{ user: AppUser | null; needsEmailConfirmation: boolean; error: string | null }>;
  signOutAccount: () => Promise<void>;
  preferences: UserPreferences;
  updatePreferences: (updater: (prev: UserPreferences) => UserPreferences) => void;
  resetPreferences: () => void;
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
  savedCheckinIds: string[];
  savedCheckinSet: ReadonlySet<string>;
  toggleSaveCheckin: (checkinId: string) => boolean;
  reportedCheckinSet: ReadonlySet<string>;
  markCheckinReported: (checkinId: string) => void;
  claimedTaskIds: string[];
  claimedTaskSet: ReadonlySet<string>;
  toggleClaimTask: (taskId: string) => boolean;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const demoSimulationAllowed = isDemoRoleSimulationAllowed();
  const supabaseConfigured = isSupabaseConfigured();

  const [user, setUser] = useState<AppUser>(() =>
    supabaseConfigured ? ROLE_PRESETS.guest : readPersistedDemoProfile(demoSimulationAllowed)
  );
  const [authReady, setAuthReady] = useState(!supabaseConfigured);
  const [preferences, setPreferences] = useState<UserPreferences>(() => readPersistedPreferences());
  const [shops, setShops] = useState<Shop[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [styles, setStyles] = useState<StyleTag[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [savedShopSlugs, setSavedShopSlugs] = useState<string[]>(() => readPersistedSavedShops());
  const [userCollections, setUserCollections] = useState<Collection[]>(() =>
    readPersistedCollections()
  );
  const [likedCheckinIds, setLikedCheckinIds] = useState<string[]>([]);
  const [savedCheckinIds, setSavedCheckinIds] = useState<string[]>(() =>
    readPersistedSavedCheckins()
  );
  const [reportedCheckinIds, setReportedCheckinIds] = useState<string[]>([]);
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
  const savedCheckinSet = useMemo(() => new Set(savedCheckinIds), [savedCheckinIds]);
  const reportedCheckinSet = useMemo(() => new Set(reportedCheckinIds), [reportedCheckinIds]);
  const claimedTaskSet = useMemo(() => new Set(claimedTaskIds), [claimedTaskIds]);

  const savedShopSetRef = useRef<ReadonlySet<string>>(savedShopSet);
  savedShopSetRef.current = savedShopSet;

  const likedCheckinSetRef = useRef<ReadonlySet<string>>(likedCheckinSet);
  likedCheckinSetRef.current = likedCheckinSet;

  const savedCheckinSetRef = useRef<ReadonlySet<string>>(savedCheckinSet);
  savedCheckinSetRef.current = savedCheckinSet;

  const claimedTaskSetRef = useRef<ReadonlySet<string>>(claimedTaskSet);
  claimedTaskSetRef.current = claimedTaskSet;

  const reloadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const [shopsRes, taxRes, dealsRes] = await Promise.all([
        api.getShops({ limit: 100, offset: 0 }),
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

  useEffect(() => {
    if (!supabaseConfigured) {
      setAuthReady(true);
      return;
    }
    const client = getSupabaseClient();
    if (!client) {
      setAuthReady(true);
      return;
    }

    let cancelled = false;
    const applySession = async () => {
      const realUser = await loadSupabaseAppUser(client).catch(() => null);
      if (cancelled) return;
      setUser(realUser ?? ROLE_PRESETS.guest);
      setAuthReady(true);
    };
    void applySession();

    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        if (!cancelled) {
          setUser(ROLE_PRESETS.guest);
          setAuthReady(true);
        }
        return;
      }
      void applySession();
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [supabaseConfigured]);

  const setDemoRole = useCallback(
    (role: UserRoleName) => {
      // Real Supabase sessions take precedence over demo role simulation.
      if (supabaseConfigured) {
        return false;
      }
      // Strictly block privileged demo role simulation in production builds
      if (!demoSimulationAllowed && role !== 'guest') {
        return false;
      }
      const nextUser = { ...ROLE_PRESETS[role], isDemoSession: true };
      setUser(nextUser);
      persistDemoProfile(nextUser);
      return true;
    },
    [demoSimulationAllowed, supabaseConfigured]
  );

  const signInDemo = useCallback(
    (email: string, role: UserRoleName = 'user', rememberSession = false) => {
      if (supabaseConfigured) return;
      const safeRole: UserRoleName =
        !demoSimulationAllowed && (role === 'admin' || role === 'moderator') ? 'user' : role;
      const base = ROLE_PRESETS[safeRole];
      const localPart = email.split('@')[0] || base.handle;
      const cleanName = localPart.replace(/[._-]+/g, ' ').trim() || base.displayName;
      const nextUser: AppUser = {
        ...base,
        email: email.trim(),
        displayName: cleanName.replace(/\b\w/g, (m) => m.toUpperCase()),
        handle: localPart.toLowerCase().replace(/[^a-z0-9._-]/g, '') || base.handle,
        rememberSession,
        isDemoSession: true,
      };
      setUser(nextUser);
      persistDemoProfile(nextUser);
    },
    [demoSimulationAllowed, supabaseConfigured]
  );

  const registerDemo = useCallback(
    (params: {
      displayName: string;
      username: string;
      email: string;
      rememberSession?: boolean;
      role?: 'user' | 'contributor';
    }) => {
      if (supabaseConfigured) return;
      const targetRole: UserRoleName =
        params.role === 'contributor' && demoSimulationAllowed ? 'contributor' : 'user';
      const nextUser: AppUser = {
        id: `demo-${targetRole}-${Date.now().toString(36)}`,
        email: params.email.trim(),
        displayName: params.displayName.trim(),
        handle: params.username.trim().toLowerCase(),
        bio:
          targetRole === 'contributor'
            ? 'Saigon field contributor documenting hidden alleyway boutiques, real rack prices, and verified storefront hours.'
            : 'Exploring independent vintage, thrift, and local brand storefronts across Ho Chi Minh City.',
        role: targetRole,
        city: 'Ho Chi Minh City',
        avatarColor: targetRole === 'contributor' ? '#C83E2B' : '#111111',
        joinedAt: new Date().toISOString().slice(0, 10),
        rememberSession: Boolean(params.rememberSession),
        isDemoSession: true,
      };
      setUser(nextUser);
      persistDemoProfile(nextUser);
    },
    [demoSimulationAllowed, supabaseConfigured]
  );

  const updateProfileInfo = useCallback(
    (patch: { displayName: string; handle: string; bio: string; city: string }) => {
      setUser((prev) => {
        const nextUser: AppUser = {
          ...prev,
          displayName: patch.displayName.trim(),
          handle: patch.handle.trim().toLowerCase(),
          bio: patch.bio.trim(),
          city: patch.city.trim(),
        };
        if (nextUser.isDemoSession) {
          persistDemoProfile(nextUser);
        } else {
          const client = getSupabaseClient();
          if (client) {
            void client
              .from('profiles')
              .update({
                display_name: nextUser.displayName,
                handle: nextUser.handle,
                bio: nextUser.bio,
                city: nextUser.city,
              })
              .eq('id', nextUser.id);
          }
        }
        return nextUser;
      });
    },
    []
  );

  const signOutAccount = useCallback(async () => {
    if (supabaseConfigured) {
      await signOutSupabase().catch(() => undefined);
    }
    setUser(ROLE_PRESETS.guest);
    persistDemoProfile(ROLE_PRESETS.guest);
  }, [supabaseConfigured]);

  const signOutDemo = useCallback(() => {
    void signOutAccount();
  }, [signOutAccount]);

  const signInAccount = useCallback(
    async (email: string, password: string) => {
      if (!supabaseConfigured) {
        return { user: null, error: 'Supabase is not configured.' };
      }
      const result = await signInWithSupabase(email, password);
      if (result.user) setUser(result.user);
      return {
        user: result.user,
        error: result.error ? result.error.message : null,
      };
    },
    [supabaseConfigured]
  );

  const registerAccount = useCallback(
    async (params: {
      displayName: string;
      username: string;
      email: string;
      password: string;
    }) => {
      if (!supabaseConfigured) {
        return {
          user: null,
          needsEmailConfirmation: false,
          error: 'Supabase is not configured.',
        };
      }
      const result = await registerWithSupabase(params);
      if (result.user) setUser(result.user);
      return {
        user: result.user,
        needsEmailConfirmation: result.needsEmailConfirmation,
        error: result.error ? result.error.message : null,
      };
    },
    [supabaseConfigured]
  );

  const updatePreferences = useCallback(
    (updater: (prev: UserPreferences) => UserPreferences) => {
      setPreferences((prev) => {
        const next = updater(prev);
        try {
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(USER_PREFS_STORAGE_KEY, JSON.stringify(next));
          }
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    []
  );

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_USER_PREFERENCES);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(USER_PREFS_STORAGE_KEY, JSON.stringify(DEFAULT_USER_PREFERENCES));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const toggleSaveShop = useCallback(
    (slug: string) => {
      const willSave = !savedShopSetRef.current.has(slug);
      setSavedShopSlugs((prev) => {
        const next = willSave ? [...prev, slug] : prev.filter((item) => item !== slug);
        try {
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(SAVED_SHOPS_STORAGE_KEY, JSON.stringify(next));
          }
        } catch {
          // Ignore storage quota or private-mode errors
        }
        return next;
      });
      // Real sessions persist saved shops server-side; demo/guest stays local.
      if (!user.isDemoSession) {
        void api.setSavedShop(slug, willSave).catch(() => undefined);
      }
    },
    [user.isDemoSession]
  );

  useEffect(() => {
    if (user.isDemoSession) return;
    let cancelled = false;
    void api
      .getSavedShops()
      .then((res) => {
        if (!cancelled) setSavedShopSlugs(res.savedShopSlugs);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user.id, user.isDemoSession]);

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
      setUserCollections((prev) => {
        const next = [created, ...prev];
        try {
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(USER_COLLECTIONS_STORAGE_KEY, JSON.stringify(next));
          }
        } catch {
          // Ignore quota errors
        }
        return next;
      });
      return created;
    },
    [user.displayName]
  );

  const toggleShopInCollection = useCallback((collectionId: string, shopSlug: string) => {
    setUserCollections((prev) => {
      const next = prev.map((col) => {
        if (col.id !== collectionId) return col;
        const exists = col.shopSlugs.includes(shopSlug);
        return {
          ...col,
          shopSlugs: exists
            ? col.shopSlugs.filter((s) => s !== shopSlug)
            : [...col.shopSlugs, shopSlug],
          updatedAt: new Date().toISOString().slice(0, 10),
        };
      });
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(USER_COLLECTIONS_STORAGE_KEY, JSON.stringify(next));
        }
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  const toggleLocalCheckinLike = useCallback((checkinId: string) => {
    const alreadyLiked = likedCheckinSetRef.current.has(checkinId);
    setLikedCheckinIds((prev) =>
      prev.includes(checkinId) ? prev.filter((id) => id !== checkinId) : [...prev, checkinId]
    );
    return !alreadyLiked;
  }, []);

  const toggleSaveCheckin = useCallback((checkinId: string) => {
    const alreadySaved = savedCheckinSetRef.current.has(checkinId);
    setSavedCheckinIds((prev) => {
      const next = prev.includes(checkinId)
        ? prev.filter((id) => id !== checkinId)
        : [checkinId, ...prev];
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(SAVED_CHECKINS_STORAGE_KEY, JSON.stringify(next));
        }
      } catch {
        // Ignore quota errors
      }
      return next;
    });
    return !alreadySaved;
  }, []);

  const markCheckinReported = useCallback((checkinId: string) => {
    setReportedCheckinIds((prev) => (prev.includes(checkinId) ? prev : [...prev, checkinId]));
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
      registerDemo,
      updateProfileInfo,
      signOutDemo,
      authReady,
      supabaseConfigured,
      signInAccount,
      registerAccount,
      signOutAccount,
      preferences,
      updatePreferences,
      resetPreferences,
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
      savedCheckinIds,
      savedCheckinSet,
      toggleSaveCheckin,
      reportedCheckinSet,
      markCheckinReported,
      claimedTaskIds,
      claimedTaskSet,
      toggleClaimTask,
    }),
    [
      user,
      demoSimulationAllowed,
      setDemoRole,
      signInDemo,
      registerDemo,
      updateProfileInfo,
      signOutDemo,
      authReady,
      supabaseConfigured,
      signInAccount,
      registerAccount,
      signOutAccount,
      preferences,
      updatePreferences,
      resetPreferences,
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
      savedCheckinIds,
      savedCheckinSet,
      toggleSaveCheckin,
      reportedCheckinSet,
      markCheckinReported,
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
