/**
 * Tonos hablados: detectar la altura de la voz (F0) del micrófono, partir la grabación en
 * sílabas y decir qué tono sonó en cada una. Lógica pura (sin DOM) para poder verificarla.
 */

export type Tone = 0 | 1 | 2 | 3 | 4;

/** Una muestra de altura: `hz` null = silencio o sin voz. */
export interface PitchFrame {
  t: number;
  hz: number | null;
}

const MIN_HZ = 70;
const MAX_HZ = 500;

/**
 * F0 de una ventana de audio con NSDF (método McLeod): autocorrelación normalizada, primer
 * pico alto después del primer cruce por cero. null si es silencio o no hay periodicidad clara.
 */
export function detectPitch(buf: Float32Array, sampleRate: number): number | null {
  // Se toma una muestra sí y una no: la mitad de trabajo y sobra resolución para la voz.
  const n = buf.length >> 1;
  const x = new Float32Array(n);
  let rms = 0;
  for (let i = 0; i < n; i++) {
    x[i] = buf[i * 2];
    rms += x[i] * x[i];
  }
  if (Math.sqrt(rms / n) < 0.01) return null;
  const sr = sampleRate / 2;
  const minLag = Math.floor(sr / MAX_HZ);
  const maxLag = Math.min(Math.floor(sr / MIN_HZ), n >> 1);
  const nsdf = new Float32Array(maxLag + 2);
  for (let lag = 0; lag <= maxLag + 1; lag++) {
    let acf = 0;
    let m = 0;
    for (let i = 0; i < n - lag; i++) {
      acf += x[i] * x[i + lag];
      m += x[i] * x[i] + x[i + lag] * x[i + lag];
    }
    nsdf[lag] = m ? (2 * acf) / m : 0;
  }
  // Picos positivos después del primer cruce por cero.
  let lag = 1;
  while (lag <= maxLag && nsdf[lag] > 0) lag++;
  const peaks: number[] = [];
  for (; lag <= maxLag; lag++) {
    if (nsdf[lag] > 0 && nsdf[lag] > nsdf[lag - 1] && nsdf[lag] >= nsdf[lag + 1] && lag >= minLag) peaks.push(lag);
  }
  if (!peaks.length) return null;
  const best = Math.max(...peaks.map((p) => nsdf[p]));
  if (best < 0.6) return null;
  const p = peaks.find((q) => nsdf[q] >= 0.85 * best)!;
  // Interpolación parabólica para afinar entre muestras.
  const [a, b, c] = [nsdf[p - 1], nsdf[p], nsdf[p + 1]];
  const shift = a - 2 * b + c ? (a - c) / (2 * (a - 2 * b + c)) : 0;
  return sr / (p + shift);
}

// ------------------------------------------------------------------ sílabas y tonos esperados

const V = "aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ";
const SYLLABLE = new RegExp(`(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?[${V}]+(?:ng(?![${V}])|n(?![${V}])|r(?![${V}]))?`, "gi");
const MARKS: [Tone, RegExp][] = [
  [1, /[āēīōūǖ]/],
  [2, /[áéíóúǘ]/],
  [3, /[ǎěǐǒǔǚ]/],
  [4, /[àèìòùǜ]/],
];
const toneOf = (s: string): Tone => MARKS.find(([, re]) => re.test(s))?.[0] ?? 0;
const bare = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export interface TargetSyllable {
  pinyin: string;
  /** Tono escrito en el pinyin. */
  written: Tone;
  /** Tono que se dice de verdad (con los cambios de tono / sandhi). */
  target: Tone;
  final: boolean;
}

/**
 * Sílabas de un pinyin con el tono que hay que decir: 3+3 → 2+3 (你好 ní hǎo),
 * 不 antes de 4to → bú, 一 antes de 4to → yí y antes de los demás → yì.
 */
export function targetSyllables(pinyin: string): TargetSyllable[] {
  const syl = pinyin.match(SYLLABLE) ?? [];
  const written = syl.map(toneOf);
  return syl.map((s, i) => {
    const next = written[i + 1];
    let target = written[i];
    if (target === 3 && next === 3) target = 2;
    else if (bare(s) === "bu" && target === 4 && next === 4) target = 2;
    else if (bare(s) === "yi" && target === 1 && next) target = next === 4 ? 2 : 4;
    return { pinyin: s.toLowerCase(), written: written[i], target, final: i === syl.length - 1 };
  });
}

// ------------------------------------------------------------------ análisis de la grabación

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[s.length >> 1];
};

/** Semitonos de cada sílaba, relativos a la altura media de quien habla. null = no se oyó. */
export function splitSyllables(frames: PitchFrame[], count: number): number[][] | null {
  const voiced = frames.filter((f) => f.hz !== null);
  if (voiced.length < 4 * count) return null;
  const mid = median(voiced.map((f) => f.hz!));
  // Errores de octava típicos del detector: se doblan o se parten al medio.
  const fixed = frames.map((f) => {
    if (f.hz === null) return null;
    let hz = f.hz;
    if (hz > mid * 1.8) hz /= 2;
    else if (hz < mid * 0.55) hz *= 2;
    return 12 * Math.log2(hz / mid);
  });
  // Tramos con voz (huecos de hasta 3 muestras se unen; tramos de menos de 4 se descartan).
  let runs: [number, number][] = [];
  let start = -1;
  let gap = 0;
  fixed.forEach((v, i) => {
    if (v !== null) {
      if (start < 0) start = i;
      gap = 0;
    } else if (start >= 0 && ++gap > 3) {
      runs.push([start, i - gap]);
      start = -1;
    }
  });
  if (start >= 0) runs.push([start, fixed.length - 1 - gap]);
  runs = runs.filter(([a, b]) => b - a + 1 >= 4);
  if (!runs.length) return null;
  // Demasiados tramos: se unen los que tienen el hueco más chico entre sí.
  while (runs.length > count) {
    let k = 0;
    for (let i = 1; i < runs.length - 1; i++) if (runs[i + 1][0] - runs[i][1] < runs[k + 1][0] - runs[k][1]) k = i;
    runs.splice(k, 2, [runs[k][0], runs[k + 1][1]]);
  }
  // Pocos tramos (sílabas pegadas): se parte al medio el más largo.
  while (runs.length < count) {
    let k = 0;
    runs.forEach(([a, b], i) => {
      if (b - a > runs[k][1] - runs[k][0]) k = i;
    });
    const [a, b] = runs[k];
    const m = Math.floor((a + b) / 2);
    runs.splice(k, 1, [a, m], [m + 1, b]);
  }
  const out = runs.map(([a, b]) => {
    // Se recorta un 15% de cada punta: el ataque y la cola de la sílaba no son el tono.
    const trim = Math.floor((b - a + 1) * 0.15);
    return fixed.slice(a + trim, b + 1 - trim).filter((v): v is number => v !== null);
  });
  return out.every((s) => s.length >= 3) ? out : null;
}

/** La curva en 5 puntos (promedios por tramo), para comparar formas y dibujar. */
export function resample(st: number[], points = 5): number[] {
  return Array.from({ length: points }, (_, i) => {
    const a = Math.floor((i * st.length) / points);
    const b = Math.max(a + 1, Math.floor(((i + 1) * st.length) / points));
    const part = st.slice(a, b);
    return part.reduce((s, v) => s + v, 0) / part.length;
  });
}

/**
 * Qué tono sonó, por la forma de la curva (en semitonos). `level` es la altura de la sílaba
 * dentro de la palabra (0 la más grave, 1 la más aguda); con una sola sílaba no hay con qué comparar.
 */
export function classifyTone(st: number[], level?: number): Tone {
  const p = resample(st);
  const start = p[0];
  const end = p[4];
  const min = Math.min(...p);
  const max = Math.max(...p);
  const argMin = p.indexOf(min);
  const low = level !== undefined && level < 0.35;
  // Plano: arriba es 1ro; abajo es el 3ro a medias (21) que se dice antes de otra sílaba.
  if (max - min < 1.8) return low ? 3 : 1;
  // Valle adentro que remonta: 3ro (214).
  if (argMin >= 1 && argMin <= 3 && start - min >= 1 && end - min >= 1.5) return 3;
  const rise = end - start;
  if (rise >= 1.8 && argMin <= 1) return 2;
  if (-rise >= 1.8) {
    // Cae mucho: 4to. Cae poco y desde abajo: 3ro a medias.
    return -rise >= 4.5 || !low ? 4 : 3;
  }
  return rise > 0 ? 2 : 4;
}

export interface SyllableResult extends TargetSyllable {
  heard: Tone;
  ok: boolean;
  /** Curva del alumno en 5 puntos (semitonos). */
  curve: number[];
}

/** Resultado por sílaba. Las neutras (sin marca) no se juzgan. null = no se escuchó bien. */
export function analyzeSpeech(frames: PitchFrame[], pinyin: string): SyllableResult[] | null {
  const targets = targetSyllables(pinyin);
  if (!targets.length) return null;
  const parts = splitSyllables(frames, targets.length);
  if (!parts) return null;
  const means = parts.map((st) => st.reduce((s, v) => s + v, 0) / st.length);
  const lo = Math.min(...means);
  const hi = Math.max(...means);
  return targets.map((t, i) => {
    const heard = classifyTone(parts[i], parts.length > 1 && hi - lo >= 3 ? (means[i] - lo) / (hi - lo) : undefined);
    const ok = t.target === 0 || heard === t.target;
    return { ...t, heard, ok, curve: resample(parts[i]) };
  });
}

/** Contorno de referencia en la escala de Chao (1 grave – 5 agudo). */
export function chaoContour(tone: Tone, final: boolean): number[] {
  switch (tone) {
    case 1:
      return [5, 5];
    case 2:
      return [3, 5];
    case 3:
      return final ? [2, 1, 4] : [2, 1, 1];
    case 4:
      return [5, 1];
    default:
      return [3, 3];
  }
}

export const TONE_NAME: Record<Tone, string> = { 0: "neutro", 1: "1er tono", 2: "2do tono", 3: "3er tono", 4: "4to tono" };

/** Qué hacer con la voz para cada tono. */
export function toneTip(tone: Tone, final: boolean): string {
  switch (tone) {
    case 1:
      return "alto y parejo, sin subir ni bajar";
    case 2:
      return "sube, como preguntando «¿eh?»";
    case 3:
      return final ? "baja a lo más grave y remonta" : "baja a lo grave y queda ahí (no remonta antes de otra sílaba)";
    case 4:
      return "cae fuerte de arriba a abajo, como una orden";
    default:
      return "corto y suelto";
  }
}
