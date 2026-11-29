import {
  Backpack,
  BookOpen,
  Dumbbell,
  IdCard,
  KeyRound,
  Laptop,
  Package,
  Shirt,
  Watch,
} from "lucide-react";

const ICONS = {
  Electronics: Laptop,
  "Books & Notes": BookOpen,
  "ID & Cards": IdCard,
  Keys: KeyRound,
  "Bags & Backpacks": Backpack,
  Clothing: Shirt,
  Accessories: Watch,
  "Sports & Fitness": Dumbbell,
  Other: Package,
};

export const CATEGORY_THEMES = {
  Electronics: "bg-sky-50 text-sky-600",
  "Books & Notes": "bg-amber-50 text-amber-600",
  "ID & Cards": "bg-violet-50 text-violet-600",
  Keys: "bg-emerald-50 text-emerald-600",
  "Bags & Backpacks": "bg-orange-50 text-orange-600",
  Clothing: "bg-rose-50 text-rose-600",
  Accessories: "bg-teal-50 text-teal-600",
  "Sports & Fitness": "bg-lime-50 text-lime-600",
  Other: "bg-slate-100 text-slate-600",
};

export default function CategoryIcon({ category, className = "h-5 w-5" }) {
  const Icon = ICONS[category] || Package;
  return <Icon className={className} aria-hidden="true" />;
}
