// src/domain/documentation/rank-related-lessons.ts
// Elige las lecciones aprendidas más parecidas a un ticket por las palabras de sus títulos, sin IA ni índices de
// texto (AGENTS.md §2.10, decisión 2026-12-10: «Lecciones relacionadas»).

export type RelatedTicketText = {
  id: string;
  title: string;
  description: string;
  customerId: string;
};

export type LessonCandidate = {
  id: string;
  title: string;
  ticketId: string | null;
  customerId: string;
  technologyNames: readonly string[];
  createdAt: Date;
};

const TITLE_WEIGHT = 3;
const DESCRIPTION_WEIGHT = 1;
const TECHNOLOGY_WEIGHT = 2;
const CUSTOMER_BONUS = 2;
const MIN_SCORE = 3;
export const RELATED_LESSONS_LIMIT = 5;

// POR QUÉ: las palabras vacías del español y las del propio dominio harían parecer relacionado todo con todo.
const STOPWORDS = new Set(
  (
    "ante aquel aquella como con cual cuando del desde donde durante ella ellos entre era esa ese eso esta este " +
    "esto estos estas fue hace hacia hasta hay las les los mas mismo muy nos otra otro otros para pero poco por " +
    "porque que quien segun ser sin sobre son sus tambien tanto tiene todo todos tras una uno unos unas vez " +
    "cliente ticket leccion aprendida aprendidas problema caso"
  ).split(" "),
);

// REGLA: la cercanía es por texto (título del ticket pesa más que su descripción, más las tecnologías del
// proyecto nombradas en el ticket); el mismo cliente solo suma si ya hay texto en común, nunca basta solo.
export function rankRelatedLessons<T extends LessonCandidate>(
  ticket: RelatedTicketText,
  candidates: readonly T[],
  limit = RELATED_LESSONS_LIMIT,
): T[] {
  const titleWords = toWords(ticket.title);
  const descriptionWords = toWords(ticket.description);
  const scored = candidates.flatMap((lesson) => {
    if (lesson.ticketId === ticket.id) return [];
    const relevance =
      textScore(lesson.title, titleWords, descriptionWords) +
      technologyScore(lesson.technologyNames, titleWords, descriptionWords);
    const score =
      relevance +
      (lesson.customerId === ticket.customerId ? CUSTOMER_BONUS : 0);
    return relevance > 0 && score >= MIN_SCORE ? [{ lesson, score }] : [];
  });
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.lesson.createdAt.getTime() - a.lesson.createdAt.getTime() ||
      a.lesson.id.localeCompare(b.lesson.id),
  );
  return scored.slice(0, limit).map((s) => s.lesson);
}

export function toWords(text: string): Set<string> {
  const words = text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/);
  return new Set(words.filter((w) => w.length >= 3 && !STOPWORDS.has(w)));
}

function textScore(
  lessonTitle: string,
  titleWords: Set<string>,
  descriptionWords: Set<string>,
): number {
  let score = 0;
  for (const word of toWords(lessonTitle)) {
    if (titleWords.has(word)) score += TITLE_WEIGHT;
    else if (descriptionWords.has(word)) score += DESCRIPTION_WEIGHT;
  }
  return score;
}

function technologyScore(
  names: readonly string[],
  titleWords: Set<string>,
  descriptionWords: Set<string>,
): number {
  const mentioned = names.filter((name) =>
    [...toWords(name)].some(
      (w) => titleWords.has(w) || descriptionWords.has(w),
    ),
  );
  return mentioned.length * TECHNOLOGY_WEIGHT;
}
