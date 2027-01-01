"use client";

import Link from "next/link";
import { Suspense, useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { buildFullName, parseFullName } from "@/libs/full-name";
import { Camera, Store } from "lucide-react";
import type { UserRead, UserUpdate } from "@/types/api";
import { AddressTab } from "@/components/account/address-tab";
import { ChatsTab } from "@/components/account/chats-tab";
import { DeleteAccount } from "@/components/account/delete-account";
import { HelpSupportTab } from "@/components/account/help-support-tab";
import { LoyaltyTab } from "@/components/account/loyalty-tab";
import { PaymentMethodsTab } from "@/components/account/payment-methods-tab";
import { SavedStoresPanel } from "@/components/account/saved-stores-panel";
import { ReturnsTab } from "@/components/account/returns-tab";
import { ReviewsTab } from "@/components/account/reviews-tab";
import { BookingsTab } from "@/components/account/bookings-tab";
import { QuotesTab } from "@/components/account/quotes-tab";
import { VendorTab } from "@/components/account/vendor-tab";
import { VouchersTab } from "@/components/account/vouchers-tab";
import { WalletTab } from "@/components/account/wallet-tab";
import { RequireLogin } from "@/components/auth/require-login";
import { BlockedList } from "@/components/safety/blocked-list";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Container } from "@/components/ui/container";
import { Field, inputClass } from "@/components/ui/field";
import { Media } from "@/components/ui/media";
import { PhoneVerification } from "@/components/account/phone-verification";
import { RegionCitySelect } from "@/components/ui/region-city-select";
import { cn } from "@/libs/cn";
import { formatDate } from "@/libs/format";
import { useLogoutEverywhere, useProfilePhoto, useSession, useUpdateProfile } from "@/hooks/use-auth";
import { useVendorStatus } from "@/hooks/use-vendor";
import { UserAvatar } from "@/components/ui/user-avatar";

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "address", label: "Addresses" },
  { id: "payment", label: "Payment methods" },
  { id: "wallet", label: "Wallet" },
  { id: "loyalty", label: "Rewards" },
  { id: "bookings", label: "Bookings" },
  { id: "quotes", label: "Quotes" },
  { id: "returns", label: "Returns" },
  { id: "chats", label: "Chats" },
  { id: "reviews", label: "Reviews" },
  { id: "vouchers", label: "Vouchers" },
  { id: "saved-stores", label: "Saved stores" },
  { id: "help", label: "Help and support" },
  // Replaced by the workspace tabs once approved; still shown while an application is in flight,
  // because that is where its progress is reported.
  { id: "vendor", label: "Sell on ODOS", shopperOnly: true },
] as const;

// Every tab has its own pill now; kept as an empty list so `isTabId` and `TabId` stay unchanged
// if a tab is hidden again later.
const HIDDEN_TAB_IDS = [] as const;

type TabId = (typeof TABS)[number]["id"] | (typeof HIDDEN_TAB_IDS)[number];

/**
 * UX-025 / ODOS-15: fourteen tabs in one horizontal strip were cut off
 * mid-word with no cue that the strip scrolled, and Orders wasn't there at all.
 * They are now grouped: a sidebar on desktop, a single grouped picker on phones.
 * Orders has its own page, so it is a link.
 */
const TAB_GROUPS: { label: string; items: (TabId | { href: string; label: string })[] }[] = [
  { label: "Shopping", items: [{ href: "/orders", label: "Orders" }, "bookings", "quotes", "returns", "reviews", "saved-stores", { href: "/account/saved-searches", label: "Saved searches and alerts" }] },
  { label: "Money", items: ["wallet", "payment", "vouchers", "loyalty"] },
  { label: "Activity", items: ["chats", "help"] },
  { label: "Settings", items: ["profile", "address", "vendor"] },
];

/**
 * The two values the API accepts. A record holding anything else — set before
 * this was narrowed — is kept and shown rather than silently rewritten; see
 * the select below.
 */
const GENDERS = ["Male", "Female"] as const;

function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (next: boolean) => void; label: string; description: string }) {
  const descriptionId = useId();
  return (
    <label className="flex min-h-11 cursor-pointer items-start justify-between gap-4 py-3.5">
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        <span id={descriptionId} className="mt-0.5 block text-[13px] leading-5 text-muted">{description}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-describedby={descriptionId}
        onClick={() => onChange(!checked)}
        className={cn(
          "press relative h-6 w-11 shrink-0 rounded-full transition-colors before:absolute before:-inset-y-2.5 before:-inset-x-0.5 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground motion-reduce:transition-none",
          checked ? "bg-accent" : "bg-foreground/25",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none",
            checked && "translate-x-5",
          )}
        />
      </button>
    </label>
  );
}

/**
 * One block of settings: heading and a line of context on the left, the
 * controls on the right, a rule between blocks. The layout of a settings page,
 * rather than a bordered card around every group.
 */
function SettingsSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-x-10 gap-y-5 border-t border-line py-8 first:border-t-0 first:pt-0 xl:grid-cols-[14rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-1 text-sm leading-6 text-muted">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

const PHOTO_MAX_BYTES = 18 * 1024 * 1024;

/** Saved as soon as it is chosen, apart from the form below it. */
function ProfilePhoto({ user }: { user: UserRead }) {
  const input = useRef<HTMLInputElement>(null);
  const photo = useProfilePhoto();

  const save = (file: File | null) =>
    photo.mutate(file, {
      onSuccess: () => toast.success(file ? "Photo updated" : "Photo removed"),
      onError: (error) => toast.error(error instanceof Error ? error.message : "We couldn't save your photo"),
    });

  const onChoose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > PHOTO_MAX_BYTES) toast.error("That photo is over 18 MB. Choose a smaller one.");
    else save(file);
  };

  return (
    <div className="mb-6 flex items-center gap-4" aria-busy={photo.isPending}>
      <UserAvatar name={user.full_name} avatarUrl={user.avatar_url} sizes="80px" className="size-20 shrink-0" />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" className="h-11 sm:h-9" disabled={photo.isPending} onClick={() => input.current?.click()}>
          <Camera className="size-4" aria-hidden />
          {photo.isPending ? "Saving…" : user.avatar_url ? "Change photo" : "Add a photo"}
        </Button>
        {user.avatar_url && (
          <Button type="button" size="sm" variant="ghost" className="h-11 sm:h-9" disabled={photo.isPending} onClick={() => save(null)}>
            Remove
          </Button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={onChoose} className="sr-only" tabIndex={-1} aria-hidden />
    </div>
  );
}

function ProfileDetailsForm({ user }: { user: UserRead }) {
  const update = useUpdateProfile();

  // Three fields, one `full_name`. There is no `other_names` on the account --
  // this form used to send one anyway, which the API dropped, while rebuilding
  // `full_name` from first and last only. Anything typed into Other names was
  // lost twice over.
  const stored = parseFullName(user.full_name);
  const [firstName, setFirstName] = useState(stored.firstName);
  const [otherNames, setOtherNames] = useState(stored.otherNames);
  const [lastName, setLastName] = useState(stored.lastName);
  const [dateOfBirth, setDateOfBirth] = useState(user.date_of_birth ?? "");
  const [gender, setGender] = useState(user.gender ?? "");
  const [phone, setPhone] = useState(user.phone_number ?? "");
  const [city, setCity] = useState(user.city ?? "");
  const [region, setRegion] = useState(user.region ?? "Greater Accra");
  const [allowNotifications, setAllowNotifications] = useState(user.allow_notifications);
  const [orderNotifications, setOrderNotifications] = useState(user.vendor_order_notifications);
  const [discountNotifications, setDiscountNotifications] = useState(user.discount_notifications);
  const [storeNotifications, setStoreNotifications] = useState(user.store_notifications);
  const [systemNotifications, setSystemNotifications] = useState(user.system_notifications);
  const [locationNotifications, setLocationNotifications] = useState(user.location_notifications);
  const [locationUpdates, setLocationUpdates] = useState(user.location_updates);
  const [personalizationEnabled, setPersonalizationEnabled] = useState(user.personalization_enabled);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(user.analytics_enabled);
  const [socialSharingEnabled, setSocialSharingEnabled] = useState(user.social_sharing_enabled ?? true);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input: UserUpdate = {
      full_name: buildFullName({ firstName, otherNames, lastName }),
      date_of_birth: dateOfBirth || null,
      gender: gender || null,
      city: city.trim() || null,
      region,
      allow_notifications: allowNotifications,
      vendor_order_notifications: orderNotifications,
      discount_notifications: discountNotifications,
      store_notifications: storeNotifications,
      system_notifications: systemNotifications,
      location_notifications: locationNotifications,
      location_updates: locationUpdates,
      personalization_enabled: personalizationEnabled,
      analytics_enabled: analyticsEnabled,
      social_sharing_enabled: socialSharingEnabled,
    };
    update.mutate(input, {
      onSuccess: () => toast.success("Profile updated"),
      onError: (error) => toast.error(error instanceof Error ? error.message : "We couldn't save your changes"),
    });
  };

  return (
    <form onSubmit={onSubmit}>
      <SettingsSection title="Personal details" description="Your name and contact details, as sellers and delivery riders see them.">
        <ProfilePhoto user={user} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="firstName" label="First name" autoComplete="given-name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <Field id="lastName" label="Last name" autoComplete="family-name" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
          <Field id="otherNames" label="Other names" autoComplete="additional-name" value={otherNames} onChange={(e) => setOtherNames(e.target.value)} />
          <Field id="email" label="Email" hint="Contact support to change" type="email" value={user.email} disabled />
          <Field id="dateOfBirth" label="Date of birth" type="date" autoComplete="bday" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
          <PhoneVerification phone={phone} onPhoneChange={setPhone} />
          <div>
            <label htmlFor="gender" className="mb-1.5 block text-sm font-medium">
              Gender
            </label>
            <select id="gender" name="gender" value={gender} onChange={(e) => setGender(e.target.value)} className={inputClass}>
              <option value="">Prefer not to say</option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
              {/* A value this list no longer offers, set before it was
                  narrowed. Shown so saving an unrelated field does not
                  quietly rewrite it, and selectable until they change it. */}
              {gender && !GENDERS.includes(gender as (typeof GENDERS)[number]) && (
                <option value={gender}>{gender}</option>
              )}
            </select>
          </div>
          <RegionCitySelect idPrefix="profile" region={region} city={city} onRegionChange={setRegion} onCityChange={setCity} />
        </div>
      </SettingsSection>

      <SettingsSection
        title="Notifications"
        description="Order and account events always appear in Activity. These switches control push alerts."
      >
        <div className="-mt-3.5 divide-y divide-line">
          <Switch
            checked={allowNotifications}
            onChange={setAllowNotifications}
            label="Allow notifications"
            description="Master switch for ODOS push alerts"
          />
          <Switch
            checked={orderNotifications}
            onChange={setOrderNotifications}
            label="New order alerts"
            description="Custom sound, vibration, push, and repeat reminders until you fulfil the order"
          />
          <Switch
            checked={discountNotifications}
            onChange={setDiscountNotifications}
            label="Deals and vouchers"
            description="Sales and limited-time offers"
          />
          <Switch
            checked={storeNotifications}
            onChange={setStoreNotifications}
            label="Store messages"
            description="Vendor chat and store updates"
          />
          <Switch
            checked={systemNotifications}
            onChange={setSystemNotifications}
            label="System updates"
            description="Security and account notices"
          />
          <Switch
            checked={locationNotifications}
            onChange={setLocationNotifications}
            label="Location alerts"
            description="Delivery and location reminders"
          />
          <Switch
            checked={locationUpdates}
            onChange={setLocationUpdates}
            label="Live location updates"
            description="Smoother delivery tracking when enabled"
          />
        </div>
      </SettingsSection>

      <SettingsSection
        title="Privacy and personalisation"
        description="Recommendations, analytics and sharing. Each one is off the moment you switch it off."
      >
        <div className="-mt-3.5 divide-y divide-line">
          <Switch
            checked={personalizationEnabled}
            onChange={setPersonalizationEnabled}
            label="Personalized picks"
            description="Tailor home and category suggestions based on your browsing and orders."
          />
          <Switch
            checked={analyticsEnabled}
            onChange={setAnalyticsEnabled}
            label="Analytics"
            description="Help ODOS learn what you browse, save, and buy so recommendations improve over time"
          />
          <Switch
            checked={socialSharingEnabled}
            onChange={setSocialSharingEnabled}
            label="Social sharing cookies"
            description="Enable share-to-social features when you choose to post products"
          />
        </div>
      </SettingsSection>

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 pb-10 sm:flex-row sm:items-center sm:justify-end">
        <p className="text-[13px] text-muted sm:mr-auto">Changes apply to this account on the web and in the app.</p>
        <Button type="submit" size="lg" variant="primary" className="w-full sm:w-auto" disabled={update.isPending}>
          {update.isPending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

type NavEntry = { href: string; label: string } | { id: TabId; label: string };

function AccountTabStrip({
  groups,
  activeTab,
  onSelect,
}: {
  groups: { label: string; items: NavEntry[] }[];
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
}) {
  const stripRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const strip = stripRef.current;
    const current = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !current) return;
    // Scrolls the strip only, never the page: scrollIntoView would also jump
    // the window to the strip on every tab change.
    const left = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.scrollTo({ left: Math.max(left, 0), behavior: reduce ? "auto" : "smooth" });
  }, [activeTab]);

  const pill =
    "press inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

  return (
    <nav aria-label="Account sections" className="-mx-4 sm:-mx-6 lg:hidden">
      <ul ref={stripRef} className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1 sm:px-6">
        {groups.flatMap((group) => group.items).map((item) => (
          <li key={"href" in item ? item.href : item.id}>
            {"href" in item ? (
              <Link href={item.href} className={cn(pill, "border-line bg-surface text-foreground/80 hover:border-foreground/40")}>
                {item.label}
              </Link>
            ) : (
              <button
                type="button"
                aria-current={activeTab === item.id ? "page" : undefined}
                onClick={() => onSelect(item.id)}
                className={cn(
                  pill,
                  activeTab === item.id
                    ? "border-foreground bg-foreground text-background"
                    : "border-line bg-surface text-foreground/80 hover:border-foreground/40",
                )}
              >
                {item.label}
              </button>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

function isTabId(value: string | null): value is TabId {
  return TABS.some((t) => t.id === value) || HIDDEN_TAB_IDS.some((id) => id === value);
}

function ProfileTabs() {
  const user = useSession()?.user;
  const { isVendor } = useVendorStatus();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Plural spellings people type or link to land on the right tab rather than
  // silently on Profile.
  const TAB_ALIASES: Record<string, TabId> = { addresses: "address" };
  const rawTab = searchParams.get("tab");
  const tabParam = rawTab && rawTab in TAB_ALIASES ? TAB_ALIASES[rawTab] : rawTab;
  const tab: TabId = isTabId(tabParam) ? tabParam : "profile";

  // Keeps the active tab in the URL, so a refresh (or a shared link) lands back on the same one.
  const setTab = (next: TabId) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "profile") params.delete("tab");
    else params.set("tab", next);
    router.replace(params.size > 0 ? `/account?${params.toString()}` : "/account", { scroll: false });
  };

  // Only ever mounts inside `RequireLogin`'s authenticated branch, so `user` is always set here.
  if (!user) return null;

  const visibleTabs = TABS.filter((t) => {
    if ("shopperOnly" in t && t.shopperOnly) return !isVendor;
    return true;
  });
  // The become-a-vendor form must never render for someone already approved.
  const activeTab = visibleTabs.some((t) => t.id === tab) ? tab : "profile";
  const groups: { label: string; items: NavEntry[] }[] = TAB_GROUPS.map((group) => ({
    label: group.label,
    items: group.items.flatMap((item): NavEntry[] => {
      if (typeof item !== "string") return [item];
      const tabDef = visibleTabs.find((t) => t.id === item);
      return tabDef ? [{ id: tabDef.id, label: tabDef.label }] : [];
    }),
  })).filter((group) => group.items.length > 0);

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <UserAvatar name={user.full_name} avatarUrl={user.avatar_url} sizes="48px" className="size-12 text-base" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold">{user.full_name}</p>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted">
              <span className="max-w-full truncate">{user.email}</span>
              <span>Member since {formatDate(user.created_at)}</span>
            </p>
          </div>
        </div>
        {/* The seller workspace is its own section at /seller — this page stays the shopper's. */}
        {isVendor && (
          <ButtonLink href="/seller" variant="outline" className="shrink-0">
            <Store className="size-4" aria-hidden />
            Seller Center
          </ButtonLink>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:mt-8 lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:gap-12">
        {/* Phones and tablets: one horizontal strip of every section, in the
            same grouped order as the desktop sidebar. It bleeds to the screen
            edge so the next pill is visibly cut off (the cue that it scrolls),
            and the current section is scrolled into view on every change. */}
        <AccountTabStrip groups={groups} activeTab={activeTab} onSelect={setTab} />

        <nav aria-label="Account" className="hidden lg:block">
          <div className="sticky top-24 space-y-6">
            {groups.map((group) => (
              <div key={group.label}>
                <p className="px-3 text-[13px] font-medium text-muted">{group.label}</p>
                <ul className="mt-1 space-y-px">
                  {group.items.map((item) => (
                    <li key={"href" in item ? item.href : item.id}>
                      {"href" in item ? (
                        <Link
                          href={item.href}
                          className="block rounded-lg px-3 py-1.5 text-sm text-foreground/80 hover:bg-surface-muted hover:text-foreground"
                        >
                          {item.label}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          aria-current={activeTab === item.id ? "page" : undefined}
                          onClick={() => setTab(item.id)}
                          className={cn(
                            "block w-full rounded-lg px-3 py-1.5 text-left text-sm",
                            activeTab === item.id
                              ? "bg-surface-muted font-medium text-foreground"
                              : "text-foreground/80 hover:bg-surface-muted/70 hover:text-foreground",
                          )}
                        >
                          {item.label}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </nav>

      <div className="min-w-0">
        {activeTab === "profile" && (
          <>
            <ProfileDetailsForm user={user} />
            <SecuritySection />
            <SettingsSection title="Blocked" description="Shops, shoppers and reviewers you don’t want to hear from.">
              <BlockedList />
            </SettingsSection>
            <SettingsSection title="Delete account" description="Closes your whole ODOS account for good.">
              <DeleteAccount />
            </SettingsSection>
          </>
        )}
        {activeTab === "saved-stores" && <SavedStoresPanel />}
        {activeTab === "payment" && <PaymentMethodsTab />}
        {activeTab === "wallet" && <WalletTab />}
        {activeTab === "address" && <AddressTab />}
        {activeTab === "bookings" && <BookingsTab />}
        {activeTab === "quotes" && <QuotesTab />}
        {activeTab === "returns" && <ReturnsTab />}
        {activeTab === "reviews" && <ReviewsTab />}
        {activeTab === "vouchers" && <VouchersTab />}
        {activeTab === "help" && <HelpSupportTab />}
        {activeTab === "vendor" && <VendorTab />}
        {activeTab === "chats" && <ChatsTab />}
        {activeTab === "loyalty" && <LoyaltyTab />}
      </div>
      </div>
    </div>
  );
}

/** For a lost phone or a shared password: ends every sign-in, not just this browser's. */
function SecuritySection() {
  const [asking, setAsking] = useState(false);
  const logout = useLogoutEverywhere();
  return (
    <div className="border-t border-line">
      <SettingsSection title="Security" description="If you lost a phone, or someone else knows your password.">
        <Button type="button" variant="outline" onClick={() => setAsking(true)}>
          Log out on all devices
        </Button>
      </SettingsSection>
      <ConfirmDialog
        open={asking}
        title="Log out on all devices?"
        description="Every phone and browser signed in to your account is logged out at once, including this one. Change your password too if someone else knows it."
        confirmLabel="Log out everywhere"
        pending={logout.isPending}
        onCancel={() => setAsking(false)}
        onConfirm={() =>
          logout.mutate(undefined, {
            onSuccess: () => toast.success("You’re logged out on all devices"),
            onError: (error) => toast.error(error.message),
          })
        }
      />
    </div>
  );
}

export function ProfileView() {
  return (
    <Container className="max-w-6xl py-8 sm:py-12">
      <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Account</h1>
      <div className="mt-6">
      <RequireLogin next="/account" message="Log in to view and update your account.">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />}>
          <ProfileTabs />
        </Suspense>
      </RequireLogin>
      </div>
    </Container>
  );
}
