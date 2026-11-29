import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Compass,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAppState } from '../context/AppStateContext';

const PROMPTS = [
  'Suggest a 5-day slow travel itinerary from Kyoto to Takayama',
  'What should I pack for walking the Kumano Kodo in autumn?',
  'Recommend quiet coastal towns accessible by local train from Tokyo',
  'How do I pace a 7-day island trip in Shikoku without a car?',
];

const INITIAL_MESSAGE = {
  role: 'assistant',
  content:
    'Welcome to the MICHI Wayfinder Studio. Tell me where you’re starting or the kind of pace you’re looking for, and I’ll help map out stops, local transit, and quiet detours.',
};

export default function ChatbotPage() {
  const navigate = useNavigate();
  const { isSignedIn, showToast } = useAppState();
  const [threads, setThreads] = useState([]);
  const [threadId, setThreadId] = useState(null);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const bottomRef = useRef(null);

  const loadThreads = useCallback(async () => {
    if (!isSignedIn) {
      setThreads([]);
      return;
    }
    try {
      const data = await apiFetch('/api/chat/threads');
      setThreads(data.threads || []);
    } catch {
      // ignore
    }
  }, [isSignedIn]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const openThread = async (id) => {
    try {
      const data = await apiFetch(`/api/chat/threads/${encodeURIComponent(id)}`);
      setThreadId(data.thread.id);
      setMessages(
        data.messages.map((m) => ({ role: m.role, content: m.content }))
      );
    } catch (err) {
      showToast(err.message);
    }
  };

  const deleteThread = async (id, e) => {
    e.stopPropagation();
    try {
      await apiFetch(`/api/chat/threads/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      setThreads((prev) => prev.filter((t) => t.id !== id));
      if (threadId === id) {
        setThreadId(null);
        setMessages([INITIAL_MESSAGE]);
      }
    } catch (err) {
      showToast(err.message);
    }
  };

  const sendMessage = async (text) => {
    const trimmed = (text ?? input).trim();
    if (!trimmed || loading) return;

    const userMsg = { role: 'user', content: trimmed };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const data = await apiFetch('/api/chat', {
        method: 'POST',
        body: {
          threadId: threadId || undefined,
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        },
      });
      if (data.threadId) {
        setThreadId(data.threadId);
        loadThreads();
      }
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.reply },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Could not reach Groq right now (${err.message}). Make sure the backend server is running with \`npm run dev\`.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleTurnIntoTrip = async () => {
    const contextText = messages
      .filter((m) => m.role === 'user')
      .map((m) => m.content)
      .join(' | ');
    if (!contextText) return;
    setDrafting(true);
    try {
      const { draft } = await apiFetch('/api/chat/draft-trip', {
        method: 'POST',
        body: { prompt: contextText },
      });
      navigate('/create-trip', { state: { aiDraft: draft } });
    } catch (err) {
      showToast(err.message);
    } finally {
      setDrafting(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-10 lg:px-8 lg:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[.18em] text-[var(--accent)]">
            <Sparkles className="size-3.5" />
            <span>WAYFINDER AI · GROQ</span>
          </p>
          <h1 className="font-heading mt-2 text-3xl font-extrabold tracking-[-.05em] text-[var(--foreground)] sm:text-5xl">
            Ask the atlas.
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {messages.length > 1 && (
            <button
              type="button"
              disabled={drafting}
              onClick={handleTurnIntoTrip}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-bold text-[var(--primary-foreground)] hover:opacity-90 disabled:opacity-50"
            >
              <Compass className="size-3.5" />
              <span>{drafting ? 'Building draft…' : 'Turn into Trip Draft →'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setThreadId(null);
              setMessages([INITIAL_MESSAGE]);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-xs font-bold text-[var(--foreground)] hover:border-[var(--accent)]"
          >
            <RotateCcw className="size-3.5" />
            <span>New conversation</span>
          </button>
        </div>
      </div>

      <div
        className={`mt-8 grid gap-6 ${
          isSignedIn && threads.length > 0 ? 'lg:grid-cols-[260px_1fr]' : ''
        }`}
      >
        {isSignedIn && threads.length > 0 && (
          <aside className="rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-4">
            <p className="px-2 text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
              Saved threads
            </p>
            <div className="mt-3 space-y-1.5">
              {threads.map((t) => (
                <div
                  key={t.id}
                  onClick={() => openThread(t.id)}
                  className={`group flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                    threadId === t.id
                      ? 'bg-[var(--secondary)] font-bold text-[var(--foreground)]'
                      : 'text-[var(--muted-foreground)] hover:bg-[var(--background)] hover:text-[var(--foreground)]'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <MessageSquare className="size-3.5 shrink-0" />
                    <span className="truncate">{t.title}</span>
                  </span>
                  <button
                    type="button"
                    onClick={(e) => deleteThread(t.id, e)}
                    aria-label="Delete thread"
                    className="opacity-0 group-hover:opacity-100 hover:text-[var(--destructive)]"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </aside>
        )}

        <div className="flex h-[580px] flex-col overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--card)] shadow-sm">
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-6 whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[var(--accent)] font-medium text-[#141A18]'
                      : 'border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {messages.length === 1 && (
              <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
                {PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="michi-interactive rounded-2xl border border-[var(--border)] bg-[var(--background)] p-3.5 text-left text-xs font-semibold text-[var(--foreground)] hover:border-[var(--accent)]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--muted-foreground)]">
                  Mapping out an answer…
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-3 border-t border-[var(--border)] bg-[var(--card)] p-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about a route, train line, season, or quiet stop..."
              className="h-12 flex-1 rounded-full border border-[var(--input)] bg-[var(--background)] px-5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="michi-interactive inline-flex h-12 items-center gap-2 rounded-full bg-[var(--accent)] px-6 text-sm font-bold text-[#141A18] hover:bg-[#ff8c60] disabled:opacity-50"
            >
              <span>Send</span>
              <Send className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
