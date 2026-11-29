import type { UserRoleName } from '../types/domain';

export type PortalGroup = 'public' | 'user' | 'contributor' | 'admin' | 'business';

export interface RouteSpec {
  path: string;
  label: string;
  portal: PortalGroup;
  requiredRoles: UserRoleName[];
  implementedStatus: 'functional' | 'foundation_scaffold';
  description: string;
}

export const ROUTE_REGISTRY: RouteSpec[] = [
  // PUBLIC (17)
  { path: '/', label: 'Home', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Editorial storefront and HCMC fashion discovery landing page.' },
  { path: '/discover', label: 'Discover', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Curated discovery feed by category, style, price tier, and district.' },
  { path: '/map', label: 'Map', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Interactive MapLibre GL JS + Geoapify shop map with clustering and bottom sheet.' },
  { path: '/shops', label: 'Shops', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Searchable Ho Chi Minh City clothing shop directory.' },
  { path: '/shop/:slug', label: 'Shop Profile', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Full shop profile with gallery, hours, price observations, check-ins, and directions.' },
  { path: '/category/:slug', label: 'Category', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Category-filtered directory (vintage, thrift, secondhand, streetwear, local-brand, avant-garde).' },
  { path: '/style/:slug', label: 'Style', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Style-filtered directory (workwear, y2k, archive, gorpcore, minimalism, etc.).' },
  { path: '/area/:slug', label: 'Area', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'District and neighborhood fashion guide in Ho Chi Minh City.' },
  { path: '/collections', label: 'Collections', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Curated community and editorial shop collections.' },
  { path: '/deals', label: 'Deals', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Verified in-store drops, archive sales, and partner offers.' },
  { path: '/routes', label: 'Shopping Routes', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Multi-stop Saigon shopping itineraries with external map links.' },
  { path: '/checkins', label: 'Community Check-ins', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Recent GPS and community check-in feed across Ho Chi Minh City.' },
  { path: '/contributors', label: 'Contributors', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Contributor network overview, verification standards, and open campaigns.' },
  { path: '/submit-shop', label: 'Submit Shop', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Validated shop submission form wired to moderation queue.' },
  { path: '/about', label: 'About', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'About LOCALFIT and our Ho Chi Minh City editorial methodology.' },
  { path: '/privacy', label: 'Privacy Policy', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Location, account, and community data privacy commitments.' },
  { path: '/terms', label: 'Terms of Service', portal: 'public', requiredRoles: [], implementedStatus: 'functional', description: 'Platform terms, contributor campaign rules, and business listings policy.' },

  // USER (8)
  { path: '/login', label: 'Sign In', portal: 'user', requiredRoles: [], implementedStatus: 'functional', description: 'Supabase Auth sign-in foundation with preview role switcher.' },
  { path: '/register', label: 'Create Account', portal: 'user', requiredRoles: [], implementedStatus: 'functional', description: 'Supabase Auth registration flow and profile onboarding.' },
  { path: '/profile', label: 'Profile Overview', portal: 'user', requiredRoles: ['user', 'contributor', 'shop_owner', 'moderator', 'admin'], implementedStatus: 'functional', description: 'User fashion profile, saved summary, and check-in history.' },
  { path: '/profile/saved', label: 'Saved Shops', portal: 'user', requiredRoles: ['user', 'contributor', 'shop_owner', 'moderator', 'admin'], implementedStatus: 'functional', description: 'User saved boutiques with quick map jump.' },
  { path: '/profile/checkins', label: 'My Check-ins', portal: 'user', requiredRoles: ['user', 'contributor', 'shop_owner', 'moderator', 'admin'], implementedStatus: 'functional', description: 'Personal visit log and check-in notes.' },
  { path: '/profile/collections', label: 'My Collections', portal: 'user', requiredRoles: ['user', 'contributor', 'shop_owner', 'moderator', 'admin'], implementedStatus: 'foundation_scaffold', description: 'Custom curated shop lists managed by the user.' },
  { path: '/profile/badges', label: 'Badges', portal: 'user', requiredRoles: ['user', 'contributor', 'shop_owner', 'moderator', 'admin'], implementedStatus: 'foundation_scaffold', description: 'District explorer and verified contributor milestones.' },
  { path: '/profile/settings', label: 'Settings', portal: 'user', requiredRoles: ['user', 'contributor', 'shop_owner', 'moderator', 'admin'], implementedStatus: 'foundation_scaffold', description: 'Account preferences, notification controls, and privacy settings.' },

  // CONTRIBUTOR (5)
  { path: '/contributor/dashboard', label: 'Contributor Dashboard', portal: 'contributor', requiredRoles: ['contributor', 'admin'], implementedStatus: 'functional', description: 'Contributor overview separating points ledger from campaign monetary rewards.' },
  { path: '/contributor/tasks', label: 'Tasks', portal: 'contributor', requiredRoles: ['contributor', 'admin'], implementedStatus: 'functional', description: 'Assigned and open Ho Chi Minh City field verification tasks.' },
  { path: '/contributor/submissions', label: 'Submissions', portal: 'contributor', requiredRoles: ['contributor', 'admin'], implementedStatus: 'functional', description: 'Submitted shop records with moderation status and reviewer feedback.' },
  { path: '/contributor/rewards', label: 'Points & Rewards', portal: 'contributor', requiredRoles: ['contributor', 'admin'], implementedStatus: 'functional', description: 'Strict dual-ledger view: community points vs. verified campaign payouts.' },
  { path: '/contributor/campaigns', label: 'Campaigns', portal: 'contributor', requiredRoles: ['contributor', 'admin'], implementedStatus: 'functional', description: 'Active paid data-collection campaigns with budget caps and eligibility.' },

  // ADMIN (16)
  { path: '/admin', label: 'Admin Overview', portal: 'admin', requiredRoles: ['admin', 'moderator'], implementedStatus: 'functional', description: 'Operations control center across shops, contributors, and moderation queues.' },
  { path: '/admin/shops', label: 'Shops', portal: 'admin', requiredRoles: ['admin', 'moderator'], implementedStatus: 'functional', description: 'Published, draft, and archived Ho Chi Minh City shop inventory.' },
  { path: '/admin/users', label: 'Users', portal: 'admin', requiredRoles: ['admin'], implementedStatus: 'foundation_scaffold', description: 'Registered accounts and user_roles assignment audit.' },
  { path: '/admin/contributors', label: 'Contributors', portal: 'admin', requiredRoles: ['admin', 'moderator'], implementedStatus: 'foundation_scaffold', description: 'Active field contributors, accuracy tiers, and standing.' },
  { path: '/admin/applications', label: 'Applications', portal: 'admin', requiredRoles: ['admin', 'moderator'], implementedStatus: 'foundation_scaffold', description: 'Incoming contributor network applications awaiting review.' },
  { path: '/admin/invitations', label: 'Invitations', portal: 'admin', requiredRoles: ['admin'], implementedStatus: 'foundation_scaffold', description: 'Invite tokens for curated Saigon scouts and archivists.' },
  { path: '/admin/campaigns', label: 'Campaigns', portal: 'admin', requiredRoles: ['admin'], implementedStatus: 'functional', description: 'Paid data-collection campaign configuration and budget caps.' },
  { path: '/admin/tasks', label: 'Tasks', portal: 'admin', requiredRoles: ['admin', 'moderator'], implementedStatus: 'foundation_scaffold', description: 'District verification tasks and assignment lifecycle.' },
  { path: '/admin/submissions', label: 'Submissions', portal: 'admin', requiredRoles: ['admin', 'moderator'], implementedStatus: 'functional', description: 'Shop submission moderation queue with anti-self-approval enforcement.' },
  { path: '/admin/checkins', label: 'Check-ins', portal: 'admin', requiredRoles: ['admin', 'moderator'], implementedStatus: 'foundation_scaffold', description: 'Community check-in stream and GPS anomaly review.' },
  { path: '/admin/reviews', label: 'Reviews', portal: 'admin', requiredRoles: ['admin', 'moderator'], implementedStatus: 'foundation_scaffold', description: 'Shop review moderation and policy compliance queue.' },
  { path: '/admin/reports', label: 'Reports', portal: 'admin', requiredRoles: ['admin', 'moderator'], implementedStatus: 'foundation_scaffold', description: 'Flagged check-ins, inaccurate hours, and user safety reports.' },
  { path: '/admin/rewards', label: 'Rewards Ledger', portal: 'admin', requiredRoles: ['admin'], implementedStatus: 'functional', description: 'Audit log separating contributor_points_ledger and contributor_reward_ledger.' },
  { path: '/admin/payouts', label: 'Payouts', portal: 'admin', requiredRoles: ['admin'], implementedStatus: 'foundation_scaffold', description: 'Approved payout_transactions settlement queue (no fake balances).' },
  { path: '/admin/data-quality', label: 'Data Quality', portal: 'admin', requiredRoles: ['admin', 'moderator'], implementedStatus: 'functional', description: 'Coordinate checks, stale opening hours, and price observation freshness.' },
  { path: '/admin/settings', label: 'Settings', portal: 'admin', requiredRoles: ['admin'], implementedStatus: 'functional', description: 'Environment health, map provider status, and Supabase integration checks.' },

  // BUSINESS (5)
  { path: '/business/claim', label: 'Claim Shop', portal: 'business', requiredRoles: [], implementedStatus: 'functional', description: 'Shop owner verification request flow to claim an existing listing.' },
  { path: '/business/dashboard', label: 'Business Dashboard', portal: 'business', requiredRoles: ['shop_owner', 'admin'], implementedStatus: 'functional', description: 'Shop owner overview of listing completeness and community engagement.' },
  { path: '/business/profile', label: 'Shop Profile Editor', portal: 'business', requiredRoles: ['shop_owner', 'admin'], implementedStatus: 'foundation_scaffold', description: 'Manage verified hours, storefront photography, and social channels.' },
  { path: '/business/deals', label: 'Drops & Deals', portal: 'business', requiredRoles: ['shop_owner', 'admin'], implementedStatus: 'foundation_scaffold', description: 'Publish verified in-store archive drops and community perks.' },
  { path: '/business/analytics', label: 'Analytics', portal: 'business', requiredRoles: ['shop_owner', 'admin'], implementedStatus: 'foundation_scaffold', description: 'Map impressions, profile views, saves, and direction clicks.' },
];

export function getRoutesByPortal(portal: PortalGroup): RouteSpec[] {
  return ROUTE_REGISTRY.filter((route) => route.portal === portal);
}
