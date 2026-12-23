'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useAdminAuth } from '../../contexts/AdminAuthContext.js';
import { useAdminLogout } from '../../hooks/auth/useAdminLogout.js';
import { isNavItemActive, isUnderPath } from '../../utils/paths.js';
import { ICON_MAP, visibleNavFor } from './navIcons.js';
import { useNavBadges } from '../../hooks/admin/useNavBadges.js';
import AdminBrandMark from './AdminBrandMark.js';
import { NAVY_BG, NAVY_TEXT, NAVY_RING } from './adminTheme.js';

export const ROLE_LABELS = {
  admin: 'Admin',
  agent: 'Agent',
  'blog-manager': 'Blog Manager',
  support: 'Support',
};

export function CountBadge({ count, active = false, className = '' }) {
  if (!count) return null;
  return (
    <span
      className={`ml-auto shrink-0 min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold leading-5 text-center tabular-nums ${
        active ? 'bg-white text-primary-700' : 'bg-red-500 text-white'
      } ${className}`}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

function NavItem({ item, collapsed, count = 0 }) {
  const pathname = usePathname();
  const isActive = isNavItemActive(pathname, item.href, item.exact);
  const Icon = ICON_MAP[item.icon];

  if (collapsed) {
    return (
      <Link
        href={item.href}
        title={item.label}
        aria-label={item.label}
        className={`relative w-11 h-[38px] rounded-full flex items-center justify-center transition-colors ${
          isActive ? `bg-white ${NAVY_TEXT}` : 'text-white/75 hover:bg-white/10 hover:text-white'
        }`}
      >
        <Icon size={18} />
        {count > 0 && (
          <span className={`absolute top-[7px] right-[9px] w-[7px] h-[7px] rounded-full bg-red-500 ring-2 ${NAVY_RING}`} />
        )}
      </Link>
    );
  }

  return (
    <Link
      href={item.href}
      className={`flex items-center gap-2.5 h-[34px] px-3 rounded-full text-[13.5px] transition-colors ${
        isActive
          ? `bg-white ${NAVY_TEXT} font-semibold`
          : 'text-white/75 font-medium hover:bg-white/10 hover:text-white'
      }`}
    >
      <Icon size={17} className="shrink-0" />
      <span className="flex-1 truncate">{item.label}</span>
      {count > 0 && (
        <span
          className={`shrink-0 min-w-5 h-5 px-1.5 rounded-full text-[11px] font-semibold leading-5 text-center tabular-nums text-white ${
            isActive ? 'bg-primary-700' : 'bg-white/15'
          }`}
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}

function activeChildOf(pathname, children) {
  return children
    .filter((child) => isNavItemActive(pathname, child.href, child.exact))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

function NavGroup({ item }) {
  const pathname = usePathname();
  const inside = isUnderPath(pathname, item.href);
  const [toggled, setToggled] = useState(null);
  const open = toggled ?? inside;
  const Icon = ICON_MAP[item.icon];
  const activeChild = activeChildOf(pathname, item.children);

  return (
    <div className="flex flex-col gap-px">
      <button
        type="button"
        onClick={() => setToggled(!open)}
        aria-expanded={open}
        className={`flex items-center gap-2.5 h-[34px] px-3 rounded-full text-[13.5px] transition-colors hover:bg-white/10 ${
          inside ? 'text-white font-semibold' : 'text-white/75 font-medium hover:text-white'
        }`}
      >
        <Icon size={17} className="shrink-0" />
        <span className="flex-1 truncate text-left">{item.label}</span>
        <ChevronRight size={15} className={`shrink-0 text-white/50 transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>
      {open &&
        item.children.map((child) => {
          const active = child === activeChild;
          return (
            <Link
              key={child.href}
              href={child.href}
              className={`flex items-center h-[30px] pl-[38px] pr-3 rounded-full text-[13px] transition-colors ${
                active ? `bg-white ${NAVY_TEXT} font-semibold` : 'text-white/65 font-medium hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="truncate">{child.label}</span>
            </Link>
          );
        })}
    </div>
  );
}

function Avatar({ name }) {
  const initials = name
    ? name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
    : '?';
  return (
    <span className="w-8 h-8 rounded-full bg-primary-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
      {initials}
    </span>
  );
}

export default function AdminSidebar({ nav = [], brand }) {
  const { adminUser } = useAdminAuth();
  const { logout, loggingOut } = useAdminLogout();
  const [collapsed, setCollapsed] = useState(false);

  const visibleNav = visibleNavFor(nav, adminUser?.role);
  const badges = useNavBadges(nav, adminUser?.role);
  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const ToggleIcon = collapsed ? ChevronsRight : ChevronsLeft;

  const toggle = (
    <button
      type="button"
      onClick={() => setCollapsed((c) => !c)}
      aria-label={toggleLabel}
      title={toggleLabel}
      className="w-[30px] h-[30px] rounded-lg bg-white/5 text-white/75 hover:bg-white/10 hover:text-white flex items-center justify-center shrink-0 transition-colors"
    >
      <ToggleIcon size={16} />
    </button>
  );

  const signOut = (
    <button
      type="button"
      onClick={logout}
      disabled={loggingOut}
      aria-label="Sign out"
      title="Sign out"
      className="w-[30px] h-[30px] rounded-lg text-white/75 hover:bg-white/10 hover:text-red-300 flex items-center justify-center shrink-0 transition-colors disabled:opacity-50"
    >
      <LogOut size={16} />
    </button>
  );

  return (
    <aside
      className={`hidden lg:flex flex-col shrink-0 m-3 mr-0 rounded-[18px] ${NAVY_BG} shadow-lg shadow-gray-900/15 overflow-hidden transition-[width] duration-200 ease-in-out ${
        collapsed ? 'w-[68px]' : 'w-60'
      }`}
    >
      {collapsed ? (
        <div className="flex flex-col items-center gap-3 pt-[18px] pb-3.5">
          <AdminBrandMark logo={brand?.logo} icon={brand?.icon} />
          {toggle}
        </div>
      ) : (
        <div className="flex items-center gap-2.5 pt-[18px] pb-[18px] pl-4 pr-3">
          <AdminBrandMark logo={brand?.logo} icon={brand?.icon} />
          <p className="flex-1 min-w-0 text-white font-extrabold text-[15px] leading-none truncate">
            {brand?.name}
          </p>
          {toggle}
        </div>
      )}

      <nav
        className={`flex-1 overflow-y-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          collapsed ? 'flex flex-col items-center gap-0.5 px-0' : 'px-3 flex flex-col gap-4'
        }`}
      >
        {visibleNav.map(({ section, items }, index) =>
          collapsed ? (
            <div key={section} className="flex flex-col items-center gap-0.5">
              {index > 0 && <span className="block w-6 h-px bg-white/10 my-2" />}
              {items.map((item) => (
                <NavItem key={item.href} item={item} collapsed count={badges[item.badge]} />
              ))}
            </div>
          ) : (
            <div key={section} className="flex flex-col gap-px">
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/35">
                {section}
              </p>
              {items.map((item) =>
                item.children?.length ? (
                  <NavGroup key={item.href} item={item} />
                ) : (
                  <NavItem key={item.href} item={item} collapsed={false} count={badges[item.badge]} />
                ),
              )}
            </div>
          )
        )}
      </nav>

      {collapsed ? (
        <div className="flex flex-col items-center gap-2 py-3.5">
          <Avatar name={adminUser?.name} />
          {signOut}
        </div>
      ) : (
        <div className="m-3 p-2.5 rounded-[14px] bg-white/5 flex items-center gap-2.5">
          <Avatar name={adminUser?.name} />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-white leading-tight truncate">
              {adminUser?.name ?? 'Signed in'}
            </p>
            <p className="text-[11px] text-white/55 mt-0.5 leading-tight truncate">
              {loggingOut ? 'Signing out…' : ROLE_LABELS[adminUser?.role] ?? adminUser?.role}
            </p>
          </div>
          {signOut}
        </div>
      )}
    </aside>
  );
}
