import { VOUCHERS_ENDPOINTS } from "@/libs/api-endpoint";
import type { OrderItemCreate, StoreVoucherRead, VoucherWalletRead } from "@/types/api";
import type { Voucher } from "@/types/catalog";
import type { SavedVoucher } from "@/types/voucher";
import { formatMoney } from "@/libs/format";
import { rewriteMoneyText } from "@/libs/money-text";
import { apiFetch } from "./http";
import { toVoucher } from "./mappers";

/**
 * One cart line as the promotion endpoints expect it. The API validates
 * preview items with the same schema as order items (`OrderItemCreate`, where
 * `title` is required), so build them with `toOrderItems` — a narrower shape
 * made every code fail with a bare "Field required".
 */
export type PromotionItemInput = OrderItemCreate;

export type VoucherPreviewInput = {
  voucher_code: string;
  items: PromotionItemInput[];
  shipping_amount?: number;
};

/** What a voucher is worth against a specific cart, straight from `POST /vouchers/preview`. */
export type VoucherPreview = {
  voucher_id: string;
  code: string;
  title: string;
  reward_text: string;
  discount_amount: number;
  subtotal_amount: number;
  shipping_amount: number;
  total_amount: number;
};

/** A claimed voucher keeps the wallet's own `status` ("active", "used", "expired"). */
function toSavedVoucher(v: VoucherWalletRead): SavedVoucher & { status: string } {
  return {
    id: v.id,
    code: v.code,
    label: v.title,
    rewardText: rewriteMoneyText(v.reward_text, formatMoney),
    minSpend: v.min_subtotal,
    expiresAt: v.expires_at ?? null,
    status: v.status,
  };
}

export const vouchersService = {
  /** Public: every offer currently on the board. */
  async promotions(): Promise<Voucher[]> {
    const rows = await apiFetch<StoreVoucherRead[]>(VOUCHERS_ENDPOINTS.promotions);
    return rows.map(toVoucher);
  },

  /** Public: the offers a single vendor is running. */
  async forStore(storeId: string): Promise<Voucher[]> {
    const rows = await apiFetch<StoreVoucherRead[]>(VOUCHERS_ENDPOINTS.forStore(storeId));
    return rows.map(toVoucher);
  },

  /** The shopper's own wallet of claimed vouchers. */
  async mine() {
    const rows = await apiFetch<VoucherWalletRead[]>(VOUCHERS_ENDPOINTS.mine, { revalidate: false });
    return rows.map(toSavedVoucher);
  },

  /** Moves a public offer into the shopper's wallet. */
  claim: (voucherId: string) => apiFetch<void>(VOUCHERS_ENDPOINTS.claim(voucherId), { method: "POST" }),

  /** Saves a typed code, a shop's own included. 404 when it can't be used. */
  redeem: (code: string) => apiFetch<unknown>(VOUCHERS_ENDPOINTS.redeem, { method: "POST", body: { code } }),

  /** Checks a code against a cart before checkout, so the shopper sees the discount first. */
  preview: async (input: VoucherPreviewInput): Promise<VoucherPreview> => {
    const preview = await apiFetch<VoucherPreview>(VOUCHERS_ENDPOINTS.preview, { method: "POST", body: input });
    return { ...preview, reward_text: rewriteMoneyText(preview.reward_text, formatMoney) };
  },
};
