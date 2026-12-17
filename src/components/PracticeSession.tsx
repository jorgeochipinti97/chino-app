"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { X, Volume2, Check, RotateCcw } from "lucide-react";
import { buildSession, type Exercise } from "@/lib/session";
import { speakChinese } from "@/lib/speech";
import { MatchExercise } from "@/components/MatchExercise";
import { BuildExercise } from "@/components/BuildExercise";
import { getReviewMap, isDue, recordAnswer } from "@/lib/review";

/** Las palabras van al mismo repaso espaciado que el quiz, con su propio prefijo. */
const reviewKey = (hanzi: string) => `word#${hanzi}`;
/** Tipos que preguntan UNA palabra o una oración: esos se registran en el repaso. */
const REVIEWED: Exercise["kind"][] = ["listen", "meaning", "hanzi", "build"];
const dueWords = () => {
  const map = getReviewMap();
  return new Set(
    Object.keys(map)
      .filter((k) => k.startsWith("word#") && isDue(map[k]))
      .map((k) => k.slice("word#".length))
  );
};
import { lessonHref } from "@/lib/routes";

const PROMPT: Record<Exercise["kind"], string> = {
  intro: "Palabra nueva",
  listen: "Escuchá y elegí el caracter",
  meaning: "¿Qué significa?",
  hanzi: "Elegí el caracter correcto",
  reply: "Elegí la respuesta",
  complete: "Completá la oración",
  match: "Uní las parejas",
  build: "Armá la oración",
};

const PINYIN_KEY = "practice-show-pinyin";
const MEANING_KEY = "practice-show-meaning";
/** Palabras que ya se enseñaron en una tarjeta. */
const SEEN_KEY = "practice-seen-words";
const readSeen = () => new Set<string>(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"));
const markSeen = (hanzi: string) => {
  const seen = readSeen();
  seen.add(hanzi);
  localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
};

/** Sesión tipo Duolingo: una consigna por pantalla, comprobar, y lo que fallás vuelve al final. */
/** Sin `lessonNumber` practica todo el curso mezclado y sale a la home. */
export const PracticeSession: React.FC<{ lessonNumber?: number }> = ({ lessonNumber }) => {
  const exitHref = lessonNumber ? lessonHref(lessonNumber) : "/";
  // Se arma en el cliente: el azar en el render del servidor rompería la hidratación.
  const [queue, setQueue] = useState<Exercise[] | null>(null);
  const [total, setTotal] = useState(0);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [firstTryWrong, setFirstTryWrong] = useState<Set<string>>(new Set());
  // Errores del ejercicio de unir (se conoce recién al terminar de unir todo).
  const [matchErrors, setMatchErrors] = useState(0);
  // Pinyin opcional, recordado entre sesiones. Se lee en el cliente para no romper la hidratación.
  const [showPinyin, setShowPinyin] = useState(false);
  const [showMeaning, setShowMeaning] = useState(false);
  useEffect(() => {
    setShowPinyin(localStorage.getItem(PINYIN_KEY) === "1");
    setShowMeaning(localStorage.getItem(MEANING_KEY) === "1");
  }, []);
  const toggle = (key: string, set: React.Dispatch<React.SetStateAction<boolean>>) =>
    set((on) => {
      localStorage.setItem(key, on ? "0" : "1");
      return !on;
    });

  const start = useCallback(() => {
    const session = buildSession(lessonNumber, undefined, readSeen(), dueWords());
    setQueue(session);
    setTotal(session.length);
    setIndex(0);
    setSelected(null);
    setChecked(false);
    setFirstTryWrong(new Set());
  }, [lessonNumber]);

  useEffect(start, [start]);

  const current = queue?.[index];

  // Los ejercicios de escuchar suenan solos al aparecer. En iPhone el audio solo arranca si
  // se pide DENTRO de un toque, así que se dispara desde «Continuar» y no desde un efecto.
  // El efecto queda solo para el primero (en compu suena; en iPhone hay que tocar el parlante).
  const playPrompt = (ex?: Exercise) => {
    if (ex?.kind === "listen" || ex?.kind === "intro") speakChinese(ex.word.hanzi);
    if (ex?.kind === "reply" && ex.prompt) speakChinese(ex.prompt.hanzi, 0.85, ex.prompt.speaker);
  };
  const first = queue?.[0];
  useEffect(() => {
    if (first) playPrompt(first);
  }, [first]);

  if (!queue) return null;

  if (queue.length === 0) {
    return <p className="text-sm text-text-muted">Esta clase todavía no tiene palabras para practicar.</p>;
  }

  const finished = index >= queue.length;
  // Como en Duolingo, la barra avanza solo con aciertos: lo que se falla vuelve y hay que sacarlo.
  const progress = finished ? 1 : (index + (checked ? 1 : 0) - (queue.length - total)) / total;

  if (finished) {
    // Las tarjetas no se responden: no cuentan para el porcentaje.
    const graded = total - queue.filter((e) => e.kind === "intro").length;
    const accuracy = graded ? Math.round(((graded - firstTryWrong.size) / graded) * 100) : 100;
    return (
      <div className="max-w-md mx-auto text-center space-y-6 py-10">
        <p className="text-5xl">🎉</p>
        <h1 className="text-2xl font-extrabold text-foreground">¡Sesión terminada!</h1>
        <p className="text-text-muted">
          <span className="text-3xl font-extrabold text-foreground">{accuracy}%</span>
          <br />
          bien a la primera ({total - firstTryWrong.size} de {total})
        </p>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={start}
            className="min-h-12 rounded-2xl bg-teal-500 text-white font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            <RotateCcw className="w-4 h-4" /> Otra sesión
          </button>
          <Link
            href={exitHref}
            className="min-h-12 rounded-2xl border border-border bg-bg-card text-foreground font-bold flex items-center justify-center"
          >
            {lessonNumber ? "Volver a la clase" : "Volver al inicio"}
          </Link>
        </div>
      </div>
    );
  }

  const ex = current!;
  const isIntro = ex.kind === "intro";
  const isMatch = ex.kind === "match";
  const isCorrect = isIntro || (isMatch ? checked && matchErrors === 0 : selected === ex.answer);
  const optionsAreHanzi = ex.kind !== "meaning";
  // Las respuestas de diálogo son oraciones: una por fila y más chicas.
  const isReply = ex.kind === "reply";

  const check = () => {
    if (!selected) return;
    setChecked(true);
    // Solo el primer intento cuenta para el repaso: lo fallado vuelve antes en próximas sesiones.
    if (REVIEWED.includes(ex.kind) && !firstTryWrong.has(ex.id)) recordAnswer(reviewKey(ex.word.hanzi), isCorrect);
    if (!isCorrect) {
      setFirstTryWrong((prev) => new Set(prev).add(ex.id));
      // Lo que se falla vuelve al final, con las opciones en otro orden.
      setQueue((q) => [...q!, { ...ex, options: [...ex.options].reverse() }]);
    }
    if (ex.kind !== "listen") speakChinese(ex.word.hanzi, 0.85, ex.answerSpeaker);
  };

  const finishMatch = (errors: number) => {
    setMatchErrors(errors);
    setChecked(true);
    if (errors > 0) setFirstTryWrong((prev) => new Set(prev).add(ex.id));
  };

  // Saltar: muestra la respuesta (para aprenderla) y cuenta como error, sin volver a preguntarla.
  const skip = () => {
    if (REVIEWED.includes(ex.kind) && !firstTryWrong.has(ex.id)) recordAnswer(reviewKey(ex.word.hanzi), false);
    setSelected(null);
    setMatchErrors(1);
    setChecked(true);
    setFirstTryWrong((prev) => new Set(prev).add(ex.id));
  };

  const next = () => {
    setMatchErrors(0);
    if (isIntro) markSeen(ex.word.hanzi);
    playPrompt(queue![index + 1]);
    setIndex((i) => i + 1);
    setSelected(null);
    setChecked(false);
  };

  return (
    <div className="max-w-xl mx-auto flex flex-col min-h-[calc(100dvh-8rem)]">
      {/* Progreso */}
      <div className="flex items-center gap-3 py-2">
        <Link
          href={exitHref}
          aria-label="Salir de la práctica"
          className="w-11 h-11 -ml-2 flex items-center justify-center text-text-muted hover:text-foreground"
        >
          <X className="w-6 h-6" />
        </Link>
        <div className="flex-1 h-3 rounded-full bg-bg-secondary overflow-hidden">
          <div
            className="h-full bg-teal-500 rounded-full transition-[width] duration-300"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        {/* Ayudas configurables, se recuerdan entre sesiones */}
        {[
          { on: showPinyin, label: "pīn", title: "pinyin", act: () => toggle(PINYIN_KEY, setShowPinyin) },
          { on: showMeaning, label: "ES", title: "traducción", act: () => toggle(MEANING_KEY, setShowMeaning) },
        ].map(({ on, label, title, act }) => (
          <button
            key={label}
            type="button"
            onClick={act}
            aria-pressed={on}
            aria-label={`${on ? "Ocultar" : "Mostrar"} ${title}`}
            className={`min-w-11 h-11 px-2 rounded-xl text-xs font-extrabold transition-colors ${
              on ? "bg-teal-500 text-white" : "text-text-muted border border-border"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Consigna */}
      <div className="flex-1 space-y-6 pt-4">
        <h1 className="text-xl font-extrabold text-foreground">{PROMPT[ex.kind]}</h1>

        {isIntro && (
          <button
            type="button"
            onClick={() => speakChinese(ex.word.hanzi)}
            className="w-full rounded-3xl border-2 border-b-4 border-teal-500/40 bg-bg-card px-6 py-8 flex flex-col items-center gap-2 active:translate-y-0.5"
          >
            <span className="text-6xl font-bold text-foreground">{ex.word.hanzi}</span>
            <span className="text-xl text-teal-600 dark:text-teal-400 font-semibold">{ex.word.pinyin}</span>
            <span className="text-lg text-text-secondary">{ex.word.meaning}</span>
            <span className="mt-2 inline-flex items-center gap-2 text-sm text-text-muted">
              <Volume2 className="w-4 h-4" /> Tocá para escucharla de nuevo
            </span>
          </button>
        )}

        {ex.kind === "listen" && (
          <button
            type="button"
            onClick={() => speakChinese(ex.word.hanzi)}
            aria-label="Escuchar de nuevo"
            className="w-24 h-24 mx-auto rounded-3xl bg-teal-500 text-white flex items-center justify-center active:scale-95 transition-transform"
          >
            <Volume2 className="w-10 h-10" />
          </button>
        )}

        {ex.kind === "meaning" && (
          <button
            type="button"
            onClick={() => speakChinese(ex.word.hanzi)}
            className="flex items-center gap-3 mx-auto"
          >
            <span className="flex flex-col items-center">
              <span className="text-5xl font-bold text-foreground">{ex.word.hanzi}</span>
              {showPinyin && <span className="mt-1 text-base text-text-muted">{ex.word.pinyin}</span>}
            </span>
            <Volume2 className="w-6 h-6 text-teal-500 shrink-0" />
          </button>
        )}

        {ex.kind === "reply" && ex.prompt && (
          <button
            type="button"
            onClick={() => speakChinese(ex.prompt!.hanzi, 0.85, ex.prompt!.speaker)}
            className="w-full flex items-start gap-3 text-left"
          >
            <span className="w-11 h-11 shrink-0 rounded-full bg-teal-500 text-white flex items-center justify-center">
              <Volume2 className="w-5 h-5" />
            </span>
            <span className="rounded-2xl rounded-tl-sm border-2 border-border bg-bg-card px-4 py-3">
              <span className="block text-2xl font-bold text-foreground">{ex.prompt.hanzi}</span>
              {showPinyin && <span className="block text-sm text-text-muted">{ex.prompt.pinyin}</span>}
              {showMeaning && <span className="block text-sm text-text-muted italic">{ex.prompt.meaning}</span>}
            </span>
          </button>
        )}

        {ex.kind === "complete" && ex.blank && (
          <div className="space-y-2">
            <p className="text-3xl font-bold text-foreground leading-relaxed">
              {ex.blank.before}
              <span
                className={`inline-block min-w-16 mx-1 px-2 border-b-4 text-center ${
                  checked ? (isCorrect ? "border-emerald-500" : "border-rose-500") : "border-teal-500"
                }`}
              >
                {checked ? ex.answer : selected ?? "\u00a0"}
              </span>
              {ex.blank.after}
            </p>
            {/* La traducción es la pista: sin ella, 我__咖啡 admite 要 / 买 / 有 */}
            <p className="text-base text-text-secondary italic">«{ex.word.meaning}»</p>
          </div>
        )}

        {ex.kind === "build" && (
          <div className="space-y-6">
            <p className="text-xl font-bold text-foreground">«{ex.word.meaning}»</p>
            <BuildExercise
              key={`${index}-${ex.id}`}
              tiles={ex.options}
              tilePinyin={ex.optionPinyin}
              showPinyin={showPinyin}
              locked={checked}
              onChange={setSelected}
            />
          </div>
        )}

        {isMatch && ex.pairs && (
          <MatchExercise key={`${index}-${ex.id}`} pairs={ex.pairs} showPinyin={showPinyin} onDone={finishMatch} />
        )}

        {ex.kind === "hanzi" && (
          <p className="text-center text-2xl font-bold text-foreground">«{ex.word.meaning}»</p>
        )}

        {/* Opciones */}
        <div className={isMatch || ex.kind === "build" ? "hidden" : optionsAreHanzi && !isReply ? "grid grid-cols-2 gap-3" : "flex flex-col gap-3"}>
          {ex.options.map((option) => {
            const isSelected = selected === option;
            const showRight = checked && option === ex.answer;
            const showWrong = checked && isSelected && !isCorrect;
            return (
              <button
                key={option}
                type="button"
                onClick={() => {
                  // Antes de comprobar las opciones NO suenan: si no, se responde comparando
                  // sonidos sin leer. Después, tocarlas sirve para escucharlas y aprender.
                  // Las trampas de diálogo nunca se leen: no hay que escuchar chino mal armado.
                  if (!checked) setSelected(option);
                  else if (optionsAreHanzi && !(isReply && option !== ex.answer)) speakChinese(option);
                }}
                className={`min-h-14 px-4 py-3 rounded-2xl border-2 border-b-4 font-bold transition-colors active:translate-y-0.5 ${
                  isReply ? "text-xl text-left" : optionsAreHanzi ? "text-2xl" : "text-base text-left"
                } ${
                  showRight
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : showWrong
                      ? "border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      : isSelected
                        ? "border-teal-500 bg-teal-500/10 text-foreground"
                        : "border-border bg-bg-card text-foreground"
                }`}
              >
                <span className="block">{option}</span>
                {/* Pinyin antes de responder si está activado; al comprobar, pinyin + traducción de todas */}
                {(showPinyin || checked) && ex.optionPinyin?.[option] && (
                  <span className="block text-sm font-medium text-text-muted">{ex.optionPinyin[option]}</span>
                )}
                {checked && ex.optionMeaning && (
                  <span className="block text-sm font-normal text-text-muted italic">
                    {ex.optionMeaning[option] || "Mal armada"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Barra de abajo: comprobar / corrección */}
      <div
        className={`sticky bottom-0 -mx-4 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] mt-6 border-t ${
          !checked
            ? "border-border bg-background"
            : isCorrect
              ? "border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950"
              : "border-rose-500/30 bg-rose-50 dark:bg-rose-950"
        }`}
      >
        {checked && (
          <div className="mb-3 space-y-1">
            <p
              className={`font-extrabold flex items-center gap-2 ${
                isCorrect ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"
              }`}
            >
              {isCorrect ? <Check className="w-5 h-5" /> : <X className="w-5 h-5" />}
              {isCorrect ? "¡Bien!" : isMatch ? "Con errores — volvé a mirar las parejas" : "Respuesta correcta:"}
            </p>
            {isMatch ? (
              <ul className="text-sm text-foreground space-y-0.5">
                {ex.pairs!.map((p) => (
                  <li key={p.hanzi}>
                    <span className="font-bold">{p.hanzi}</span>{" "}
                    <span className="text-text-muted">
                      {p.pinyin} — {p.meaning}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-foreground">
                <span className="text-xl font-bold">{ex.word.hanzi}</span>{" "}
                <span className="text-text-muted">
                  {ex.word.pinyin} — {ex.word.meaning}
                </span>
              </p>
            )}
          </div>
        )}
        <div className="flex gap-3">
          {!checked && !isIntro && (
            <button
              type="button"
              onClick={skip}
              className={`${isMatch ? "flex-1" : ""} min-h-12 px-5 rounded-2xl border-2 border-border font-extrabold uppercase tracking-wide text-text-muted active:scale-[0.98] transition-transform`}
            >
              Saltar
            </button>
          )}
          {!(isMatch && !checked) && (
            <button
              type="button"
              disabled={!selected && !isIntro && !checked}
              onClick={checked || isIntro ? next : check}
              className={`flex-1 min-h-12 rounded-2xl font-extrabold uppercase tracking-wide text-white transition-transform active:scale-[0.98] disabled:bg-bg-tertiary disabled:text-text-muted ${
                !checked ? "bg-teal-500" : isCorrect ? "bg-emerald-500" : "bg-rose-500"
              }`}
            >
              {checked || isIntro ? "Continuar" : "Comprobar"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
