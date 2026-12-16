import { LESSON_MATERIALS } from "@/data/lessons";
import { DIALOGUES } from "@/data/dialogues";

/**
 * Pinyin caracter por caracter, sacado de los propios datos: cada ítem trae hanzi + pinyin,
 * se parte el pinyin en sílabas y se alinea 1 a 1. Sirve para las trampas de los diálogos,
 * que no tienen pinyin escrito: así todas las opciones se ven igual y ninguna se delata.
 */
const V = "aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ";
const SYLLABLE = new RegExp(`(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?[${V}]+(?:ng(?![${V}])|n(?![${V}])|r(?![${V}]))?`, "gi");
const HAN = /[\u4e00-\u9fa5]/;
const PUNCT: Record<string, string> = { "，": ",", "。": ".", "？": "?", "！": "!", "、": "," };

function alignChars(hanzi: string, pinyin: string): Map<string, string> | null {
  const chars = [...hanzi].filter((c) => HAN.test(c));
  const syllables = pinyin.match(SYLLABLE) ?? [];
  if (chars.length === 0 || chars.length !== syllables.length) return null;
  return new Map(chars.map((c, i) => [c, syllables[i].toLowerCase()]));
}

const GLOBAL = new Map<string, string>();
for (const { hanzi, pinyin } of [
  ...LESSON_MATERIALS.flatMap((m) => m.sections.flatMap((s) => s.items)),
  ...DIALOGUES.flatMap((d) => d.lines),
]) {
  for (const [c, s] of alignChars(hanzi, pinyin) ?? []) if (!GLOBAL.has(c)) GLOBAL.set(c, s);
}

/**
 * Pinyin de un texto en hanzi. `context` es una oración parecida con su pinyin real
 * (para que 不 / 一 / 个 tomen la lectura de esa oración). Sin lectura para algún caracter → undefined.
 */
export function pinyinFor(hanzi: string, context?: { hanzi: string; pinyin: string }): string | undefined {
  const local = context ? alignChars(context.hanzi, context.pinyin) : null;
  const words: string[] = [];
  for (const c of hanzi) {
    if (HAN.test(c)) {
      const s = local?.get(c) ?? GLOBAL.get(c);
      if (!s) return undefined;
      words.push(s);
    } else if (PUNCT[c] && words.length) {
      words[words.length - 1] += PUNCT[c];
    }
  }
  return words.join(" ");
}
