import { z } from 'zod';
import type { UserPreferences } from '../types/domain';

export const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'guest',
  'localfit',
  'moderator',
  'mod',
  'root',
  'support',
  'system',
  'staff',
]);

export const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{1,22}[a-z0-9]$/;

export function sanitizeUsernameInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/\s+/g, '');
}

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address.')
    .email('Enter a valid email address (for example, name@example.com).'),
  password: z
    .string()
    .min(1, 'Enter your password.')
    .min(8, 'Password must be at least 8 characters.'),
  rememberSession: z.boolean().default(false),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter the email address linked to your account.')
    .email('Enter a valid email address.'),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const registerSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, 'Display name must be at least 2 characters.')
      .max(60, 'Display name must be 60 characters or fewer.'),
    username: z
      .string()
      .transform(sanitizeUsernameInput)
      .refine((v) => v.length >= 3, 'Username must be at least 3 characters.')
      .refine((v) => v.length <= 24, 'Username must be 24 characters or fewer.')
      .refine(
        (v) => USERNAME_REGEX.test(v),
        'Use lowercase letters, numbers, dots, hyphens, or underscores (start and end with a letter or number).'
      )
      .refine((v) => !RESERVED_USERNAMES.has(v), 'That username is reserved. Please choose another.'),
    email: z
      .string()
      .trim()
      .min(1, 'Enter an email address.')
      .email('Enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password is too long.')
      .refine((v) => /[A-Za-z]/.test(v), 'Include at least one letter in your password.')
      .refine((v) => /\d/.test(v), 'Include at least one number in your password.'),
    confirmPassword: z.string().min(1, 'Confirm your password.'),
    termsAccepted: z
      .boolean()
      .refine((v) => v === true, 'You must accept the Terms of Service and Privacy Policy to create an account.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export const personalInfoSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters.')
    .max(60, 'Display name must be 60 characters or fewer.'),
  handle: z
    .string()
    .transform(sanitizeUsernameInput)
    .refine((v) => v.length >= 3, 'Username must be at least 3 characters.')
    .refine((v) => v.length <= 24, 'Username must be 24 characters or fewer.')
    .refine(
      (v) => USERNAME_REGEX.test(v),
      'Use lowercase letters, numbers, dots, hyphens, or underscores.'
    )
    .refine((v) => !RESERVED_USERNAMES.has(v), 'That username is reserved.'),
  bio: z.string().trim().max(240, 'Bio must be 240 characters or fewer.'),
  city: z.string().trim().min(2, 'Enter your city.').max(80),
});

export type PersonalInfoInput = z.infer<typeof personalInfoSchema>;

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Empty' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  checks: {
    minLength: boolean;
    hasLetter: boolean;
    hasNumber: boolean;
    hasMixedOrSymbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return {
      score: 0,
      label: 'Empty',
      checks: {
        minLength: false,
        hasLetter: false,
        hasNumber: false,
        hasMixedOrSymbol: false,
      },
    };
  }
  const minLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasMixedOrSymbol =
    (/[A-Z]/.test(password) && /[a-z]/.test(password)) || /[^A-Za-z0-9]/.test(password);

  const raw =
    (minLength ? 1 : 0) +
    (hasLetter ? 1 : 0) +
    (hasNumber ? 1 : 0) +
    (hasMixedOrSymbol && password.length >= 10 ? 1 : 0);

  const score = Math.min(4, Math.max(1, raw)) as 1 | 2 | 3 | 4;
  const labelMap: Record<1 | 2 | 3 | 4, PasswordStrengthResult['label']> = {
    1: 'Weak',
    2: 'Fair',
    3: 'Good',
    4: 'Strong',
  };

  return {
    score,
    label: labelMap[score],
    checks: { minLength, hasLetter, hasNumber, hasMixedOrSymbol },
  };
}

export function buildAvatarInitials(displayName: string): string {
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'LF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export interface ExplorerBadge {
  id: string;
  title: string;
  category: 'Discovery' | 'Curation' | 'Community' | 'Neighborhoods';
  requirement: string;
  unlocked: boolean;
  current: number;
  target: number;
  percent: number;
  progressLabel: string;
}

export function computeExplorerBadges(params: {
  savedCount: number;
  collectionsCount: number;
  checkinsCount: number;
  distinctSavedDistricts: number;
}): ExplorerBadge[] {
  const defs: Array<{
    id: string;
    title: string;
    category: ExplorerBadge['category'];
    requirement: string;
    current: number;
    target: number;
    unit: string;
  }> = [
    {
      id: 'badge-rack-collector',
      title: 'Saigon Rack Collector',
      category: 'Discovery',
      requirement: 'Save 2 or more independent boutiques across Ho Chi Minh City.',
      current: params.savedCount,
      target: 2,
      unit: 'shops',
    },
    {
      id: 'badge-list-curator',
      title: 'Personal List Curator',
      category: 'Curation',
      requirement: 'Build at least 1 curated personal shopping collection.',
      current: params.collectionsCount,
      target: 1,
      unit: 'list',
    },
    {
      id: 'badge-alleyway-logger',
      title: 'Alleyway Field Logger',
      category: 'Community',
      requirement: 'Record 3 community check-ins with entrance or restock notes.',
      current: params.checkinsCount,
      target: 3,
      unit: 'check-ins',
    },
    {
      id: 'badge-district-hopper',
      title: 'Cross-District Explorer',
      category: 'Neighborhoods',
      requirement: 'Save stores across 3 different Saigon districts.',
      current: params.distinctSavedDistricts,
      target: 3,
      unit: 'districts',
    },
    {
      id: 'badge-five-saves',
      title: 'Weekend Route Ready',
      category: 'Discovery',
      requirement: 'Bookmark 5 stores to map a full weekend Saigon fashion run.',
      current: params.savedCount,
      target: 5,
      unit: 'shops',
    },
  ];

  return defs.map((d) => {
    const clamped = Math.min(d.current, d.target);
    const percent = Math.round((clamped / d.target) * 100);
    const unlocked = d.current >= d.target;
    return {
      id: d.id,
      title: d.title,
      category: d.category,
      requirement: d.requirement,
      unlocked,
      current: clamped,
      target: d.target,
      percent,
      progressLabel: unlocked ? 'Unlocked' : `${clamped} / ${d.target} ${d.unit}`,
    };
  });
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  privacy: {
    profileVisibility: 'community',
    showSavedPublicly: false,
    showCheckinsOnProfile: true,
    allowContributorMentions: true,
  },
  notifications: {
    weeklySaigonDigest: true,
    savedShopDrops: true,
    checkinReplies: true,
    contributorUpdates: false,
  },
  location: {
    permission: 'not_requested',
    defaultDistrict: 'district-1',
    distanceUnit: 'km',
    autoCenterMap: true,
  },
  account: {
    language: 'en',
    priceDisplay: 'compact_vnd',
    defaultStartView: 'discover',
  },
};

export function extractFieldErrors(error: z.ZodError): Record<string, string> {
  const map: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!map[key]) {
      map[key] = issue.message;
    }
  }
  return map;
}
