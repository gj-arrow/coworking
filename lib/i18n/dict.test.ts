import { describe, it, expect } from "vitest";
import { dict } from "./dict";
type Writable = Record<string, unknown>;
function keys(o: Writable, p = ""): string[] {
  return Object.entries(o).flatMap(([k, v]) => typeof v === "string" ? [p + k] : keys(v as Writable, p + k + "."));
}
// значения собираем той же структурной рекурсией, что и keys(), а не reduce по
// k.split("."): плоские ключи внутри групп содержат точки ("brand.title"), поэтому
// редьюсер из шаблона брифа падал на промежуточных сегментах пути.
function values(o: Writable): string[] {
  return Object.entries(o).flatMap(([, v]) => typeof v === "string" ? [v] : values(v as Writable));
}
const en = keys(dict.en), ru = keys(dict.ru);
describe("i18n dict", () => {
  it("same key sets", () => { expect(new Set(ru)).toEqual(new Set(en)); });
  it("no empty strings", () => {
    for (const d of [dict.en, dict.ru]) for (const v of values(d)) {
      expect(v.trim().length).toBeGreaterThan(0);
    }
  });
});
