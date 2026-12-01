import type { AppUser, UserRoleName } from '../types/domain';

export interface SupabaseUserLike {
  id: string;
  email?: string | null;
  created_at?: string;
  user_metadata?: Record<string, unknown> | null;
}

export interface ProfileRowLike {
  id: string;
  handle?: string | null;
  display_name?: string | null;
  bio?: string | null;
  city?: string | null;
  district?: string | null;
  created_at?: string | null;
}

export interface RoleRowLike {
  role?: string | null;
}

const ROLE_PRIORITY: UserRoleName[] = [
  'admin',
  'moderator',
  'shop_owner',
  'contributor',
  'user',
  'guest',
];

const AVATAR_COLORS = ['#111111', '#C83E2B', '#1F3A32', '#3B2F5C', '#8A5A2B', '#24506B'];

function metadataString(user: SupabaseUserLike, key: string): string {
  const value = user.user_metadata?.[key];
  return typeof value === 'string' ? value.trim() : '';
}

export function sanitizeHandle(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 40);
}

export function pickPrimaryRole(roles: Array<string | null | undefined>): UserRoleName {
  const normalized = new Set(
    roles.filter((role): role is string => typeof role === 'string').map((role) => role.trim())
  );
  for (const role of ROLE_PRIORITY) {
    if (normalized.has(role)) return role;
  }
  return 'user';
}

export function avatarColorForUser(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function mapSupabaseSessionToAppUser(
  user: SupabaseUserLike,
  profile: ProfileRowLike | null,
  roles: RoleRowLike[]
): AppUser {
  const email = (user.email ?? '').trim();
  const emailHandle = sanitizeHandle(email.split('@')[0] ?? '');
  const handle =
    sanitizeHandle(profile?.handle ?? '') ||
    sanitizeHandle(metadataString(user, 'username')) ||
    emailHandle ||
    `user-${user.id.slice(0, 8)}`;
  const displayName =
    (profile?.display_name ?? '').trim() ||
    metadataString(user, 'display_name') ||
    metadataString(user, 'full_name') ||
    metadataString(user, 'name') ||
    handle;
  const joinedAt = (profile?.created_at ?? user.created_at ?? '').slice(0, 10) || undefined;

  return {
    id: user.id,
    email,
    displayName,
    handle,
    bio: (profile?.bio ?? '').trim(),
    role: pickPrimaryRole(roles.map((row) => row.role)),
    city: (profile?.city ?? '').trim() || 'Ho Chi Minh City',
    avatarColor: avatarColorForUser(user.id),
    joinedAt,
    rememberSession: true,
    isDemoSession: false,
  };
}
