import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  Check,
  Eye,
  ImagePlus,
  LocateFixed,
  MapPin,
  PenLine,
  Plus,
  Route as RouteIcon,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { COVER_PRESETS, HERO_IMAGE } from '../data/journeys';
import { useAppState } from '../context/AppStateContext';
import { apiFetch, uploadImage, uploadImagesBatch } from '../lib/api';
import MarkdownContent, {
  estimateReadingMinutes,
} from '../components/MarkdownContent';

const STEPS = [
  { num: 1, label: 'Story' },
  { num: 2, label: 'Route' },
  { num: 3, label: 'Stops & Pics' },
  { num: 4, label: 'Trip Blog' },
  { num: 5, label: 'Publish' },
];

export default function CreateTripPage() {
  const { id: editId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isSignedIn, authLoading, createJourney, updateJourney, showToast } =
    useAppState();

  const [step, setStep] = useState(1);
  const [loadingExisting, setLoadingExisting] = useState(Boolean(editId));
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingStopIdx, setUploadingStopIdx] = useState(null);
  const [uploadingBlogPhoto, setUploadingBlogPhoto] = useState(false);
  const [geocodingIdx, setGeocodingIdx] = useState(null);
  const [blogPreview, setBlogPreview] = useState(false);

  const [title, setTitle] = useState('A quiet week in the mountains');
  const [coverImage, setCoverImage] = useState(HERO_IMAGE);
  const [category, setCategory] = useState('Slow travel');
  const [visibility, setVisibility] = useState('Public');

  const [routeStart, setRouteStart] = useState('Kyoto');
  const [routeMid, setRouteMid] = useState('Ohara');
  const [routeEnd, setRouteEnd] = useState('Kurama');
  const [days, setDays] = useState(5);

  const [stops, setStops] = useState([
    {
      name: 'Kyoto',
      day: 'DAY 01',
      mode: 'morning train',
      note: 'Coffee by the Kamogawa River before heading north into the cedar hills.',
      photos: [],
      lat: 35.0116,
      lng: 135.7681,
    },
    {
      name: 'Ohara',
      day: 'DAY 03',
      mode: 'on foot',
      note: 'Mossy temple gardens and warm yuzu tea along the valley stream.',
      photos: [],
      lat: 35.1194,
      lng: 135.8342,
    },
    {
      name: 'Kurama',
      day: 'DAY 05',
      mode: 'mountain rail',
      note: 'Cedar trail over the ridge and open-air hot springs at dusk.',
      photos: [],
      lat: 35.1144,
      lng: 135.7711,
    },
  ]);

  const [summary, setSummary] = useState(
    'Five slow days following cedar-lined mountain trails, quiet valley shrines, and single-car local trains north of Kyoto.'
  );
  const [storyContent, setStoryContent] = useState('');
  const [publishToFieldNotes, setPublishToFieldNotes] = useState(false);

  useEffect(() => {
    const aiDraft = location.state?.aiDraft;
    if (aiDraft) {
      if (aiDraft.title) setTitle(aiDraft.title);
      if (aiDraft.category) setCategory(aiDraft.category);
      if (aiDraft.routeStart) setRouteStart(aiDraft.routeStart);
      if (aiDraft.routeMid !== undefined) setRouteMid(aiDraft.routeMid);
      if (aiDraft.routeEnd) setRouteEnd(aiDraft.routeEnd);
      if (aiDraft.days) setDays(Number(aiDraft.days) || 3);
      if (aiDraft.summary) setSummary(aiDraft.summary);
      if (Array.isArray(aiDraft.stops) && aiDraft.stops.length >= 2) {
        setStops(
          aiDraft.stops.map((s) => ({
            ...s,
            photos: Array.isArray(s.photos) ? s.photos : [],
          }))
        );
      }
    }
  }, [location.state]);

  useEffect(() => {
    if (!editId) return;
    setLoadingExisting(true);
    apiFetch(`/api/journeys/${encodeURIComponent(editId)}`)
      .then(({ journey }) => {
        setTitle(journey.title);
        setCoverImage(journey.image);
        setCategory(journey.tag);
        setVisibility(journey.visibility || 'Public');
        setRouteStart(journey.routeStart);
        setRouteEnd(journey.routeEnd);
        const parts = (journey.route || '').split('→').map((s) => s.trim());
        setRouteMid(parts.length >= 3 ? parts[1] : '');
        setDays(journey.days);
        setSummary(journey.summary);
        setStoryContent(journey.storyContent || '');
        if (Array.isArray(journey.stops) && journey.stops.length >= 2) {
          setStops(
            journey.stops.map((s) => ({
              ...s,
              photos: Array.isArray(s.photos)
                ? s.photos
                : s.photoUrl
                  ? [{ url: s.photoUrl, caption: '' }]
                  : [],
            }))
          );
        }
      })
      .catch((err) => showToast(err.message))
      .finally(() => setLoadingExisting(false));
  }, [editId, showToast]);

  const handleRouteStartChange = (nextVal) => {
    const prevVal = routeStart;
    setRouteStart(nextVal);
    setStops((prev) => {
      if (prev.length === 0) return prev;
      const first = prev[0];
      if (first.name === prevVal || first.name === 'Kyoto' || !first.name.trim()) {
        return [
          { ...first, name: nextVal, lat: null, lng: null },
          ...prev.slice(1),
        ];
      }
      return prev;
    });
  };

  const handleRouteMidChange = (nextVal) => {
    const prevVal = routeMid;
    setRouteMid(nextVal);
    setStops((prev) => {
      if (prev.length < 3) return prev;
      const midIdx = 1;
      const mid = prev[midIdx];
      if (mid.name === prevVal || mid.name === 'Ohara' || !mid.name.trim()) {
        return prev.map((s, i) =>
          i === midIdx ? { ...s, name: nextVal, lat: null, lng: null } : s
        );
      }
      return prev;
    });
  };

  const handleRouteEndChange = (nextVal) => {
    const prevVal = routeEnd;
    setRouteEnd(nextVal);
    setStops((prev) => {
      if (prev.length < 2) return prev;
      const lastIdx = prev.length - 1;
      const last = prev[lastIdx];
      if (last.name === prevVal || last.name === 'Kurama' || !last.name.trim()) {
        return prev.map((s, i) =>
          i === lastIdx ? { ...s, name: nextVal, lat: null, lng: null } : s
        );
      }
      return prev;
    });
  };

  const handleDaysChange = (nextVal) => {
    const prevDayStr = `DAY ${String(Number(days) || 1).padStart(2, '0')}`;
    const nextDayNum = Math.max(1, Number(nextVal) || 1);
    const nextDayStr = `DAY ${String(nextDayNum).padStart(2, '0')}`;
    setDays(nextVal);
    setStops((prev) => {
      if (prev.length < 2) return prev;
      const lastIdx = prev.length - 1;
      const last = prev[lastIdx];
      if (last.day === prevDayStr || last.day === 'DAY 05') {
        return prev.map((s, i) =>
          i === lastIdx ? { ...s, day: nextDayStr } : s
        );
      }
      return prev;
    });
  };

  const buildPayload = (statusOverride) => ({
    title: title.trim() || 'Untitled Journey',
    tag: category,
    routeStart: routeStart.trim() || stops[0]?.name || 'Start',
    routeMid: routeMid.trim(),
    routeEnd: routeEnd.trim() || stops[stops.length - 1]?.name || 'Finish',
    days: Number(days) || 3,
    image: coverImage || HERO_IMAGE,
    summary: summary.trim() || 'A newly shared path on MICHI.',
    storyContent: storyContent.trim(),
    publishToFieldNotes,
    status: statusOverride,
    visibility,
    stops: stops.map((s, i) => {
      const photos = Array.isArray(s.photos) ? s.photos : [];
      return {
        name: s.name.trim() || `Stop ${i + 1}`,
        day: s.day.trim() || `DAY 0${i + 1}`,
        mode: s.mode.trim() || 'on foot',
        note: s.note.trim(),
        photoUrl: photos[0]?.url || '',
        photos: photos.map((p) => ({
          url: p.url,
          caption: (p.caption || '').trim(),
        })),
        lat: typeof s.lat === 'number' ? s.lat : null,
        lng: typeof s.lng === 'number' ? s.lng : null,
      };
    }),
  });

  const handleSaveDraft = async () => {
    if (!isSignedIn) {
      navigate('/login');
      return;
    }
    setSaving(true);
    try {
      const payload = buildPayload('draft');
      const saved = editId
        ? await updateJourney(editId, payload)
        : await createJourney(payload);
      navigate(`/edit-trip/${saved.id}`, { replace: true });
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const { url } = await uploadImage(file);
      setCoverImage(url);
      showToast('Cover photo uploaded');
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploadingCover(false);
    }
  };

  const handleStopPhotosUpload = async (idx, e) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const currentCount = stops[idx]?.photos?.length || 0;
    const remaining = Math.max(0, 6 - currentCount);
    if (remaining === 0) {
      showToast('Up to 6 photos per stop');
      return;
    }

    setUploadingStopIdx(idx);
    try {
      const selected = Array.from(fileList).slice(0, remaining);
      const { files } = await uploadImagesBatch(selected);
      setStops((prev) =>
        prev.map((item, i) => {
          if (i !== idx) return item;
          const existing = Array.isArray(item.photos) ? item.photos : [];
          return {
            ...item,
            photos: [
              ...existing,
              ...files.map((f) => ({ url: f.url, caption: '' })),
            ],
          };
        })
      );
      showToast(
        files.length === 1
          ? 'Stop photo added'
          : `${files.length} stop photos added`
      );
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploadingStopIdx(null);
      e.target.value = '';
    }
  };

  const handleUpdateStopPhotoCaption = (stopIdx, photoIdx, caption) => {
    setStops((prev) =>
      prev.map((item, i) => {
        if (i !== stopIdx) return item;
        return {
          ...item,
          photos: (item.photos || []).map((p, pi) =>
            pi === photoIdx ? { ...p, caption } : p
          ),
        };
      })
    );
  };

  const handleRemoveStopPhoto = (stopIdx, photoIdx) => {
    setStops((prev) =>
      prev.map((item, i) => {
        if (i !== stopIdx) return item;
        return {
          ...item,
          photos: (item.photos || []).filter((_, pi) => pi !== photoIdx),
        };
      })
    );
  };

  const handleInsertBlogPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBlogPhoto(true);
    try {
      const { url } = await uploadImage(file);
      const snippet = `\n\n![Photo from the road](${url})\n\n`;
      setStoryContent((prev) => `${prev.trimEnd()}${snippet}`);
      showToast('Photo inserted into trip blog');
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploadingBlogPhoto(false);
      e.target.value = '';
    }
  };

  const appendBlogSnippet = (snippet) => {
    setStoryContent((prev) =>
      prev ? `${prev.trimEnd()}\n\n${snippet}` : snippet
    );
  };

  const handleGeocodeStop = async (idx) => {
    const stop = stops[idx];
    if (!stop.name.trim()) return;
    setGeocodingIdx(idx);
    try {
      const { results } = await apiFetch(
        `/api/geocode?q=${encodeURIComponent(stop.name)}`
      );
      if (results && results.length > 0) {
        const match = results[0];
        setStops((prev) =>
          prev.map((item, i) =>
            i === idx ? { ...item, lat: match.lat, lng: match.lng } : item
          )
        );
        showToast(`Pinned ${match.name} on map`);
      } else {
        showToast(`No coordinates found for "${stop.name}"`);
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setGeocodingIdx(null);
    }
  };

  const handleAddStop = () => {
    const nextIndex = stops.length;
    setStops((prev) => [
      ...prev,
      {
        name: `Stop ${nextIndex + 1}`,
        day: `DAY ${String(Math.min(nextIndex + 1, 99)).padStart(2, '0')}`,
        mode: 'on foot',
        note: 'What stood out here along the way.',
        photos: [],
        lat: null,
        lng: null,
      },
    ]);
  };

  const handleUpdateStop = (idx, field, value) => {
    setStops((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveStop = (idx) => {
    if (stops.length <= 2) {
      showToast('Keep at least 2 stops on your route');
      return;
    }
    setStops((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!isSignedIn) {
      navigate('/login');
      return;
    }
    setSaving(true);
    try {
      const payload = buildPayload('published');
      const saved = editId
        ? await updateJourney(editId, payload)
        : await createJourney(payload);
      navigate(`/journey/${saved.id}`);
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const totalStopPhotos = stops.reduce(
    (sum, s) => sum + (s.photos?.length || 0),
    0
  );

  if (!authLoading && !isSignedIn) {
    return (
      <main className="mx-auto max-w-[720px] px-5 py-20 text-center">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--accent)]">
          STUDIO ACCESS
        </p>
        <h1 className="font-heading mt-3 text-3xl font-extrabold tracking-[-.04em] text-[var(--foreground)] sm:text-5xl">
          Sign in to map your journey.
        </h1>
        <p className="mt-3 text-sm text-[var(--muted-foreground)]">
          Your trips, stop photos, trip blog, and drafts are saved directly to your MICHI account.
        </p>
        <div className="mt-7 flex justify-center gap-3">
          <Link
            to="/login"
            className="michi-interactive rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-bold text-[#141A18]"
          >
            Sign in or create account →
          </Link>
        </div>
      </main>
    );
  }

  if (loadingExisting) {
    return (
      <main className="mx-auto max-w-[960px] px-5 py-16">
        <div className="h-96 animate-pulse rounded-[24px] border border-[var(--border)] bg-[var(--card)]" />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[960px] px-5 py-12 lg:px-8 lg:py-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--accent)]">
            {editId ? 'Edit journey' : 'Create a journey'}
          </p>
          <h1 className="font-heading mt-2 text-3xl font-extrabold tracking-[-.05em] text-[var(--foreground)] sm:text-5xl">
            Make room for the in-between.
          </h1>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveDraft}
          className="rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-xs font-semibold text-[var(--primary)] hover:border-[var(--accent)]"
        >
          {saving ? 'Saving…' : 'Save as draft'}
        </button>
      </div>

      {/* 5-step clickable progress indicator */}
      <div className="mt-8 flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-6">
        {STEPS.map((item) => {
          const active = step === item.num;
          const completed = step > item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => setStep(item.num)}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                active
                  ? 'bg-[var(--foreground)] text-[var(--background)]'
                  : completed
                    ? 'border border-[var(--primary)] bg-[var(--secondary)] text-[var(--foreground)]'
                    : 'border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:border-[var(--accent)]'
              }`}
            >
              <span>{completed ? <Check className="size-3.5" /> : item.num}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handlePublish}
        className="mt-8 rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-6 shadow-sm sm:p-10"
      >
        {step === 1 && (
          <div>
            <h2 className="font-heading text-2xl font-extrabold tracking-[-.03em] text-[var(--foreground)]">
              Start with the feeling.
            </h2>
            <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
              Give your journey a title, upload or choose a cover frame, and set visibility.
            </p>

            <div className="mt-7 space-y-6">
              <div>
                <label
                  htmlFor="journey-title"
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
                >
                  Journey title
                </label>
                <input
                  id="journey-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-2 h-12 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-4 text-sm font-medium text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Cover image
                </span>
                <div className="mt-2 flex flex-col items-start gap-4 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--background)] p-4 sm:flex-row sm:items-center">
                  <img
                    src={coverImage}
                    alt="Cover preview"
                    className="h-24 w-36 rounded-xl object-cover"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--foreground)]">
                        <ImagePlus className="size-4 text-[var(--accent)]" />
                        <span>Choose a preset or upload</span>
                      </p>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--foreground)] hover:border-[var(--accent)]">
                        <Upload className="size-3.5" />
                        <span>{uploadingCover ? 'Uploading…' : 'Upload photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handleCoverUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {COVER_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setCoverImage(preset.url)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                            coverImage === preset.url
                              ? 'bg-[var(--accent)] text-[#141A18]'
                              : 'border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="journey-category"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
                  >
                    Category
                  </label>
                  <select
                    id="journey-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 text-sm font-medium text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option>Slow travel</option>
                    <option>Coastal</option>
                    <option>Mountain</option>
                    <option>City edges</option>
                    <option>Weekend</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="journey-visibility"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
                  >
                    Visibility
                  </label>
                  <select
                    id="journey-visibility"
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 text-sm font-medium text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="Public">Public</option>
                    <option value="Followers only">Followers only</option>
                    <option value="Private draft">Private draft</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="font-heading text-2xl font-extrabold tracking-[-.03em] text-[var(--foreground)]">
              Trace your route.
            </h2>
            <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
              Set where you started, a turning point along the way, and where the road ended.
            </p>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Start point
                </label>
                <input
                  type="text"
                  value={routeStart}
                  onChange={(e) => handleRouteStartChange(e.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-4 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Midpoint highlight
                </label>
                <input
                  type="text"
                  value={routeMid}
                  onChange={(e) => handleRouteMidChange(e.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-4 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  End point
                </label>
                <input
                  type="text"
                  value={routeEnd}
                  onChange={(e) => handleRouteEndChange(e.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-4 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Duration (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={days}
                  onChange={(e) => handleDaysChange(e.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-4 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="topo-dots mt-6 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[.15em] text-[var(--accent)]">
                <RouteIcon className="size-3.5" />
                <span>LIVE ROUTE LINE</span>
              </p>
              <p className="font-heading mt-2 text-lg font-extrabold text-[var(--foreground)]">
                {[routeStart, routeMid, routeEnd].filter(Boolean).join(' → ')} ·{' '}
                {days} days
              </p>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-heading text-2xl font-extrabold tracking-[-.03em] text-[var(--foreground)]">
                  Add stops &amp; photos along the way.
                </h2>
                <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                  Write a mini-blog entry and attach up to 6 photos for each stop.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddStop}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-xs font-bold text-[var(--foreground)] hover:border-[var(--accent)]"
              >
                <Plus className="size-3.5" />
                <span>Add stop</span>
              </button>
            </div>

            <div className="mt-6 space-y-5">
              {stops.map((stop, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent)]">
                      <MapPin className="size-3.5" />
                      <span>Stop {idx + 1}</span>
                      {typeof stop.lat === 'number' && (
                        <span className="rounded-full bg-[var(--secondary)] px-2 py-0.5 text-[10px] font-semibold text-[var(--primary)]">
                          Pinned ({stop.lat.toFixed(2)}, {stop.lng.toFixed(2)})
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={geocodingIdx === idx}
                        onClick={() => handleGeocodeStop(idx)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)] hover:border-[var(--accent)]"
                      >
                        <LocateFixed className="size-3" />
                        <span>
                          {geocodingIdx === idx ? 'Finding…' : 'Pin on map'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveStop(idx)}
                        aria-label="Remove stop"
                        className="text-[var(--muted-foreground)] hover:text-[var(--destructive)]"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <input
                      type="text"
                      value={stop.name}
                      onChange={(e) => handleUpdateStop(idx, 'name', e.target.value)}
                      placeholder="Place name"
                      className="h-10 rounded-xl border border-[var(--input)] bg-[var(--card)] px-3 text-xs font-semibold text-[var(--foreground)]"
                    />
                    <input
                      type="text"
                      value={stop.day}
                      onChange={(e) => handleUpdateStop(idx, 'day', e.target.value)}
                      placeholder="DAY 01"
                      className="h-10 rounded-xl border border-[var(--input)] bg-[var(--card)] px-3 text-xs font-semibold text-[var(--foreground)]"
                    />
                    <input
                      type="text"
                      value={stop.mode}
                      onChange={(e) => handleUpdateStop(idx, 'mode', e.target.value)}
                      placeholder="local train"
                      className="h-10 rounded-xl border border-[var(--input)] bg-[var(--card)] px-3 text-xs font-semibold text-[var(--foreground)]"
                    />
                  </div>

                  <div className="mt-3">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                      Stop story / notes
                    </label>
                    <textarea
                      rows={3}
                      value={stop.note}
                      onChange={(e) => handleUpdateStop(idx, 'note', e.target.value)}
                      placeholder="Write what happened at this stop — sights, meals, timings, or hidden corners..."
                      className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--card)] p-3 text-xs leading-5 text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>

                  {/* Per-Stop Photos */}
                  <div className="mt-3 border-t border-[var(--border)]/60 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                        Stop photos ({stop.photos?.length || 0}/6)
                      </span>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-[11px] font-bold text-[var(--foreground)] hover:border-[var(--accent)]">
                        <Upload className="size-3" />
                        <span>
                          {uploadingStopIdx === idx
                            ? 'Uploading…'
                            : 'Add stop photos'}
                        </span>
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={(e) => handleStopPhotosUpload(idx, e)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {Array.isArray(stop.photos) && stop.photos.length > 0 && (
                      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {stop.photos.map((photo, pIdx) => (
                          <div
                            key={`${photo.url}-${pIdx}`}
                            className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]"
                          >
                            <img
                              src={photo.url}
                              alt={photo.caption || stop.name}
                              className="aspect-[4/3] w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveStopPhoto(idx, pIdx)}
                              aria-label="Remove stop photo"
                              className="absolute top-2 right-2 inline-flex size-6 items-center justify-center rounded-full bg-[#141A18]/75 text-white hover:bg-[var(--destructive)]"
                            >
                              <X className="size-3.5" />
                            </button>
                            <input
                              type="text"
                              value={photo.caption || ''}
                              onChange={(e) =>
                                handleUpdateStopPhotoCaption(
                                  idx,
                                  pIdx,
                                  e.target.value
                                )
                              }
                              placeholder="Caption (optional)"
                              className="w-full border-t border-[var(--border)] bg-transparent px-2.5 py-1.5 text-[11px] text-[var(--foreground)] focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-heading text-2xl font-extrabold tracking-[-.03em] text-[var(--foreground)]">
                Write your whole-trip blog.
              </h2>
              <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
                Add a short card summary plus the full long-form story of your entire journey.
              </p>
            </div>

            <div>
              <label
                htmlFor="journey-summary"
                className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
              >
                Short card summary
              </label>
              <textarea
                id="journey-summary"
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="mt-2 w-full rounded-2xl border border-[var(--input)] bg-[var(--background)] p-3.5 text-sm leading-6 text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="journey-story"
                  className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
                >
                  <BookOpen className="size-3.5 text-[var(--accent)]" />
                  <span>Full trip blog (Markdown)</span>
                  {storyContent.trim() && (
                    <span className="rounded-full bg-[var(--secondary)] px-2 py-0.5 text-[10px] font-semibold normal-case text-[var(--foreground)]">
                      ~{estimateReadingMinutes(storyContent)} min read
                    </span>
                  )}
                </label>

                <button
                  type="button"
                  onClick={() => setBlogPreview((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)] px-3 py-1 text-xs font-bold text-[var(--foreground)] hover:border-[var(--accent)]"
                >
                  {blogPreview ? (
                    <>
                      <PenLine className="size-3" />
                      <span>Edit</span>
                    </>
                  ) : (
                    <>
                      <Eye className="size-3" />
                      <span>Preview</span>
                    </>
                  )}
                </button>
              </div>

              {!blogPreview && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => appendBlogSnippet('## Chapter title')}
                    className="rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)] hover:border-[var(--accent)]"
                  >
                    + Heading
                  </button>
                  <button
                    type="button"
                    onClick={() => appendBlogSnippet('### Section note')}
                    className="rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)] hover:border-[var(--accent)]"
                  >
                    + Subheading
                  </button>
                  <button
                    type="button"
                    onClick={() => appendBlogSnippet('- Highlight along the route')}
                    className="rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)] hover:border-[var(--accent)]"
                  >
                    + Bullet list
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)] hover:border-[var(--accent)]">
                    <ImagePlus className="size-3 text-[var(--accent)]" />
                    <span>
                      {uploadingBlogPhoto ? 'Uploading…' : '+ Insert photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleInsertBlogPhoto}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {blogPreview ? (
                <div className="mt-3 min-h-[240px] rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5">
                  {storyContent.trim() ? (
                    <MarkdownContent content={storyContent} />
                  ) : (
                    <p className="text-sm text-[var(--muted-foreground)]">
                      No trip blog text written yet.
                    </p>
                  )}
                </div>
              ) : (
                <textarea
                  id="journey-story"
                  rows={10}
                  value={storyContent}
                  onChange={(e) => setStoryContent(e.target.value)}
                  placeholder={`## Setting out\nTell the full story of the whole journey — why you chose this route, how the days unfolded, what surprised you, and practical tips for the next traveller...\n\n### Practical packing notes\n- Comfortable walking shoes\n- Early morning train pass`}
                  className="mt-2.5 w-full rounded-2xl border border-[var(--input)] bg-[var(--background)] p-4 text-sm leading-6 text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                />
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[var(--foreground)]">
              <input
                type="checkbox"
                checked={publishToFieldNotes}
                onChange={(e) => setPublishToFieldNotes(e.target.checked)}
                className="size-4 accent-[var(--accent)]"
              />
              <span>
                Also publish my whole-trip blog as a dispatch in Field Notes (
                <code>/blog</code>)
              </span>
            </label>
          </div>
        )}

        {step === 5 && (
          <div>
            <h2 className="font-heading text-2xl font-extrabold tracking-[-.03em] text-[var(--foreground)]">
              Ready to share with the atlas.
            </h2>
            <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
              Review your journey card, stop photos, and trip blog before publishing.
            </p>

            <div className="mt-6 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background)] sm:grid sm:grid-cols-[220px_1fr]">
              <img
                src={coverImage}
                alt={title}
                className="h-44 w-full object-cover sm:h-full"
              />
              <div className="p-5">
                <span className="rounded-full bg-[var(--secondary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)]">
                  {category} · {visibility}
                </span>
                <p className="mt-3 text-xs font-bold uppercase tracking-[.12em] text-[var(--accent)]">
                  {[routeStart, routeMid, routeEnd].filter(Boolean).join(' → ')}
                </p>
                <h3 className="font-heading mt-1 text-xl font-extrabold text-[var(--foreground)]">
                  {title}
                </h3>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  {days} days · {stops.length} stops · {totalStopPhotos} stop{' '}
                  {totalStopPhotos === 1 ? 'photo' : 'photos'}
                  {storyContent.trim()
                    ? ` · ${estimateReadingMinutes(storyContent)} min trip blog`
                    : ''}
                </p>
                <p className="mt-3 line-clamp-2 text-xs leading-5 text-[var(--muted-foreground)]">
                  {summary}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)]/70 pt-6">
          {step === 1 ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveDraft}
              className="text-sm font-bold text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              ← Save draft &amp; stay
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="text-sm font-bold text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              ← Previous step
            </button>
          )}

          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(5, s + 1))}
              className="michi-interactive rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-bold text-[#141A18] hover:bg-[#ff8c60]"
            >
              Continue →
            </button>
          ) : (
            <button
              type="submit"
              disabled={saving}
              className="michi-interactive rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-bold text-[#141A18] hover:bg-[#ff8c60] disabled:opacity-60"
            >
              {saving
                ? 'Saving…'
                : editId
                  ? 'Save & publish →'
                  : 'Publish journey →'}
            </button>
          )}
        </div>
      </form>
    </main>
  );
}
