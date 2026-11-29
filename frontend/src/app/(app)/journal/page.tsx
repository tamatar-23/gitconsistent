"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mic, MicOff, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import React, { Suspense, useRef, useState } from "react";
import { apiFetch, type JournalItem } from "@/lib/api";

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function JournalStudioContent() {
  const searchParams = useSearchParams();
  const feelingParam = searchParams.get("feeling");
  const queryClient = useQueryClient();

  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [showPrompts, setShowPrompts] = useState(Boolean(feelingParam));
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [activePrompt, setActivePrompt] = useState<string | null>(null);
  const [sourceMode, setSourceMode] = useState<"written" | "voice">("written");
  const [searchQuery, setSearchQuery] = useState("");
  const [recording, setRecording] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const { data: promptPack } = useQuery({
    queryKey: ["journal-prompts", feelingParam],
    queryFn: () =>
      apiFetch<{
        feeling_slug: string;
        feeling_label: string;
        energy: number;
        pleasantness: number;
        prompts: { lens: string; prompt: string }[];
      }>(`/journals/prompts${feelingParam ? `?feeling_slug=${feelingParam}` : ""}`),
  });

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ["journals", searchQuery],
    queryFn: () =>
      apiFetch<JournalItem[]>(
        `/journals${searchQuery.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : ""}`,
      ),
  });

  const selectedEntry = entries.find((e) => e.id === selectedEntryId) || null;

  const saveEntry = useMutation({
    mutationFn: () =>
      apiFetch<JournalItem>("/journals", {
        method: "POST",
        body: JSON.stringify({
          title,
          body_markdown: body,
          prompt_used: activePrompt,
          source_mode: sourceMode,
        }),
      }),
    onSuccess: (created) => {
      setTitle("");
      setBody("");
      setActivePrompt(null);
      setSourceMode("written");
      setSelectedEntryId(created.id);
      void queryClient.invalidateQueries({ queryKey: ["journals"] });
      void queryClient.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const deleteEntry = useMutation({
    mutationFn: (id: string) => apiFetch(`/journals/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setSelectedEntryId(null);
      void queryClient.invalidateQueries({ queryKey: ["journals"] });
      void queryClient.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const toggleDictation = () => {
    if (recording) {
      recognitionRef.current?.stop();
      setRecording(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      alert("Speech dictation requires a Chromium or Safari browser with Web Speech support.");
      return;
    }
    setSelectedEntryId(null);
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = (ev) => {
      let chunk = "";
      for (let i = 0; i < ev.results.length; i++) {
        chunk += ev.results[i][0].transcript + " ";
      }
      setBody((prev) => (prev ? `${prev.trim()} ${chunk.trim()}` : chunk.trim()));
      setSourceMode("voice");
    };
    rec.onerror = () => setRecording(false);
    rec.onend = () => setRecording(false);
    recognitionRef.current = rec;
    rec.start();
    setRecording(true);
  };

  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;

  return (
    <div className="flex-1 flex flex-col lg:flex-row lg:h-screen lg:overflow-hidden w-full">
      {/* Left Archive & pgvector Search Rail */}
      <aside className="lg:w-80 xl:w-96 shrink-0 border-b lg:border-b-0 lg:border-r border-line bg-surface flex flex-col max-h-[340px] lg:max-h-none">
        <div className="p-4 border-b border-line space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
              JOURNAL ARCHIVE ({entries.length})
            </span>
            <button
              type="button"
              onClick={() => setSelectedEntryId(null)}
              className="btn-primary py-1.5 px-3 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New page</span>
            </button>
          </div>

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-muted absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search past entries..."
              className="input-editorial pl-9 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-line">
          {isLoading ? (
            <div className="p-4 font-mono text-xs text-muted">Loading pages...</div>
          ) : entries.length === 0 ? (
            <div className="p-5 text-xs text-muted">No matching journal entries yet.</div>
          ) : (
            entries.map((entry) => {
              const active = selectedEntryId === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedEntryId(entry.id)}
                  className={`w-full text-left p-4 cursor-pointer border-0 transition-colors ${
                    active ? "bg-surface-2" : "bg-surface hover:bg-surface-2/50"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] text-muted mb-1">
                    <span>{entry.entry_date}</span>
                    <span className={entry.sentiment_score >= 0 ? "text-pass" : "text-fail"}>
                      {entry.ai_reflection?.mood_label || "Reflective"}{" "}
                      {entry.sentiment_score >= 0 ? "+" : ""}
                      {entry.sentiment_score}
                    </span>
                  </div>
                  <div className="font-display text-sm font-semibold text-ink truncate">
                    {entry.title}
                  </div>
                  <p className="text-xs text-muted line-clamp-2 mt-1 mb-0 leading-relaxed">
                    {entry.body_markdown}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Full-Height Writing & Reading Sheet */}
      <section className="flex-1 flex flex-col min-w-0 bg-bg lg:overflow-y-auto">
        {/* Top Slim Sheet Toolbar */}
        <header className="px-6 md:px-10 h-14 border-b border-line flex items-center justify-between gap-3 shrink-0">
          <div className="font-mono text-xs text-muted">
            {selectedEntry
              ? `READING · ${selectedEntry.entry_date} (#${selectedEntry.entry_seq})`
              : `COMPOSING NEW PAGE · ${sourceMode.toUpperCase()}`}
          </div>

          <div className="flex items-center gap-2">
            {!selectedEntry && (
              <>
                <button
                  type="button"
                  onClick={() => setShowPrompts((v) => !v)}
                  className="btn-ghost py-1.5 px-3 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{showPrompts ? "Hide prompts" : "Stoic & Shadow prompts"}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleDictation}
                  className={recording ? "btn-primary py-1.5 px-3 text-xs" : "btn-ghost py-1.5 px-3 text-xs"}
                >
                  {recording ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  <span>{recording ? "Stop dictation" : "Dictate voice"}</span>
                </button>
              </>
            )}

            {selectedEntry && (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedEntryId(null)}
                  className="btn-ghost py-1.5 px-3 text-xs"
                >
                  Write new page
                </button>
                <button
                  type="button"
                  onClick={() => deleteEntry.mutate(selectedEntry.id)}
                  className="btn-icon hover:text-fail"
                  title="Delete entry"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </header>

        {/* Collapsible Prompt Drawer */}
        {!selectedEntry && showPrompts && promptPack && (
          <div className="px-6 md:px-10 py-4 border-b border-line bg-surface">
            <div className="max-w-3xl mx-auto space-y-2.5">
              <div className="font-mono text-[10px] text-muted">
                PROMPTS LINKED TO {promptPack.feeling_label.toUpperCase()} (E:
                {promptPack.energy > 0 ? `+${promptPack.energy}` : promptPack.energy} P:
                {promptPack.pleasantness > 0 ? `+${promptPack.pleasantness}` : promptPack.pleasantness})
              </div>
              <div className="grid sm:grid-cols-3 gap-2.5">
                {promptPack.prompts.map((p) => (
                  <button
                    key={p.lens}
                    type="button"
                    onClick={() => setActivePrompt(p.prompt)}
                    className={`p-3 rounded-sm text-left cursor-pointer border ${
                      activePrompt === p.prompt
                        ? "border-ink bg-surface-2"
                        : "border-line bg-bg hover:border-line-strong"
                    }`}
                  >
                    <div className="font-mono text-[10px] text-pass mb-1">
                      {p.lens.toUpperCase()}
                    </div>
                    <div className="text-xs text-muted line-clamp-3">{p.prompt}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Centered Distraction-Free Editorial Sheet */}
        {selectedEntry ? (
          <article className="max-w-3xl w-full mx-auto px-6 md:px-10 py-10 space-y-6">
            <div className="space-y-2 border-b border-line pb-5">
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
                <span>{selectedEntry.entry_date}</span>
                <span>·</span>
                <span className={selectedEntry.sentiment_score >= 0 ? "text-pass" : "text-fail"}>
                  {selectedEntry.ai_reflection?.mood_label || "Reflective"} (valence{" "}
                  {selectedEntry.sentiment_score >= 0 ? "+" : ""}
                  {selectedEntry.sentiment_score})
                </span>
              </div>
              <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink m-0">
                {selectedEntry.title}
              </h1>
            </div>

            {selectedEntry.prompt_used && (
              <div className="border-l-2 border-accent pl-4 py-1 text-sm italic text-muted">
                {selectedEntry.prompt_used}
              </div>
            )}

            <div className="text-base text-ink leading-[1.8] whitespace-pre-line">
              {selectedEntry.body_markdown}
            </div>

            {selectedEntry.ai_reflection?.summary && (
              <div className="border border-line bg-surface p-5 rounded-md space-y-1.5 mt-8">
                <div className="font-mono text-[10px] uppercase tracking-wider text-pass">
                  AI AFFECTIVE SUMMARY &amp; PGVECTOR RECORD
                </div>
                <p className="text-sm text-muted leading-relaxed m-0">
                  {selectedEntry.ai_reflection.summary}
                </p>
              </div>
            )}
          </article>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (body.trim()) saveEntry.mutate();
            }}
            className="flex-1 flex flex-col justify-between max-w-3xl w-full mx-auto px-6 md:px-10 py-8"
          >
            <div className="flex-1 flex flex-col space-y-4">
              {activePrompt && (
                <div className="border-l-2 border-pass pl-4 py-1 flex items-start justify-between gap-3">
                  <p className="text-sm italic text-muted m-0">{activePrompt}</p>
                  <button
                    type="button"
                    onClick={() => setActivePrompt(null)}
                    className="font-mono text-[10px] text-faint hover:text-ink border-0 bg-transparent cursor-pointer shrink-0"
                  >
                    CLEAR
                  </button>
                </div>
              )}

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Entry title..."
                className="w-full border-0 bg-transparent px-1 font-display text-2xl md:text-3xl font-semibold tracking-[-0.03em] text-ink outline-none placeholder:text-faint"
              />

              <textarea
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write about your day..."
                className="w-full flex-1 min-h-[320px] border-0 bg-transparent px-1 font-sans text-base leading-[1.8] text-ink outline-none resize-none placeholder:text-faint"
              />
            </div>

            <div className="pt-4 border-t border-line flex items-center justify-between gap-4">
              <span className="font-mono text-[11px] text-faint">
                {wordCount} WORDS · SENTIMENT &amp; PGVECTOR AUTO-INDEX
              </span>
              <button
                type="submit"
                disabled={saveEntry.isPending || !body.trim()}
                className="btn-primary"
              >
                {saveEntry.isPending ? "Analyzing & saving..." : "Save entry"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

export default function JournalPage() {
  return (
    <Suspense fallback={<div className="p-8 font-mono text-xs text-muted">LOADING JOURNAL...</div>}>
      <JournalStudioContent />
    </Suspense>
  );
}
