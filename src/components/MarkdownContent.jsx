function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[var(--foreground)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export function estimateReadingMinutes(text) {
  const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export default function MarkdownContent({ content }) {
  if (!content || !content.trim()) return null;
  const blocks = content.split(/\n{2,}/).filter((b) => b.trim());

  return (
    <div className="space-y-5 text-base leading-8 text-[var(--muted-foreground)]">
      {blocks.map((rawBlock, idx) => {
        const block = rawBlock.trim();

        const imgMatch = block.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (imgMatch) {
          return (
            <figure
              key={idx}
              className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background)]"
            >
              <img
                src={imgMatch[2]}
                alt={imgMatch[1] || 'Trip photo'}
                className="max-h-[460px] w-full object-cover"
              />
              {imgMatch[1] && (
                <figcaption className="px-4 py-2.5 text-xs text-[var(--muted-foreground)]">
                  {imgMatch[1]}
                </figcaption>
              )}
            </figure>
          );
        }

        if (block.startsWith('## ')) {
          return (
            <h2
              key={idx}
              className="font-heading pt-3 text-2xl font-extrabold tracking-[-.03em] text-[var(--foreground)]"
            >
              {renderInline(block.replace(/^##\s+/, ''))}
            </h2>
          );
        }

        if (block.startsWith('### ')) {
          return (
            <h3
              key={idx}
              className="font-heading pt-2 text-xl font-extrabold tracking-[-.02em] text-[var(--foreground)]"
            >
              {renderInline(block.replace(/^###\s+/, ''))}
            </h3>
          );
        }

        if (block.startsWith('- ')) {
          const items = block
            .split('\n')
            .map((l) => l.replace(/^-\s+/, '').trim())
            .filter(Boolean);
          return (
            <ul key={idx} className="list-disc space-y-2 pl-6 text-sm leading-7">
              {items.map((item, i) => (
                <li key={i}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }

        return <p key={idx}>{renderInline(block)}</p>;
      })}
    </div>
  );
}
