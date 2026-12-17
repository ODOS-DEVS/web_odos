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
      return normaliseLayout(await apiFetch<unknown>(CATALOG_ENDPOINTS.homepageLayout));
    } catch {
      return defaultLayout();
    }
  },
};
