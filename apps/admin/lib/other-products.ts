import type { IconName } from "@/components/Icons";

export type CategoryKey = "utilities" | "results" | "gift_cards";

/** `key` makes an item switchable in stock in admin (stored as "<category>.<key>" in settings.item_stock). */
export type OtherItem = { key?: string; name: string; detail: string; icon: IconName; tag?: string };

// Items on the Utilities, Result Checkers and Gift Cards pages.
export const OTHER_PRODUCTS: Record<CategoryKey, { label: string; items: OtherItem[] }> = {
  utilities: {
    label: "Utilities",
    items: [
      { key: "dstv", name: "DStv", detail: "Renew or change your DStv package.", icon: "tv" },
      { key: "gotv", name: "GOtv", detail: "Renew or change your GOtv package.", icon: "tv" },
      { key: "startimes", name: "StarTimes", detail: "Top up your StarTimes subscription.", icon: "tv" },
      { name: "More utilities", detail: "Electricity, water and more, soon.", icon: "bolt" },
    ],
  },
  results: {
    label: "Result Checkers",
    items: [
      { key: "waec", name: "WAEC", detail: "Result checker voucher (serial + PIN).", icon: "cap" },
      { key: "bece", name: "BECE", detail: "Result checker voucher (serial + PIN).", icon: "cap" },
      { key: "wassce", name: "WASSCE", detail: "Result checker voucher (serial + PIN).", icon: "cap" },
    ],
  },
  gift_cards: {
    label: "Gift Cards",
    items: [
      { key: "amazon", name: "Amazon", detail: "Amazon.com gift card.", icon: "gift", tag: "USA only" },
      { key: "itunes", name: "iTunes", detail: "Apple / iTunes gift card.", icon: "gift", tag: "USA only" },
      { key: "playstation", name: "PlayStation", detail: "PlayStation Store gift card.", icon: "gift", tag: "USA only" },
      { key: "steam", name: "Steam", detail: "Steam wallet gift card.", icon: "gift", tag: "USA only" },
    ],
  },
};

export const stockKey = (category: CategoryKey, item: string) => `${category}.${item}`;
