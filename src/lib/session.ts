import { LESSON_MATERIALS } from "@/data/lessons";
import { DIALOGUES, speakerOf } from "@/data/dialogues";
import { pinyinFor } from "@/lib/pinyin";
import { targetSyllables } from "@/lib/pitch";

/** Una palabra o frase de los apuntes que sirve para practicar. */
export interface PracticeWord {
  hanzi: string;
  pinyin: string;
  meaning: string;
  lessonNumber: number;
}

/** "intro" no se responde: es la tarjeta que enseña una palabra nueva antes de preguntarla. */
/** "speak" tampoco se puntúa: se dice en voz alta y se comparan los tonos. */
export type ExerciseKind = "intro" | "speak" | "listen" | "meaning" | "hanzi" | "reply" | "complete" | "match" | "build";

/** «Completá la oración»: la oración partida alrededor del hueco. */
export interface Blank {
  before: string;
  after: string;
}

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
  /** Pinyin de cada opción en hanzi; solo si TODAS lo tienen, para que no delate la correcta. */
  optionPinyin?: Record<string, string>;
  /** Traducción de las opciones en hanzi, para mostrar DESPUÉS de comprobar. Las trampas no tienen. */
  optionMeaning?: Record<string, string>;
  /** Opciones ya mezcladas; la correcta es `answer`. */
  options: string[];
  answer: string;
  /** En "complete": la oración con el hueco (la oración entera va en `word`). */
  blank?: Blank;
  /** En "match": las parejas hanzi ↔ significado a unir. */
  pairs?: PracticeWord[];
}

export const SESSION_SIZE = 10;
/** Cuántos ejercicios de diálogo entran como máximo en una sesión. */
export const MAX_REPLIES = 2;
/** Huecos para completar por sesión. */
export const MAX_COMPLETES = 1;
/** Oraciones para armar con fichas por sesión. */
export const MAX_BUILDS = 2;
/** Se puede decir y medir: una sílaba de pinyin por caracter y no tan larga como para partirla mal. */
export function canSpeak(word: PracticeWord, maxSyllables = 6): boolean {
  const n = (word.hanzi.match(/[\u4e00-\u9fa5]/g) ?? []).length;
  return n > 0 && n <= maxSyllables && targetSyllables(word.pinyin).length === n;
}

/** Palabras para decir en voz alta por sesión. */
export const MAX_SPEAKS = 1;
/** Palabras de repaso vencido que entran sí o sí en cada sesión. */
const MAX_DUE = 3;
/** Parejas en un ejercicio de unir. */
export const MATCH_PAIRS = 4;
/** Palabras nuevas por sesión: cada una se enseña y se pregunta dos veces. */
export const NEW_PER_SESSION = 3;

/** Solo hanzi y puntuación china: así el ítem se puede mostrar, leer en voz alta y comparar. */
const PURE_HANZI = /^[一-鿿，。？！、]+$/;
const strip = (h: string) => h.replace(/[，。？！、]/g, "");

/** Partículas, adverbios y clasificadores: en los apuntes su "significado" es una explicación, no una traducción. */
const GRAMMAR_TYPE = /partícula|adverbio|clasificador/i;
/** "También — va ANTES del adjetivo…" → "También": la explicación delata la opción. */
const NUMBER = /^[零一二三四五六七八九十]+$/;
const cleanMeaning = (m: string) => m.split(" — ")[0].trim();

/** Todas las opciones con pinyin, o ninguna. */
function pinyinMap(options: string[], read: (hanzi: string) => string | undefined): Record<string, string> | undefined {
  const map: Record<string, string> = {};
  for (const o of options) {
    const p = read(o);
    if (!p) return undefined;
    map[o] = p;
  }
  return map;
}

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
      // Los números (四十八…) se practican en su tab: en la sesión se comían la clase 4.
      if (NUMBER.test(strip(item.hanzi))) continue;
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
/** Pregunta, oración o palabra suelta: si la correcta es la única pregunta, se adivina sin leer. */
const shapeOf = (w: PracticeWord) =>
  /[？?]$/.test(w.hanzi.trim()) || /吗$/.test(strip(w.hanzi))
    ? "question"
    : strip(w.hanzi).length >= 3 && /[。！!.]$/.test(w.hanzi.trim())
      ? "sentence"
      : "word";

const PRONOUNS = ["我", "你", "他", "她", "我们", "你们", "他们", "她们", "您"];

/**
 * Pares mínimos: la misma oración con otro pronombre (我是程序员 → 你是程序员 / 他是程序员).
 * Obliga a leer cada caracter; la traducción de la consigna dice cuál es.
 */
function pronounVariants(hanzi: string): string[] {
  const at = PRONOUNS.filter((p) => hanzi.startsWith(p)).sort((a, b) => b.length - a.length)[0];
  if (!at) return [];
  return shuffle(PRONOUNS.filter((p) => p !== at && !(at === "他" && p === "她") && !(at === "她" && p === "他")))
    .map((p) => p + hanzi.slice(at.length));
}

function pickDistractors(word: PracticeWord, pool: PracticeWord[], field: "hanzi" | "meaning"): string[] {
  const len = strip(word.hanzi).length;
  const shape = shapeOf(word);
  const candidates = pool.filter(
    (w) => strip(w.hanzi) !== strip(word.hanzi) && w.meaning !== word.meaning
  );
  const score = (w: PracticeWord) =>
    (shapeOf(w) === shape ? 0 : 20) +
    (w.lessonNumber === word.lessonNumber ? 0 : 10) +
    (field === "hanzi" ? Math.abs(strip(w.hanzi).length - len) : 0) +
    Math.random();
  // En oraciones con pronombre, dos de las tres opciones son la misma oración con otro pronombre.
  const chosen: string[] = field === "hanzi" && shape !== "word" ? pronounVariants(word.hanzi).slice(0, 2) : [];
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
      // Respuesta idéntica a la línea (你好 → 你好, 再见 → 再见): se contesta copiando, no sirve.
      if (strip(line.hanzi) === strip(next.hanzi)) return [];
      // Primero las trampas escritas a mano (orden, 很 con 不, 吗 de más…); si faltan, otro tema.
      const distractors: string[] = shuffle(next.wrong ?? []).slice(0, 3);
      const candidates = shuffle(answers.filter((a) => a.topic !== line.topic)).sort(
        (a, b) => (a.lessonNumber === lessonNumber ? 0 : 1) - (b.lessonNumber === lessonNumber ? 0 : 1)
      );
      const optionMeaning: Record<string, string> = { [next.hanzi]: next.meaning };
      for (const a of candidates) {
        if (distractors.length >= 3) break;
        if (a.line.hanzi !== next.hanzi && !distractors.includes(a.line.hanzi)) {
          distractors.push(a.line.hanzi);
          optionMeaning[a.line.hanzi] = a.line.meaning;
        }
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
        optionPinyin: pinyinMap([next.hanzi, ...distractors], (h) => pinyinFor(h, next)),
        optionMeaning,
      };
      return [exercise];
    })
  );
}

const LAST_LESSON = Math.max(...LESSON_MATERIALS.map((m) => m.lesson_number));

/**
 * Sin `lessonNumber`, la sesión mezcla todo el curso (la práctica principal, como Duolingo);
 * con él, solo esa clase.
 */
/**
 * «Completá la oración»: se saca una palabra conocida de una oración y se muestra la traducción
 * entera como pista (sin ella, 我__咖啡 admite 要 / 买 / 有). Los distractores son palabras
 * conocidas de largo parecido y con otro significado.
 */
function completeExercise(sentence: PracticeWord, vocab: PracticeWord[], id: string): Exercise | null {
  const text = sentence.hanzi;
  const tokens = vocab.filter((v) => {
    const t = strip(v.hanzi);
    return t.length <= 3 && t !== strip(text) && text.includes(t);
  });
  if (tokens.length === 0) return null;
  const token = shuffle(tokens)[0];
  const t = strip(token.hanzi);
  const at = text.indexOf(t);
  const distractors = shuffle(
    vocab.filter((v) => {
      const d = strip(v.hanzi);
      return d !== t && d.length <= 3 && v.meaning !== token.meaning && !text.includes(d);
    })
  )
    .sort((a, b) => Math.abs(strip(a.hanzi).length - t.length) - Math.abs(strip(b.hanzi).length - t.length))
    .slice(0, 3)
    .map((v) => strip(v.hanzi));
  if (distractors.length < 3) return null;
  const options = shuffle([t, ...distractors]);
  const find = (h: string) => vocab.find((v) => strip(v.hanzi) === h);
  return {
    id,
    kind: "complete",
    word: sentence,
    blank: { before: text.slice(0, at), after: text.slice(at + t.length) },
    answer: t,
    options,
    optionPinyin: pinyinMap(options, (h) => find(h)?.pinyin),
    optionMeaning: Object.fromEntries(options.map((h) => [h, find(h)?.meaning ?? ""])),
  };
}

/**
 * Parte una oración en fichas: primero las palabras conocidas de 2–3 caracteres (学校, 什么),
 * el resto caracter por caracter. Así 们 o 不 son fichas sueltas y ponerlas es una decisión.
 */
function segment(text: string, vocab: PracticeWord[]): string[] {
  const words = new Set(vocab.map((v) => strip(v.hanzi)).filter((t) => t.length >= 2 && t.length <= 3));
  const tiles: string[] = [];
  for (let i = 0; i < text.length; ) {
    const len = [3, 2].find((n) => words.has(text.slice(i, i + n))) ?? 1;
    tiles.push(text.slice(i, i + len));
    i += len;
  }
  return tiles;
}

/**
 * «Armá la oración»: se ve la traducción y se arma el chino tocando fichas. Es producir,
 * no reconocer. Solo oraciones de una cláusula (sin coma), para que haya un único orden.
 */
function buildExercise(
  sentence: PracticeWord,
  vocab: PracticeWord[],
  id: string,
  /** Todo el vocabulario hasta acá: para no partir 咖啡 aunque todavía no se haya visto sola. */
  lexicon: PracticeWord[] = vocab
): Exercise | null {
  if (/[，、]/.test(sentence.hanzi) || (sentence.hanzi.match(/[。？！]/g) ?? []).length > 1) return null;
  const text = strip(sentence.hanzi);
  const tiles = segment(text, lexicon);
  if (tiles.length < 3 || tiles.length > 7) return null;
  const extra = shuffle(
    vocab.map((v) => strip(v.hanzi)).filter((t) => t.length <= 2 && !text.includes(t))
  )
    .filter((t, i, all) => all.indexOf(t) === i)
    .slice(0, 2);
  if (extra.length < 2) return null;
  const options = shuffle([...tiles, ...extra]);
  return {
    id,
    kind: "build",
    word: sentence,
    answer: text,
    options,
    optionPinyin: pinyinMap(options, (h) => pinyinFor(h)),
  };
}

/** «Uní las parejas»: palabras cortas conocidas, sin significados repetidos. */
function matchExercise(vocab: PracticeWord[], id: string): Exercise | null {
  const pairs: PracticeWord[] = [];
  for (const v of shuffle(vocab.filter((w) => strip(w.hanzi).length <= 4))) {
    if (pairs.some((p) => p.meaning === v.meaning || strip(p.hanzi) === strip(v.hanzi))) continue;
    pairs.push(v);
    if (pairs.length === MATCH_PAIRS) break;
  }
  if (pairs.length < MATCH_PAIRS) return null;
  return { id, kind: "match", word: pairs[0], pairs, answer: "", options: [] };
}

/**
 * `seen` = palabras que el alumno ya vio en una tarjeta. Las que no, entran de a NEW_PER_SESSION:
 * primero la tarjeta y enseguida una pregunta, y otra más adelante. El resto de la sesión es
 * repaso de lo ya visto. Sin `seen`, todo se trata como visto.
 */
export function buildSession(
  lessonNumber?: number,
  size: number = SESSION_SIZE,
  seen?: Set<string>,
  /** Palabras que tocan repaso hoy (las falladas vuelven antes): van primero. */
  due?: Set<string>
): Exercise[] {
  const upTo = lessonNumber ?? LAST_LESSON;
  // Una palabra repetida en varias clases (你好 está en la 2 y en la 5) cuenta en la primera.
  const words = (lessonNumber ? wordsOf(lessonNumber) : wordsUpTo(LAST_LESSON)).filter(
    (w, i, all) => all.findIndex((o) => strip(o.hanzi) === strip(w.hanzi)) === i
  );
  const allReplies = lessonNumber
    ? replyExercises(lessonNumber)
    : LESSON_MATERIALS.flatMap((m) => replyExercises(m.lesson_number));
  if (words.length === 0) return shuffle(allReplies).slice(0, size);
  const pool = wordsUpTo(upTo);
  const kinds: ExerciseKind[] = ["listen", "meaning", "hanzi"];

  // Nuevas en el orden del curso (se aprende primero lo de las primeras clases).
  const known = seen ? words.filter((w) => seen.has(w.hanzi)) : words;
  // Repaso espaciado: lo vencido (sobre todo lo fallado) entra sí o sí. Si hay mucho para
  // repasar, se enseña una sola palabra nueva: primero afianzar, después sumar.
  const dueWords = shuffle(known.filter((w) => due?.has(w.hanzi))).slice(0, MAX_DUE);
  const newCount = dueWords.length >= MAX_DUE ? 1 : NEW_PER_SESSION;
  const fresh = seen ? words.filter((w) => !seen.has(w.hanzi)).slice(0, newCount) : [];

  // Diálogos solo de las clases a las que ya llegó: nada de clase 7 en la primera sesión.
  const reach = Math.max(0, ...[...fresh, ...known].map((w) => w.lessonNumber));
  const replies = shuffle(allReplies.filter((r) => r.word.lessonNumber <= reach)).slice(0, MAX_REPLIES);

  // Variedad: unir y completar, solo con lo ya visto (con poco vocabulario todavía no salen).
  const extras: Exercise[] = [];
  const match = matchExercise(known, "match");
  if (match) extras.push(match);
  // Decir en voz alta: palabras cortas ya vistas, con una sílaba de pinyin por caracter.
  const speakable = shuffle(known.filter((w) => canSpeak(w, 4))).slice(0, MAX_SPEAKS);
  for (const w of speakable) extras.push({ id: `speak-${w.hanzi}`, kind: "speak", word: w, answer: "", options: [] });
  const sentences = [
    ...known.filter((w) => strip(w.hanzi).length >= 3),
    ...DIALOGUES.filter((d) => d.lessonNumber <= reach).flatMap((d) =>
      d.lines.map((l) => ({ hanzi: l.hanzi, pinyin: l.pinyin, meaning: l.meaning, lessonNumber: d.lessonNumber }))
    ),
  ].filter((s) => (s.hanzi.match(/[\u4e00-\u9fa5]/g) ?? []).length >= 3);
  // Nada que todavía no se enseñó (他是哪国人 antes de su tarjeta) ni lo que ya sale en un diálogo.
  const knownSet = new Set(known.map((w) => strip(w.hanzi)));
  const taken = new Set(replies.flatMap((r) => [strip(r.word.hanzi), strip(r.prompt?.hanzi ?? "")]));
  const blocked = (s: PracticeWord) =>
    taken.has(strip(s.hanzi)) || words.some((w) => strip(w.hanzi) === strip(s.hanzi) && !knownSet.has(strip(w.hanzi)));
  let completes = 0;
  let builds = 0;
  for (const s of shuffle(sentences)) {
    if (blocked(s)) continue;
    taken.add(strip(s.hanzi));
    if (builds < MAX_BUILDS) {
      const ex = buildExercise(s, known, `build-${s.hanzi}`, pool);
      if (ex) {
        extras.push(ex);
        builds++;
        continue;
      }
    }
    if (completes < MAX_COMPLETES) {
      const ex = completeExercise(s, known, `complete-${s.hanzi}`);
      if (ex) {
        extras.push(ex);
        completes++;
      }
    }
    if (builds >= MAX_BUILDS && completes >= MAX_COMPLETES) break;
  }
  const slots = size - replies.length - extras.length;

  // Cada palabra UNA vez por sesión (si se falla, vuelve al final y en próximas sesiones).
  // Con poco vocabulario la sesión queda más corta antes que repetir lo mismo.
  const used = new Set([...extras.map((e) => strip(e.word.hanzi)), ...replies.map((r) => strip(r.word.hanzi))]);
  const targets: PracticeWord[] = [];
  const add = (w: PracticeWord) => {
    if (used.has(strip(w.hanzi))) return;
    used.add(strip(w.hanzi));
    targets.push(w);
  };
  fresh.forEach(add);
  dueWords.forEach(add);
  const mandatory = targets.length;
  for (const w of shuffle(known)) {
    if (targets.length >= slots) break;
    add(w);
  }

  const exercises = targets.slice(0, Math.max(slots, mandatory)).flatMap((word, i) => {
    const kind = kinds[i % kinds.length];
    const field = kind === "meaning" ? "meaning" : "hanzi";
    const distractors = pickDistractors(word, pool, field);
    if (distractors.length < 3) return [];
    const answer = word[field];
    const options = shuffle([answer, ...distractors]);
    const exercise: Exercise = { id: `${i}-${word.hanzi}`, kind, word, answer, options };
    if (field === "hanzi") {
      exercise.optionPinyin = pinyinMap(options, (h) => pool.find((w) => w.hanzi === h)?.pinyin);
      exercise.optionMeaning = Object.fromEntries(options.map((h) => [h, pool.find((w) => w.hanzi === h)?.meaning ?? ""]));
    }
    return [exercise];
  });

  // Las tarjetas van al principio, separadas por repaso; las preguntas de cada nueva van
  // DESPUÉS de todas las tarjetas y nunca pegadas: preguntar lo que se vio hace 2 segundos
  // es copiar, no recordar.
  const intros = fresh.map((w): Exercise => ({ id: `intro-${w.hanzi}`, kind: "intro", word: w, answer: "", options: [] }));
  const freshEx = exercises.filter((e) => fresh.includes(e.word));
  const others = shuffle([...exercises.filter((e) => !fresh.includes(e.word)), ...replies, ...extras]);
  const head: Exercise[] = [];
  for (const intro of intros) head.push(intro, ...others.splice(0, 1));
  const tail = shuffle([...others, ...freshEx]);
  // Si la primera del resto es de la última tarjeta y no hubo nada en el medio, se corre.
  const lastIntro = intros[intros.length - 1];
  if (lastIntro && head[head.length - 1] === lastIntro && tail[0]?.word === lastIntro.word) {
    const swap = tail.findIndex((e) => e.word !== lastIntro.word);
    if (swap > 0) [tail[0], tail[swap]] = [tail[swap], tail[0]];
  }
  return [...head, ...tail];
}
