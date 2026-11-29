import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Filter,
  PackageCheck,
  PackageSearch,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import ItemCard from "../../components/ItemCard";
import Pagination from "../../components/Pagination";
import EmptyState from "../../components/EmptyState";
import PageError from "../../components/PageError";
import { lostApi, foundApi } from "../../api/items";
import { CATEGORIES, PUBLIC_STATUS_OPTIONS, SORT_OPTIONS } from "../../lib/constants";
import { todayInputValue } from "../../lib/format";
import { useDebounce } from "../../hooks/useDebounce";

const PAGE_SIZE = 12;

function GridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="card overflow-hidden">
          <div className="skeleton aspect-[4/3] w-full rounded-none" />
          <div className="space-y-3 p-4">
            <div className="skeleton h-3 w-20" />
            <div className="skeleton h-5 w-3/4" />
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function BrowseItems({ type = "lost" }) {
  const isLost = type === "lost";
  const api = isLost ? lostApi : foundApi;
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [advanced, setAdvanced] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const debouncedQ = useDebounce(q, 350);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError(null);
    api
      .list({
        q: debouncedQ.trim() || undefined,
        category: category || undefined,
        location: location.trim() || undefined,
        status: status || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        sort,
        page,
        page_size: PAGE_SIZE,
      })
      .then(({ data: payload }) => {
        if (!ignore) setData(payload);
      })
      .catch((requestError) => {
        if (!ignore) setError(requestError);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [api, category, dateFrom, dateTo, debouncedQ, location, page, refreshKey, sort, status]);

  const resetPage = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  const clearFilters = () => {
    setQ("");
    setCategory("");
    setLocation("");
    setStatus("");
    setDateFrom("");
    setDateTo("");
    setSort("newest");
    setPage(1);
  };

  const activeFilters = [category, location, status, dateFrom, dateTo].filter(Boolean).length;
  const total = data?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Browse campus reports"
        title={isLost ? "Lost items on campus" : "Found items on campus"}
        description={
          isLost
            ? "Search through belongings reported lost by students and faculty. If you found one of these items, report it so the owner can be notified."
            : "See what has been handed in around campus. Sensitive identifying details are kept private until an ownership claim is reviewed."
        }
        actions={
          <Link to={isLost ? "/app/report/found" : "/app/report/lost"} className="btn btn-primary">
            {isLost ? <PackageCheck className="h-4 w-4" /> : <PackageSearch className="h-4 w-4" />}
            {isLost ? "I found an item" : "I lost an item"}
          </Link>
        }
      />

      <section className="card p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
              placeholder={isLost ? "Search lost items by name or description…" : "Search found items by name or description…"}
              className="input pl-10"
              aria-label="Search items"
            />
            {q ? (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <select value={category} onChange={resetPage(setCategory)} className="input lg:w-48" aria-label="Filter by category">
            <option value="">All categories</option>
            {CATEGORIES.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>

          <select value={sort} onChange={resetPage(setSort)} className="input lg:w-44" aria-label="Sort items">
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setAdvanced((value) => !value)}
            className={`btn ${advanced ? "btn-dark" : "btn-secondary"}`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
            {activeFilters ? (
              <span className="rounded-full bg-primary-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {activeFilters}
              </span>
            ) : null}
          </button>
        </div>

        {advanced ? (
          <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="label text-xs" htmlFor="filter-location">Campus location</label>
              <input
                id="filter-location"
                value={location}
                onChange={resetPage(setLocation)}
                placeholder="e.g. Central Library"
                className="input"
              />
            </div>
            <div>
              <label className="label text-xs" htmlFor="filter-status">Status</label>
              <select id="filter-status" value={status} onChange={resetPage(setStatus)} className="input">
                {PUBLIC_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label text-xs" htmlFor="filter-from">From date</label>
              <input
                id="filter-from"
                type="date"
                max={todayInputValue()}
                value={dateFrom}
                onChange={resetPage(setDateFrom)}
                className="input"
              />
            </div>
            <div>
              <label className="label text-xs" htmlFor="filter-to">To date</label>
              <input
                id="filter-to"
                type="date"
                max={todayInputValue()}
                value={dateTo}
                onChange={resetPage(setDateTo)}
                className="input"
              />
            </div>
            <div className="flex items-end">
              <button type="button" onClick={clearFilters} className="btn btn-secondary w-full">
                <RotateCcw className="h-4 w-4" />
                Reset filters
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">
          {loading ? "Loading reports…" : `${total} ${total === 1 ? "report" : "reports"} found`}
        </p>
        {activeFilters || q ? (
          <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-primary-600">
            <Filter className="h-3.5 w-3.5" />
            Clear all filters
          </button>
        ) : null}
      </div>

      {loading ? (
        <GridSkeleton />
      ) : error ? (
        <PageError
          title="We couldn't load these reports"
          message="Please make sure the backend is running, then try again."
          onRetry={() => setRefreshKey((value) => value + 1)}
        />
      ) : data?.items?.length ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={(next) => {
            setPage(next);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }} className="pt-2" />
        </>
      ) : (
        <EmptyState
          icon={isLost ? PackageSearch : PackageCheck}
          title={isLost ? "No lost items match your search" : "No found items match your search"}
          description={
            q || activeFilters
              ? "Try removing a filter or searching with a different keyword."
              : isLost
                ? "No lost items have been published yet. Check back soon or create a report."
                : "No found items have been published yet. If you found something, help it get home."
          }
          action={
            q || activeFilters ? (
              <button type="button" onClick={clearFilters} className="btn btn-secondary">
                Clear filters
              </button>
            ) : (
              <Link to={isLost ? "/app/report/lost" : "/app/report/found"} className="btn btn-primary">
                {isLost ? "Report a lost item" : "Report a found item"}
              </Link>
            )
          }
        />
      )}
    </div>
  );
}
