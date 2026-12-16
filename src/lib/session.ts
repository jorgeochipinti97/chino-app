import { LESSON_MATERIALS } from "@/data/lessons";
import { DIALOGUES, speakerOf } from "@/data/dialogues";

/** Una palabra o frase de los apuntes que sirve para practicar. */
export interface PracticeWord {
  hanzi: string;
  pinyin: string;
  meaning: string;
  lessonNumber: number;
}

export type ExerciseKind = "listen" | "meaning" | "hanzi" | "reply";

/** La línea del diálogo a la que hay que responder. */
export interface DialoguePrompt {
  hanzi: string;
  pinyin: string;
  meaning: string;
  speaker: "a" | "b";
}

export interface Exercise {
  id: string;
  kind: ExerciseKind;
  /** En "reply", la respuesta correcta (con quién la dice en `answerSpeaker`). */
  word: PracticeWord;
  prompt?: DialoguePrompt;
  answerSpeaker?: "a" | "b";
  /** Opciones ya mezcladas; la correcta es `answer`. */
  options: string[];
  answer: string;
}

export const SESSION_SIZE = 10;
/** Cuántos ejercicios de diálogo entran como máximo en una sesión. */
export const MAX_REPLIES = 3;

/** Solo hanzi y puntuación china: así el ítem se puede mostrar, leer en voz alta y comparar. */
const PURE_HANZI = /^[一-鿿，。？！、]+$/;
const strip = (h: string) => h.replace(/[，。？！、]/g, "");

/** Partículas, adverbios y clasificadores: en los apuntes su "significado" es una explicación, no una traducción. */
const GRAMMAR_TYPE = /partícula|adverbio|clasificador/i;
/** "También — va ANTES del adjetivo…" → "También": la explicación delata la opción. */
const cleanMeaning = (m: string) => m.split(" — ")[0].trim();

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
      if (item.type && GRAMMAR_TYPE.test(item.type)) continue;
      seen.add(strip(item.hanzi));
      words.push({ hanzi: item.hanzi, pinyin: item.pinyin, meaning: cleanMeaning(item.meaning), lessonNumber });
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

/**
 * «Elegí la respuesta»: se escucha una línea del diálogo y se elige la que sigue.
 * Los distractores son respuestas a preguntas de OTRO tema, para que nunca haya dos válidas.
 */
export function replyExercises(lessonNumber: number): Exercise[] {
  const seen = DIALOGUES.filter((d) => d.lessonNumber <= lessonNumber);
  const answers = seen.flatMap((d) =>
    d.lines.flatMap((line, j) => {
      const topic = d.lines[j - 1]?.topic;
      return j > 0 && topic ? [{ line, topic, lessonNumber: d.lessonNumber }] : [];
    })
  );
  return DIALOGUES.filter((d) => d.lessonNumber === lessonNumber).flatMap((d) =>
    d.lines.flatMap((line, i) => {
      const next = d.lines[i + 1];
      if (!line.topic || !next) return [];
      // Primero las trampas escritas a mano (orden, 很 con 不, 吗 de más…); si faltan, otro tema.
      const distractors: string[] = shuffle(next.wrong ?? []).slice(0, 3);
      const candidates = shuffle(answers.filter((a) => a.topic !== line.topic)).sort(
        (a, b) => (a.lessonNumber === lessonNumber ? 0 : 1) - (b.lessonNumber === lessonNumber ? 0 : 1)
      );
      for (const a of candidates) {
        if (distractors.length >= 3) break;
        if (a.line.hanzi !== next.hanzi && !distractors.includes(a.line.hanzi)) distractors.push(a.line.hanzi);
      }
      if (distractors.length < 3) return [];
      const exercise: Exercise = {
        id: `${d.id}-${i}`,
        kind: "reply",
        prompt: { hanzi: line.hanzi, pinyin: line.pinyin, meaning: line.meaning, speaker: speakerOf(i) },
        word: { hanzi: next.hanzi, pinyin: next.pinyin, meaning: next.meaning, lessonNumber },
        answerSpeaker: speakerOf(i + 1),
        answer: next.hanzi,
        options: shuffle([next.hanzi, ...distractors]),
      };
      return [exercise];
    })
  );
}

/** Arma una sesión corta de la clase: escuchar, qué significa y elegir el caracter, mezclados. */
/** Números como 四十八: en la clase 4 son 30 de 41 ítems y se comerían la sesión. */
const MAX_NUMBERS = 3;
const isNumber = (w: PracticeWord) => /^[零一二三四五六七八九十]+$/.test(strip(w.hanzi));

const LAST_LESSON = Math.max(...LESSON_MATERIALS.map((m) => m.lesson_number));

/**
 * Sin `lessonNumber`, la sesión mezcla todo el curso (la práctica principal, como Duolingo);
 * con él, solo esa clase.
 */
export function buildSession(lessonNumber?: number, size: number = SESSION_SIZE): Exercise[] {
  const upTo = lessonNumber ?? LAST_LESSON;
  const words = lessonNumber ? wordsOf(lessonNumber) : wordsUpTo(LAST_LESSON);
  const allReplies = lessonNumber
    ? replyExercises(lessonNumber)
    : LESSON_MATERIALS.flatMap((m) => replyExercises(m.lesson_number));
  if (words.length === 0) return shuffle(allReplies).slice(0, size);
  const pool = wordsUpTo(upTo);
  const kinds: ExerciseKind[] = ["listen", "meaning", "hanzi"];

  const targets: PracticeWord[] = [];
  let numbers = 0;
  for (let round = 0; targets.length < size && round < 10; round++) {
    for (const w of shuffle(words)) {
      if (targets.length >= size) break;
      if (isNumber(w) && numbers >= MAX_NUMBERS) continue;
      if (isNumber(w)) numbers++;
      targets.push(w);
    }
  }

  const exercises = targets.slice(0, size).flatMap((word, i) => {
    const kind = kinds[i % kinds.length];
    const field = kind === "meaning" ? "meaning" : "hanzi";
    const distractors = pickDistractors(word, pool, field);
    if (distractors.length < 3) return [];
    const answer = word[field];
    const exercise: Exercise = { id: `${i}-${word.hanzi}`, kind, word, answer, options: shuffle([answer, ...distractors]) };
    return [exercise];
  });
  const replies = shuffle(allReplies).slice(0, MAX_REPLIES);
  return shuffle([...exercises.slice(0, size - replies.length), ...replies]);
}
