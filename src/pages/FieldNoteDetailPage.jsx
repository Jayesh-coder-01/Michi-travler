import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Route, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAppState } from '../context/AppStateContext';
import MarkdownContent from '../components/MarkdownContent';

export default function FieldNoteDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { showToast } = useAppState();
  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch(`/api/field-notes/${encodeURIComponent(slug)}`)
      .then((d) => setNote(d.note))
      .catch(() => setNote(null))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleDelete = async () => {
    if (!note || !window.confirm('Delete this field note?')) return;
    try {
      await apiFetch(`/api/field-notes/${encodeURIComponent(note.id)}`, {
        method: 'DELETE',
      });
      showToast('Field note deleted');
      navigate('/blog');
    } catch (err) {
      showToast(err.message);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-[820px] px-5 py-16">
        <div className="h-80 animate-pulse rounded-[24px] border border-[var(--border)] bg-[var(--card)]" />
      </main>
    );
  }

  if (!note) {
    return (
      <main className="mx-auto max-w-[720px] px-5 py-20 text-center">
        <h1 className="font-heading text-3xl font-extrabold text-[var(--foreground)]">
          Field note not found
        </h1>
        <Link
          to="/blog"
          className="mt-6 inline-block rounded-full bg-[var(--accent)] px-6 py-2.5 text-xs font-bold text-[#141A18]"
        >
          Back to field notes
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[820px] px-5 py-12 lg:py-16">
      <Link
        to="/blog"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
      >
        <ArrowLeft className="size-3.5" />
        <span>All field notes</span>
      </Link>

      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-[var(--accent)]">
            {note.timeLabel}
          </p>
          <h1 className="font-heading mt-2 text-3xl font-extrabold tracking-[-.05em] text-[var(--foreground)] sm:text-5xl">
            {note.title}
          </h1>
          <Link
            to={`/profile/${encodeURIComponent(note.author.handle)}`}
            className="mt-4 inline-flex items-center gap-2.5 text-xs font-bold text-[var(--foreground)]"
          >
            <span className="inline-flex size-8 items-center justify-center rounded-full bg-[var(--accent)] text-[#141A18]">
              {note.author.initials}
            </span>
            <span>
              {note.author.name}{' '}
              <span className="font-normal text-[var(--muted-foreground)]">
                {note.author.handle}
              </span>
            </span>
          </Link>
        </div>

        {note.canEdit && (
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-xs font-bold text-[var(--destructive)] hover:border-[var(--destructive)]"
          >
            <Trash2 className="size-3.5" />
            <span>Delete</span>
          </button>
        )}
      </div>

      <div className="mt-8 overflow-hidden rounded-[24px] border border-[var(--border)]">
        <img
          src={note.coverImage}
          alt={note.title}
          className="aspect-[16/9] w-full object-cover"
        />
      </div>

      <article className="mt-8">
        <MarkdownContent content={note.content} />
      </article>

      {note.journeyId && (
        <Link
          to={`/journey/${note.journeyId}`}
          className="michi-interactive mt-10 flex items-center justify-between rounded-[20px] border border-[var(--border)] bg-[var(--secondary)]/60 p-6"
        >
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[.14em] text-[var(--accent)]">
              <Route className="size-3.5" />
              <span>LINKED JOURNEY</span>
            </p>
            <p className="font-heading mt-1 text-lg font-extrabold text-[var(--foreground)]">
              {note.journeyTitle}
            </p>
            <p className="text-xs text-[var(--muted-foreground)]">
              {note.journeyRoute}
            </p>
          </div>
          <span className="text-xs font-bold text-[var(--foreground)]">
            View route →
          </span>
        </Link>
      )}
    </main>
  );
}
