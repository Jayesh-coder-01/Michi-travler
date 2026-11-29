import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PenLine, Upload, X } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { apiFetch, uploadImage } from '../lib/api';
import { HERO_IMAGE } from '../data/journeys';

export default function BlogPage() {
  const navigate = useNavigate();
  const { isSignedIn, journeys, showToast } = useAppState();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [journeyId, setJourneyId] = useState('');
  const [coverImage, setCoverImage] = useState(HERO_IMAGE);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/api/field-notes');
      setNotes(data.items || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleUploadCover = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadImage(file);
      setCoverImage(url);
      showToast('Cover photo uploaded');
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { note } = await apiFetch('/api/field-notes', {
        method: 'POST',
        body: {
          title,
          excerpt,
          content,
          coverImage,
          journeyId: journeyId || null,
          status: 'published',
        },
      });
      setComposerOpen(false);
      setTitle('');
      setExcerpt('');
      setContent('');
      setJourneyId('');
      showToast('Field note published');
      navigate(`/blog/${note.slug}`);
    } catch (err) {
      showToast(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1400px] px-5 py-12 lg:px-8 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--accent)]">
            FROM THE FIELD
          </p>
          <h1 className="font-heading mt-3 text-4xl font-extrabold tracking-[-.06em] text-[var(--foreground)] sm:text-5xl">
            The road, in longer sentences.
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!isSignedIn) {
              navigate('/login');
              return;
            }
            setComposerOpen(true);
          }}
          className="michi-interactive inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-bold text-[#141A18] hover:bg-[#ff8c60]"
        >
          <PenLine className="size-3.5" />
          <span>Write a field note</span>
        </button>
      </div>

      {loading ? (
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 animate-pulse rounded-[24px] border border-[var(--border)] bg-[var(--card)]"
            />
          ))}
        </div>
      ) : (
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {notes.map((note) => (
            <article
              key={note.id}
              className="michi-interactive group flex flex-col overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--card)]"
            >
              <Link to={`/blog/${note.slug}`} className="aspect-[16/10] overflow-hidden">
                <img
                  src={note.coverImage}
                  alt={note.title}
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                />
              </Link>
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.14em] text-[var(--accent)]">
                    {note.journeyRoute || 'FIELD DISPATCH'} · {note.timeLabel}
                  </p>
                  <Link to={`/blog/${note.slug}`}>
                    <h2 className="font-heading mt-2 text-xl font-extrabold tracking-[-.03em] text-[var(--foreground)] group-hover:text-[var(--accent)]">
                      {note.title}
                    </h2>
                  </Link>
                  <p className="mt-2.5 text-sm leading-6 text-[var(--muted-foreground)]">
                    {note.excerpt}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-[var(--border)]/70 pt-4">
                  <Link
                    to={`/profile/${encodeURIComponent(note.author.handle)}`}
                    className="flex items-center gap-2 text-xs font-bold text-[var(--foreground)]"
                  >
                    <span className="inline-flex size-7 items-center justify-center rounded-full bg-[var(--secondary)] text-[11px]">
                      {note.author.initials}
                    </span>
                    <span>{note.author.name}</span>
                  </Link>
                  <Link
                    to={`/blog/${note.slug}`}
                    className="text-xs font-bold text-[var(--foreground)] hover:text-[var(--accent)]"
                  >
                    Read dispatch →
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {composerOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#141A18]/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handlePublish}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-xl font-extrabold text-[var(--foreground)]">
                New field note
              </h2>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close modal"
                className="rounded-full p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Rainy morning trains across Nagano"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3.5 text-sm text-[var(--foreground)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Short excerpt
                </label>
                <input
                  type="text"
                  required
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="A one-sentence summary of this dispatch..."
                  className="mt-1.5 h-11 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3.5 text-sm text-[var(--foreground)]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                    Link to journey (optional)
                  </label>
                  <select
                    value={journeyId}
                    onChange={(e) => setJourneyId(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-3 text-xs font-semibold text-[var(--foreground)]"
                  >
                    <option value="">None</option>
                    {journeys.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                    Cover image
                  </span>
                  <label className="mt-1.5 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-xs font-bold text-[var(--foreground)] hover:border-[var(--accent)]">
                    <Upload className="size-3.5" />
                    <span>{uploading ? 'Uploading…' : 'Upload cover photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleUploadCover}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Dispatch text
                </label>
                <textarea
                  rows={7}
                  required
                  minLength={20}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your observations from the road..."
                  className="mt-1.5 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] p-3.5 text-sm leading-6 text-[var(--foreground)]"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="rounded-full border border-[var(--border)] px-4 py-2 text-xs font-bold text-[var(--foreground)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[#141A18] disabled:opacity-50"
              >
                {submitting ? 'Publishing…' : 'Publish dispatch'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
