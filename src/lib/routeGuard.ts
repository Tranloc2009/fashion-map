import { ROUTE_REGISTRY } from '../config/routes';
import type { UserRoleName } from '../types/domain';

export type RouteAccessDecision =
  | { allowed: true }
  | { allowed: false; redirectTo: '/login' | '/' };

const AUTHENTICATED_ROLES: UserRoleName[] = [
  'user',
  'contributor',
  'shop_owner',
  'moderator',
  'admin',
];

export function getRequiredRolesForPath(pathname: string): UserRoleName[] {
  const exact = ROUTE_REGISTRY.find((route) => route.path === pathname);
  if (exact) return exact.requiredRoles;

  if (pathname === '/business/claim') return [];
  if (pathname.startsWith('/contributors')) return [];
  if (pathname.startsWith('/profile')) return AUTHENTICATED_ROLES;
  if (pathname.startsWith('/contributor')) return ['contributor', 'admin'];
  if (pathname.startsWith('/admin')) return ['admin', 'moderator'];
  if (pathname.startsWith('/business')) return ['shop_owner', 'admin'];
  return [];
}

export function canAccessRoute(pathname: string, role: UserRoleName): boolean {
  const requiredRoles = getRequiredRolesForPath(pathname);
  return requiredRoles.length === 0 || requiredRoles.includes(role);
}

export function getRouteAccessDecision(
  pathname: string,
  role: UserRoleName
): RouteAccessDecision {
  if (canAccessRoute(pathname, role)) return { allowed: true };
  return { allowed: false, redirectTo: role === 'guest' ? '/login' : '/' };
}
