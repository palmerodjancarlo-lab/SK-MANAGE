import { roleMay, type PermissionKey } from '@esk/permissions';
import type { Role } from '@esk/types';
import {
  Archive,
  Building2,
  ClipboardCheck,
  House,
  Landmark,
  ScrollText,
  Settings,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown only to roles that may do this (packages/permissions). */
  permission?: PermissionKey;
  /** One of the four bottom-nav items on phones (DESIGN_BRIEF.md §4). */
  bottom?: boolean;
}

/** The Console: one area, menus by role (glossary). Phase 2 items. */
const WORKSPACE_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: House, bottom: true },
  {
    href: '/council',
    label: 'Council',
    icon: Landmark,
    permission: 'workspace.read',
    bottom: true,
  },
  { href: '/accounts', label: 'Accounts', icon: Users, permission: 'users.read', bottom: true },
  { href: '/settings', label: 'Settings', icon: Settings, permission: 'workspace.read' },
  { href: '/archive', label: 'Archive', icon: Archive, permission: 'archive.read' },
  { href: '/audit-logs', label: 'Audit Logs', icon: ScrollText, permission: 'audit-logs.read' },
];

const SYSTEM_NAV: NavItem[] = [
  { href: '/admin', label: 'Home', icon: House, bottom: true },
  {
    href: '/admin/onboarding',
    label: 'Requests',
    icon: ClipboardCheck,
    permission: 'onboarding.review',
    bottom: true,
  },
  {
    href: '/admin/workspaces',
    label: 'Workspaces',
    icon: Building2,
    permission: 'workspaces.read',
    bottom: true,
  },
  {
    href: '/admin/accounts',
    label: 'System accounts',
    icon: UserCog,
    permission: 'system-users.invite',
  },
  {
    href: '/admin/audit-logs',
    label: 'Audit Logs',
    icon: ScrollText,
    permission: 'system-audit-logs.read',
  },
];

export function navFor(role: Role): NavItem[] {
  const items =
    role === 'SUPER_ADMIN' || role === 'MUNICIPAL_ADMIN'
      ? SYSTEM_NAV
      : role === 'KK_MEMBER'
        ? []
        : WORKSPACE_NAV;
  return items.filter((item) => !item.permission || roleMay(role, item.permission));
}

/** The item a path belongs to: the longest matching href. */
export function activeHref(items: NavItem[], pathname: string): string | undefined {
  return items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
