import { XP_REWARDS } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { alive, insertRow, softDeleteRow, updateRow } from "@/lib/db/repo";
import { serialize } from "@/lib/lock";
import { awardXp, hasXpFrom, refreshProfile, revokeXp } from "@/lib/rpg/xp";
import type { Attribute, ISODate, JournalEntry, JournalKind, UUID } from "@/types/db";

export interface JournalPrompt {
  key: string;
  label: string;
  placeholder: string;
}

export interface JournalKindMeta {
  title: string;
  description: string;
  attribute: Attribute;
  prompts: JournalPrompt[];
}

/**
 * Por la mañana, la *premeditatio malorum*: anticipar lo que puede torcerse y
 * decidir cómo responder. Por la noche, el examen de Séneca (Sobre la ira
 * III, 36): qué hice bien, en qué fallé, qué haré mejor.
 */
export const JOURNAL_KINDS: Record<JournalKind, JournalKindMeta> = {
  morning: {
    title: "Intención de la mañana",
    description: "Anticipa lo que puede torcerse y decide cómo vas a responder.",
    attribute: "WIL",
    prompts: [
      { key: "obstacle", label: "¿Qué puede complicarse hoy?", placeholder: "Una reunión tensa, poco tiempo para entrenar…" },
      { key: "response", label: "¿Cómo vas a responder?", placeholder: "Con calma; entreno temprano aunque sea corto…" },
      { key: "intention", label: "Intención del día", placeholder: "Una frase." },
    ],
  },
  evening: {
    title: "Examen de la noche",
    description: "Como Séneca antes de dormir: repasa el día sin castigarte.",
    attribute: "INT",
    prompts: [
      { key: "well", label: "¿Qué hice bien?", placeholder: "" },
      { key: "failed", label: "¿En qué fallé?", placeholder: "" },
      { key: "better", label: "¿Qué haré mejor mañana?", placeholder: "" },
    ],
  },
};

/** `source_id` de la XP de una entrada (uno por día y tipo). */
export function journalSourceId(date: ISODate, kind: JournalKind): UUID {
  return `c0000000-0000-4000-8000-${kind === "morning" ? 1 : 2}000${date.replaceAll("-", "")}`;
}

export async function findJournalEntry(date: ISODate, kind: JournalKind): Promise<JournalEntry | undefined> {
  const rows = await db.journal_entries.where("[entry_date+kind]").equals([date, kind]).toArray();
  return rows.filter(alive).sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
}

/** Entradas recientes, de la más nueva a la más antigua. */
export async function listJournalEntries(limit = 30): Promise<JournalEntry[]> {
  return db.journal_entries.orderBy("entry_date").reverse().filter(alive).limit(limit).toArray();
}

function clean(answers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(answers)) {
    const text = value.trim().slice(0, 2000);
    if (text) out[key] = text;
  }
  return out;
}

/**
 * Guarda (o corrige) la entrada de un día. La primera vez que tiene contenido
 * da XP; si se vacía del todo, se borra y la XP se revierte.
 */
export function saveJournalEntry(
  date: ISODate,
  kind: JournalKind,
  answers: Record<string, string>,
): Promise<{ xp: number | null }> {
  return serialize(`journal:${date}:${kind}`, async () => {
    const content = clean(answers);
    const empty = Object.keys(content).length === 0;
    const existing = await findJournalEntry(date, kind);
    const sourceId = journalSourceId(date, kind);

    if (empty) {
      if (existing) await softDeleteRow("journal_entries", existing.id);
      if ((await revokeXp("bonus", sourceId)) > 0) await refreshProfile();
      return { xp: null };
    }

    if (existing) await updateRow("journal_entries", existing.id, { answers: content });
    else await insertRow("journal_entries", { entry_date: date, kind, answers: content });

    if (await hasXpFrom("bonus", sourceId)) return { xp: null };
    const entry = await awardXp({
      attribute: JOURNAL_KINDS[kind].attribute,
      base: XP_REWARDS.journalEntry,
      source_type: "bonus",
      source_id: sourceId,
    });
    await refreshProfile();
    return { xp: entry.amount };
  });
}
