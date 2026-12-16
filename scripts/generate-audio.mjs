// Pregenera el audio en chino con ElevenLabs: un mp3 por cada texto en hanzi
// que aparece en los datos. Los que ya existen no se vuelven a pedir.
// Uso: node --env-file=.env.local scripts/generate-audio.mjs
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const KEY = process.env.ELEVENLABS_API_KEY;
const VOICE = process.env.ELEVENLABS_VOICE_ID || "DowyQ68vDpgFYdWVGjc3"; // Jason Chen, mandarín de Beijing
const VOICE_B = "bhJUNIXWQQ94l8eI2VUf"; // Amy, mandarín de Beijing: segunda voz de los diálogos
const MODEL = "eleven_multilingual_v2";
const SOURCES = ["src/data/lessons.ts", "src/data/sentences.ts", "src/data/strokes.ts", "src/data/dialogues.ts", "src/lib/tones.ts"];
const OUT = "public/audio";
const MANIFEST = "src/data/audio-manifest.json";

if (!KEY) throw new Error("Falta ELEVENLABS_API_KEY en .env.local");

// La clave es la que arma speakChinese: los tramos de hanzi unidos por espacio.
// A la voz se le manda con comas, para que la entonación sea de oración.
const HAN = /[\u4e00-\u9fa5]+/g;
const runs = (s) => s.match(HAN) || [];
const jobs = new Map(); // clave del manifiesto → { text, voice }
const add = (key, text, voice) => key.trim() && !jobs.has(key) && jobs.set(key, { text, voice });
for (const f of SOURCES) {
  // De los diálogos solo se leen las líneas: las trampas (`wrong`) no se pronuncian.
  const src = f.endsWith("dialogues.ts")
    ? [...readFileSync(f, "utf8").matchAll(/hanzi: "[^"]+"/g)].map((m) => m[0]).join("\n")
    : readFileSync(f, "utf8");
  for (const m of src.matchAll(HAN)) add(m[0], m[0], VOICE);
  for (const m of src.matchAll(/"([^"\n]*[\u4e00-\u9fa5][^"\n]*)"/g)) add(runs(m[1]).join(" "), runs(m[1]).join("，"), VOICE);
}
// Diálogos: las líneas impares las dice el personaje B, con la otra voz.
for (const block of readFileSync("src/data/dialogues.ts", "utf8").matchAll(/lines: \[([\s\S]*?)\n    \]/g)) {
  [...block[1].matchAll(/hanzi: "([^"]+)"/g)].forEach((m, i) => {
    if (i % 2 === 1) add(`b|${runs(m[1]).join(" ")}`, runs(m[1]).join("，"), VOICE_B);
  });
}

mkdirSync(OUT, { recursive: true });
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
const pending = [...jobs.keys()].filter((k) => !manifest[k] || !existsSync(`${OUT}/${manifest[k]}`));
console.log(`${jobs.size} textos, ${pending.length} por generar`);

async function generate(key) {
  const { text, voice } = jobs.get(key);
  const file = createHash("sha1").update(key).digest("hex").slice(0, 12) + ".mp3";
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: MODEL, language_code: "zh" }),
  });
  if (!res.ok) throw new Error(`${text}: ${res.status} ${await res.text()}`);
  writeFileSync(`${OUT}/${file}`, Buffer.from(await res.arrayBuffer()));
  manifest[key] = file;
}

let failed = 0;
for (let i = 0; i < pending.length; i += 4) {
  const results = await Promise.allSettled(pending.slice(i, i + 4).map(generate));
  for (const r of results) if (r.status === "rejected") (failed++, console.error(r.reason.message));
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 0) + "\n");
  process.stdout.write(`\r${Math.min(i + 4, pending.length)}/${pending.length}`);
}
console.log(`\nListo. ${Object.keys(manifest).length} en el manifiesto, ${failed} fallidos.`);
