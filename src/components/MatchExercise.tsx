"use client";

import React, { useMemo, useState } from "react";
import type { PracticeWord } from "@/lib/session";
import { speakChinese } from "@/lib/speech";

/**
 * «Uní las parejas»: tocás un hanzi y su significado. Si coinciden quedan en verde;
 * si no, parpadean en rojo y cuenta como error. Al completar todas avisa con los errores.
 */
export const MatchExercise: React.FC<{
  pairs: PracticeWord[];
  showPinyin: boolean;
  onDone: (errors: number) => void;
}> = ({ pairs, showPinyin, onDone }) => {
  // El orden de cada columna se fija al montar (el padre remonta con `key` por ejercicio).
  const left = useMemo(() => [...pairs].sort(() => Math.random() - 0.5), [pairs]);
  const right = useMemo(() => [...pairs].sort(() => Math.random() - 0.5), [pairs]);
  const [pickLeft, setPickLeft] = useState<string | null>(null);
  const [pickRight, setPickRight] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string[]>([]);
  const [errors, setErrors] = useState(0);

  const tryPair = (l: string | null, r: string | null) => {
    if (!l || !r) return;
    setPickLeft(null);
    setPickRight(null);
    if (l === r) {
      const next = new Set(matched).add(l);
      setMatched(next);
      if (next.size === pairs.length) onDone(errors);
    } else {
      setErrors((e) => e + 1);
      setWrong([l, r]);
      setTimeout(() => setWrong([]), 500);
    }
  };

  const cell = (id: string, side: "l" | "r", picked: boolean) =>
    `min-h-14 px-3 py-2 rounded-2xl border-2 border-b-4 font-bold transition-colors ${
      matched.has(id)
        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 opacity-60"
        : wrong.includes(id) && ((side === "l" && wrong[0] === id) || (side === "r" && wrong[1] === id))
          ? "border-rose-500 bg-rose-500/10 text-rose-600"
          : picked
            ? "border-foreground bg-bg-secondary text-foreground"
            : "border-border bg-bg-card text-foreground"
    }`;

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="flex flex-col gap-3">
        {left.map((w) => (
          <button
            key={w.hanzi}
            type="button"
            disabled={matched.has(w.hanzi)}
            onClick={() => {
              setPickLeft(w.hanzi);
              tryPair(w.hanzi, pickRight);
            }}
            className={cell(w.hanzi, "l", pickLeft === w.hanzi)}
          >
            <span className="block text-xl">{w.hanzi}</span>
            {showPinyin && <span className="block text-xs font-medium text-text-muted">{w.pinyin}</span>}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {right.map((w) => (
          <button
            key={w.hanzi}
            type="button"
            disabled={matched.has(w.hanzi)}
            onClick={() => {
              setPickRight(w.hanzi);
              tryPair(pickLeft, w.hanzi);
              if (pickLeft === w.hanzi) speakChinese(w.hanzi);
            }}
            className={`${cell(w.hanzi, "r", pickRight === w.hanzi)} text-sm text-left`}
          >
            {w.meaning}
          </button>
        ))}
      </div>
    </div>
  );
};
