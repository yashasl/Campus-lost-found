import { ArrowUpRight, CalendarDays, MapPin, MessageSquareText } from "lucide-react";
import { Link } from "react-router-dom";
import { assetUrl } from "../api/client";
import { formatDate, truncate } from "../lib/format";
import CategoryIcon, { CATEGORY_THEMES } from "./CategoryIcon";
import { StatusBadge } from "./StatusBadge";

export default function ItemCard({ item }) {
  const isLost = item.item_type === "lost";
  const location = isLost ? item.lost_location : item.found_location;
  const itemDate = isLost ? item.lost_date : item.found_date;
  const image = assetUrl(item.image_url);

  return (
    <Link
      to={`/app/items/${item.item_type}/${item.id}`}
      className="group card card-hover flex h-full flex-col overflow-hidden"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        {image ? (
          <img
            src={image}
            alt={item.item_name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-white to-primary-50">
            <div className={`grid h-16 w-16 place-items-center rounded-2xl ${CATEGORY_THEMES[item.category] || CATEGORY_THEMES.Other}`}>
              <CategoryIcon category={item.category} className="h-8 w-8" />
            </div>
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span
            className={`badge shadow-sm ${
              isLost
                ? "bg-rose-600 text-white ring-rose-600"
                : "bg-emerald-600 text-white ring-emerald-600"
            }`}
          >
            {isLost ? "Lost" : "Found"}
          </span>
        </div>
        <div className="absolute right-3 top-3">
          <StatusBadge status={item.status} className="bg-white/95 shadow-sm backdrop-blur" />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{item.category}</p>
        <div className="mt-1 flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold leading-snug text-ink-950 group-hover:text-primary-700">
            {item.item_name}
          </h3>
          <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-primary-500" />
        </div>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-500">
          {truncate(item.description, 110)}
        </p>

        <div className="mt-auto space-y-1.5 pt-4 text-xs text-slate-500">
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{location}</span>
          </p>
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              {isLost ? "Lost" : "Found"} {formatDate(itemDate)}
            </p>
            {!isLost && item.claim_count > 0 ? (
              <span className="flex items-center gap-1 text-slate-400">
                <MessageSquareText className="h-3.5 w-3.5" />
                {item.claim_count}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </Link>
  );
}
