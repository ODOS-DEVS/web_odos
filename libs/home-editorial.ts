export type Tile = {
  id: string;
  href: string;
  eyebrow: string;
  /** Call to action. Only a real markdown gets to say "deal". */
  cta: string;
  title: string;
  price: string;
  originalPrice: string;
  imageSrc: string;
  bgClass: string;
  layout: "hero" | "row";
};



/** Background colours the collage cycles through, since products carry no brand colour. */
/**
 * The three collage tiles, in order: hero, then the two rows.
 *
 * Sampled from the approved design rather than picked: the hero is a near-black
 * charcoal so the inner image panel (`bg-white/[0.07]`) reads as a subtle lift
 * rather than a pale slab, which is what the previous mid-grey #3b3c3e made it
 * look like. The blue carries more saturation for the same reason — it has to
 * hold white type and an orange eyebrow without either going muddy.
 */
export const TILE_BACKGROUNDS = ["bg-[#2b2c2e]", "bg-[#15509f]", "bg-[#15262c]"] as const;
