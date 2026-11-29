import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  LayoutGrid,
  Rows3,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { EXPLORE_CATEGORIES } from '../data/journeys';
import JourneyCard from '../components/JourneyCard';
import ExploreFeedCard from '../components/ExploreFeedCard';
import { useAppState } from '../context/AppStateContext';
import { apiFetch } from '../lib/api';

const DURATION_FILTERS = ['Any length', '1–3 days', '4–6 days', '7+ days'];
const PAGE_SIZE = 9;

export default function ExplorePage() {
  const { isSignedIn } = useAppState();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [activeCategory, setActiveCategory] = useState('All journeys');
  const [sortBy, setSortBy] = useState('For you');
  const [viewMode, setViewMode] = useState('feed'); // 'feed' | 'grid'
  const [feedScope, setFeedScope] = useState('all'); // 'all' | 'following'
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [durationFilter, setDurationFilter] = useState('Any length');
  const [savedOnly, setSavedOnly] = useState(false);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 220);
    return () => clearTimeout(t);
  }, [query]);

  const fetchJourneys = useCallback(
    async (targetPage = 1, append = false) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: String(PAGE_SIZE),
          sort: sortBy,
        });
        if (debouncedQuery.trim()) params.set('q', debouncedQuery.trim());
        if (activeCategory !== 'All journeys') params.set('tag', activeCategory);
        if (durationFilter !== 'Any length') params.set('duration', durationFilter);
        if (savedOnly) params.set('savedOnly', 'true');
        if (feedScope === 'following') params.set('followingOnly', 'true');

        const data = await apiFetch(`/api/journeys?${params.toString()}`);
        setItems((prev) => (append ? [...prev, ...data.items] : data.items));
        setTotal(data.total);
        setPage(data.page);
        setHasMore(Boolean(data.hasMore));
      } catch {
        // Keep current list on transient failure
      } finally {
        setLoading(false);
      }
    },
    [debouncedQuery, activeCategory, durationFilter, savedOnly, feedScope, sortBy]
  );

  useEffect(() => {
    fetchJourneys(1, false);
  }, [fetchJourneys]);

  return (
    <main className="mx-auto max-w-[1400px] px-5 py-12 lg:px-8 lg:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--accent)]">
          THE ATLAS
        </p>
        <h1 className="font-heading mt-3 text-4xl font-extrabold leading-[1.02] tracking-[-.06em] text-[var(--foreground)] sm:text-6xl">
          Find your next <br />
          <span className="text-[var(--accent)]">way through.</span>
        </h1>
      </div>

      {/* Search Bar */}
      <div className="mt-8 max-w-2xl">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 size-4 text-[var(--muted-foreground)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search places, stops, people, or a feeling..."
            className="h-12 w-full rounded-full border border-[var(--border)] bg-[var(--card)] pl-11 pr-5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {EXPLORE_CATEGORIES.map((category) => {
          const isActive = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setActiveCategory(category)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-[var(--foreground)] text-[var(--background)]'
                  : 'border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--accent)]'
              }`}
            >
              <span>{category}</span>
              {category === 'All journeys' && <ChevronDown className="size-3.5" />}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowMoreFilters((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
            showMoreFilters
              ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--foreground)]'
              : 'border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:border-[var(--accent)] hover:text-[var(--foreground)]'
          }`}
        >
          <SlidersHorizontal className="size-3.5" />
          <span>More filters</span>
        </button>
      </div>

      {showMoreFilters && (
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
              Duration:
            </span>
            {DURATION_FILTERS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDurationFilter(d)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  durationFilter === d
                    ? 'bg-[var(--accent)] text-[#141A18]'
                    : 'bg-[var(--secondary)] text-[var(--foreground)]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          {isSignedIn && (
            <button
              type="button"
              onClick={() => setSavedOnly((prev) => !prev)}
              className={`rounded-full border px-3.5 py-1 text-xs font-semibold ${
                savedOnly
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'border-[var(--border)] text-[var(--foreground)]'
              }`}
            >
              {savedOnly ? 'Saved only ✓' : 'Saved only'}
            </button>
          )}
        </div>
      )}

      {/* Subheader with For You / Following + Feed / Grid Toggle */}
      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-baseline gap-3">
            <span className="font-heading text-lg font-extrabold text-[var(--foreground)]">
              Featured paths
            </span>
            <span className="text-xs text-[var(--muted-foreground)]">
              {total} {total === 1 ? 'journey' : 'journeys'}
            </span>
          </div>

          {isSignedIn && (
            <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--card)] p-0.5">
              <button
                type="button"
                onClick={() => setFeedScope('all')}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                  feedScope === 'all'
                    ? 'bg-[var(--foreground)] text-[var(--background)]'
                    : 'text-[var(--muted-foreground)]'
                }`}
              >
                For you
              </button>
              <button
                type="button"
                onClick={() => setFeedScope('following')}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                  feedScope === 'following'
                    ? 'bg-[var(--foreground)] text-[var(--background)]'
                    : 'text-[var(--muted-foreground)]'
                }`}
              >
                Following
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Explore view mode"
            className="inline-flex rounded-full border border-[var(--border)] bg-[var(--card)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('feed')}
              aria-label="Feed view"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                viewMode === 'feed'
                  ? 'bg-[var(--accent)] text-[#141A18]'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <Rows3 className="size-3.5" />
              <span>Feed</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[var(--accent)] text-[#141A18]'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <LayoutGrid className="size-3.5" />
              <span>Grid</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setSortBy((prev) =>
                prev === 'For you'
                  ? 'Most liked'
                  : prev === 'Most liked'
                    ? 'Longest'
                    : 'For you'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--accent)]"
          >
            <span>Sort: {sortBy}</span>
            <ChevronDown className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Results Feed or Grid */}
      {loading && items.length === 0 ? (
        <div
          className={
            viewMode === 'feed'
              ? 'mx-auto mt-8 max-w-[680px] space-y-6'
              : 'mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3'
          }
        >
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-96 animate-pulse rounded-[24px] border border-[var(--border)] bg-[var(--card)]"
            />
          ))}
        </div>
      ) : items.length > 0 ? (
        <>
          {viewMode === 'feed' ? (
            <div className="mx-auto mt-8 max-w-[680px] space-y-8">
              {items.map((journey) => (
                <ExploreFeedCard key={journey.id} journey={journey} />
              ))}
            </div>
          ) : (
            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {items.map((journey) => (
                <JourneyCard key={journey.id} journey={journey} />
              ))}
            </div>
          )}

          {hasMore && (
            <div className="mt-10 flex justify-center">
              <button
                type="button"
                disabled={loading}
                onClick={() => fetchJourneys(page + 1, true)}
                className="michi-interactive rounded-full border border-[var(--border)] bg-[var(--card)] px-6 py-2.5 text-xs font-bold text-[var(--foreground)] hover:border-[var(--accent)]"
              >
                {loading ? 'Loading…' : 'Load more paths'}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="mt-10 rounded-[20px] border border-[var(--border)] bg-[var(--card)] p-10 text-center">
          <p className="font-heading text-lg font-bold text-[var(--foreground)]">
            No matching paths yet
          </p>
          <p className="mt-2 text-sm text-[var(--muted-foreground)]">
            {feedScope === 'following'
              ? 'Follow more travellers or switch back to For you.'
              : 'Try clearing your filter or searching for another region.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveCategory('All journeys');
              setDurationFilter('Any length');
              setSavedOnly(false);
              setFeedScope('all');
            }}
            className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[#141A18]"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Bottom Banner */}
      <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-[24px] border border-[var(--border)] bg-[var(--secondary)]/60 p-8 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--accent)]">
            A note for the curious
          </p>
          <h2 className="font-heading mt-2 text-2xl font-extrabold tracking-[-.04em] text-[var(--foreground)]">
            You don’t need a plan. You need a direction.
          </h2>
        </div>
        <Link
          to="/create-trip"
          className="michi-interactive shrink-0 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-bold text-[#141A18] hover:bg-[#ff8c60]"
        >
          Start your journey →
        </Link>
      </div>
    </main>
  );
}
