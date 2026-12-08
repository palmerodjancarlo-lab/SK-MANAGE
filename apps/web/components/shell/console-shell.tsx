'use client';

import { ROLE_LABELS, type Me } from '@esk/types';
import { useQueryClient } from '@tanstack/react-query';
import { CircleUser, LogOut, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { signOut, useSession } from '@/lib/session';
import { cn } from '@/lib/utils';
import { activeHref, navFor, type NavItem } from './nav';
import { WorkspaceIdentity } from './workspace-identity';

function fullName(user: Me) {
  return [user.firstName, user.lastName].join(' ');
}

function NavLink({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'rounded-control flex h-11 items-center gap-3 px-3 text-sm no-underline transition-colors',
        active ? 'bg-accent/8 text-accent font-medium' : 'text-ink hover:bg-rule/50',
      )}
    >
      <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.5} />
      {item.label}
    </Link>
  );
}

function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return async () => {
    await signOut().catch(() => undefined);
    queryClient.clear();
    router.replace('/login');
  };
}

function AccountLinks({ user, onNavigate }: { user: Me; onNavigate?: () => void }) {
  const out = useSignOut();
  return (
    <div className="space-y-1">
      <div className="px-3 py-2">
        <p className="truncate text-sm font-medium">{fullName(user)}</p>
        <p className="text-ink-muted truncate text-xs">{ROLE_LABELS[user.role]}</p>
      </div>
      <Link
        href="/account"
        onClick={onNavigate}
        className="rounded-control text-ink hover:bg-rule/50 flex h-11 items-center gap-3 px-3 text-sm no-underline"
      >
        <CircleUser aria-hidden className="size-5" strokeWidth={1.5} />
        My account
      </Link>
      <button
        type="button"
        onClick={out}
        className="rounded-control text-ink hover:bg-rule/50 flex h-11 w-full items-center gap-3 px-3 text-sm"
      >
        <LogOut aria-hidden className="size-5" strokeWidth={1.5} />
        Sign out
      </button>
    </div>
  );
}

/**
 * Which item is highlighted depends on the URL. Only that reads it, inside its own
 * <Suspense> (fallback: the same menu, nothing highlighted), so the rest of the
 * shell stays in the shared prefetch for instant navigation.
 */
function WithActive({
  items,
  children,
}: {
  items: NavItem[];
  children: (active: string | undefined) => ReactNode;
}) {
  const pathname = usePathname();
  // My account is not a menu item, but on phones it is reached through More.
  const active =
    activeHref(items, pathname) ?? (pathname.startsWith('/account') ? '/account' : undefined);
  return <>{children(active)}</>;
}

function Highlighted({
  items,
  children,
}: {
  items: NavItem[];
  children: (active: string | undefined) => ReactNode;
}) {
  return (
    <Suspense fallback={children(undefined)}>
      <WithActive items={items}>{children}</WithActive>
    </Suspense>
  );
}

function SideNav({ items, active }: { items: NavItem[]; active?: string }) {
  return (
    <nav aria-label="Console" className="flex-1 space-y-0.5 overflow-y-auto p-2">
      {items.map((item) => (
        <NavLink key={item.href} item={item} active={item.href === active} />
      ))}
    </nav>
  );
}

/** Phone bottom nav: three items and More (DESIGN_BRIEF.md §4). */
function BottomNav({ user, items, active }: { user: Me; items: NavItem[]; active?: string }) {
  const [moreOpen, setMoreOpen] = useState(false);
  // The three bottom items; if a role may not see one, the next page it may see fills in.
  const bottom = [
    ...items.filter((item) => item.bottom),
    ...items.filter((item) => !item.bottom),
  ].slice(0, 3);
  // A page that is not one of the three (Settings, Audit Logs, My account) is under More.
  const inMore = active !== undefined && !bottom.some((item) => item.href === active);
  return (
    <nav
      aria-label="Console"
      className="border-rule bg-surface fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {bottom.map((item) => {
        const Icon = item.icon;
        const isActive = item.href === active;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex h-14 flex-col items-center justify-center gap-0.5 text-xs no-underline',
              isActive ? 'text-accent font-medium' : 'text-ink-muted',
            )}
          >
            <Icon aria-hidden className="size-5" strokeWidth={1.5} />
            {item.label}
          </Link>
        );
      })}
      {Array.from({ length: Math.max(0, 3 - bottom.length) }, (_, i) => (
        <span key={`gap-${i}`} />
      ))}
      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogTrigger
          aria-current={inMore ? 'page' : undefined}
          className={cn(
            'flex h-14 flex-col items-center justify-center gap-0.5 text-xs',
            inMore ? 'text-accent font-medium' : 'text-ink-muted',
          )}
        >
          <Menu aria-hidden className="size-5" strokeWidth={1.5} />
          More
        </DialogTrigger>
        <DialogContent title="Menu" side="bottom">
          <nav aria-label="All pages" className="space-y-0.5">
            {items.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                active={item.href === active}
                onNavigate={() => setMoreOpen(false)}
              />
            ))}
          </nav>
          <div className="border-rule mt-3 border-t pt-3">
            <AccountLinks user={user} onNavigate={() => setMoreOpen(false)} />
          </div>
        </DialogContent>
      </Dialog>
    </nav>
  );
}

function IdentitySkeleton() {
  return (
    <div className="flex items-center gap-2.5" aria-hidden>
      <span className="bg-rule/60 size-9 rounded-full" />
      <span className="space-y-1.5">
        <span className="bg-rule/60 rounded-control block h-3.5 w-32" />
        <span className="bg-rule/40 rounded-control block h-3 w-24" />
      </span>
    </div>
  );
}

function NavSkeleton() {
  return (
    <div className="flex-1 space-y-2 p-3" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="bg-rule/40 rounded-control h-8" />
      ))}
    </div>
  );
}

/**
 * The Console (glossary): one signed-in area, menus by role. Sidebar on desktop,
 * top bar and a 4-item bottom nav on phones (DESIGN_BRIEF.md §4).
 *
 * The page ({children}) is always rendered, also while the session is restored:
 * each page shows its own skeleton until then (components/shell/require.tsx).
 */
export function ConsoleShell({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session.status === 'signed-out') {
      const here = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(here)}`);
    }
  }, [session.status, router]);

  const user = session.status === 'signed-in' ? session.user : null;
  const items = user ? navFor(user.role) : [];

  return (
    <div className="min-h-dvh lg:pl-64">
      <a
        href="#main"
        className="bg-ink text-paper rounded-control sr-only z-50 px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="border-rule bg-surface fixed inset-y-0 left-0 hidden w-64 flex-col border-r lg:flex">
        <div className="border-rule border-b px-4 py-4">
          {user ? <WorkspaceIdentity user={user} /> : <IdentitySkeleton />}
        </div>
        {user ? (
          <Highlighted items={items}>
            {(active) => <SideNav items={items} active={active} />}
          </Highlighted>
        ) : (
          <NavSkeleton />
        )}
        {user && (
          <div className="border-rule border-t p-2">
            <AccountLinks user={user} />
          </div>
        )}
      </aside>

      {/* Phone top bar */}
      <header className="border-rule bg-surface sticky top-0 z-30 flex h-14 items-center border-b px-4 lg:hidden">
        {user ? <WorkspaceIdentity user={user} compact /> : <IdentitySkeleton />}
      </header>

      <main id="main" className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:pb-10">
        {children}
      </main>

      {user ? (
        <Highlighted items={items}>
          {(active) => <BottomNav user={user} items={items} active={active} />}
        </Highlighted>
      ) : (
        <div
          aria-hidden
          className="border-rule bg-surface fixed inset-x-0 bottom-0 z-30 h-14 border-t lg:hidden"
        />
      )}
    </div>
  );
}
