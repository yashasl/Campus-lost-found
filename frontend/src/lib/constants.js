export const CATEGORIES = [
  "Electronics",
  "Books & Notes",
  "ID & Cards",
  "Keys",
  "Bags & Backpacks",
  "Clothing",
  "Accessories",
  "Sports & Fitness",
  "Other",
];

export const ITEM_STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  rejected: "bg-rose-50 text-rose-700 ring-rose-600/20",
  claimed: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  recovered: "bg-teal-50 text-teal-700 ring-teal-600/20",
};

export const CLAIM_STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  rejected: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

export const ROLE_STYLES = {
  student: "bg-sky-50 text-sky-700 ring-sky-600/20",
  faculty: "bg-violet-50 text-violet-700 ring-violet-600/20",
  admin: "bg-slate-900 text-white ring-slate-900",
};

export const STATUS_LABELS = {
  pending: "Pending review",
  approved: "Published",
  rejected: "Rejected",
  claimed: "Claim in progress",
  recovered: "Recovered",
};

export const CLAIM_STATUS_LABELS = {
  pending: "Awaiting review",
  approved: "Approved",
  rejected: "Not approved",
};

export const PUBLIC_STATUS_OPTIONS = [
  { value: "", label: "Any status" },
  { value: "approved", label: "Available" },
  { value: "claimed", label: "Claim in progress" },
  { value: "recovered", label: "Recovered" },
];

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name A–Z" },
];
