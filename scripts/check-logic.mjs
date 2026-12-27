// Verifica la lógica pura de la app (sin navegador ni framework de tests):
//   - números 0-99: composición en hanzi y pinyin
//   - repaso espaciado: cajas de Leitner y armado de rondas
// Correr con: npm run check
//
// Compila los .ts con el tsc del proyecto a una carpeta temporal y los ejecuta en node
// con un localStorage de mentira. Sin dependencias nuevas.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = fs.mkdtempSync(path.join(os.tmpdir(), "chino-check-"));

const sources = [
  "src/lib/numbers.ts",
  "src/lib/review.ts",
  "src/lib/practice.ts",
  "src/data/lessons.ts",
  "src/data/sentences.ts",
  "src/lib/tones.ts",
  "src/lib/typing.ts",
  "src/lib/pitch.ts",
];
try {
  execFileSync(
    path.join(root, "node_modules", ".bin", "tsc"),
    [...sources, "--outDir", out, "--rootDir", "src", "--module", "es2020", "--target", "es2020", "--moduleResolution", "bundler", "--skipLibCheck"],
    { cwd: root, stdio: "pipe" }
  );
} catch (err) {
  // El import de "@/types" no resuelve fuera del bundler: son solo tipos y el JS igual se emite.
  const output = String(err.stdout || "");
  const real = output.split("\n").filter((l) => l.trim() && !l.includes("TS2307"));
  if (real.length) {
    console.error(output);
    process.exit(1);
  }
}

// typing.ts importa tones y lessons por alias: mismo truco.
const typingPath = path.join(out, "lib", "typing.js");
fs.writeFileSync(
  typingPath,
  fs.readFileSync(typingPath, "utf8").replace(/"@\/lib\/tones"/g, '"./tones.js"').replace(/"@\/data\/lessons"/g, '"../data/lessons.js"')
);

// El alias "@/lib/review" no existe en node: se reescribe al archivo de al lado.
const practicePath = path.join(out, "lib", "practice.js");
fs.writeFileSync(
  practicePath,
  fs.readFileSync(practicePath, "utf8").replace(/"@\/lib\/review"/g, '"./review.js"')
);

const store = new Map();
globalThis.window = {};
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};

const N = await import(pathToFileURL(path.join(out, "lib", "numbers.js")));
const R = await import(pathToFileURL(path.join(out, "lib", "review.js")));
const P = await import(pathToFileURL(practicePath));
const L = await import(pathToFileURL(path.join(out, "data", "lessons.js")));
const T = await import(pathToFileURL(typingPath));
const S = await import(pathToFileURL(path.join(out, "data", "sentences.js")));
const PI = await import(pathToFileURL(path.join(out, "lib", "pitch.js")));

let failed = 0;
let total = 0;
const check = (name, cond, extra = "") => {
  total++;
  if (cond) return;
  failed++;
  console.error(`  ✗ ${name}${extra ? ` — ${extra}` : ""}`);
};

// ---------------------------------------------------------------- números
const KNOWN = {
  0: ["零", "líng"],
  1: ["一", "yī"],
  10: ["十", "shí"],
  11: ["十一", "shíyī"],
  12: ["十二", "shí'èr"],
  15: ["十五", "shíwǔ"],
  20: ["二十", "èrshí"],
  21: ["二十一", "èrshíyī"],
  22: ["二十二", "èrshí'èr"],
  47: ["四十七", "sìshíqī"],
  50: ["五十", "wǔshí"],
  63: ["六十三", "liùshísān"],
  99: ["九十九", "jiǔshíjiǔ"],
};
for (const [n, [hanzi, pinyin]] of Object.entries(KNOWN)) {
  check(`${n} en hanzi`, N.numberToHanzi(+n) === hanzi, `dio ${N.numberToHanzi(+n)}`);
  check(`${n} en pinyin`, N.numberToPinyin(+n) === pinyin, `dio ${N.numberToPinyin(+n)}`);
}

const all = [...Array(100).keys()].map(N.numberToHanzi);
check("los 100 números son distintos", new Set(all).size === 100);
const allowed = new Set(N.NUMBER_CHARS);
check("solo usa los 11 caracteres de la clase", all.every((s) => [...s].every((c) => allowed.has(c))));
check("ninguno pasa de 3 caracteres", all.every((s) => s.length <= 3));
check("no escribe 一十 para el 10", !all.some((s) => s.startsWith("一十")));
check("fuera de rango tira error", (() => {
  try { N.numberToHanzi(100); return false; } catch { return true; }
})());

// ---------------------------------------------------------------- Leitner
const now = new Date("2026-01-15T18:00:00");
const day = (n) => new Date(now.getTime() + n * 86400000);
const K = "clase-04#1";

check("una pregunta nunca vista está pendiente", R.isDue(undefined, now));

let item = R.recordAnswer(K, false, now);
check("errar la manda a la caja 1", item.box === 1, `box=${item.box}`);
check("lo errado vuelve el mismo día", R.isDue(item, now));

item = R.recordAnswer(K, true, now);
check("acertar sube de caja", item.box === 2, `box=${item.box}`);
check("la caja 2 no vuelve hoy", !R.isDue(item, now));
check("la caja 2 vuelve mañana", R.isDue(item, day(1)));

R.recordAnswer(K, true, now);
item = R.recordAnswer(K, true, now);
check("tres aciertos llegan a la caja 4", item.box === 4, `box=${item.box}`);
check("la caja 4 espera 7 días", !R.isDue(item, day(6)) && R.isDue(item, day(7)));

item = R.recordAnswer(K, true, now);
check("la caja tope es la 5", item.box === 5 && R.recordAnswer(K, true, now).box === 5);
check("el historial de errores no se borra", item.wrong === 1, `wrong=${item.wrong}`);

item = R.recordAnswer(K, false, now);
check("errar desde la caja 5 cae a la 1", item.box === 1 && R.isDue(item, now));

// ---------------------------------------------------------------- rondas
const mkQuiz = (id, lesson, n) => ({
  id,
  lesson_number: lesson,
  title: `Clase ${lesson}`,
  total_questions: n,
  questions: Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    question: `p${i + 1}`,
    options: ["a", "b", "c", "d"],
    correct_answer: "a",
  })),
});
const quizzes = [mkQuiz("clase-02", 2, 10), mkQuiz("clase-03", 3, 10), mkQuiz("clase-04", 4, 10)];

const lesson = P.buildRound(quizzes, "lesson", "clase-03", now);
check("el modo clase trae la clase entera", lesson.length === 10 && lesson.every((i) => i.quizId === "clase-03"));
check("las opciones llegan completas", lesson.every((i) => new Set(i.options).size === 4));

const runs = (fn) => new Set(Array.from({ length: 12 }, fn));
check(
  "el orden de las preguntas cambia entre rondas",
  runs(() => P.buildRound(quizzes, "lesson", "clase-03", now).map((i) => i.key).join()).size > 1
);
check(
  "el orden de las opciones cambia entre rondas",
  runs(() => P.buildRound(quizzes, "lesson", "clase-03", now)[0].options.join()).size > 1
);

const mixed = P.buildRound(quizzes, "mixed", "clase-03", now);
check("el modo mixto recorta la ronda", mixed.length === P.ROUND_SIZE);
check("el modo mixto mezcla clases", new Set(mixed.map((i) => i.lessonNumber)).size > 1);
check("el modo mixto no repite preguntas", new Set(mixed.map((i) => i.key)).size === mixed.length);

for (let i = 1; i <= 10; i++) {
  for (let t = 0; t < 4; t++) R.recordAnswer(`clase-02#${i}`, true, now);
}
const review = P.buildRound(quizzes, "review", "clase-03", now);
check(
  "el repaso deja afuera lo dominado mientras haya pendientes",
  review.every((i) => i.quizId !== "clase-02"),
  review.map((i) => i.quizId).join(",")
);

const keys = quizzes.flatMap((q) => q.questions.map((x) => R.itemKey(q.id, x.id)));
const stats = R.getReviewStats(keys, now);
check("las dominadas se cuentan", stats.mastered === 10, `mastered=${stats.mastered}`);
check("las nunca vistas se cuentan", stats.fresh === 19, `fresh=${stats.fresh}`);
check("los pendientes suman lo nuevo y lo errado", stats.due === 20, `due=${stats.due}`);

const retry = P.buildRoundFromKeys(quizzes, ["clase-02#3", "clase-04#7"]);
check("el repaso de falladas trae solo esas", retry.length === 2);

// ---------------------------------------------------------------- datos: quizzes
for (const quiz of L.INITIAL_QUIZZES) {
  const ids = quiz.questions.map((q) => q.id);
  check(`${quiz.id}: el total declarado coincide`, quiz.total_questions === quiz.questions.length,
    `dice ${quiz.total_questions}, hay ${quiz.questions.length}`);
  check(`${quiz.id}: ids de preguntas únicos`, new Set(ids).size === ids.length);
  for (const q of quiz.questions) {
    check(`${quiz.id}#${q.id}: la respuesta correcta está entre las opciones`,
      q.options.includes(q.correct_answer), q.correct_answer);
    check(`${quiz.id}#${q.id}: no repite opciones`, new Set(q.options).size === q.options.length);
  }
}
const lessons = L.LESSON_MATERIALS.map((m) => m.lesson_number);
check("hay material para cada quiz", L.INITIAL_QUIZZES.every((q) => lessons.includes(q.lesson_number)));

// ---------------------------------------------------------------- datos: drill de oraciones
const DISTRACTORS = 3;
for (const set of S.SUBSTITUTION_SETS) {
  const ids = set.items.map((i) => i.id);
  check(`${set.id}: ids únicos`, new Set(ids).size === ids.length);
  for (const item of set.items) {
    check(`${item.id}: tiene fichas`, item.tokens.length > 0);
    // Cada ficha del banco se consume una sola vez: una respuesta con fichas repetidas
    // sería irresoluble.
    check(`${item.id}: no repite fichas`, new Set(item.tokens).size === item.tokens.length,
      item.tokens.join("/"));
    check(`${item.id}: todas sus fichas están en el pool del set`,
      item.tokens.every((t) => set.pool.includes(t)),
      item.tokens.filter((t) => !set.pool.includes(t)).join("/"));
  }
  const worst = Math.min(...set.items.map((i) => set.pool.filter((t) => !i.tokens.includes(t)).length));
  check(`${set.id}: el pool alcanza para los distractores`, worst >= DISTRACTORS, `mínimo ${worst}`);
}

// ---------------------------------------------------------------- tipeo de pinyin
const CONVERT = {
  "ni3": "nǐ", "ni3 hao3": "nǐ hǎo", "ni3hao3": "nǐhǎo", "xie4xie5": "xièxie", "lv4": "lǜ", "nv3": "nǚ",
  "liu4": "liù", "gui4": "guì", "shen2me": "shénme", "zhong1guo2": "zhōngguó", "NI3": "nǐ", "nǐ hǎo": "nǐ hǎo",
  "ma1ma5": "māma", "wo3men5": "wǒmen",
};
for (const [raw, want] of Object.entries(CONVERT)) {
  check(`tipeo «${raw}»`, T.convertInput(raw) === want, `dio ${T.convertInput(raw)}`);
}
check("tipeo: idempotente", T.convertInput(T.convertInput("ni3 hao3")) === "nǐ hǎo");
check("tipeo: espacios no importan", T.isCorrect("nǐhǎo", "Nǐ hǎo"));
check("tipeo: puntuación no importa", T.isCorrect("nǐ jiào shénme míngzi", "Nǐ jiào shénme míngzi?"));
check("tipeo: el tono importa", !T.isCorrect("ni hao", "nǐ hǎo"));
check("tipeo: tono equivocado no pasa", !T.isCorrect("ní hǎo", "nǐ hǎo"));
const typing = T.typingItems();
check("tipeo: hay vocabulario", typing.length >= 30, `${typing.length}`);
check("tipeo: sin hanzi repetidos", new Set(typing.map((i) => i.hanzi)).size === typing.length);
for (const it of typing) {
  check(`tipeo ${it.hanzi}: el pinyin se puede tipear`,
    /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü' ]+$/.test(it.pinyin), it.pinyin);
}
check("tipeo: cada clase con vocabulario tiene items", T.typingLessons().every((n) => T.typingItems(n).length > 0));

// ---------------------------------------------------------------- tonos hablados
// Voz sintética (fundamental + 2 armónicos + ruido) con la curva de cada tono en semitonos,
// a 120 Hz (grave) y 210 Hz (aguda), con y sin pausa entre sílabas. Es la lógica, no una voz real.
{
  const SR = 48000, WIN = 2048, HOP = Math.floor(0.016 * SR);
  const SHAPES = { 1: [3, 3], 2: [-2, 4], 3: [-1, -5, 1], 4: [5, -5], "3h": [-2, -4, -4.5] };
  const lerp = (pts, u) => {
    const x = u * (pts.length - 1), i = Math.min(Math.floor(x), pts.length - 2);
    return pts[i] + (pts[i + 1] - pts[i]) * (x - i);
  };
  const voice = (shapes, base, gap) => {
    const segs = shapes.flatMap((s) => [{ dur: 0.35, shape: SHAPES[s] }, { dur: gap, shape: null }]);
    const n = Math.floor((0.4 + segs.reduce((a, b) => a + b.dur, 0)) * SR);
    const y = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      let t = i / SR - 0.2, f = null;
      for (const s of segs) {
        if (t < s.dur) { if (s.shape) f = base * 2 ** (lerp(s.shape, t / s.dur) / 12); break; }
        t -= s.dur;
      }
      if (f) { ph += (2 * Math.PI * f) / SR; y[i] = 0.3 * Math.sin(ph) + 0.15 * Math.sin(2 * ph) + 0.08 * Math.sin(3 * ph); }
      y[i] += (Math.random() - 0.5) * 0.01;
    }
    const frames = [];
    for (let s = 0; s + WIN < n; s += HOP) frames.push({ t: s / SR, hz: PI.detectPitch(y.subarray(s, s + WIN), SR) });
    return frames;
  };
  const CASES = [["mā", [1]], ["má", [2]], ["mǎ", [3]], ["mà", [4]], ["nǐ hǎo", [2, 3]], ["zàijiàn", [4, 4]],
    ["wǒ shì", ["3h", 4]], ["lǎoshī", ["3h", 1]], ["míngzi", [2, 1]]];
  for (const base of [120, 210]) for (const gap of [0, 0.06]) for (const [py, shapes] of CASES) {
    const r = PI.analyzeSpeech(voice(shapes, base, gap), py);
    check(`voz ${py} @${base}Hz pausa ${gap}: tonos bien`, r && r.every((s) => s.ok),
      r?.map((s) => `${s.pinyin} ${s.target}→${s.heard}`).join(", ") ?? "no se oyó");
  }
  for (const [py, said] of [["mā", 4], ["mà", 1], ["má", 4], ["mǎ", 4]]) {
    const r = PI.analyzeSpeech(voice([said], 160, 0), py);
    check(`voz: ${py} dicho en ${said}to tono no pasa`, r && !r[0].ok);
  }
  check("voz: silencio no se analiza", PI.analyzeSpeech(Array.from({ length: 60 }, (_, t) => ({ t, hz: null })), "nǐ hǎo") === null);
  const tones = (py) => PI.targetSyllables(py).map((s) => s.target).join("");
  check("sandhi: 你好 se dice ní hǎo", tones("nǐ hǎo") === "23", tones("nǐ hǎo"));
  check("sandhi: 很好 se dice hén hǎo", tones("hěn hǎo") === "23");
  check("sandhi: 不是 se dice bú shì", tones("bù shì") === "24");
  check("sandhi: 你们好 no cambia (men es neutro)", tones("nǐmen hǎo") === "303");
  check("sandhi: 一个 se dice yí gè", tones("yī gè") === "24");
}

fs.rmSync(out, { recursive: true, force: true });

if (failed) {
  console.error(`\n${failed} verificaciones fallaron`);
  process.exit(1);
}
console.log(`check-logic: ${total} verificaciones OK (números, repaso espaciado, datos de clases, tipeo, tonos hablados)`);
