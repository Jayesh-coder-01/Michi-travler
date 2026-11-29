import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  MessageCircle,
  Share2,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { apiFetch } from '../lib/api';

export default function ExploreFeedCard({ journey }) {
  const navigate = useNavigate();
  const {
    isSignedIn,
    toggleBookmark,
    toggleLike,
    toggleFollow,
    showToast,
  } = useAppState();

  const [isLiked, setIsLiked] = useState(Boolean(journey.isLiked));
  const [likesLabel, setLikesLabel] = useState(journey.likes);
  const [isBookmarked, setIsBookmarked] = useState(Boolean(journey.isBookmarked));
  const [isFollowing, setIsFollowing] = useState(
    Boolean(journey.isFollowingAuthor)
  );
  const [heartBurst, setHeartBurst] = useState(false);

  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedStopIdx, setSelectedStopIdx] = useState(null);

  const [comments, setComments] = useState(journey.previewComments || []);
  const [totalComments, setTotalComments] = useState(
    Math.max(journey.thoughts || 0, (journey.previewComments || []).length)
  );
  const [expandedComments, setExpandedComments] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const commentInputRef = useRef(null);

  useEffect(() => {
    setIsLiked(Boolean(journey.isLiked));
    setLikesLabel(journey.likes);
    setIsBookmarked(Boolean(journey.isBookmarked));
    setIsFollowing(Boolean(journey.isFollowingAuthor));
    setComments(journey.previewComments || []);
    setTotalComments(
      Math.max(journey.thoughts || 0, (journey.previewComments || []).length)
    );
  }, [journey]);

  const author = journey.author || journey.profileAuthor;
  const stops = journey.stops || [];

  // Build media carousel slides from cover image + stop photos
  const slides = useMemo(() => {
    const seen = new Set();
    const list = [];
    if (journey.image) {
      seen.add(journey.image);
      list.push({
        url: journey.image,
        label: journey.route,
        badge: `${journey.days} days`,
      });
    }
    stops.forEach((s) => {
      const photos =
        Array.isArray(s.photos) && s.photos.length > 0
          ? s.photos
          : s.photoUrl
            ? [{ url: s.photoUrl, caption: '' }]
            : [];
      photos.forEach((p) => {
        if (!seen.has(p.url)) {
          seen.add(p.url);
          list.push({
            url: p.url,
            label: p.caption || s.name,
            badge: `${s.name} · ${s.day}`,
          });
        }
      });
    });
    return list;
  }, [journey.image, journey.route, journey.days, stops]);

  const currentSlide = slides[slideIdx] || slides[0];

  const handleLike = async () => {
    const res = await toggleLike(journey.id);
    if (res) {
      setIsLiked(res.liked);
      setLikesLabel(res.likes);
    }
  };

  const handleDoubleTapLike = async () => {
    setHeartBurst(true);
    setTimeout(() => setHeartBurst(false), 650);
    if (!isLiked) {
      await handleLike();
    }
  };

  const handleBookmark = async () => {
    const res = await toggleBookmark(journey.id);
    if (res) setIsBookmarked(res.bookmarked);
  };

  const handleFollow = async () => {
    const res = await toggleFollow(author.handle);
    if (res) setIsFollowing(res.following);
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/journey/${journey.id}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Journey link copied');
    } catch {
      showToast(url);
    }
  };

  const handleLoadAllComments = async () => {
    if (expandedComments) {
      setExpandedComments(false);
      return;
    }
    setLoadingComments(true);
    try {
      const data = await apiFetch(
        `/api/journeys/${encodeURIComponent(journey.id)}`
      );
      setComments(data.comments || []);
      setTotalComments((data.comments || []).length);
      setExpandedComments(true);
    } catch (err) {
      showToast(err.message);
    } finally {
      setLoadingComments(false);
    }
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!isSignedIn) {
      showToast('Sign in to comment on journeys');
      navigate('/login');
      return;
    }
    const text = commentText.trim();
    if (!text || postingComment) return;
    setPostingComment(true);
    try {
      const { comment } = await apiFetch(
        `/api/journeys/${encodeURIComponent(journey.id)}/comments`,
        {
          method: 'POST',
          body: { text },
        }
      );
      setComments((prev) => [comment, ...prev]);
      setTotalComments((n) => n + 1);
      setCommentText('');
      showToast('Thought posted');
    } catch (err) {
      showToast(err.message);
    } finally {
      setPostingComment(false);
    }
  };

  const activeStop =
    selectedStopIdx !== null && stops[selectedStopIdx]
      ? stops[selectedStopIdx]
      : null;

  return (
    <article
      data-testid={`explore-feed-card-${journey.id}`}
      className="overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--card)] shadow-sm"
    >
      {/* 1. Instagram-style Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to={`/profile/${encodeURIComponent(author.handle)}`}
            className="inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent)] text-xs font-extrabold text-[#141A18] ring-2 ring-[var(--accent)]/25"
          >
            {author.avatarUrl ? (
              <img
                src={author.avatarUrl}
                alt={author.name}
                className="h-full w-full object-cover"
              />
            ) : (
              author.initials
            )}
          </Link>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-2">
              <Link
                to={`/profile/${encodeURIComponent(author.handle)}`}
                className="truncate text-sm font-bold text-[var(--foreground)] hover:text-[var(--accent)]"
              >
                {author.name}
              </Link>
              <span className="text-[11px] text-[var(--muted-foreground)]">
                · {journey.createdLabel || 'Recently'}
              </span>
            </div>
            <p className="truncate text-xs text-[var(--muted-foreground)]">
              {author.handle} · {journey.tag}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!journey.canEdit && (
            <button
              type="button"
              onClick={handleFollow}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                isFollowing
                  ? 'border border-[var(--primary)] bg-[var(--secondary)] text-[var(--foreground)]'
                  : 'bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90'
              }`}
            >
              {isFollowing ? 'Following ✓' : '+ Follow'}
            </button>
          )}
        </div>
      </div>

      {/* 2. Media Carousel with Double-Tap Like */}
      {currentSlide && (
        <div
          onDoubleClick={handleDoubleTapLike}
          className="relative aspect-[16/11] w-full select-none overflow-hidden bg-[#141A18]"
        >
          <img
            src={currentSlide.url}
            alt={currentSlide.label || journey.title}
            className="h-full w-full object-cover"
          />

          <span className="pointer-events-none absolute top-3.5 left-3.5 rounded-full bg-[#141A18]/70 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            {currentSlide.badge}
          </span>

          {slides.length > 1 && (
            <>
              <span className="pointer-events-none absolute top-3.5 right-3.5 rounded-full bg-[#141A18]/70 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                {slideIdx + 1} / {slides.length}
              </span>
              <button
                type="button"
                aria-label="Previous slide"
                onClick={() =>
                  setSlideIdx((i) => (i - 1 + slides.length) % slides.length)
                }
                className="absolute top-1/2 left-3 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#141A18]/60 text-white backdrop-blur-sm hover:bg-[#141A18]/85"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Next slide"
                onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
                className="absolute top-1/2 right-3 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#141A18]/60 text-white backdrop-blur-sm hover:bg-[#141A18]/85"
              >
                <ChevronRight className="size-4" />
              </button>

              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setSlideIdx(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === slideIdx ? 'w-5 bg-[var(--accent)]' : 'w-1.5 bg-white/60'
                    }`}
                  />
                ))}
              </div>
            </>
          )}

          {heartBurst && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <Heart className="size-20 animate-ping fill-[var(--accent)] text-[var(--accent)]" />
            </div>
          )}
        </div>
      )}

      {/* 3. Action Bar */}
      <div className="px-5 pt-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleLike}
              aria-label="Like journey"
              className={`inline-flex items-center gap-1.5 text-sm font-bold transition-colors ${
                isLiked
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--foreground)] hover:text-[var(--accent)]'
              }`}
            >
              <Heart className={`size-5 ${isLiked ? 'fill-current' : ''}`} />
              <span className="text-xs">{likesLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => commentInputRef.current?.focus()}
              aria-label="Comment on journey"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--foreground)] hover:text-[var(--accent)]"
            >
              <MessageCircle className="size-5" />
              <span className="text-xs">{totalComments}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label="Share journey link"
              className="inline-flex items-center text-[var(--foreground)] hover:text-[var(--accent)]"
            >
              <Share2 className="size-[18px]" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleBookmark}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark journey'}
            className={`inline-flex items-center transition-colors ${
              isBookmarked
                ? 'text-[var(--accent)]'
                : 'text-[var(--foreground)] hover:text-[var(--accent)]'
            }`}
          >
            <Bookmark className={`size-5 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* 4. Caption & Title */}
        <div className="mt-3">
          <Link to={`/journey/${journey.id}`} className="group block">
            <h2 className="font-heading text-lg font-extrabold tracking-[-.02em] text-[var(--foreground)] group-hover:text-[var(--accent)]">
              {journey.title}
            </h2>
          </Link>
          <p className="mt-1 text-sm leading-6 text-[var(--muted-foreground)]">
            <span className="mr-1.5 font-bold text-[var(--foreground)]">
              {author.handle}
            </span>
            {journey.summary}
          </p>
        </div>

        {/* 5. Compact Mini Stops Timeline */}
        {stops.length > 0 && (
          <div
            data-testid="feed-mini-timeline"
            className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-3.5"
          >
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-[.14em] text-[var(--muted-foreground)]">
              <span className="flex items-center gap-1">
                <MapPin className="size-3 text-[var(--accent)]" />
                <span>Stops timeline · {journey.meta}</span>
              </span>
              <Link
                to={`/journey/${journey.id}`}
                className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
              >
                {journey.storyContent ? (
                  <>
                    <BookOpen className="size-3" />
                    <span>Read full blog →</span>
                  </>
                ) : (
                  <span>Open route →</span>
                )}
              </Link>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {stops.map((stop, idx) => {
                const isEnd = idx === stops.length - 1;
                const isSelected = selectedStopIdx === idx;
                return (
                  <div key={`${stop.name}-${idx}`} className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedStopIdx((prev) => (prev === idx ? null : idx))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        isSelected
                          ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--foreground)]'
                          : 'border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <span
                        className={`size-2 rounded-full ${
                          isEnd ? 'bg-[var(--primary)]' : 'bg-[var(--accent)]'
                        }`}
                      />
                      <span>{stop.name}</span>
                      <span className="text-[10px] text-[var(--muted-foreground)]">
                        {stop.day}
                      </span>
                    </button>
                    {idx < stops.length - 1 && (
                      <span className="mx-1 h-px w-4 border-t border-dashed border-[var(--border)]" />
                    )}
                  </div>
                );
              })}
            </div>

            {activeStop && (
              <div className="mt-2.5 rounded-xl border border-[var(--border)]/70 bg-[var(--card)] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--foreground)]">
                    {activeStop.name} · {activeStop.mode}
                  </span>
                  <Link
                    to={`/journey/${journey.id}`}
                    className="font-bold text-[var(--accent)] hover:underline"
                  >
                    See stop →
                  </Link>
                </div>
                <p className="mt-1 leading-5 text-[var(--muted-foreground)]">
                  {activeStop.note || 'No stop note added yet.'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* 6. Inline Comments Preview + Quick Post */}
        <div className="mt-4 border-t border-[var(--border)]/60 pt-3 pb-4">
          {totalComments > comments.length && !expandedComments && (
            <button
              type="button"
              disabled={loadingComments}
              onClick={handleLoadAllComments}
              className="mb-2 text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              {loadingComments
                ? 'Loading thoughts…'
                : `View all ${totalComments} thoughts`}
            </button>
          )}

          {expandedComments && comments.length > 2 && (
            <button
              type="button"
              onClick={() => setExpandedComments(false)}
              className="mb-2 text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              Show fewer thoughts
            </button>
          )}

          {comments.length > 0 && (
            <div className="space-y-1.5">
              {(expandedComments ? comments : comments.slice(0, 2)).map((c) => (
                <div key={c.id} className="text-xs leading-5">
                  <Link
                    to={`/profile/${encodeURIComponent(c.handle)}`}
                    className="mr-1.5 font-bold text-[var(--foreground)] hover:text-[var(--accent)]"
                  >
                    {c.handle}
                  </Link>
                  <span className="text-[var(--muted-foreground)]">{c.text}</span>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handlePostComment} className="mt-3 flex items-center gap-2">
            <input
              ref={commentInputRef}
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={
                isSignedIn ? 'Add a thought…' : 'Sign in to add a thought…'
              }
              className="h-9 flex-1 rounded-full border border-[var(--input)] bg-[var(--background)] px-3.5 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={postingComment || (!commentText.trim() && isSignedIn)}
              className="rounded-full px-3 py-1.5 text-xs font-bold text-[var(--accent)] hover:bg-[var(--accent)]/10 disabled:opacity-40"
            >
              {postingComment ? '…' : 'Post'}
            </button>
          </form>
        </div>
      </div>
    </article>
  );
}
