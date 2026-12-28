import { CATALOG_ENDPOINTS } from "@/libs/api-endpoint";
import { defaultLayout, normaliseLayout, type HomeLayout } from "@/libs/homepage-layout";
import { apiFetch } from "./http";

export const homepageService = {
  /**
   * How to arrange the home page.
   *
   * A failure here is not an error worth surfacing: the page has a complete
   * built-in order, and rendering it is a better outcome than an error state
   * over a marketplace that is working perfectly well.
   */
  async layout(): Promise<HomeLayout> {
    try {
      return normaliseLayout(
        await apiFetch<unknown>(CATALOG_ENDPOINTS.homepageLayout, {
          // Shorter than the 60s the other catalogue reads use.
          //
          // An administrator publishes an arrangement and immediately goes to
          // look at it. At 60s they see the old page, conclude publishing is
          // broken, and publish again — measured, that is exactly what
          // happened. The backend drops its own cached copy the moment a
          // layout is published and holds it for 60s otherwise, so asking
          // more often costs a small cached response, not a database read.
          revalidate: 10,
        }),
      );
    } catch {
      return defaultLayout();
    }
  },
};
