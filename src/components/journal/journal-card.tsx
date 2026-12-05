"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Check, Moon, NotebookPen, Sunrise } from "lucide-react";
import { useState } from "react";
import { Eyebrow } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/form";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { useNow, useToday } from "@/hooks/use-clock";
import { formatDayLong } from "@/lib/dates";
import { JOURNAL_KINDS, findJournalEntry, listJournalEntries, saveJournalEntry } from "@/lib/journal/journal";
import { cn } from "@/lib/utils";
import type { ISODate, JournalKind } from "@/types/db";

const KIND_ICON = { morning: Sunrise, evening: Moon } as const;

/** Diario estoico en Hoy: intención por la mañana y examen por la noche. */
export function JournalCard() {
  const today = useToday();
  const now = useNow(60_000);
  const [open, setOpen] = useState<JournalKind | null>(null);
  const [history, setHistory] = useState(false);
  const done = useLiveQuery(async () => {
    if (!today) return null;
    const [morning, evening] = await Promise.all([findJournalEntry(today, "morning"), findJournalEntry(today, "evening")]);
    return { morning: !!morning, evening: !!evening };
  }, [today]);

  if (!today || !done) return null;
  const hour = now !== null ? new Date(now).getHours() : 12;
  // Lo que toca ahora: la intención hasta las 15 h; el examen desde las 18 h.
  const suggested: JournalKind | null = hour < 15 ? "morning" : hour >= 18 ? "evening" : null;

  return (
    <section className="rounded-xl border border-hud-border bg-hud-panel p-3.5" aria-labelledby="journal-title">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <Eyebrow>Diario estoico</Eyebrow>
          <h2 id="journal-title" className="font-semibold">
            Mañana y noche
          </h2>
        </div>
        <Button size="sm" variant="ghost" onClick={() => setHistory(true)}>
          <NotebookPen aria-hidden /> Entradas
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(["morning", "evening"] as const).map((kind) => {
          const Icon = KIND_ICON[kind];
          const isDone = done[kind];
          return (
            <button
              key={kind}
              type="button"
              onClick={() => setOpen(kind)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors",
                isDone
                  ? "border-hud-border bg-hud-bg/40 text-hud-muted"
                  : suggested === kind
                    ? "border-hud-accent/60 bg-hud-accent/10"
                    : "border-hud-border hover:border-hud-dim/60",
              )}
            >
              <Icon className={cn("size-4 shrink-0", isDone ? "text-hud-dim" : "text-hud-accent")} aria-hidden />
              <span className="min-w-0 flex-1 leading-tight">{kind === "morning" ? "Intención" : "Examen"}</span>
              {isDone && <Check className="size-4 text-buff" aria-label="Hecho" />}
            </button>
          );
        })}
      </div>
      <JournalSheet date={today} kind={open} onClose={() => setOpen(null)} />
      <JournalHistorySheet open={history} onClose={() => setHistory(false)} />
    </section>
  );
}

function JournalSheet({ date, kind, onClose }: { date: ISODate; kind: JournalKind | null; onClose: () => void }) {
  const meta = kind ? JOURNAL_KINDS[kind] : null;
  return (
    <Sheet open={kind !== null} onClose={onClose} title={meta?.title ?? "Diario"} description={meta?.description}>
      {kind && <JournalForm key={`${date}:${kind}`} date={date} kind={kind} onDone={onClose} />}
    </Sheet>
  );
}

function JournalForm({ date, kind, onDone }: { date: ISODate; kind: JournalKind; onDone: () => void }) {
  const existing = useLiveQuery(() => findJournalEntry(date, kind).then((e) => e ?? null), [date, kind]);
  if (existing === undefined) return <div className="h-48 animate-pulse rounded-lg bg-hud-raised" />;
  return <JournalFields date={date} kind={kind} initial={existing?.answers ?? {}} onDone={onDone} />;
}

function JournalFields({
  date,
  kind,
  initial,
  onDone,
}: {
  date: ISODate;
  kind: JournalKind;
  initial: Record<string, string>;
  onDone: () => void;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>(initial);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const { xp } = await saveJournalEntry(date, kind, answers);
      toast({ tone: xp ? "xp" : "success", title: "Diario guardado", description: xp ? `+${xp} XP` : undefined });
      onDone();
    } catch (error) {
      toast({ tone: "error", title: error instanceof Error ? error.message : "No se pudo guardar" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      {JOURNAL_KINDS[kind].prompts.map((prompt) => (
        <Field key={prompt.key} label={prompt.label}>
          {(id) => (
            <Textarea
              id={id}
              value={answers[prompt.key] ?? ""}
              onChange={(e) => setAnswers((a) => ({ ...a, [prompt.key]: e.target.value }))}
              placeholder={prompt.placeholder}
              maxLength={2000}
            />
          )}
        </Field>
      ))}
      <Button variant="primary" className="w-full" disabled={saving} onClick={() => void save()}>
        Guardar
      </Button>
    </div>
  );
}

function JournalHistorySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const entries = useLiveQuery(() => (open ? listJournalEntries(40) : Promise.resolve([])), [open]);
  return (
    <Sheet open={open} onClose={onClose} title="Entradas del diario" description="Las últimas, de la más reciente a la más antigua.">
      {!entries || entries.length === 0 ? (
        <p className="py-6 text-center text-sm text-hud-muted">Aún no has escrito nada.</p>
      ) : (
        <ul className="space-y-3">
          {entries.map((entry) => {
            const meta = JOURNAL_KINDS[entry.kind];
            const Icon = KIND_ICON[entry.kind];
            return (
              <li key={entry.id} className="rounded-lg border border-hud-border p-3">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs text-hud-dim first-letter:uppercase">
                  <Icon className="size-3.5" aria-hidden /> {formatDayLong(entry.entry_date)} · {meta.title}
                </p>
                <dl className="space-y-1.5 text-sm">
                  {meta.prompts
                    .filter((p) => entry.answers[p.key])
                    .map((p) => (
                      <div key={p.key}>
                        <dt className="text-xs text-hud-muted">{p.label}</dt>
                        <dd className="whitespace-pre-wrap">{entry.answers[p.key]}</dd>
                      </div>
                    ))}
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
