"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mic, MicOff, Plus, Search, Send, Volume2, VolumeX } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { GitGridMark } from "@/components/wordmark";
import { apiFetch, streamZenTurn, type ZenSessionItem } from "@/lib/api";

const STARTER_PROMPTS = [
  "Whenever I miss one habit on a busy day, I feel like writing off the whole week.",
  "My attention feels pulled in five directions right now. Help me pick one priority.",
  "Look across my recent habits, mood check-ins, and journal notes. What stands out?",
  "Work is done for today, yet my head is still racing. Help me wind down cleanly.",
];

export default function ZenPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [input, setInput] = useState("");
  const [streamingText, setStreamingText] = useState("");
  const [streamingCitations, setStreamingCitations] = useState<{ kind: string; label: string }[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [listening, setListening] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ["zen-sessions"],
    queryFn: () => apiFetch<ZenSessionItem[]>("/zen/sessions"),
  });

  useEffect(() => {
    if (!selectedId && sessions.length > 0) {
      setSelectedId(sessions[0].id);
    }
  }, [sessions, selectedId]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [sessions, searchQuery]);

  const currentSession = sessions.find((s) => s.id === selectedId) || null;

  const createSession = useMutation({
    mutationFn: () =>
      apiFetch<ZenSessionItem>("/zen/sessions", {
        method: "POST",
        body: JSON.stringify({ title: "New conversation", stance: "adaptive", use_context_memory: true }),
      }),
    onSuccess: (created) => {
      setSelectedId(created.id);
      void queryClient.invalidateQueries({ queryKey: ["zen-sessions"] });
    },
  });

  const updateSession = useMutation({
    mutationFn: (patch: { use_context_memory?: boolean }) =>
      apiFetch<ZenSessionItem>(`/zen/sessions/${currentSession!.id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["zen-sessions"] });
    },
  });

  const submitMessage = async (rawText?: string) => {
    const prompt = (rawText ?? input).trim();
    if (!prompt || isStreaming) return;

    let targetSessionId = currentSession?.id;
    if (!targetSessionId) {
      const created = await createSession.mutateAsync();
      targetSessionId = created.id;
    }

    setInput("");
    setIsStreaming(true);
    setStreamingText("");
    setStreamingCitations([]);

    let fullReply = "";
    try {
      await streamZenTurn(targetSessionId, prompt, {
        onMeta: (m) => setStreamingCitations(m.citations || []),
        onDelta: (delta) => {
          fullReply += delta;
          setStreamingText(fullReply);
          bottomRef.current?.scrollIntoView({ behavior: "smooth" });
        },
        onDone: () => {
          if (speakReplies && typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(fullReply);
            utter.rate = 0.95;
            window.speechSynthesis.speak(utter);
          }
        },
      });
    } finally {
      setIsStreaming(false);
      setStreamingText("");
      await queryClient.invalidateQueries({ queryKey: ["zen-sessions"] });
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
    }
  };

  const toggleVoiceInput = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        start: () => void;
      };
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      alert("Voice input requires a browser supporting Web Speech recognition.");
      return;
    }
    if (listening) {
      setListening(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.onresult = (ev) => {
      const t = ev.results[0]?.[0]?.transcript || "";
      if (t) setInput((prev) => (prev ? `${prev} ${t}` : t));
    };
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  const hasMessages = (currentSession?.messages.length || 0) > 0 || isStreaming;

  return (
    <div className="flex-1 flex flex-col lg:flex-row lg:h-screen lg:overflow-hidden w-full">
      {/* Left Conversation Archive Rail (Matched to Journal Page) */}
      <aside className="lg:w-80 xl:w-96 shrink-0 border-b lg:border-b-0 lg:border-r border-line bg-surface flex flex-col max-h-[280px] lg:max-h-none">
        <div className="p-4 border-b border-line space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
              ZEN CONVERSATIONS ({sessions.length})
            </span>
            <button
              type="button"
              onClick={() => createSession.mutate()}
              className="btn-primary py-1.5 px-3 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New chat</span>
            </button>
          </div>

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-muted absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="input-editorial pl-9 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-line">
          {isLoading ? (
            <div className="p-4 font-mono text-xs text-muted">Loading chats...</div>
          ) : filteredSessions.length === 0 ? (
            <div className="p-5 text-xs text-muted">
              No conversations yet. Type a message on the right to start talking with Zen.
            </div>
          ) : (
            filteredSessions.map((s) => {
              const active = s.id === currentSession?.id;
              const lastMsg = s.messages[s.messages.length - 1];
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={`w-full text-left p-4 cursor-pointer border-0 transition-colors ${
                    active ? "bg-surface-2" : "bg-surface hover:bg-surface-2/50"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] text-muted mb-1">
                    <span>{new Date(s.updated_at).toISOString().slice(0, 10)}</span>
                    <span className="text-pass">{s.messages.length} msgs</span>
                  </div>
                  <div className="font-display text-sm font-semibold text-ink truncate">
                    {s.title}
                  </div>
                  {lastMsg && (
                    <p className="text-xs text-muted line-clamp-2 mt-1 mb-0 leading-relaxed">
                      {lastMsg.content}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Journal-Matched Sheet + Fixed Bottom Chat Bar */}
      <section className="flex-1 flex flex-col min-w-0 h-[calc(100dvh-3.5rem)] lg:h-screen overflow-hidden bg-bg">
        {/* Top Slim Sheet Toolbar (Identical to Journal Page) */}
        <header className="px-6 md:px-10 h-14 border-b border-line flex items-center justify-between gap-3 shrink-0 bg-bg">
          <div className="font-mono text-xs text-muted truncate">
            {currentSession ? `ZEN · ${currentSession.title}` : "ZEN · PRIVATE CONVERSATION"}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentSession && (
              <button
                type="button"
                onClick={() =>
                  updateSession.mutate({
                    use_context_memory: !currentSession.use_context_memory,
                  })
                }
                className="btn-ghost py-1.5 px-3 text-xs"
                title="Allow Zen to reference your recent habits, mood check-ins, and journal notes"
              >
                <span>
                  Journal memory: {currentSession.use_context_memory ? "On" : "Off"}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSpeakReplies((v) => !v)}
              className={
                speakReplies
                  ? "btn-primary py-1.5 px-3 text-xs"
                  : "btn-ghost py-1.5 px-3 text-xs"
              }
            >
              {speakReplies ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>{speakReplies ? "Voice on" : "Read aloud"}</span>
            </button>
          </div>
        </header>

        {/* Scrollable Centered Conversation Sheet */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl w-full mx-auto px-6 md:px-10 py-10">
            {!hasMessages ? (
              <div className="space-y-8 py-6">
                <div className="space-y-2 border-b border-line pb-5">
                  <div className="font-mono text-xs text-muted">NEW CONVERSATION</div>
                  <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink m-0">
                    What is on your <span className="accent-italic">mind</span>?
                  </h1>
                  <p className="text-sm text-muted m-0">
                    Write plainly or pick a starting point below. Zen adapts automatically based on what you share.
                  </p>
                </div>

                <div className="divide-y divide-line border border-line rounded-md bg-surface">
                  {STARTER_PROMPTS.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => void submitMessage(starter)}
                      className="w-full text-left px-5 py-4 text-sm text-ink hover:bg-surface-2 cursor-pointer border-0 bg-transparent transition-colors"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-8 pb-4">
                {currentSession?.messages.map((msg) =>
                  msg.role === "user" ? (
                    <div key={msg.id} className="border-l-2 border-line-strong pl-4 py-0.5 space-y-1">
                      <div className="font-mono text-[10px] text-muted">YOU</div>
                      <div className="text-base text-ink leading-[1.75] whitespace-pre-line">
                        {msg.content}
                      </div>
                    </div>
                  ) : (
                    <div key={msg.id} className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-muted">
                        <GitGridMark className="h-3.5 w-3.5 text-ink" />
                        <span className="text-ink font-medium">ZEN</span>
                        {msg.context_citations?.map((c, idx) => (
                          <span
                            key={idx}
                            className="border border-line bg-surface px-2 py-0.5 rounded-sm text-[10px] text-pass"
                          >
                            {c.label}
                          </span>
                        ))}
                      </div>
                      <div className="prose prose-base max-w-none text-ink prose-p:my-2.5 prose-p:leading-[1.8] prose-p:text-ink prose-strong:text-ink">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    </div>
                  ),
                )}

                {isStreaming && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-pass">
                      <GitGridMark className="h-3.5 w-3.5 text-ink" />
                      <span>ZEN</span>
                      {streamingCitations.map((c, idx) => (
                        <span
                          key={idx}
                          className="border border-line bg-surface px-2 py-0.5 rounded-sm text-[10px] text-muted"
                        >
                          {c.label}
                        </span>
                      ))}
                    </div>
                    <div className="text-base text-ink whitespace-pre-line leading-[1.8]">
                      {streamingText || "..."}
                    </div>
                  </div>
                )}

                <div ref={bottomRef} />
              </div>
            )}
          </div>
        </div>

        {/* Fixed Bottom Chat Textbox */}
        <footer className="shrink-0 border-t border-line bg-bg px-6 md:px-10 py-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitMessage();
            }}
            className="max-w-3xl mx-auto w-full flex items-end gap-2.5"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={listening ? "btn-primary h-11 px-3 shrink-0" : "btn-ghost h-11 px-3 shrink-0"}
              title="Dictate message"
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void submitMessage();
                }
              }}
              placeholder="Write a message to Zen..."
              className="input-editorial flex-1 min-h-[44px] max-h-36 py-2.5 px-4 resize-none leading-relaxed"
            />

            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              className="btn-primary h-11 px-4 shrink-0"
            >
              <span>Send message</span>
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </footer>
      </section>
    </div>
  );
}
