import assert from "node:assert/strict";
import test from "node:test";
import { buildBrandOptions, DEFAULT_BRANDS } from "./brand-catalog";

test("starter catalog covers common product categories", () => {
  const names = new Set(DEFAULT_BRANDS.map((name) => name.toLocaleLowerCase()));
  assert.ok(DEFAULT_BRANDS.length >= 200);
  for (const name of [
    "Adidas",
    "Bata",
    "Toyota",
    "Yamaha",
    "Samsung",
    "Bosch",
    "Nivea",
    "Pampers",
    "Chiquita",
    "Porsche",
    "Nvidia",
    "Cartier",
    "Gatorade",
    "Purina",
  ]) {
    assert.ok(names.has(name.toLocaleLowerCase()), `${name} should be suggested`);
  }
});

test("brand options merge suggestions, registered brands, and legacy values", () => {
  const options = buildBrandOptions(
    ["Atelier Denim", "New Local Brand"],
    [" ADIDAS ", "Legacy Label"],
  );
  const names = options.map((option) => option.name);
  assert.equal(names.filter((name) => name.toLowerCase() === "adidas").length, 1);
  assert.ok(names.includes("New Local Brand"));
  assert.ok(names.includes("Legacy Label"));
});

test("brand search ignores case and accents", () => {
  assert.deepEqual(buildBrandOptions([], [], "l'oreal"), [{ name: "L'Oréal Paris" }]);
});
