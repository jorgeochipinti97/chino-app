"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2 } from "lucide-react";
import { speakChinese } from "@/lib/speech";
import type { PracticeWord } from "@/lib/session";
import {
  analyzeSpeech,
  chaoContour,
  detectPitch,
  targetSyllables,
  toneTip,
  TONE_NAME,
  type PitchFrame,
  type SyllableResult,
} from "@/lib/pitch";

type State = "idle" | "recording" | "done" | "error";

/** Silencio después de hablar que corta la grabación sola. */
const SILENCE_MS = 700;

/** Graba con el micrófono y analiza los tonos de `pinyin`. Tocar `record` grabando, corta. */
function useToneRecorder(pinyin: string) {
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");
  const [results, setResults] = useState<SyllableResult[] | null>(null);
  const [level, setLevel] = useState(0);
  const stopRef = useRef<(() => void) | null>(null);

  // Si se sale de la pantalla grabando, se suelta el micrófono.
  useEffect(() => () => stopRef.current?.(), []);

  const record = async () => {
    if (state === "recording") {
      stopRef.current?.();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      setState("error");
      setMessage("El micrófono necesita la app por https (o en localhost en la compu).");
      return;
    }
    let stream: MediaStream;
    try {
      // Sin cancelación de eco ni control de volumen: deforman la altura de la voz.
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch {
      setState("error");
      setMessage("No hay permiso para el micrófono. Habilitalo en el navegador y probá de nuevo.");
      return;
    }
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const frames: PitchFrame[] = [];
    const t0 = performance.now();
    const maxMs = 2000 + 600 * targetSyllables(pinyin).length;
    let lastVoice = 0;
    let raf = 0;

    const stop = () => {
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      stopRef.current = null;
      setLevel(0);
      const r = analyzeSpeech(frames, pinyin);
      if (!r) {
        setState("error");
        setMessage("No te escuché bien. Acercate al micrófono y decilo de nuevo.");
        return;
      }
      setResults(r);
      setState("done");
    };
    stopRef.current = stop;

    const tick = () => {
      const now = performance.now() - t0;
      analyser.getFloatTimeDomainData(buf);
      const hz = detectPitch(buf, ctx.sampleRate);
      frames.push({ t: now, hz });
      let rms = 0;
      for (const v of buf) rms += v * v;
      setLevel(Math.min(1, Math.sqrt(rms / buf.length) * 8));
      if (hz) lastVoice = now;
      if (now > maxMs || (lastVoice && now - lastVoice > SILENCE_MS)) return stop();
      raf = requestAnimationFrame(tick);
    };
    setResults(null);
    setState("recording");
    raf = requestAnimationFrame(tick);
  };

  return { state, message, results, level, record };
}

/** Botón de micrófono con el pulso del volumen mientras graba. */
const MicButton: React.FC<{ rec: ReturnType<typeof useToneRecorder>; small?: boolean }> = ({ rec, small }) => (
  <button
    type="button"
    onClick={rec.record}
    aria-label={rec.state === "recording" ? "Terminar de grabar" : "Grabar"}
    className={`relative shrink-0 rounded-full flex items-center justify-center transition-transform active:scale-95 ${
      small ? "w-12 h-12" : "w-20 h-20"
    } ${rec.state === "recording" ? "bg-rose-500 text-white" : "bg-foreground text-background"}`}
  >
    {rec.state === "recording" && (
      <span
        className="absolute inset-0 rounded-full bg-rose-500/30 transition-transform duration-75"
        style={{ transform: `scale(${1 + rec.level * 0.6})` }}
      />
    )}
    {rec.state === "recording" ? (
      <Square className={`relative ${small ? "w-5 h-5" : "w-7 h-7"}`} />
    ) : (
      <Mic className={`relative ${small ? "w-6 h-6" : "w-8 h-8"}`} />
    )}
  </button>
);

/** Qué salió bien o mal y qué hacer con la voz. */
const Verdict: React.FC<{ results: SyllableResult[] }> = ({ results }) => {
  const wrong = results.filter((r) => !r.ok);
  return (
    <div className={`rounded-2xl px-4 py-3 ${wrong.length ? "bg-rose-500/10" : "bg-emerald-500/10"}`}>
      <p className={`font-extrabold ${wrong.length ? "text-rose-700 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`}>
        {wrong.length ? `Revisá ${wrong.map((r) => r.pinyin).join(", ")}` : "¡Pronunciación bien! Los tonos suenan correctos"}
      </p>
      {wrong.map((r, i) => (
        <p key={i} className="text-sm text-foreground mt-1">
          <span className="font-pinyin font-bold">{r.pinyin}</span>: sonó a {TONE_NAME[r.heard]}. El {TONE_NAME[r.target]}{" "}
          {toneTip(r.target, r.final)}.
          {r.target !== r.written && (
            <span className="text-text-muted"> (Se escribe {TONE_NAME[r.written]} pero acá se dice {TONE_NAME[r.target]}.)</span>
          )}
        </p>
      ))}
    </div>
  );
};

/** «Decilo en voz alta»: se graba, se mide la altura de la voz y se compara la curva de cada sílaba. */
export const SpeakExercise: React.FC<{ word: PracticeWord; onContinue: () => void }> = ({ word, onContinue }) => {
  const rec = useToneRecorder(word.pinyin);
  const { state, results } = rec;

  return (
    <div className="space-y-5">
      {/* La palabra con sus tonos, para leer y escuchar antes de hablar */}
      <button
        type="button"
        onClick={() => speakChinese(word.hanzi)}
        className="w-full flex flex-col items-center gap-1"
      >
        <span className="font-chinese text-6xl font-bold text-foreground">{word.hanzi}</span>
        <span className="font-pinyin text-xl font-semibold text-text-muted">{word.pinyin}</span>
        <span className="text-sm text-text-muted">{word.meaning}</span>
        <span className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-foreground">
          <Volume2 className="w-4 h-4" /> Escuchar cómo suena
        </span>
      </button>

      {results && <ToneChart results={results} />}
      {state === "done" && results && <Verdict results={results} />}
      {state === "error" && <p className="text-sm text-rose-600 dark:text-rose-400 text-center">{rec.message}</p>}

      {/* Micrófono: tocar para hablar; corta solo al quedarse callado */}
      <div className="flex flex-col items-center gap-2">
        <MicButton rec={rec} />
        <p className="text-sm text-text-muted">
          {state === "recording" ? "Te escucho…" : results ? "Tocá para probar de nuevo" : "Tocá y decilo en voz alta"}
        </p>
      </div>

      {/* Pegado abajo: con el gráfico y la corrección, el botón quedaba fuera de la pantalla */}
      <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] bg-background">
      <button
        type="button"
        onClick={onContinue}
        disabled={state === "recording"}
        className={`w-full min-h-12 rounded-2xl font-extrabold uppercase tracking-wide transition-transform active:scale-[0.98] disabled:opacity-40 ${
          results ? "bg-emerald-500 text-white" : "border-2 border-border text-text-muted"
        }`}
      >
        {results ? "Continuar" : "Ahora no puedo hablar"}
      </button>
      </div>
    </div>
  );
};

/** Después de acertar: decir la respuesta en voz alta y ver si los tonos están bien. Opcional. */
export const SpeakCheck: React.FC<{ word: PracticeWord }> = ({ word }) => {
  const rec = useToneRecorder(word.pinyin);
  const { state, results } = rec;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <MicButton rec={rec} small />
        <p className="text-sm text-foreground">
          {state === "recording"
            ? "Te escucho…"
            : state === "error"
              ? rec.message
              : results
                ? "Tocá para probar de nuevo"
                : "Decilo en voz alta y te digo si los tonos están bien"}
        </p>
      </div>
      {results && (
        <>
          <ToneChart results={results} compact />
          <Verdict results={results} />
        </>
      )}
    </div>
  );
};

/** Curva de referencia (punteada) y la del alumno, una columna por sílaba, en la escala 1–5 de Chao. */
const ToneChart: React.FC<{ results: SyllableResult[]; compact?: boolean }> = ({ results, compact }) => {
  const W = 100;
  const y = (chao: number) => 95 - ((chao - 1) / 4) * 80;
  const path = (pts: number[], x0: number) =>
    pts.map((v, i) => `${i ? "L" : "M"}${x0 + 15 + (i / (pts.length - 1)) * (W - 30)},${y(v)}`).join(" ");
  return (
    <div className={`rounded-2xl border border-border bg-bg-card ${compact ? "p-2" : "p-3"}`}>
      <svg viewBox={`0 0 ${W * results.length} 110`} className={`w-full ${compact ? "h-20" : "h-36"}`} role="img" aria-label="Tu curva de tono contra la correcta">
        {[1, 2, 3, 4, 5].map((l) => (
          <line key={l} x1="0" x2={W * results.length} y1={y(l)} y2={y(l)} className="stroke-border" strokeWidth="0.5" />
        ))}
        {results.map((r, i) => {
          const target = chaoContour(r.target, r.final);
          // Tu curva se centra en la altura de la referencia: lo que se juzga es la forma.
          // 1 nivel de Chao ≈ 3 semitonos.
          const tMean = target.reduce((s, v) => s + v, 0) / target.length;
          const uMean = r.curve.reduce((s, v) => s + v, 0) / r.curve.length;
          const user = r.curve.map((v) => Math.max(0.6, Math.min(5.4, tMean + (v - uMean) / 3)));
          return (
            <g key={i}>
              {i > 0 && <line x1={W * i} x2={W * i} y1="10" y2="100" className="stroke-border" strokeWidth="0.5" />}
              <path d={path(target, W * i)} fill="none" strokeWidth="5" strokeDasharray="2 6" strokeLinecap="round" className="stroke-amber-400" />
              {r.target !== 0 && (
                <path
                  d={path(user, W * i)}
                  fill="none"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={r.ok ? "stroke-emerald-500" : "stroke-rose-500"}
                />
              )}
            </g>
          );
        })}
      </svg>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${results.length}, 1fr)` }}>
        {results.map((r, i) => (
          <span
            key={i}
            className={`font-pinyin text-center font-bold ${r.target === 0 ? "text-text-muted" : r.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}
          >
            {r.pinyin}
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-text-muted text-center">
        <span className="text-amber-500 font-bold">┄</span> cómo va · <span className="font-bold">—</span> cómo lo dijiste
      </p>
    </div>
  );
};
