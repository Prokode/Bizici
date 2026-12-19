import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import client from "../../artifacts/nearbuy/constants/colors";
import seller from "../../artifacts/nearbuy-business/constants/colors";

const source = (app: string, path: string) =>
  readFileSync(new URL(`../../artifacts/${app}/${path}`, import.meta.url), "utf8");

function luminance(hex: string) {
  const rgb = hex.replace("#", "").match(/.{2}/g)!.map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

function contrast(a: string, b: string) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test("client and seller share the approved white/solar identity", () => {
  assert.deepEqual(client, seller);
  assert.equal(client.light.background, "#FFFFFF");
  assert.equal(client.light.card, "#FFFFFF");
  assert.equal(client.light.primary, "#C84E20");
  assert.equal(client.light.tint, client.light.primary);
  assert.equal(client.dark.tint, client.dark.primary);
  assert.equal(client.light.secondary, "#1B2A5C");
  assert.equal(client.light.brandGreen, "#2F6246");
  assert.equal(client.dark.background, "#211C18");
  assert.equal(client.radius, 18);
});

test("solar light and dark palettes keep text and action labels readable", () => {
  for (const palette of [client.light, client.dark]) {
    for (const [ink, surface] of [
      [palette.foreground, palette.background],
      [palette.brandGreen, palette.background],
      [palette.brandGreen, palette.card],
      [palette.cardForeground, palette.card],
      [palette.mutedForeground, palette.background],
      [palette.mutedForeground, palette.card],
      [palette.primaryForeground, palette.primary],
      [palette.secondaryForeground, palette.secondary],
      [palette.accentForeground, palette.accent],
      [palette.destructiveForeground, palette.destructive],
      [palette.successForeground, palette.success],
      [palette.warningForeground, palette.warning],
    ]) {
      assert.ok(contrast(ink, surface) >= 4.5, `${ink} on ${surface} must meet AA text contrast`);
    }
  }
});

test("new users start light without discarding existing stored theme choices", () => {
  for (const app of ["nearbuy", "nearbuy-business"]) {
    const theme = source(app, "lib/theme.ts");
    assert.match(theme, /let current: ThemePreference = "light"/);
    assert.match(theme, /THEME_PREFS = \["light", "dark", "system"\]/);
    assert.match(theme, /if \(userSelected\) return/);
    assert.match(theme, /apply\(stored as ThemePreference\)/);
    const hook = source(app, "hooks/useColors.ts");
    assert.match(hook, /export function useThemeScheme/);
    assert.match(hook, /pref === "system" \? systemScheme : pref/);
  }
});

test("both native splash backgrounds and root chrome use the new identity", () => {
  for (const app of ["nearbuy", "nearbuy-business"]) {
    assert.equal(JSON.parse(source(app, "app.json")).expo.splash.backgroundColor, client.light.background);
    const layout = source(app, "app/_layout.tsx");
    assert.match(layout, /SystemUI\.setBackgroundColorAsync\(colors\.background\)/);
    assert.match(layout, /<StatusBar style=\{scheme === "dark" \? "light" : "dark"\}/);
    assert.match(layout, /backgroundColor: colors\.background/);
  }
});

test("search filter chips do not stretch into the available results space", () => {
  const search = source("nearbuy", "app/(tabs)/search.tsx");
  assert.match(search, /chipsScroll: \{ flexGrow: 0,/);
  assert.match(search, /chipsRow: \{[^}]*alignItems: "center"/);
});

test("map shop cards fit the phone width and stay inside the tray", () => {
  const map = source("nearbuy", "app/(tabs)/index.tsx");
  assert.match(map, /useWindowDimensions/);
  assert.match(map, /Math\.max\(180, Math\.min\(286, windowWidth - 88\)\)/);
  assert.match(map, /overflow: "hidden"/);
});

test("map fills the top behind floating controls and preserves bottom tabs", () => {
  const map = source("nearbuy", "app/(tabs)/index.tsx");
  const tabs = source("nearbuy", "app/(tabs)/_layout.tsx");
  assert.match(map, /styles\.mapStage/);
  assert.match(map, /<StatusBar[\s\S]*?translucent[\s\S]*?backgroundColor="transparent"/);
  assert.doesNotMatch(map, /styles\.headerBackdrop|styles\.brandHeader/);
  for (const name of ["index", "search", "camera", "messages", "profile"]) {
    assert.match(tabs, new RegExp(`name="${name}"`));
  }
});

test("map search uses a white surface and filters share the terracotta", () => {
  const map = source("nearbuy", "app/(tabs)/index.tsx");
  const searchControls = map.slice(
    map.indexOf("styles.searchWrap,"),
    map.indexOf("styles.statusPill,"),
  );
  const statusControls = map.slice(
    map.indexOf("styles.statusPill,"),
    map.indexOf("<Modal"),
  );
  const filterControls = map.slice(map.indexOf("styles.filterPill,"));
  const modeControls = map.slice(map.indexOf("styles.modeButton,"), map.indexOf("styles.statusPill,"));
  const radiusControlIndex = map.indexOf("styles.radiusControl,");
  const searchControlIndex = map.indexOf("styles.searchWrap,");
  const filterControlIndex = map.indexOf("styles.filterPill,");
  const statusControlIndex = map.indexOf("styles.statusPill,");
  assert.ok(radiusControlIndex < searchControlIndex);
  assert.ok(searchControlIndex < statusControlIndex);
  assert.match(map.slice(radiusControlIndex, searchControlIndex), /top: insets\.top \+ 2/);
  assert.match(searchControls, /backgroundColor: colors\.card/);
  assert.match(searchControls, /borderColor: colors\.border/);
  assert.match(searchControls, /top: insets\.top \+ 38/);
  assert.match(searchControls, /color=\{colors\.primary\}/);
  assert.match(searchControls, /color: colors\.foreground/);
  assert.match(modeControls, /backgroundColor: colors\.primary/);
  assert.match(statusControls, /color=\{mapChromeForeground\}/);
  assert.match(statusControls, /top: insets\.top \+ 154/);
  assert.doesNotMatch(statusControls, /styles\.radiusControl|map-radius-picker/);
  assert.match(filterControls, /top: insets\.top \+ 106/);
  assert.match(filterControls, /backgroundColor: colors\.primary/);
  assert.match(filterControls, /borderColor: colors\.primary/);
  assert.match(filterControls, /active && \{\s*backgroundColor: colors\.card/);
  assert.match(filterControls, /colors\.primaryForeground/);
});

test("seller shop list uses the solar hero with real localized content", () => {
  const shops = source("nearbuy-business", "app/(home)/index.tsx");
  assert.match(shops, /styles\.headerHero/);
  assert.match(shops, /backgroundColor: colors\.brandNavy/);
  assert.match(shops, /t\("shopList\.eyebrow"\)/);
  assert.match(shops, /t\("shopList\.heading"\)/);
  assert.match(shops, /getListShopsQueryOptions/);
});
