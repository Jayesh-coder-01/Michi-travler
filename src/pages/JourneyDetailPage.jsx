import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Camera,
  Heart,
  MessageCircle,
  Pencil,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { apiFetch } from '../lib/api';
import RouteMap from '../components/RouteMap';
import MarkdownContent, {
  estimateReadingMinutes,
} from '../components/MarkdownContent';
import PhotoLightbox from '../components/PhotoLightbox';

const GUIDE_QUESTIONS = [
  'Best season for this route?',
  'Local rail pass or transit tips?',
  'Quiet places to stay along the way?',
];

export default function JourneyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    isSignedIn,
    toggleBookmark,
    toggleLike,
    toggleFollow,
    deleteJourney,
    showToast,
  } = useAppState();

  const [journey, setJourney] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [viewMode, setViewMode] = useState('Full Story');
  const [activeStopIndex, setActiveStopIndex] = useState(null);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [thoughtsOpen, setThoughtsOpen] = useState(true);
  const [thoughtText, setThoughtText] = useState('');
  const [postingThought, setPostingThought] = useState(false);

  const [guideOpen, setGuideOpen] = useState(false);
  const [guideQuestion, setGuideQuestion] = useState('');
  const [guideAnswer, setGuideAnswer] = useState('');
  const [guideLoading, setGuideLoading] = useState(false);

  const loadJourney = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    try {
      const data = await apiFetch(`/api/journeys/${encodeURIComponent(id)}`);
      setJourney(data.journey);
      setComments(data.comments || []);
    } catch (err) {
      if (err.status === 404) setNotFound(true);
      else showToast(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadJourney();
  }, [loadJourney]);

  const galleryPhotos = useMemo(() => {
    if (!journey) return [];
    const list = [];
    (journey.stops || []).forEach((stop) => {
      const photos =
        Array.isArray(stop.photos) && stop.photos.length > 0
          ? stop.photos
          : stop.photoUrl
            ? [{ url: stop.photoUrl, caption: '' }]
            : [];
      photos.forEach((p) => {
        list.push({
          url: p.url,
          caption: p.caption || '',
          stopName: stop.name,
        });
      });
    });
    return list;
  }, [journey]);

  const openPhotoInLightbox = (url) => {
    const idx = galleryPhotos.findIndex((p) => p.url === url);
    setLightboxIndex(idx >= 0 ? idx : 0);
  };

  const jumpToStop = (idx) => {
    setActiveStopIndex(idx);
    const el = document.getElementById(`stop-${idx}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleLike = async () => {
    if (!journey) return;
    const res = await toggleLike(journey.id);
    if (res) {
      setJourney((prev) => ({
        ...prev,
        isLiked: res.liked,
        likesCount: res.likesCount,
        likes: res.likes,
      }));
    }
  };

  const handleBookmark = async () => {
    if (!journey) return;
    const res = await toggleBookmark(journey.id);
    if (res) {
      setJourney((prev) => ({ ...prev, isBookmarked: res.bookmarked }));
    }
  };

  const handleFollow = async () => {
    if (!journey) return;
    const res = await toggleFollow(journey.author.handle);
    if (res) {
      setJourney((prev) => ({ ...prev, isFollowingAuthor: res.following }));
    }
  };

  const handlePostThought = async (e) => {
    e.preventDefault();
    if (!isSignedIn) {
      navigate('/login');
      return;
    }
    const text = thoughtText.trim();
    if (!text || postingThought) return;

    setPostingThought(true);
    try {
      const { comment } = await apiFetch(
        `/api/journeys/${encodeURIComponent(journey.id)}/comments`,
        {
          method: 'POST',
          body: { text },
        }
      );
      setComments((prev) => [comment, ...prev]);
      setJourney((prev) => ({ ...prev, thoughts: (prev.thoughts || 0) + 1 }));
      setThoughtText('');
      showToast('Thought added');
    } catch (err) {
      showToast(err.message);
    } finally {
      setPostingThought(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await apiFetch(
        `/api/journeys/comments/${encodeURIComponent(commentId)}`,
        { method: 'DELETE' }
      );
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setJourney((prev) => ({
        ...prev,
        thoughts: Math.max(0, (prev.thoughts || 1) - 1),
      }));
      showToast('Thought deleted');
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteJourney = async () => {
    if (!window.confirm('Delete this journey permanently?')) return;
    try {
      await deleteJourney(journey.id);
      navigate('/explore');
    } catch (err) {
      showToast(err.message);
    }
  };

  const askGuide = async (questionText) => {
    const q = (questionText ?? guideQuestion).trim();
    if (!q || guideLoading || !journey) return;
    setGuideOpen(true);
    setGuideLoading(true);
    setGuideQuestion(q);
    try {
      const data = await apiFetch('/api/chat', {
        method: 'POST',
        body: {
          journeyId: journey.id,
          messages: [{ role: 'user', content: q }],
        },
      });
      setGuideAnswer(data.reply);
    } catch (err) {
      setGuideAnswer(`Unable to reach Wayfinder AI right now (${err.message}).`);
    } finally {
      setGuideLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-[1400px] px-5 py-14 lg:px-8">
        <div className="h-96 animate-pulse rounded-[24px] border border-[var(--border)] bg-[var(--card)]" />
      </main>
    );
  }

  if (notFound || !journey) {
    return (
      <main className="mx-auto max-w-[720px] px-5 py-20 text-center">
        <h1 className="font-heading text-3xl font-extrabold text-[var(--foreground)]">
          Journey not found
        </h1>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          This path may be private or no longer exists.
        </p>
        <Link
          to="/explore"
          className="mt-6 inline-block rounded-full bg-[var(--accent)] px-6 py-2.5 text-xs font-bold text-[#141A18]"
        >
          Back to atlas
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1400px] px-5 py-10 lg:px-8 lg:py-14">
      <Link
        to="/explore"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)]"
      >
        <ArrowLeft className="size-3.5" />
        <span>Back to atlas</span>
      </Link>

      {/* Header Meta */}
      <div className="mt-6 flex flex-wrap items-end justify-between gap-6 border-b border-[var(--border)] pb-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-[var(--accent)]">
            {journey.days} days · {journey.tag}
            {journey.status === 'draft' && ' · DRAFT'}
          </p>
          <h1 className="font-heading mt-2 text-3xl font-extrabold tracking-[-.05em] text-[var(--foreground)] sm:text-5xl">
            {journey.title}
          </h1>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              to={`/profile/${encodeURIComponent(journey.author.handle)}`}
              className="flex items-center gap-3 hover:opacity-85"
            >
              <span className="inline-flex size-9 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-extrabold text-[#141A18]">
                {journey.author.initials}
              </span>
              <p className="text-sm text-[var(--muted-foreground)]">
                <strong className="text-[var(--foreground)]">
                  {journey.author.name}
                </strong>{' '}
                {journey.author.handle}
              </p>
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {journey.canEdit && (
            <>
              <Link
                to={`/edit-trip/${journey.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-xs font-bold text-[var(--foreground)] hover:border-[var(--accent)]"
              >
                <Pencil className="size-3.5" />
                <span>Edit</span>
              </Link>
              <button
                type="button"
                onClick={handleDeleteJourney}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-xs font-bold text-[var(--destructive)] hover:border-[var(--destructive)]"
              >
                <Trash2 className="size-3.5" />
                <span>Delete</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleLike}
            aria-label="Like journey"
            className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors ${
              journey.isLiked
                ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--accent)]'
            }`}
          >
            <Heart className={`size-4 ${journey.isLiked ? 'fill-current' : ''}`} />
            <span>{journey.likes}</span>
          </button>

          <button
            type="button"
            onClick={handleBookmark}
            aria-label="Bookmark journey"
            className={`inline-flex size-10 items-center justify-center rounded-full border transition-colors ${
              journey.isBookmarked
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[#141A18]'
                : 'border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--accent)]'
            }`}
          >
            <Bookmark
              className={`size-4 ${journey.isBookmarked ? 'fill-current' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* 2-Column Split */}
      <div className="mt-10 grid gap-10 lg:grid-cols-[1.05fr_.95fr]">
        {/* Left: Cover + Whole-Trip Blog + Photo Strip + Interactive Route Map */}
        <div className="space-y-8">
          <div className="overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--card)]">
            <img
              src={journey.image}
              alt={journey.title}
              className="aspect-[16/10] w-full object-cover"
            />
            <div className="p-6 lg:p-8">
              <p className="text-base leading-8 text-[var(--muted-foreground)]">
                {journey.summary}
              </p>
            </div>
          </div>

          {journey.storyContent && journey.storyContent.trim() && (
            <section className="rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-6 lg:p-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)]/70 pb-4">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-[var(--accent)]">
                  <BookOpen className="size-3.5" />
                  <span>FULL TRIP BLOG</span>
                </p>
                <span className="rounded-full bg-[var(--secondary)] px-3 py-1 text-[11px] font-semibold text-[var(--foreground)]">
                  {estimateReadingMinutes(journey.storyContent)} min read
                </span>
              </div>
              <MarkdownContent content={journey.storyContent} />
            </section>
          )}

          {galleryPhotos.length > 0 && (
            <section className="rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-6">
              <div className="mb-4 flex items-center justify-between">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-[var(--muted-foreground)]">
                  <Camera className="size-3.5 text-[var(--accent)]" />
                  <span>STOP PHOTO GALLERY</span>
                </p>
                <span className="text-xs font-semibold text-[var(--muted-foreground)]">
                  {galleryPhotos.length}{' '}
                  {galleryPhotos.length === 1 ? 'photo' : 'photos'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {galleryPhotos.map((photo, idx) => (
                  <button
                    key={`${photo.url}-${idx}`}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-[var(--border)] text-left"
                  >
                    <img
                      src={photo.url}
                      alt={photo.caption || photo.stopName}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <span className="absolute right-2 bottom-2 left-2 truncate rounded-full bg-[#141A18]/75 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      {photo.stopName}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <RouteMap
            stops={journey.stops}
            routeStart={journey.routeStart}
            routeEnd={journey.routeEnd}
            activeStopIndex={activeStopIndex}
            onHoverStop={setActiveStopIndex}
            onSelectStop={jumpToStop}
            onPhotoClick={openPhotoInLightbox}
          />
        </div>

        {/* Right: Stop-by-Stop Photo Story Timeline + Comments + AI Guide */}
        <div className="space-y-8">
          <div className="rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-6 lg:p-8">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-xl font-extrabold text-[var(--foreground)]">
                Along the way
              </h2>
              <button
                type="button"
                onClick={() =>
                  setViewMode((prev) =>
                    prev === 'Full Story'
                      ? 'Timeline'
                      : prev === 'Timeline'
                        ? 'Compact'
                        : 'Full Story'
                  )
                }
                className="rounded-full border border-[var(--border)] bg-[var(--background)] px-3.5 py-1 text-xs font-semibold text-[var(--foreground)]"
              >
                {viewMode}
              </button>
            </div>

            <div className="mt-6 space-y-6 border-l-2 border-[var(--border)] pl-5">
              {journey.stops.map((stop, idx) => {
                const stopPhotos =
                  Array.isArray(stop.photos) && stop.photos.length > 0
                    ? stop.photos
                    : stop.photoUrl
                      ? [{ url: stop.photoUrl, caption: '' }]
                      : [];
                return (
                  <div
                    key={`${stop.name}-${idx}`}
                    id={`stop-${idx}`}
                    onMouseEnter={() => setActiveStopIndex(idx)}
                    onMouseLeave={() => setActiveStopIndex(null)}
                    className={`relative rounded-xl transition-colors ${
                      activeStopIndex === idx
                        ? 'bg-[var(--secondary)]/50 p-2 -m-2'
                        : ''
                    }`}
                  >
                    <span
                      className={`absolute -left-[27px] top-1 size-3 rounded-full border-2 border-[var(--card)] ${
                        stop.type === 'end'
                          ? 'bg-[var(--primary)]'
                          : 'bg-[var(--accent)]'
                      }`}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {stop.index && (
                        <span className="inline-flex size-5 items-center justify-center rounded-full bg-[var(--accent)]/15 text-[11px] font-bold text-[var(--accent)]">
                          {stop.index}
                        </span>
                      )}
                      <h3 className="font-heading text-base font-bold text-[var(--foreground)]">
                        {stop.name}
                      </h3>
                      <span className="rounded-full bg-[var(--secondary)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--foreground)]">
                        {stop.day}
                      </span>
                      <span className="rounded-full border border-[var(--border)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--muted-foreground)]">
                        {stop.mode}
                      </span>
                    </div>

                    {viewMode !== 'Compact' && stop.note && (
                      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[var(--muted-foreground)]">
                        {stop.note}
                      </p>
                    )}

                    {viewMode === 'Full Story' && stopPhotos.length > 0 && (
                      <div
                        className={`mt-3 grid gap-2.5 ${
                          stopPhotos.length === 1
                            ? 'grid-cols-1'
                            : 'grid-cols-2'
                        }`}
                      >
                        {stopPhotos.map((photo, pIdx) => (
                          <button
                            key={`${photo.url}-${pIdx}`}
                            type="button"
                            onClick={() => openPhotoInLightbox(photo.url)}
                            className="group overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background)] text-left"
                          >
                            <img
                              src={photo.url}
                              alt={photo.caption || stop.name}
                              className={`w-full object-cover transition duration-500 group-hover:scale-105 ${
                                stopPhotos.length === 1
                                  ? 'aspect-[16/10]'
                                  : 'aspect-[4/3]'
                              }`}
                            />
                            {photo.caption && (
                              <p className="px-3 py-2 text-[11px] text-[var(--muted-foreground)]">
                                {photo.caption}
                              </p>
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    {viewMode === 'Timeline' && stopPhotos.length > 0 && (
                      <button
                        type="button"
                        onClick={() => openPhotoInLightbox(stopPhotos[0].url)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)] px-3 py-1 text-[11px] font-semibold text-[var(--foreground)] hover:border-[var(--accent)]"
                      >
                        <Camera className="size-3 text-[var(--accent)]" />
                        <span>
                          View {stopPhotos.length}{' '}
                          {stopPhotos.length === 1 ? 'photo' : 'photos'}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[var(--border)]/70 pt-6">
              <button
                type="button"
                onClick={() => setThoughtsOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                  thoughtsOpen
                    ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--foreground)]'
                    : 'border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:border-[var(--accent)]'
                }`}
              >
                <MessageCircle className="size-3.5" />
                <span>{comments.length} thoughts</span>
              </button>

              {!journey.canEdit && (
                <button
                  type="button"
                  onClick={handleFollow}
                  className={`rounded-full px-5 py-2 text-xs font-bold transition-colors ${
                    journey.isFollowingAuthor
                      ? 'border border-[var(--primary)] bg-[var(--secondary)] text-[var(--foreground)]'
                      : 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                  }`}
                >
                  {journey.isFollowingAuthor
                    ? `Following ${journey.author.name.split(' ')[0]} ✓`
                    : `+ Follow ${journey.author.name.split(' ')[0]}`}
                </button>
              )}
            </div>

            {thoughtsOpen && (
              <div className="mt-6 border-t border-[var(--border)]/70 pt-5">
                <form onSubmit={handlePostThought} className="flex gap-2">
                  <input
                    type="text"
                    value={thoughtText}
                    onChange={(e) => setThoughtText(e.target.value)}
                    placeholder={
                      isSignedIn
                        ? 'Leave a note about this path...'
                        : 'Sign in to leave a thought...'
                    }
                    className="h-10 flex-1 rounded-full border border-[var(--input)] bg-[var(--background)] px-4 text-xs text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={postingThought}
                    className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[#141A18]"
                  >
                    {postingThought ? '…' : 'Post'}
                  </button>
                </form>

                <div className="mt-4 space-y-3">
                  {comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-[var(--border)]/60 bg-[var(--background)] p-3.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <Link
                          to={`/profile/${encodeURIComponent(c.handle)}`}
                          className="font-bold text-[var(--foreground)] hover:text-[var(--accent)]"
                        >
                          {c.author}{' '}
                          <span className="font-normal text-[var(--muted-foreground)]">
                            {c.handle}
                          </span>
                        </Link>
                        <div className="flex items-center gap-2">
                          <span className="text-[var(--muted-foreground)]">
                            {c.time}
                          </span>
                          {c.canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              aria-label="Delete comment"
                              className="text-[var(--muted-foreground)] hover:text-[var(--destructive)]"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs leading-5 text-[var(--muted-foreground)]">
                        {c.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Live Journey-Grounded AI Guide Card */}
          <div className="rounded-[24px] border border-[var(--border)] bg-[var(--secondary)]/60 p-6 lg:p-8">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[.14em] text-[var(--accent)]">
              <Sparkles className="size-3.5" />
              <span>WAYFINDER GUIDE · LIVE AI</span>
            </p>
            <h3 className="font-heading mt-2 text-xl font-extrabold text-[var(--foreground)]">
              Ask about this route
            </h3>
            <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
              Get tailored seasonal tips, rail passes, or quiet stays for{' '}
              {journey.routeStart} to {journey.routeEnd}.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {GUIDE_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => askGuide(q)}
                  className="rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--accent)]"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askGuide();
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={guideQuestion}
                onChange={(e) => setGuideQuestion(e.target.value)}
                placeholder="Ask anything about these stops..."
                className="h-10 flex-1 rounded-full border border-[var(--input)] bg-[var(--card)] px-4 text-xs text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={guideLoading || !guideQuestion.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-xs font-bold text-[#141A18] disabled:opacity-50"
              >
                <Send className="size-3.5" />
                <span>Ask</span>
              </button>
            </form>

            {guideOpen && (
              <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-xs leading-6 whitespace-pre-wrap text-[var(--muted-foreground)]">
                {guideLoading ? (
                  <span>Reading stops and mapping tips…</span>
                ) : (
                  guideAnswer
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <PhotoLightbox
        photos={galleryPhotos}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelect={setLightboxIndex}
      />
    </main>
  );
}
