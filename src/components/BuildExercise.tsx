"use client";

import React, { useState } from "react";

/**
 * «Armá la oración»: tocás fichas del banco para sumarlas a la línea y tocás una de la línea
 * para devolverla. Las fichas se identifican por posición (puede haber dos 我).
 */
export const BuildExercise: React.FC<{
  tiles: string[];
  tilePinyin?: Record<string, string>;
  showPinyin: boolean;
  locked: boolean;
  onChange: (value: string | null) => void;
}> = ({ tiles, tilePinyin, showPinyin, locked, onChange }) => {
  const [line, setLine] = useState<number[]>([]);

  const update = (next: number[]) => {
    setLine(next);
    onChange(next.length ? next.map((i) => tiles[i]).join("") : null);
  };

  const tile = (i: number, onClick: () => void) => (
    <button
      key={i}
      type="button"
      disabled={locked}
      onClick={onClick}
      className="min-h-12 min-w-12 px-3 py-1.5 rounded-xl border-2 border-b-4 border-border bg-bg-card text-foreground font-bold active:translate-y-0.5"
    >
      <span className="block text-2xl">{tiles[i]}</span>
      {showPinyin && tilePinyin?.[tiles[i]] && (
        <span className="block text-xs font-medium text-text-muted">{tilePinyin[tiles[i]]}</span>
      )}
    </button>
  );

  return (
    <div className="space-y-6">
      {/* La línea donde se arma */}
      <div className="min-h-16 border-b-2 border-border pb-2 flex flex-wrap gap-2">
        {line.map((i) => tile(i, () => update(line.filter((j) => j !== i))))}
      </div>
      {/* El banco: las usadas dejan su hueco para que no salte el layout */}
      <div className="flex flex-wrap gap-2 justify-center">
        {tiles.map((_, i) =>
          line.includes(i) ? (
            <span key={i} className="min-h-12 min-w-12 rounded-xl bg-bg-secondary" style={{ width: `${tiles[i].length * 1.75 + 1.5}rem` }} />
          ) : (
            tile(i, () => update([...line, i]))
          )
        )}
      </div>
    </div>
  );
};
