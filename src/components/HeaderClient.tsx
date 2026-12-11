// components/HeaderClient.tsx
"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  LocationOn,
  Menu,
  Person,
  Search,
  ShoppingCart,
} from "@mui/icons-material";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/app/context/CartContext";
import { SignIn } from "../app/(auth)/components/auth/SignInButton";
import { useSession } from "@/lib/session";
import { useUnreadMessages } from "@/app/(root)/checkout/chat/_component/useUnreadMessages";
import Sidebar from "./Sidebar";
import SearchModal from "./ui/SearchModal";
import DesktopSearchBar from "./ui/DesktopSearchBar";
import CartPopover from "./cart/CartPopover";
import {
  NavTree,
  type NavItem,
  type NavMenu,
  type NavMenuConfig,
} from "@/components/menu/NavTree";
import ProfilePopover from "@/app/(root)/profile/components/ux/ProfilePopover";
import NotificationBell from "@/components/NotificationBell";

// Re-export so `components/Header.tsx` (and anything else) can keep
// importing these types from "@/components/HeaderClient" unchanged.
export type { NavItem, NavMenu, NavMenuConfig };

// ---------- Logo sources ----------
const LOGO_DARK = "/novaorizon.png";

interface HeaderClientProps {
  navMenu: NavMenu | null;
  sidebarMenus: any[];
  /** Whether the visitor is authenticated (controls the location shortcut). */
  signedIn?: boolean;
  /** City, country of the default address; null prompts the user to add one. */
  shippingLocation?: string | null;
}

/* ---------------------------- Shipping location --------------------------- */

function ShippingLocation({
  signedIn,
  location,
}: {
  signedIn: boolean;
  location: string | null;
}) {
  if (!signedIn) return null;

  const label = location ?? "Set location";

  return (
    <Link
      href="/profile/address"
      title={location ?? "Add a shipping address"}
      aria-label={
        location
          ? `Shipping location: ${location}`
          : "Set your shipping location"
      }
      className="flex max-w-[7rem] items-center gap-1 rounded-md px-1.5 py-1 text-primary-foreground/90 transition-colors hover:bg-primary-foreground/10 hover:text-primary-foreground focus:outline-none focus:ring-2 focus:ring-primary-foreground/60 sm:max-w-[10rem]"
    >
      <LocationOn style={{ fontSize: 20 }} className="flex-none" />
      <span className="hidden truncate text-[12px] font-medium sm:inline">
        {label}
      </span>
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Logo                                      */
/* -------------------------------------------------------------------------- */

const Logo = React.memo(() => (
  <Link
    href="/"
    className="relative flex-shrink-0 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-foreground/60"
    aria-label="Homepage"
  >
    <Image
      src={LOGO_DARK}
      width={124}
      height={124}
      alt="Novaorizon"
      priority
      className="h-auto w-auto"
    />
  </Link>
));
Logo.displayName = "Logo";

/* -------------------------------------------------------------------------- */
/*                             UserProfile                                    */
/* -------------------------------------------------------------------------- */

const UserProfile = React.memo(() => {
  const session = useSession();
  const unreadCount = useUnreadMessages();
  const user = session?.data?.user as any;

  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const togglePopover = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setIsPopoverOpen((prev) => !prev);
  };

  const closePopover = () => setIsPopoverOpen(false);

  if (!user) return <SignIn />;

  return (
    <div ref={wrapperRef} className="relative">
      <Link
        href="/profile"
        onClick={togglePopover}
        className="flex items-center gap-1.5 rounded-md text-base text-primary-foreground transition-opacity hover:opacity-80 focus:outline-none focus:ring-2 focus:ring-primary-foreground/60"
        aria-label="Profile"
        aria-haspopup="dialog"
        aria-expanded={isPopoverOpen}
      >
        <span className="hidden font-semibold sm:inline">{user?.name}</span>
        <div className="relative">
          {unreadCount > 0 && (
            <span
              className="absolute -right-1 -top-1 z-10 min-w-[20px] rounded-full bg-destructive px-1.5 text-center text-[11px] font-bold leading-[20px] text-destructive-foreground"
              aria-label={`${unreadCount} unread messages`}
            >
              {unreadCount}
            </span>
          )}
          {user?.image ? (
            <img
              src={user.image}
              alt={user?.name ?? "Profile"}
              className="h-8 w-8 rounded-full object-cover border border-primary-foreground/30 transition-transform hover:scale-110"
            />
          ) : (
            <Person
              style={{ fontSize: 32 }}
              className="text-primary-foreground transition-transform hover:scale-110"
            />
          )}
        </div>
      </Link>

      <ProfilePopover
        open={isPopoverOpen}
        onClose={closePopover}
        anchorRef={wrapperRef}
      />
    </div>
  );
});
UserProfile.displayName = "UserProfile";

/* -------------------------------------------------------------------------- */
/*                               CartIcon                                     */
/* -------------------------------------------------------------------------- */

const CartIcon = React.memo(() => {
  const { items } = useCart();
  const itemCount = items?.length ?? 0;

  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const handleCartClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (itemCount < 5) {
      e.preventDefault();
      setIsPopoverOpen((prev) => !prev);
    }
  };

  const closePopover = () => setIsPopoverOpen(false);

  return (
    <div ref={wrapperRef} className="relative ">
      {itemCount > 0 && (
        <span
          className="absolute -right-1 -top-1 z-10 min-w-[20px] rounded-full bg-destructive px-1.5 text-center text-[11px] font-bold leading-[20px] text-destructive-foreground"
          aria-label={`${itemCount} items in cart`}
        >
          {itemCount}
        </span>
      )}

      <Link
        href="/cart"
        onClick={handleCartClick}
        className="rounded-full focus:outline-none focus:ring-2 focus:ring-primary-foreground/60"
        aria-label="Shopping cart"
      >
        <ShoppingCart
          style={{ fontSize: 32 }}
          className="text-primary-foreground"
        />
      </Link>

      <CartPopover
        open={isPopoverOpen}
        onClose={closePopover}
        anchorRef={wrapperRef}
      />
    </div>
  );
});
CartIcon.displayName = "CartIcon";

/* -------------------------------------------------------------------------- */
/*                          MobileSearchBar                                   */
/* -------------------------------------------------------------------------- */

/**
 * Mobile-only search bar.
 * - Vertically centered content inside a taller pill (h-11 = 44px tap target)
 * - Search action button on the right
 * - Opens the existing SearchModal on tap
 */
const MobileSearchBar = React.memo(({ onOpen }: { onOpen: () => void }) => (
  <button
    type="button"
    onClick={onOpen}
    aria-label="Open search"
    className="group flex h-11 w-full items-center rounded-full bg-primary-foreground/10 pl-4 pr-1.5 text-left ring-1 ring-inset ring-primary-foreground/20 transition-colors hover:bg-primary-foreground/15 focus:outline-none focus:ring-2 focus:ring-primary-foreground/60"
  >
    <span className="flex-1 truncate text-sm text-primary-foreground/70">
      Search products...
    </span>
    <span className="ml-2 flex h-8 w-14 flex-shrink-0 items-center justify-center rounded-full bg-primary-foreground text-primary-600 transition-transform group-hover:scale-105">
      <Search style={{ fontSize: 18 }} />
    </span>
  </button>
));
MobileSearchBar.displayName = "MobileSearchBar";

/* -------------------------------------------------------------------------- */
/*                               HeaderClient                                 */
/* -------------------------------------------------------------------------- */

const HeaderClient = ({
  navMenu,
  sidebarMenus,
  signedIn = false,
  shippingLocation = null,
}: HeaderClientProps) => {
  const pathname = usePathname();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAtTop, setIsAtTop] = useState(true);

  const toggleSidebar = useCallback(() => setIsSidebarOpen((p) => !p), []);
  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);
  const openSearch = useCallback(() => setIsSearchOpen(true), []);
  const closeSearch = useCallback(() => setIsSearchOpen(false), []);

  // Track scroll position to know if we're at the very top of the page.
  // The nav is only rendered on the home page AND when the user is at the
  // top (any scroll up or down hides it again).
  useEffect(() => {
    const handleScroll = () => setIsAtTop(window.scrollY < 4);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const displayConfig = useMemo<NavMenuConfig>(
    () => navMenu?.displayConfig ?? {},
    [navMenu?.displayConfig],
  );

  const hasNav = !!navMenu && navMenu.items.length > 0;
  const isHome = pathname === "/";
  const showNav = hasNav && isHome && isAtTop;

  return (
    <>
      {/*
        Sticky wrapper:
        - Owns `sticky top-0 z-50` so we can drop the top margin from
          the <header> (margin on a sticky element causes its margin-box
          to be pinned to `top: 0`, leaving an unpainted strip above the
          header where page content visibly scrolls through).
        - `pt-1` reproduces the original 4px top inset visually.
        - `bg-background` masks whatever scrolls behind that inset strip
          so it reads as page background, not page content.
      */}
      <div className="sticky top-0 z-50 bg-background">
        <header role="banner" className="   text-primary-foreground shadow-sm">
          <div className="px-3 py-2 bg-primary-600 ">
            <div className="flex items-center justify-between gap-4 lg:gap-6">
              {/* Left: menu + logo */}
              <div className="flex items-center gap-2 -ml-2">
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label="Toggle navigation menu"
                  className="rounded-full p-2 transition-colors hover:bg-primary-foreground/10 focus:outline-none focus:ring-2 focus:ring-primary-foreground/60"
                >
                  <Menu
                    style={{ fontSize: 32 }}
                    className="text-primary-foreground"
                  />
                </button>
                <Logo />
              </div>

              {/* Middle: desktop inline search — uses the on-primary variant */}
              <div className="hidden lg:block flex-1 max-w-2xl mx-8">
                <DesktopSearchBar isTransparent />
              </div>

              {/* Right: user + cart (mobile search moved to its own row below) */}
              <div className="flex items-center gap-3">
                <UserProfile />
                <NotificationBell />
                <CartIcon />
              </div>
            </div>

            {/* Mobile-only inline search bar — vertically centered, taller,
                with the search action button on the right. */}
            <div className="lg:hidden py-1">
              <MobileSearchBar onOpen={openSearch} />
            </div>
          </div>
          {showNav ? (
            <div className=" px-3  bg-primary">
              <div className="relative w-full -ml-2 lg:ml-0 overflow-x-auto md:overflow-visible scrollbar-hide">
                <nav
                  aria-label="Main navigation"
                  className="flex w-max min-w-full items-center gap-2 md:w-full
                    [&>ul>li>a]:text-primary-foreground
                    [&>ul>li>a:hover]:bg-primary-foreground/10
                    [&>ul>li>a:hover]:text-primary-foreground
                    [&>ul>li>a:focus-visible]:ring-primary-foreground/60"
                >
                  <ShippingLocation
                    signedIn={signedIn}
                    location={shippingLocation}
                  />
                  <NavTree
                    items={navMenu.items}
                    config={displayConfig}
                    menuDisplay={navMenu.display ?? "horizontal"}
                  />
                </nav>
              </div>
            </div>
          ) : null}
        </header>
      </div>

      <Sidebar
        isOpen={isSidebarOpen}
        onClose={closeSidebar}
        sidebarMenus={sidebarMenus}
      />

      {/* Search modal — mobile only */}
      <div className="lg:hidden">
        <SearchModal isOpen={isSearchOpen} onClose={closeSearch} />
      </div>
    </>
  );
};

export default React.memo(HeaderClient);
