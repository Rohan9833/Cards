// Marker IDs 1, 2, 3 (printed on the cards). Key = IDs read left -> right.
// Edit title/detail/bg for your 6 outcomes. bg must be a full Tailwind class.
export const CARD_IDS = [1, 2, 3];

export const ACTIONS = {
  "123": { title: "Welcome",  detail: "Order 1 - 2 - 3", bg: "bg-emerald-600" },
  "132": { title: "Products", detail: "Order 1 - 3 - 2", bg: "bg-sky-600" },
  "213": { title: "Offers",   detail: "Order 2 - 1 - 3", bg: "bg-amber-600" },
  "231": { title: "Video",    detail: "Order 2 - 3 - 1", bg: "bg-rose-600" },
  "312": { title: "Gallery",  detail: "Order 3 - 1 - 2", bg: "bg-violet-600" },
  "321": { title: "Contact",  detail: "Order 3 - 2 - 1", bg: "bg-slate-700" },
};
