import { infiniteQueryOptions, queryOptions, skipToken } from "@tanstack/react-query";
import type { ChatSubjectInput } from "@/types/chat";
import { accountService } from "./account.service";
import { authService } from "./auth.service";
import {
  catalogService,
  type ProductListParams,
  type StoreListParams,
} from "./catalog.service";
import { chatService, type ChatScope } from "./chat.service";
import type { Point } from "@/libs/geo";
import { deliveryService, type DeliveryQuoteInput } from "./delivery.service";
import { feedService } from "./feed.service";
import { homepageService } from "./homepage.service";
import {
  servicesService,
  type ServiceListParams,
  type ServiceSearchParams,
} from "./services.service";
import { loyaltyService } from "./loyalty.service";
import { notificationsService } from "./notifications.service";
import { ordersService } from "./orders.service";
import { paymentsService } from "./payments.service";
import { reviewsService } from "./reviews.service";
import { resourcesService } from "./resources.service";
import type { ResourceListParams } from "@/types/resources";
import { vendorService } from "./vendor.service";
import { vendorInsightsService } from "./vendor-insights.service";
import { vouchersService } from "./vouchers.service";
import { walletService } from "./wallet.service";
import { wishlistService } from "./wishlist.service";
import type { VendorAnalyticsPeriod } from "@/types/vendor";
import { HERO_PHOTO_SAMPLE, pickHeroPhoto, type HeroPhoto } from "@/libs/hero-photos";
import { isOwnedImage } from "@/libs/image-host";

const MINUTE = 60_000;

/** Every cache key in one place, so invalidation never depends on a stray string. */
export const queryKeys = {
  categories: ["catalog", "categories"] as const,
  markets: ["catalog", "markets"] as const,
  promoBanners: ["catalog", "promo-banners"] as const,
  campaigns: ["catalog", "campaigns"] as const,
  dealsHub: ["catalog", "deals-hub"] as const,
  upcomingFlash: ["catalog", "flash", "upcoming"] as const,
  myFlashReminders: ["catalog", "flash", "reminders"] as const,
  campaign: (slug: string, pages = 1) =>
    (pages === 1 ? (["catalog", "campaign", slug] as const) : (["catalog", "campaign", slug, pages] as const)),
  /** The campaign page's scroll-loaded product pages. Under the campaign's key, so invalidating it reaches these. */
  campaignPages: (slug: string) => ["catalog", "campaign", slug, "pages"] as const,
  stores: (params: StoreListParams = {}) =>
    ["catalog", "stores", params] as const,
  store: (idOrSlug: string) => ["catalog", "store", idOrSlug] as const,
  storeSections: (storeId: string) =>
    ["catalog", "store-sections", storeId] as const,
  storeSection: (storeId: string, sectionSlug: string) =>
    ["catalog", "store-section", storeId, sectionSlug] as const,
  products: (params: ProductListParams = {}) =>
    ["catalog", "products", params] as const,
  product: (id: string) => ["catalog", "product", id] as const,
  productSearch: (query: string) => ["catalog", "search", query] as const,
  deals: ["catalog", "deals"] as const,
  homepageLayout: ["catalog", "homepage-layout"] as const,
  reviews: (productId: string) => ["reviews", productId] as const,
  myReviews: ["reviews", "me"] as const,
  deliveryQuote: (input: DeliveryQuoteInput) =>
    ["delivery", "quote", input] as const,
  storeVouchers: (storeId: string) => ["vouchers", "store", storeId] as const,
  promotions: ["vouchers", "promotions"] as const,
  myVouchers: ["vouchers", "me"] as const,
  addresses: ["account", "addresses"] as const,
  paymentMethods: ["account", "payment-methods"] as const,
  myVendorApplication: ["vendor", "application", "me"] as const,
  vendorApplicationCategories: ["vendor", "application", "categories"] as const,
  vendorStore: ["vendor", "store"] as const,
  vendorProducts: ["vendor", "products"] as const,
  vendorOrders: ["vendor", "orders"] as const,
  vendorOrder: (orderId: string) => ["vendor", "orders", orderId] as const,
  vendorOrderRiders: (orderId: string) => ["vendor", "orders", orderId, "riders"] as const,
  vendorOrderTracking: (orderId: string) => ["vendor", "orders", orderId, "tracking"] as const,
  vendorCustomers: ["vendor", "customers"] as const,
  vendorAnalytics: (period: string) => ["vendor", "analytics", period] as const,
  vendorDashboard: ["vendor", "dashboard"] as const,
  // Under the analytics and orders branches on purpose: every write that already
  // invalidates those branches refreshes these too.
  vendorInsights: (period: string) => ["vendor", "analytics", "insights", period] as const,
  vendorOrderSummary: ["vendor", "orders", "summary"] as const,
  vendorOrdersFeed: (queue: string, q: string) => ["vendor", "orders", "feed", queue, q] as const,
  vendorReturns: ["vendor", "returns"] as const,
  vendorRefunds: ["vendor", "refunds"] as const,
  vendorReviews: ["vendor", "reviews"] as const,
  vendorVouchers: ["vendor", "vouchers"] as const,
  vendorWallet: ["vendor", "wallet"] as const,
  vendorPayoutInstitutions: (methodType: string) => ["vendor", "payout-institutions", methodType] as const,
  vendorPerformance: (days: number) => ["vendor", "performance", days] as const,
  vendorMovements: ["vendor", "movements"] as const,
  homeFeed: ["feed", "home"] as const,
  serviceCategories: ["services", "categories"] as const,
  serviceList: (params: ServiceListParams) => ["services", "list", params] as const,
  serviceSearch: (params: ServiceSearchParams) => ["services", "search", params] as const,
  serviceDetail: (id: string) => ["services", "detail", id] as const,
  serviceReviews: (id: string, pageSize: number) => ["services", "reviews", id, pageSize] as const,
  feedSection: (key: string) => ["feed", "section", key] as const,
  notifications: ["notifications"] as const,
  wallet: ["wallet"] as const,
  loyalty: ["loyalty", "account"] as const,
  loyaltyHistory: ["loyalty", "history"] as const,
  wishlist: ["wishlist"] as const,
  // Keyed by scope: a vendor's shopper inbox and their Seller Center inbox
  // are different lists, and sharing one key meant whichever loaded first
  // answered for both.
  chatThreads: (scope: string) => ["chat", "threads", scope] as const,
  chatSupportThread: ["chat", "thread", "support"] as const,
  chatStoreThread: (storeId: string) => ["chat", "store-thread", storeId] as const,
  chatMessages: (threadId: string) => ["chat", "messages", threadId] as const,
  me: ["auth", "me"] as const,
  verifiedPhones: ["auth", "verified-phones"] as const,
  orders: ["orders"] as const,
  paymentVerification: (reference: string) => ["payments", "verify", reference] as const,
  walletTopUpVerification: (reference: string) => ["wallet", "topup-verify", reference] as const,
  order: (id: string) => ["orders", id] as const,
  orderTracking: (id: string) => ["orders", id, "tracking"] as const,
  /**
   * Resources. `viewer` is "guest" or the user id: the API personalises the
   * home's "for you" row and the detail's bookmark/feedback state, so a
   * signed-in answer must never be served from the anonymous one the server
   * rendered (or the other way round).
   */
  resources: ["resources"] as const,
  resourceHome: (viewer: string) => ["resources", "home", viewer] as const,
  resourceList: (params: ResourceListParams) => ["resources", "list", params] as const,
  resourceCategories: ["resources", "categories"] as const,
  resourceDetail: (slug: string, viewer: string) => ["resources", "detail", slug, viewer] as const,
  resourceBookmarks: ["resources", "me", "bookmarks"] as const,
  resourceHistory: ["resources", "me", "history"] as const,
};

/**
 * Query option factories. The same objects power the client hooks (`hooks/`) and the server-side
 * `prefetchQuery` calls in pages, so what the server prefetched is exactly what the hook reads.
 */
export const catalogQueries = {
  /**
   * Recommendations are per-user, so the key carries no user id by design:
   * the whole cache is cleared on login and logout, and keying on the token
   * would leak one shopper's picks into another's cache on a shared device.
   */
  recommendedForYou: (limit = 12) =>
    queryOptions({
      queryKey: ["recommendations", "for-you", limit],
      queryFn: () => catalogService.recommendedForYou(limit),
      // Long enough that a refresh does not reshuffle the homepage under
      // someone mid-scroll, short enough to follow their interests within a
      // session.
      staleTime: 10 * 60 * 1000,
      retry: 1,
    }),

  similarProducts: (productId: string, limit = 8) =>
    queryOptions({
      queryKey: ["recommendations", "similar", productId, limit],
      queryFn: () => catalogService.similarProducts(productId, limit),
      staleTime: 30 * 60 * 1000,
      retry: 1,
    }),

  categories: () =>
    queryOptions({
      queryKey: queryKeys.categories,
      queryFn: () => catalogService.categories(),
      staleTime: 10 * MINUTE,
    }),
  dealsHub: () =>
    queryOptions({
      queryKey: queryKeys.dealsHub,
      queryFn: () => catalogService.dealsHub(),
      // Flash countdowns and claim states go stale fast.
      staleTime: 60 * 1000,
    }),

  upcomingFlash: () =>
    queryOptions({
      queryKey: queryKeys.upcomingFlash,
      queryFn: () => catalogService.upcomingFlashEvents(),
      staleTime: 60 * 1000,
    }),

  campaigns: () =>
    queryOptions({
      queryKey: queryKeys.campaigns,
      queryFn: () => catalogService.campaigns(),
      staleTime: 10 * MINUTE,
    }),
  campaign: (slug: string, pages = 1) =>
    queryOptions({
      queryKey: queryKeys.campaign(slug, pages),
      queryFn: () => catalogService.campaign(slug, pages),
      staleTime: 5 * MINUTE,
    }),
  /**
   * A campaign's products a page at a time, for infinite scroll. Already-loaded
   * pages are kept as they are when the next one arrives, rather than the whole
   * list being refetched with a bigger limit.
   */
  campaignPages: (slug: string) =>
    infiniteQueryOptions({
      queryKey: queryKeys.campaignPages(slug),
      queryFn: ({ pageParam }) => catalogService.campaignPage(slug, pageParam),
      initialPageParam: 0,
      getNextPageParam: (last, pages) =>
        last.hasMore && last.products.length > 0
          ? pages.reduce((total, page) => total + page.products.length, 0)
          : undefined,
      staleTime: 5 * MINUTE,
    }),
  promoBanners: () =>
    queryOptions({
      queryKey: queryKeys.promoBanners,
      queryFn: () => catalogService.promoBanners(),
      staleTime: 10 * MINUTE,
    }),
  markets: () =>
    queryOptions({
      queryKey: queryKeys.markets,
      queryFn: () => catalogService.markets(),
      staleTime: 10 * MINUTE,
    }),
  store: (idOrSlug: string) =>
    queryOptions({
      queryKey: queryKeys.store(idOrSlug),
      queryFn: () => catalogService.store(idOrSlug),
      staleTime: 5 * MINUTE,
    }),
  stores: (params: StoreListParams = {}) =>
    queryOptions({
      queryKey: queryKeys.stores(params),
      queryFn: () => catalogService.stores(params),
      staleTime: 5 * MINUTE,
    }),
  storeSections: (storeId: string) =>
    queryOptions({
      queryKey: queryKeys.storeSections(storeId),
      queryFn: () => catalogService.storeSections(storeId),
      staleTime: 5 * MINUTE,
    }),
  storeSection: (storeId: string, sectionSlug: string) =>
    queryOptions({
      queryKey: queryKeys.storeSection(storeId, sectionSlug),
      queryFn: () => catalogService.storeSection(storeId, sectionSlug),
      staleTime: 5 * MINUTE,
    }),
  products: (params: ProductListParams = {}) =>
    queryOptions({
      queryKey: queryKeys.products(params),
      queryFn: () => catalogService.products(params),
      staleTime: MINUTE,
    }),
  /** One hosted photograph per hero category (UX-003), keyed by the three slugs. */
  heroPhotos: (slugs: readonly string[]) =>
    queryOptions({
      queryKey: ["catalog", "hero-photos", ...slugs] as const,
      queryFn: async (): Promise<Record<string, HeroPhoto | null>> => {
        const picks = await Promise.all(
          slugs.map(async (slug) => {
            const listings = await catalogService.products({ category: slug, limit: HERO_PHOTO_SAMPLE }).catch(() => []);
            return [slug, pickHeroPhoto(listings, isOwnedImage)] as const;
          }),
        );
        return Object.fromEntries(picks);
      },
      enabled: slugs.length > 0,
      staleTime: 10 * MINUTE,
    }),
  search: (query: string) =>
    queryOptions({
      queryKey: queryKeys.productSearch(query),
      queryFn: () => catalogService.search(query),
      staleTime: MINUTE,
    }),
  product: (id: string) =>
    queryOptions({
      queryKey: queryKeys.product(id),
      queryFn: () => catalogService.product(id),
      // Short, because this carries the stock count a shopper decides on. A
      // minute let the page say "Only 3 left" after a cancellation had already
      // put one back (STG-2). Long enough that hydration doesn't refetch at once.
      staleTime: 10_000,
    }),
  /**
   * The home page's arrangement. Held longer than the catalogue it orders:
   * an admin publishes a layout occasionally, and the data inside the
   * sections has its own, shorter, staleness.
   */
  homepageLayout: () =>
    queryOptions({
      queryKey: queryKeys.homepageLayout,
      queryFn: () => homepageService.layout(),
      staleTime: 10 * MINUTE,
      // The service already falls back to the built-in order, so a retry
      // storm buys nothing a shopper can see.
      retry: 1,
    }),
  deals: () =>
    queryOptions({
      queryKey: queryKeys.deals,
      queryFn: () => catalogService.dealProducts({ limit: 12 }),
      staleTime: MINUTE,
    }),
};

export const reviewQueries = {
  mine: () =>
    queryOptions({
      queryKey: queryKeys.myReviews,
      queryFn: () => reviewsService.mine(),
      staleTime: 30_000,
    }),
  /** `viewer` keeps a signed-in list, without the people they blocked, apart from everyone's. */
  forProduct: (productId: string, viewer?: string) =>
    queryOptions({
      queryKey: [...queryKeys.reviews(productId), ...(viewer ? [viewer] : [])],
      queryFn: () => reviewsService.forProduct(productId),
      staleTime: 2 * MINUTE,
    }),
};

export const deliveryQueries = {
  features: () =>
    queryOptions({
      queryKey: ["delivery", "features"] as const,
      queryFn: () => deliveryService.features(),
      staleTime: 5 * MINUTE,
    }),
  quote: (input: DeliveryQuoteInput) =>
    queryOptions({
      queryKey: queryKeys.deliveryQuote(input),
      queryFn: () => deliveryService.quote(input),
      staleTime: 30_000,
    }),
  priceFrom: (storeId: string, point: Point | null) =>
    queryOptions({
      queryKey: ["delivery", "price-from", storeId, point] as const,
      queryFn: point ? () => deliveryService.priceFrom(storeId, point) : skipToken,
      staleTime: 5 * MINUTE,
    }),
};

export const voucherQueries = {
  forStore: (storeId: string) =>
    queryOptions({
      queryKey: queryKeys.storeVouchers(storeId),
      queryFn: () => vouchersService.forStore(storeId),
      staleTime: 5 * MINUTE,
    }),
  promotions: () =>
    queryOptions({
      queryKey: queryKeys.promotions,
      queryFn: () => vouchersService.promotions(),
      staleTime: 5 * MINUTE,
    }),
  mine: () =>
    queryOptions({
      queryKey: queryKeys.myVouchers,
      queryFn: () => vouchersService.mine(),
      staleTime: 30_000,
    }),
};

export const accountQueries = {
  paymentMethods: () =>
    queryOptions({
      queryKey: queryKeys.paymentMethods,
      queryFn: () => accountService.paymentMethods(),
      staleTime: 60_000,
    }),
  addresses: () =>
    queryOptions({
      queryKey: queryKeys.addresses,
      queryFn: () => accountService.addresses(),
      staleTime: 60_000,
    }),
};

export const chatQueries = {
  threads: (scope: ChatScope = "customer") =>
    queryOptions({
      queryKey: queryKeys.chatThreads(scope),
      queryFn: () => chatService.threads(scope),
      staleTime: 15_000,
    }),
  supportThread: (subject?: string) =>
    queryOptions({
      // Not keyed on the subject, unlike the store thread. There is one support
      // conversation per person, so a second subject continues it rather than
      // opening another -- keying on the subject would make the client believe
      // in threads the server will never create.
      queryKey: queryKeys.chatSupportThread,
      queryFn: () => chatService.ensureSupportThread(subject),
      staleTime: Infinity,
    }),
  storeThread: (storeId: string, about?: ChatSubjectInput) =>
    queryOptions({
      // The subject is part of the key: opening the same store's thread from a
      // different listing has to re-send it, and serving the previous
      // subject's cached result would silently drop what the customer asked
      // about.
      queryKey: [...queryKeys.chatStoreThread(storeId), about?.kind ?? "none", about?.id ?? ""],
      queryFn: () => chatService.ensureStoreThread(storeId, about),
      // The thread id does not change once it exists, so there is nothing to go stale.
      staleTime: Infinity,
    }),
  messages: (threadId: string) =>
    queryOptions({
      queryKey: queryKeys.chatMessages(threadId),
      queryFn: () => chatService.messages(threadId),
      staleTime: 0,
    }),
};

export const wishlistQueries = {
  list: () =>
    queryOptions({
      queryKey: queryKeys.wishlist,
      queryFn: () => wishlistService.list(),
      staleTime: 30_000,
    }),
};

export const vendorQueries = {
  store: () =>
    queryOptions({
      queryKey: queryKeys.vendorStore,
      queryFn: () => vendorService.store(),
      staleTime: 5 * MINUTE,
    }),
  products: () =>
    queryOptions({
      queryKey: queryKeys.vendorProducts,
      queryFn: () => vendorService.products(),
      staleTime: 30_000,
    }),
  orders: () =>
    queryOptions({
      queryKey: queryKeys.vendorOrders,
      queryFn: () => vendorService.orders(),
      staleTime: 15_000,
    }),
  /** One order by id — works for orders the list has moved past. */
  order: (orderId: string) =>
    queryOptions({
      queryKey: queryKeys.vendorOrder(orderId),
      queryFn: () => vendorService.order(orderId),
      staleTime: MINUTE,
    }),
  customers: () =>
    queryOptions({
      queryKey: queryKeys.vendorCustomers,
      queryFn: () => vendorService.customers(),
      staleTime: MINUTE,
    }),
  analytics: (period: VendorAnalyticsPeriod = "30d") =>
    queryOptions({
      queryKey: queryKeys.vendorAnalytics(period),
      queryFn: () => vendorService.analytics(period),
      staleTime: 30_000,
    }),
  dashboard: () =>
    queryOptions({
      queryKey: queryKeys.vendorDashboard,
      queryFn: () => vendorService.dashboard(),
      staleTime: 30_000,
    }),
  insights: (period: VendorAnalyticsPeriod = "30d") =>
    queryOptions({
      queryKey: queryKeys.vendorInsights(period),
      queryFn: () => vendorInsightsService.insights(period),
      staleTime: 30_000,
    }),
  orderSummary: () =>
    queryOptions({
      queryKey: queryKeys.vendorOrderSummary,
      queryFn: () => vendorInsightsService.orderSummary(),
      staleTime: 15_000,
    }),
  applicationCategories: () =>
    queryOptions({
      queryKey: queryKeys.vendorApplicationCategories,
      queryFn: () => vendorService.applicationCategories(),
      // The taxonomy only changes when an admin edits it, which is rare; the
      // form is read far more often than that.
      staleTime: 300_000,
    }),
  myApplication: () =>
    queryOptions({
      queryKey: queryKeys.myVendorApplication,
      queryFn: () => vendorService.myApplication(),
      staleTime: 60_000,
      // A shopper who has never applied gets a 404, which is an answer, not a failure.
      retry: false,
    }),
};

export const serviceQueries = {
  categories: () =>
    queryOptions({
      queryKey: queryKeys.serviceCategories,
      queryFn: () => servicesService.categories(),
      staleTime: 5 * MINUTE,
      // Not deployed everywhere yet, so a 404 is an answer rather than something to retry.
      retry: false,
    }),
  list: (params: ServiceListParams = {}) =>
    queryOptions({
      queryKey: queryKeys.serviceList(params),
      queryFn: () => servicesService.list(params),
      staleTime: MINUTE,
      retry: false,
    }),
  search: (params: ServiceSearchParams = {}) =>
    queryOptions({
      queryKey: queryKeys.serviceSearch(params),
      queryFn: () => servicesService.search(params),
      staleTime: MINUTE,
      retry: false,
      // Results stay on screen while the next filter combination loads, so
      // adjusting a price slider does not blank the grid on every keystroke.
      placeholderData: (previous) => previous,
    }),
  /**
   * The browse grid: one filter combination's results, a page at a time as the
   * visitor scrolls. `limit`/`offset` are owned here, so they are not part of
   * the key and a new filter always starts again from the first page.
   */
  browse: (params: Omit<ServiceSearchParams, "limit" | "offset"> = {}, pageSize = 24) =>
    infiniteQueryOptions({
      queryKey: [...queryKeys.serviceSearch(params), "pages", pageSize],
      queryFn: ({ pageParam }) => servicesService.search({ ...params, limit: pageSize, offset: pageParam }),
      initialPageParam: 0,
      getNextPageParam: (last, pages) =>
        last.hasMore && last.items.length > 0
          ? pages.reduce((total, page) => total + page.items.length, 0)
          : undefined,
      staleTime: MINUTE,
      retry: false,
      // The last results stay on screen while a new filter combination loads,
      // so adjusting a price slider does not blank the grid on every keystroke.
      placeholderData: (previous) => previous,
    }),
  detail: (serviceId: string) =>
    queryOptions({
      queryKey: queryKeys.serviceDetail(serviceId),
      queryFn: () => servicesService.detail(serviceId),
      staleTime: MINUTE,
      retry: false,
    }),
  /** Published reviews a page at a time, appended as the reader scrolls. */
  reviews: (serviceId: string, pageSize = 6) =>
    infiniteQueryOptions({
      queryKey: queryKeys.serviceReviews(serviceId, pageSize),
      queryFn: ({ pageParam }) => servicesService.reviews(serviceId, { limit: pageSize, offset: pageParam }),
      initialPageParam: 0,
      getNextPageParam: (last, pages) =>
        last.hasMore && last.items.length > 0
          ? pages.reduce((total, page) => total + page.items.length, 0)
          : undefined,
      staleTime: 5 * MINUTE,
      retry: false,
    }),
};

export const feedQueries = {
  home: () =>
    queryOptions({
      queryKey: queryKeys.homeFeed,
      queryFn: () => feedService.home(),
      staleTime: MINUTE,
    }),
  section: (key: string) =>
    queryOptions({
      queryKey: queryKeys.feedSection(key),
      queryFn: () => feedService.section(key),
      staleTime: MINUTE,
    }),
};

export const loyaltyQueries = {
  account: () =>
    queryOptions({
      queryKey: queryKeys.loyalty,
      queryFn: () => loyaltyService.account(),
      staleTime: 30_000,
    }),
  history: () =>
    queryOptions({
      queryKey: queryKeys.loyaltyHistory,
      queryFn: () => loyaltyService.history(),
      staleTime: 30_000,
    }),
};

export const notificationQueries = {
  list: (limit?: number) =>
    queryOptions({
      // The page size is part of the key: asking for more is a different
      // request, and sharing one key would make a wider page overwrite the
      // narrower one in whichever order they happened to settle.
      queryKey: limit === undefined ? queryKeys.notifications : [...queryKeys.notifications, limit],
      queryFn: () => notificationsService.list(limit),
      staleTime: 30_000,
    }),
  /**
   * The notifications a page at a time, appended as the reader scrolls. Under
   * the list's key, so marking read (which invalidates it) refreshes every
   * loaded page's read flags too.
   */
  pages: (pageSize = 20) =>
    infiniteQueryOptions({
      queryKey: [...queryKeys.notifications, "pages", pageSize],
      queryFn: ({ pageParam }) => notificationsService.list(pageSize, pageParam),
      initialPageParam: 0,
      getNextPageParam: (last, pages) =>
        last.hasMore && last.items.length > 0
          ? pages.reduce((total, page) => total + page.items.length, 0)
          : undefined,
      staleTime: 30_000,
    }),
};

export const walletQueries = {
  detail: () =>
    queryOptions({
      queryKey: queryKeys.wallet,
      queryFn: () => walletService.get(),
      staleTime: 15_000,
    }),
};

export const authQueries = {
  me: () =>
    queryOptions({
      queryKey: queryKeys.me,
      queryFn: () => authService.me(),
      staleTime: 5 * MINUTE,
    }),
};

export const paymentQueries = {
  /**
   * Asks the API whether a payment really went through. Never cached: the shopper lands here straight
   * from the provider, and a stale "unpaid" would be wrong a second later.
   */
  verify: (reference: string) =>
    queryOptions({
      queryKey: queryKeys.paymentVerification(reference),
      queryFn: () => paymentsService.verify(reference),
      staleTime: 0,
      gcTime: 0,
      retry: 2,
      // Keep asking while the payment is in flight. A mobile money charge is
      // approved on the shopper's handset seconds to minutes after they leave
      // the provider's page, so the first answer is usually "pending" -- and a
      // single look would report a successful payment as a failed one.
      refetchInterval: (query) => (query.state.data?.pending ? 4_000 : false),
      refetchIntervalInBackground: true,
    }),
};

export const walletTopUpQueries = {
  /**
   * Confirming a top-up is also what credits it, so this keeps asking until the
   * gateway has made its mind up -- see walletService.verifyTopUp.
   */
  verify: (reference: string) =>
    queryOptions({
      queryKey: queryKeys.walletTopUpVerification(reference),
      queryFn: () => walletService.verifyTopUp(reference),
      staleTime: 0,
      gcTime: 0,
      retry: 2,
      refetchInterval: (query) => (query.state.data?.pending ? 4_000 : false),
      refetchIntervalInBackground: true,
    }),
};

export const orderQueries = {
  list: () =>
    queryOptions({
      queryKey: queryKeys.orders,
      queryFn: () => ordersService.list(),
      staleTime: 30_000,
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: queryKeys.order(id),
      queryFn: () => ordersService.get(id),
      staleTime: 15_000,
    }),
};

export const RESOURCE_PAGE_SIZE = 24;

export const resourceQueries = {
  home: (viewer = "guest") =>
    queryOptions({
      queryKey: queryKeys.resourceHome(viewer),
      queryFn: () => resourcesService.home(),
      staleTime: 2 * MINUTE,
      // New API: a 404 means "not here yet", which the hub says plainly.
      retry: false,
    }),
  categories: () =>
    queryOptions({
      queryKey: queryKeys.resourceCategories,
      queryFn: () => resourcesService.categories(),
      staleTime: 5 * MINUTE,
      retry: false,
    }),
  /** One filter combination, a page at a time as the reader scrolls. */
  browse: (params: ResourceListParams = {}, pageSize = RESOURCE_PAGE_SIZE) =>
    infiniteQueryOptions({
      queryKey: [...queryKeys.resourceList(params), "pages", pageSize],
      queryFn: ({ pageParam }) => resourcesService.list({ ...params, limit: pageSize, offset: pageParam }),
      initialPageParam: 0,
      getNextPageParam: (last, pages) => {
        const loaded = pages.reduce((total, page) => total + page.items.length, 0);
        return last.items.length > 0 && loaded < last.total ? loaded : undefined;
      },
      staleTime: MINUTE,
      retry: false,
      // The last results stay on screen while a new filter loads.
      placeholderData: (previous) => previous,
    }),
  detail: (slug: string, viewer = "guest") =>
    queryOptions({
      queryKey: queryKeys.resourceDetail(slug, viewer),
      queryFn: () => resourcesService.detail(slug),
      staleTime: MINUTE,
      retry: false,
    }),
  bookmarks: () =>
    queryOptions({
      queryKey: queryKeys.resourceBookmarks,
      queryFn: () => resourcesService.bookmarks(),
      staleTime: MINUTE,
      retry: false,
    }),
  history: () =>
    queryOptions({
      queryKey: queryKeys.resourceHistory,
      queryFn: () => resourcesService.history(),
      staleTime: MINUTE,
      retry: false,
    }),
};
