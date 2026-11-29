import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Pencil, Upload, X } from 'lucide-react';
import JourneyCard from '../components/JourneyCard';
import { useAppState } from '../context/AppStateContext';
import { apiFetch, uploadImage } from '../lib/api';

export default function ProfilePage() {
  const { handle: routeHandle } = useParams();
  const { user, isSignedIn, updateProfile, toggleFollow, showToast } =
    useAppState();

  const targetHandle = routeHandle || user?.handle || '@renfinds';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('Overview');
  const [editing, setEditing] = useState(false);

  const [draftName, setDraftName] = useState('');
  const [draftLocation, setDraftLocation] = useState('');
  const [draftBio, setDraftBio] = useState('');
  const [draftCover, setDraftCover] = useState('');
  const [draftAvatar, setDraftAvatar] = useState('');
  const [uploadingField, setUploadingField] = useState(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(
        `/api/users/${encodeURIComponent(targetHandle)}`
      );
      setData(res);
    } catch (err) {
      showToast(err.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [targetHandle, showToast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const openEditModal = () => {
    if (!data?.profile) return;
    setDraftName(data.profile.name);
    setDraftLocation(data.profile.location);
    setDraftBio(data.profile.bio);
    setDraftCover(data.profile.coverImage);
    setDraftAvatar(data.profile.avatarUrl || '');
    setEditing(true);
  };

  const handleImageUpload = async (field, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(field);
    try {
      const { url } = await uploadImage(file);
      if (field === 'avatar') setDraftAvatar(url);
      else setDraftCover(url);
      showToast('Photo uploaded');
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await updateProfile({
        name: draftName.trim(),
        location: draftLocation.trim(),
        bio: draftBio.trim(),
        coverImage: draftCover,
        avatarUrl: draftAvatar,
      });
      setEditing(false);
      await loadProfile();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleFollowToggle = async () => {
    if (!data?.profile) return;
    const res = await toggleFollow(data.profile.handle);
    if (res) {
      await loadProfile();
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-[1400px] px-5 py-12 lg:px-8">
        <div className="h-64 animate-pulse rounded-[24px] border border-[var(--border)] bg-[var(--card)]" />
      </main>
    );
  }

  if (!data?.profile) {
    return (
      <main className="mx-auto max-w-[720px] px-5 py-20 text-center">
        <h1 className="font-heading text-3xl font-extrabold text-[var(--foreground)]">
          Traveller not found
        </h1>
        <Link
          to="/explore"
          className="mt-6 inline-block rounded-full bg-[var(--accent)] px-6 py-2.5 text-xs font-bold text-[#141A18]"
        >
          Explore the atlas
        </Link>
      </main>
    );
  }

  const { profile, journeys, drafts = [], savedJourneys = [], fieldNotes = [] } =
    data;

  const tabs = [
    'Overview',
    'Trips',
    ...(profile.isOwner ? ['Drafts', 'Saved'] : []),
    'Field notes',
    'Photos',
  ];

  const allPhotos = journeys.flatMap((j) => [
    { url: j.image, title: j.title, id: j.id },
    ...(j.stops || []).flatMap((s) =>
      Array.isArray(s.photos) && s.photos.length > 0
        ? s.photos.map((p) => ({
            url: p.url,
            title: p.caption || `${s.name} · ${j.title}`,
            id: j.id,
          }))
        : s.photoUrl
          ? [{ url: s.photoUrl, title: `${s.name} · ${j.title}`, id: j.id }]
          : []
    ),
  ]);

  return (
    <main>
      {/* Cover Banner */}
      <div className="relative h-44 w-full overflow-hidden border-b border-[var(--border)] sm:h-56">
        <img
          src={profile.coverImage}
          alt={`${profile.name} cover`}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141A18]/45 to-transparent" />
      </div>

      <div className="mx-auto max-w-[1400px] px-5 pb-16 lg:px-8">
        {!routeHandle && !isSignedIn && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/70 px-5 py-3 text-xs">
            <span className="text-[var(--muted-foreground)]">
              Previewing community traveller{' '}
              <strong className="text-[var(--foreground)]">@renfinds</strong>. Sign
              in to view your own studio, drafts, and saved paths.
            </span>
            <Link
              to="/login"
              className="rounded-full bg-[var(--accent)] px-4 py-1.5 font-bold text-[#141A18]"
            >
              Sign in →
            </Link>
          </div>
        )}

        {/* Avatar + Name Row */}
        <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <div className="flex size-24 items-center justify-center overflow-hidden rounded-full border-4 border-[var(--background)] bg-[var(--accent)] font-heading text-2xl font-extrabold text-[#141A18] shadow-lg">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                profile.initials
              )}
            </div>
            <div className="pb-1">
              <h1 className="font-heading text-2xl font-extrabold tracking-[-.03em] text-[var(--foreground)] sm:text-3xl">
                {profile.name}
              </h1>
              <p className="text-xs font-medium text-[var(--muted-foreground)]">
                {profile.handle} · {profile.location}
              </p>
            </div>
          </div>

          {profile.isOwner ? (
            <button
              type="button"
              onClick={openEditModal}
              className="michi-interactive rounded-full border border-[var(--border)] bg-[var(--card)] px-5 py-2 text-xs font-bold text-[var(--foreground)] hover:border-[var(--accent)]"
            >
              Edit profile
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFollowToggle}
              className={`michi-interactive rounded-full px-5 py-2 text-xs font-bold ${
                profile.isFollowing
                  ? 'border border-[var(--primary)] bg-[var(--secondary)] text-[var(--foreground)]'
                  : 'bg-[var(--primary)] text-[var(--primary-foreground)]'
              }`}
            >
              {profile.isFollowing ? 'Following ✓' : '+ Follow'}
            </button>
          )}
        </div>

        <p className="mt-5 max-w-xl text-sm leading-6 text-[var(--muted-foreground)]">
          {profile.bio}
        </p>

        {/* Stats */}
        <div className="mt-6 flex flex-wrap gap-8 border-b border-[var(--border)] pb-6">
          {profile.stats.map((stat) => (
            <div key={stat.label} className="flex items-baseline gap-1.5">
              <span className="font-heading text-lg font-extrabold text-[var(--foreground)]">
                {stat.value}
              </span>
              <span className="text-xs text-[var(--muted-foreground)]">
                {stat.label}
              </span>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-6 overflow-x-auto border-b border-[var(--border)]">
          {tabs.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`border-b-2 py-3.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-[var(--accent)] text-[var(--foreground)]'
                    : 'border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        {(activeTab === 'Overview' || activeTab === 'Trips') && (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {journeys.length > 0 ? (
              journeys.map((journey) => (
                <JourneyCard key={journey.id} journey={journey} />
              ))
            ) : (
              <p className="text-sm text-[var(--muted-foreground)]">
                No published journeys yet.
              </p>
            )}
          </div>
        )}

        {activeTab === 'Drafts' && profile.isOwner && (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {drafts.length > 0 ? (
              drafts.map((draft) => (
                <div
                  key={draft.id}
                  className="flex flex-col justify-between rounded-[20px] border border-[var(--border)] bg-[var(--card)] p-6"
                >
                  <div>
                    <span className="rounded-full bg-[var(--secondary)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--foreground)]">
                      Draft · {draft.tag}
                    </span>
                    <h3 className="font-heading mt-3 text-xl font-extrabold text-[var(--foreground)]">
                      {draft.title}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      {draft.route} · {draft.meta}
                    </p>
                  </div>
                  <div className="mt-5 flex gap-3">
                    <Link
                      to={`/edit-trip/${draft.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[#141A18]"
                    >
                      <Pencil className="size-3.5" />
                      <span>Resume editing</span>
                    </Link>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-[var(--muted-foreground)]">
                No saved drafts.
              </p>
            )}
          </div>
        )}

        {activeTab === 'Saved' && profile.isOwner && (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {savedJourneys.length > 0 ? (
              savedJourneys.map((journey) => (
                <JourneyCard key={journey.id} journey={journey} />
              ))
            ) : (
              <p className="text-sm text-[var(--muted-foreground)]">
                Bookmark journeys in the atlas to collect them here.
              </p>
            )}
          </div>
        )}

        {activeTab === 'Field notes' && (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {fieldNotes.length > 0 ? (
              fieldNotes.map((note) => (
                <Link
                  key={note.id}
                  to={`/blog/${note.slug}`}
                  className="michi-interactive rounded-[20px] border border-[var(--border)] bg-[var(--card)] p-6"
                >
                  <p className="text-xs font-bold uppercase tracking-[.14em] text-[var(--accent)]">
                    Field dispatch
                  </p>
                  <h3 className="font-heading mt-2 text-xl font-extrabold text-[var(--foreground)]">
                    {note.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
                    {note.excerpt}
                  </p>
                </Link>
              ))
            ) : (
              <p className="text-sm text-[var(--muted-foreground)]">
                No field notes published yet.
              </p>
            )}
          </div>
        )}

        {activeTab === 'Photos' && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {allPhotos.map((photo, idx) => (
              <Link
                key={`${photo.id}-${idx}`}
                to={`/journey/${photo.id}`}
                className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-[var(--border)]"
              >
                <img
                  src={photo.url}
                  alt={photo.title}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <span className="absolute bottom-3 left-3 rounded-full bg-[#141A18]/70 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                  {photo.title}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {editing && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#141A18]/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-xl font-extrabold text-[var(--foreground)]">
                Edit profile
              </h2>
              <button
                type="button"
                onClick={() => setEditing(false)}
                aria-label="Close modal"
                className="rounded-full p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="flex flex-wrap gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)] px-3.5 py-1.5 text-xs font-bold text-[var(--foreground)] hover:border-[var(--accent)]">
                  <Upload className="size-3.5" />
                  <span>
                    {uploadingField === 'avatar' ? 'Uploading…' : 'Upload avatar'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => handleImageUpload('avatar', e)}
                    className="hidden"
                  />
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)] px-3.5 py-1.5 text-xs font-bold text-[var(--foreground)] hover:border-[var(--accent)]">
                  <Upload className="size-3.5" />
                  <span>
                    {uploadingField === 'cover' ? 'Uploading…' : 'Upload cover'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => handleImageUpload('cover', e)}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Display name
                </label>
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3.5 text-sm text-[var(--foreground)]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Location
                </label>
                <input
                  type="text"
                  value={draftLocation}
                  onChange={(e) => setDraftLocation(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3.5 text-sm text-[var(--foreground)]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Bio
                </label>
                <textarea
                  rows={3}
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] p-3.5 text-sm text-[var(--foreground)]"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-full border border-[var(--border)] px-4 py-2 text-xs font-bold text-[var(--foreground)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[#141A18]"
              >
                Save changes
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
