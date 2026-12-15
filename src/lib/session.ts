import { LESSON_MATERIALS } from "@/data/lessons";

/** Una palabra o frase de los apuntes que sirve para practicar. */
export interface PracticeWord {
  hanzi: string;
  pinyin: string;
  meaning: string;
  lessonNumber: number;
}

export type ExerciseKind = "listen" | "meaning" | "hanzi";

export interface Exercise {
  id: string;
  kind: ExerciseKind;
  word: PracticeWord;
  /** Opciones ya mezcladas; la correcta es `answer`. */
  options: string[];
  answer: string;
}

export const SESSION_SIZE = 10;

/** Solo hanzi y puntuación china: así el ítem se puede mostrar, leer en voz alta y comparar. */
const PURE_HANZI = /^[一-鿿，。？！、]+$/;
const strip = (h: string) => h.replace(/[，。？！、]/g, "");

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Palabras de una clase, sin repetir hanzi. */
export function wordsOf(lessonNumber: number): PracticeWord[] {
  const material = LESSON_MATERIALS.find((m) => m.lesson_number === lessonNumber);
  if (!material) return [];
  const seen = new Set<string>();
  const words: PracticeWord[] = [];
  for (const section of material.sections) {
    for (const item of section.items) {
      if (!PURE_HANZI.test(item.hanzi) || seen.has(strip(item.hanzi))) continue;
      seen.add(strip(item.hanzi));
      words.push({ hanzi: item.hanzi, pinyin: item.pinyin, meaning: item.meaning, lessonNumber });
    }
  }
  return words;
}

/** Lo visto hasta esta clase inclusive: los distractores nunca salen de temas no vistos. */
function wordsUpTo(lessonNumber: number): PracticeWord[] {
  return LESSON_MATERIALS.filter((m) => m.lesson_number <= lessonNumber).flatMap((m) =>
    wordsOf(m.lesson_number)
  );
}

/**
 * Tres distractores: primero de la misma clase, después de las anteriores. Para opciones en
 * hanzi se prefieren largos parecidos — si no, la respuesta se adivina por el tamaño.
 */
function pickDistractors(word: PracticeWord, pool: PracticeWord[], field: "hanzi" | "meaning"): string[] {
  const len = strip(word.hanzi).length;
  const candidates = pool.filter(
    (w) => strip(w.hanzi) !== strip(word.hanzi) && w.meaning !== word.meaning
  );
  const score = (w: PracticeWord) =>
    (w.lessonNumber === word.lessonNumber ? 0 : 10) +
    (field === "hanzi" ? Math.abs(strip(w.hanzi).length - len) : 0) +
    Math.random();
  const chosen: string[] = [];
  for (const w of [...candidates].sort((a, b) => score(a) - score(b))) {
    const value = w[field];
    if (!chosen.includes(value) && value !== word[field]) chosen.push(value);
    if (chosen.length === 3) break;
  }
  return chosen;
}

/** Arma una sesión corta de la clase: escuchar, qué significa y elegir el caracter, mezclados. */
export function buildSession(lessonNumber: number, size: number = SESSION_SIZE): Exercise[] {
  const words = wordsOf(lessonNumber);
  if (words.length === 0) return [];
  const pool = wordsUpTo(lessonNumber);
  const kinds: ExerciseKind[] = ["listen", "meaning", "hanzi"];

  const targets: PracticeWord[] = [];
  while (targets.length < size) targets.push(...shuffle(words));

  const exercises = targets.slice(0, size).flatMap((word, i) => {
    const kind = kinds[i % kinds.length];
    const field = kind === "meaning" ? "meaning" : "hanzi";
    const distractors = pickDistractors(word, pool, field);
    if (distractors.length < 3) return [];
    const answer = word[field];
    const exercise: Exercise = { id: `${i}-${word.hanzi}`, kind, word, answer, options: shuffle([answer, ...distractors]) };
    return [exercise];
  });
  return shuffle(exercises);
}
