import type { ShopClaimRecord, UserRoleName } from '../src/types/domain';
import {
  isServerDemoAdminAllowed,
  isServerSupabaseConfigured,
  type ServerEnv,
} from './env';

export interface AuthPrincipal {
  id: string;
  email: string;
  displayName: string;
  roles: UserRoleName[];
  source: 'supabase' | 'demo';
}

export type AuthResult =
  | { ok: true; principal: AuthPrincipal }
  | { ok: false; status: number; error: string };

export interface AuthRequestLike {
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface AuthResponseLike {
  status: (code: number) => { json: (body: { error: string }) => unknown };
}

export interface AuthOptions {
  demoFallbackRole?: UserRoleName;
  fetchFn?: typeof fetch;
}

const VALID_ROLES: UserRoleName[] = [
  'guest',
  'user',
  'contributor',
  'shop_owner',
  'moderator',
  'admin',
];

const DEMO_PRINCIPALS: Record<
  UserRoleName,
  { id: string; email: string; displayName: string }
> = {
  guest: { id: 'guest-session', email: '', displayName: 'Guest Explorer' },
  user: { id: 'user-shopper-02', email: 'linh.pham@localfit.vn', displayName: 'Linh Pham' },
  contributor: {
    id: 'user-contributor-01',
    email: 'minh.khanh@localfit.vn',
    displayName: 'Minh Khanh',
  },
  shop_owner: {
    id: 'user-owner-01',
    email: 'studio@tinhtram.vn',
    displayName: 'Tinh Tram Studio',
  },
  moderator: { id: 'user-mod-01', email: 'mod@localfit.vn', displayName: 'Lan Anh (Moderator)' },
  admin: { id: 'user-admin-01', email: 'ops@localfit.vn', displayName: 'Operations Admin' },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readBodyString(body: unknown, key: string): string {
  if (!isRecord(body)) return '';
  const value = body[key];
  return typeof value === 'string' ? value.trim() : '';
}

export function extractBearerToken(
  authorization: string | string[] | undefined
): string | null {
  const header = Array.isArray(authorization) ? authorization[0] : authorization;
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  return token ? token : null;
}

export function hasAnyRole(principal: AuthPrincipal, allowedRoles: UserRoleName[]): boolean {
  return principal.roles.some((role) => allowedRoles.includes(role));
}

export function resolveDemoPrincipal(
  body: unknown,
  fallbackRole: UserRoleName = 'user'
): AuthPrincipal {
  const roleCandidate = readBodyString(body, 'actorRole') || readBodyString(body, 'reviewerRole');
  const role = VALID_ROLES.includes(roleCandidate as UserRoleName)
    ? (roleCandidate as UserRoleName)
    : fallbackRole;
  const base = DEMO_PRINCIPALS[role];
  const idCandidate =
    readBodyString(body, 'reviewerId') ||
    readBodyString(body, 'userId') ||
    readBodyString(body, 'submittedBy');
  const displayCandidate =
    readBodyString(body, 'actorName') ||
    readBodyString(body, 'userName') ||
    readBodyString(body, 'submittedByName');

  return {
    id: idCandidate ? idCandidate.slice(0, 120) : base.id,
    email: base.email,
    displayName: displayCandidate ? displayCandidate.slice(0, 80) : base.displayName,
    roles: [role],
    source: 'demo',
  };
}

async function fetchJson(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const response = await fetchFn(url, {
    ...init,
    signal: AbortSignal.timeout(4500),
  });
  const data = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, data };
}

export async function verifySupabasePrincipal(
  token: string,
  env: ServerEnv,
  fetchFn: typeof fetch = fetch
): Promise<AuthResult> {
  if (!isServerSupabaseConfigured(env)) {
    return { ok: false, status: 503, error: 'Authentication is not configured.' };
  }

  const baseUrl = env.VITE_SUPABASE_URL.replace(/\/+$/, '');
  let userResult: { ok: boolean; status: number; data: unknown };
  try {
    userResult = await fetchJson(fetchFn, `${baseUrl}/auth/v1/user`, {
      headers: {
        apikey: env.VITE_SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    return { ok: false, status: 503, error: 'Authentication verification is unavailable.' };
  }

  if (!userResult.ok || !isRecord(userResult.data)) {
    return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
  }

  const userId = typeof userResult.data.id === 'string' ? userResult.data.id : '';
  if (!userId) {
    return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
  }

  const email = typeof userResult.data.email === 'string' ? userResult.data.email : '';
  const metadata = isRecord(userResult.data.user_metadata) ? userResult.data.user_metadata : {};
  const displayName =
    (typeof metadata.display_name === 'string' && metadata.display_name.trim()) ||
    (typeof metadata.full_name === 'string' && metadata.full_name.trim()) ||
    (typeof metadata.name === 'string' && metadata.name.trim()) ||
    (email ? email.split('@')[0] : 'LOCALFIT User');

  let roles: UserRoleName[] = [];
  try {
    const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY.trim();
    const roleResult = await fetchJson(
      fetchFn,
      `${baseUrl}/rest/v1/user_roles?select=role&user_id=eq.${encodeURIComponent(userId)}`,
      {
        headers: {
          apikey: serviceKey || env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${serviceKey || token}`,
        },
      }
    );
    if (roleResult.ok && Array.isArray(roleResult.data)) {
      roles = roleResult.data
        .map((row) => (isRecord(row) && typeof row.role === 'string' ? row.role : ''))
        .filter((role): role is UserRoleName => VALID_ROLES.includes(role as UserRoleName));
      if (roles.length === 0) roles = ['user'];
    }
  } catch {
    roles = [];
  }

  return {
    ok: true,
    principal: {
      id: userId,
      email,
      displayName: String(displayName).slice(0, 80),
      roles,
      source: 'supabase',
    },
  };
}

export async function authenticateRequest(
  req: AuthRequestLike,
  env: ServerEnv,
  options: AuthOptions = {}
): Promise<AuthResult> {
  const token = extractBearerToken(req.headers.authorization);
  if (token) {
    return verifySupabasePrincipal(token, env, options.fetchFn);
  }

  if (isServerDemoAdminAllowed(env)) {
    return {
      ok: true,
      principal: resolveDemoPrincipal(req.body, options.demoFallbackRole ?? 'user'),
    };
  }

  return { ok: false, status: 401, error: 'Authentication required.' };
}

export async function authenticateOptional(
  req: AuthRequestLike,
  env: ServerEnv,
  options: AuthOptions = {}
): Promise<AuthResult | { ok: true; principal: null }> {
  const token = extractBearerToken(req.headers.authorization);
  if (!token && !isServerDemoAdminAllowed(env)) {
    return { ok: true, principal: null };
  }
  return authenticateRequest(req, env, options);
}

export async function authorizeRequest(
  req: AuthRequestLike,
  res: AuthResponseLike,
  env: ServerEnv,
  allowedRoles: UserRoleName[],
  options: AuthOptions = {}
): Promise<AuthPrincipal | null> {
  const result = await authenticateRequest(req, env, options);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return null;
  }
  if (!hasAnyRole(result.principal, allowedRoles)) {
    res.status(403).json({ error: 'You do not have permission to perform this action.' });
    return null;
  }
  return result.principal;
}

export function canManageClaimedShop(
  principal: AuthPrincipal,
  shop: { slug: string; isClaimed: boolean },
  claims: ShopClaimRecord[]
): boolean {
  if (hasAnyRole(principal, ['admin'])) return true;
  if (!hasAnyRole(principal, ['shop_owner']) || !shop.isClaimed) return false;
  if (principal.source === 'demo') return true;
  const email = principal.email.trim().toLowerCase();
  if (!email) return false;
  return claims.some(
    (claim) =>
      claim.shopSlug === shop.slug &&
      claim.status === 'approved' &&
      claim.workEmail.trim().toLowerCase() === email
  );
}
