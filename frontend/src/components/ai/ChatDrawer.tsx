import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Send, Sparkles, Trash2 } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { chat as chatApi, fetchHistory, clearHistory } from '@/services/ai.service';
import { apiErrorMessage } from '@/services/api';

interface Message {
  role: 'user' | 'assistant';
  text: string;
}

const SUGGESTIONS = [
  'How much did I spend on food this month?',
  'Compare my spending vs last month.',
  'What was my biggest expense in the last 30 days?',
];

export function ChatDrawer() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Load persisted conversation history from the server when drawer opens
  useEffect(() => {
    if (!open) return;
    setHistoryLoading(true);
    fetchHistory()
      .then((msgs) => {
        if (msgs.length > 0) setMessages(msgs);
      })
      .catch(() => {
        // non-critical — history just won't be pre-populated
      })
      .finally(() => setHistoryLoading(false));
  }, [open]);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight, behavior: 'smooth' });
    });
  }, []);

  const send = useCallback(
    async (text: string) => {
      if (!text.trim() || pending) return;
      const userMsg: Message = { role: 'user', text: text.trim() };
      setMessages((m) => [...m, userMsg]);
      setDraft('');
      setPending(true);
      try {
        const { answer } = await chatApi(userMsg.text);
        setMessages((m) => [...m, { role: 'assistant', text: answer }]);
      } catch (err) {
        setMessages((m) => [...m, { role: 'assistant', text: `⚠ ${apiErrorMessage(err)}` }]);
      } finally {
        setPending(false);
        scrollToBottom();
      }
    },
    [pending, scrollToBottom],
  );

  const handleClear = useCallback(async () => {
    setMessages([]);
    clearHistory().catch(() => {}); // fire-and-forget
  }, []);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    send(draft);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Sparkles className="size-4" /> Ask AI
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex h-full max-h-screen flex-col">
        <SheetHeader>
          <div className="flex items-center justify-between">
            <SheetTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" /> Finance assistant
            </SheetTitle>
            {messages.length > 0 && (
              <Button
                variant="ghost"
                size="icon"
                onClick={handleClear}
                aria-label="Clear conversation"
                title="Clear conversation"
                className="size-7 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
          <SheetDescription>
            Powered by Gemini — answers are based on your last 30 days of activity.
          </SheetDescription>
        </SheetHeader>

        <div ref={scrollerRef} className="flex-1 overflow-y-auto p-4 space-y-3">
          {historyLoading ? (
            <p className="text-sm text-muted-foreground">Loading conversation…</p>
          ) : messages.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Try one of these:</p>
              <ul className="space-y-2">
                {SUGGESTIONS.map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      onClick={() => send(s)}
                      className="w-full rounded-md border bg-card px-3 py-2 text-left text-sm hover:bg-accent"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={cn(
                  'max-w-[85%] rounded-lg px-3 py-2 text-sm leading-relaxed',
                  m.role === 'user'
                    ? 'ml-auto bg-primary text-primary-foreground'
                    : 'bg-muted text-foreground',
                )}
              >
                {m.text}
              </div>
            ))
          )}
          {pending && (
            <div className="max-w-[85%] rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
              Thinking…
            </div>
          )}
        </div>

        <form onSubmit={onSubmit} className="flex items-center gap-2 border-t p-3">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask about your money…"
            disabled={pending}
            maxLength={500}
          />
          <Button type="submit" size="icon" disabled={pending || !draft.trim()} aria-label="Send">
            <Send className="size-4" />
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
