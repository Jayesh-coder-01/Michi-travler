import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export default function PhotoLightbox({ photos, index, onClose, onSelect }) {
  const active = index !== null && photos[index] ? photos[index] : null;

  useEffect(() => {
    if (!active) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onSelect((index + 1) % photos.length);
      if (e.key === 'ArrowLeft')
        onSelect((index - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, index, photos.length, onClose, onSelect]);

  if (!active) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141A18]/90 p-4 backdrop-blur-sm"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close photo viewer"
        className="absolute top-4 right-4 inline-flex size-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
      >
        <X className="size-5" />
      </button>

      {photos.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect((index - 1 + photos.length) % photos.length);
            }}
            aria-label="Previous photo"
            className="absolute left-4 inline-flex size-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect((index + 1) % photos.length);
            }}
            aria-label="Next photo"
            className="absolute right-4 inline-flex size-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <ChevronRight className="size-5" />
          </button>
        </>
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-[#141A18]"
      >
        <img
          src={active.url}
          alt={active.caption || active.stopName || 'Trip photo'}
          className="max-h-[75vh] w-full object-contain"
        />
        {(active.caption || active.stopName) && (
          <div className="flex items-center justify-between gap-4 px-5 py-3 text-xs text-white/85">
            <span>{active.caption || active.stopName}</span>
            {active.stopName && (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold">
                {active.stopName}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
