import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { useInfiniteQuery } from "@tanstack/react-query";
import Fuse from "fuse.js";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/Button";
import { PriceRangeSheet, type PriceFilter } from "@/components/PriceRangeSheet";
import { MarketplaceDistanceSheet, MARKETPLACE_SUGGESTED_KM } from "@/components/MarketplaceDistanceSheet";
import { useColors } from "@/hooks/useColors";
import { useCurrency } from "@/contexts/CurrencyContext";
import { fetchSearchPage, type PublicSearchHit } from "@/lib/api/search";
import { ProductPhoto } from "@/components/ProductPhoto";
import { ZoomablePhoto } from "@/components/ZoomablePhoto";
import {
  useListCategories,
  useListBrands,
  useSearchServices,
  getListCategoriesQueryKey,
  getListBrandsQueryKey,
  getSearchServicesQueryKey,
  type Category,
  type BrandOption,
  type ServiceSearchResult,
  type SearchServicesParams,
} from "@workspace/api-client-react";

const FALLBACK = { lat: 48.8566, lng: 2.3522 };
const MAX_VISIBLE_BRAND_FILTERS = 12;

type Mode = "products" | "services";

function formatDistance(m: number): string {
  if (m < 1000) return `${m} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

function formatKm(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

export default function SearchTab() {
  const { formatPrice } = useCurrency();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ q?: string; mode?: string; brand?: string }>();
  const initialQ = typeof params.q === "string" ? params.q : "";
  const initialMode: Mode = params.mode === "services" ? "services" : "products";

  const [mode, setMode] = useState<Mode>(initialMode);
  const [query, setQuery] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ.trim());
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string | null>(
    typeof params.brand === "string" ? params.brand : null,
  );
  const [atCustomerOnly, setAtCustomerOnly] = useState(false);
  const [radiusKm, setRadiusKm] = useState(MARKETPLACE_SUGGESTED_KM);
  const [distanceOpen, setDistanceOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [priceFilter, setPriceFilter] = useState<PriceFilter | null>(null);
  const [expandedFor, setExpandedFor] = useState<string | null>(null);
  const searchKey = JSON.stringify([debouncedQ, selectedBrand, center?.lat, center?.lng, radiusKm, priceFilter]);
  const expanded = expandedFor === searchKey;

  // Debounce typing → 300 ms
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  // Get user position once (with web fallback to Paris).
  const fallbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (Platform.OS === "web") {
          if (typeof navigator === "undefined" || !navigator.geolocation) {
            setCenter(FALLBACK);
            return;
          }
          fallbackTimer.current = setTimeout(() => {
            if (mounted) setCenter((c) => c ?? FALLBACK);
          }, 1500);
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              if (fallbackTimer.current) clearTimeout(fallbackTimer.current);
              if (!mounted) return;
              setCenter({
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
              });
            },
            () => {
              if (fallbackTimer.current) clearTimeout(fallbackTimer.current);
              if (mounted) setCenter(FALLBACK);
            },
            { timeout: 4000 },
          );
          return;
        }
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          setCenter(FALLBACK);
          return;
        }
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!mounted) return;
        setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      } catch {
        if (mounted) setCenter(FALLBACK);
      }
    })();
    return () => {
      mounted = false;
      if (fallbackTimer.current) clearTimeout(fallbackTimer.current);
    };
  }, []);

  // ── PRODUCTS MODE ─────────────────────────────────────────────────────────
  const {
    data: productPages,
    isLoading: loadingProducts,
    isError: productSearchError,
    refetch: retryProducts,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useInfiniteQuery({
    queryKey: ["public-search", debouncedQ, selectedCatId, selectedBrand, center?.lat, center?.lng, radiusKm, expanded, priceFilter],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) =>
      fetchSearchPage({
        q: debouncedQ.length >= 2 ? debouncedQ : "",
        categoryId: selectedCatId ?? undefined,
        brand: selectedBrand ?? undefined,
        lat: center!.lat,
        lng: center!.lng,
        radiusKm,
        scope: expanded ? "all" : undefined,
        cursor: pageParam,
        ...priceFilter,
        signal,
      }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: mode === "products" && !!center && (debouncedQ.length >= 2 || !!selectedCatId || !!selectedBrand),
    staleTime: 30_000,
  });

  const productResults = useMemo<PublicSearchHit[]>(() => {
    const serverHits = productPages?.pages.flatMap((page) => page.products) ?? [];
    if (!debouncedQ || serverHits.length === 0) return serverHits;
    const fuse = new Fuse(serverHits, {
      keys: [
        { name: "name", weight: 0.6 },
        { name: "brand", weight: 0.2 },
        { name: "description", weight: 0.1 },
        { name: "shopName", weight: 0.1 },
      ],
      includeScore: true,
      threshold: 0.5,
      ignoreLocation: true,
      minMatchCharLength: 2,
    });
    const ranked = fuse.search(debouncedQ).map((r) => r.item);
    // A fallback pool contains unrelated nearby stock, not actual matches.
    if (productPages?.pages[0]?.fuzzyFallback) return ranked;
    const seen = new Set(ranked.map((r) => r.id));
    const tail = serverHits.filter((s) => !seen.has(s.id));
    return [...ranked, ...tail];
  }, [productPages, debouncedQ]);

  // ── SERVICES MODE ─────────────────────────────────────────────────────────
  const categoriesParams = { kind: mode === "services" ? "service" as const : "product" as const };
  const { data: categories = [], isLoading: loadingCats } =
    useListCategories(categoriesParams, {
      query: {
        queryKey: getListCategoriesQueryKey(categoriesParams),
        enabled: true,
        staleTime: 5 * 60_000,
      },
    });
  const brandsParams = { ...(debouncedQ ? { q: debouncedQ } : {}) };
  const { data: brands = [], isLoading: loadingBrands } = useListBrands(brandsParams, {
    query: {
      queryKey: getListBrandsQueryKey(brandsParams),
      enabled: mode === "products",
      staleTime: 5 * 60_000,
    },
  });
  const visibleBrands = brands.slice(0, MAX_VISIBLE_BRAND_FILTERS);

  const servicesParams: SearchServicesParams = {
    latitude: center?.lat ?? 0,
    longitude: center?.lng ?? 0,
    radiusKm,
    ...priceFilter,
    ...(selectedCatId ? { categoryId: selectedCatId } : {}),
    ...(debouncedQ.length >= 2 ? { q: debouncedQ } : {}),
    ...(atCustomerOnly ? { serviceLocation: "at_customer" as const } : {}),
  };
  const { data: serviceHits = [], isLoading: loadingServices, isError: serviceSearchError, refetch: retryServices } =
    useSearchServices(servicesParams, {
      query: {
        queryKey: getSearchServicesQueryKey(servicesParams),
        enabled: mode === "services" && !!center,
        staleTime: 30_000,
      },
    });

  // Group services by shop so the customer sees one card per provider.
  const providerCards = useMemo(() => {
    const byShop = new Map<
      string,
      {
        shopId: string;
        shopName: string;
        currency: ServiceSearchResult["shop"]["currency"];
        distanceKm: number;
        provider: ServiceSearchResult["provider"];
        services: ServiceSearchResult["service"][];
      }
    >();
    for (const hit of serviceHits) {
      const cur = byShop.get(hit.shop.id);
      if (cur) {
        cur.services.push(hit.service);
      } else {
        byShop.set(hit.shop.id, {
          shopId: hit.shop.id,
          shopName: hit.shop.name,
          currency: hit.shop.currency,
          distanceKm: hit.distanceKm,
          provider: hit.provider ?? null,
          services: [hit.service],
        });
      }
    }
    return Array.from(byShop.values()).sort(
      (a, b) => a.distanceKm - b.distanceKm,
    );
  }, [serviceHits]);

  const loading = mode === "products" ? loadingProducts : loadingServices;

  const showProductsEmpty =
    mode === "products" &&
    (!debouncedQ || debouncedQ.length < 2) &&
    !selectedCatId &&
    !selectedBrand;
  const showProductsNoResults =
    mode === "products" &&
    !showProductsEmpty &&
    !loadingProducts &&
    productResults.length === 0 &&
    !!center;

  const showServicesEmpty =
    mode === "services" && !selectedCatId && debouncedQ.length < 2 && !priceFilter;
  const showServicesNoResults =
    mode === "services" &&
    !showServicesEmpty &&
    !loadingServices &&
    providerCards.length === 0 &&
    !!center;

  const onPressProduct = async (hit: PublicSearchHit) => {
    router.push(`/product/${hit.shopId}/${hit.id}` as never);
  };

  const onPressProvider = (shopId: string) => {
    router.push(`/provider/${shopId}` as never);
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background, paddingTop: insets.top + 12 },
      ]}
    >
      <ModeSegmented
        mode={mode}
        onChange={(m) => {
          setMode(m);
          // Reset query when switching modes for clarity.
          setQuery("");
          setDebouncedQ("");
          setSelectedCatId(null);
          setSelectedBrand(null);
          setExpandedFor(null);
        }}
        labelProducts={t("search.modeProducts")}
        labelServices={t("search.modeServices")}
        colors={colors}
      />

      <View
        style={[
          styles.searchBar,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Feather name="search" size={20} color={colors.primary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t(
            mode === "services"
              ? "search.placeholderServices"
              : "search.placeholder",
          )}
          placeholderTextColor={colors.mutedForeground}
          style={[styles.input, { color: colors.foreground }]}
          returnKeyType="search"
          onSubmitEditing={() => setDebouncedQ(query.trim())}
          autoFocus={!initialQ}
        />
        {loading ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : query.length > 0 ? (
          <Pressable onPress={() => setQuery("")} hitSlop={12}>
            <Feather name="x-circle" size={18} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>
      <CategoryChips
        categories={categories}
        loading={loadingCats}
        selectedId={selectedCatId}
        onSelect={(id) => setSelectedCatId(id)}
        allLabel={t("search.allCategories")}
        loadingLabel={t("search.loadingCategories")}
        colors={colors}
      />
      {mode === "products" && (loadingBrands || brands.length > 0 || selectedBrand) ? (
        <View style={styles.brandFilterBlock}>
          <Text style={[styles.brandFilterLabel, { color: colors.mutedForeground }]}>{t("search.brandFilter")}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipsScroll}
            contentContainerStyle={styles.chipsRow}
          >
            <CategoryChip
              label={t("search.allBrands")}
              icon="tag"
              active={selectedBrand === null}
              onPress={() => setSelectedBrand(null)}
              colors={colors}
              testID="marketplace-brand-all"
            />
            {loadingBrands && brands.length === 0 ? (
              <View style={styles.brandLoading}>
                <ActivityIndicator size="small" color={colors.mutedForeground} />
                <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{t("search.loadingBrands")}</Text>
              </View>
            ) : null}
            {selectedBrand && !visibleBrands.some((brand) => brand.name === selectedBrand) ? (
              <CategoryChip
                label={selectedBrand}
                icon="tag"
                active
                onPress={() => setSelectedBrand(null)}
                colors={colors}
                testID="marketplace-brand-selected"
              />
            ) : null}
            {visibleBrands.map((brand: BrandOption) => (
              <CategoryChip
                key={brand.name}
                label={brand.name}
                icon="tag"
                active={selectedBrand === brand.name}
                onPress={() => setSelectedBrand(selectedBrand === brand.name ? null : brand.name)}
                colors={colors}
                testID={`marketplace-brand-${brand.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}
      {mode === "services" ? (
        <>
          <View style={styles.atCustomerRow}>
            <CategoryChip
              label={t("serviceLocation.filterAtCustomer")}
              icon="home"
              active={atCustomerOnly}
              onPress={() => setAtCustomerOnly((v) => !v)}
              colors={colors}
            />
          </View>
        </>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chipsRow}>
        <Pressable testID="price-filter-button" accessibilityRole="button" accessibilityLabel={t("priceFilter.title")} accessibilityState={{ selected: !!priceFilter }} onPress={() => setPriceOpen(true)} style={[styles.chip, { backgroundColor: priceFilter ? colors.accent : colors.muted, borderColor: priceFilter ? colors.primary : colors.border }]}>
          <Feather name="sliders" size={14} color={colors.primary} />
          <Text style={[styles.chipLabel, { color: colors.foreground }]}>{priceFilter
            ? `${priceFilter.minPrice ?? "0"} – ${priceFilter.maxPrice ?? "∞"} ${priceFilter.priceCurrency}`
            : t("priceFilter.title")}</Text>
          <Feather name="chevron-down" size={14} color={colors.primary} />
        </Pressable>
        <Pressable
          testID="marketplace-distance-button"
          onPress={() => setDistanceOpen(true)}
          style={[styles.chip, { backgroundColor: colors.muted, borderColor: colors.border }]}
        >
          <Feather name="map-pin" size={14} color={colors.primary} />
          <Text style={[styles.chipLabel, { color: colors.foreground }]}>
            {mode === "products" && expanded
              ? t("marketplaceSearch.wider")
              : radiusKm === MARKETPLACE_SUGGESTED_KM
                ? t("marketplaceSearch.suggested", { km: radiusKm })
                : t("marketplaceSearch.withinKm", { km: radiusKm })}
          </Text>
          <Feather name="chevron-down" size={14} color={colors.mutedForeground} />
        </Pressable>
      </ScrollView>
      <MarketplaceDistanceSheet
        visible={distanceOpen}
        radiusKm={radiusKm}
        onClose={() => setDistanceOpen(false)}
        onApply={(km) => {
          setRadiusKm(km);
          setExpandedFor(null);
          setDistanceOpen(false);
        }}
      />
      <PriceRangeSheet visible={priceOpen} value={priceFilter} onClose={() => setPriceOpen(false)} onApply={(value) => {
        setPriceFilter(value);
        setPriceOpen(false);
      }} />
      {mode === "products" && expanded && (
        <View style={{ gap: 8, marginBottom: 12 }}>
          <Text style={{ color: colors.foreground, fontWeight: "700" }}>
            {t("search.expandedTitle")}
          </Text>
          <Text style={{ color: colors.mutedForeground }}>
            {t("search.expandedHint", { radius: radiusKm })}
          </Text>
          <Button title={t("search.backToNearby")} variant="ghost" onPress={() => setExpandedFor(null)} />
        </View>
      )}
      {mode === "products" ? (
        showProductsEmpty ? (
          <EmptyState
            icon="search"
            title={t("search.hintTitle")}
            body={t("search.hintBody")}
            colors={colors}
          />
        ) : productSearchError && productResults.length === 0 ? (
          <EmptyState
            icon="alert-circle"
            title={t("search.errorTitle")}
            body={t("search.errorHint")}
            colors={colors}
            cta={<Button title={t("search.retry")} onPress={() => void retryProducts()} />}
          />
        ) : showProductsNoResults ? (
          <EmptyState
            icon="alert-circle"
            title={selectedBrand && !debouncedQ
              ? t("search.noBrandResults", { brand: selectedBrand })
              : t("search.noResultsTitle", { query: debouncedQ })}
            body={selectedBrand && !debouncedQ
              ? t("search.brandNoResultsHint")
              : t(expanded ? "search.noExpandedResults" : "search.expandHint", { radius: radiusKm })}
            colors={colors}
            cta={
              !expanded ? (
                <Button
                  title={t("search.expandSearch")}
                  onPress={() => setExpandedFor(searchKey)}
                  icon={<Feather name="globe" size={18} color={colors.primaryForeground} />}
                />
              ) : undefined
            }
          />
        ) : (
          <FlatList
            data={productResults}
            keyExtractor={(r) => r.id}
            contentContainerStyle={styles.list}
            ListFooterComponent={hasNextPage ? (
              <Button
                title={t(isFetchingNextPage ? "search.searching" : isFetchNextPageError ? "search.retry" : "search.moreResults")}
                variant="outline"
                disabled={isFetchingNextPage}
                onPress={() => void fetchNextPage()}
              />
            ) : null}
            ListHeaderComponent={
              productResults.length > 0 ? (
                <Text
                  style={[styles.countLine, { color: colors.mutedForeground }]}
                >
                  {t("search.resultsCount", { count: productResults.length })}
                </Text>
              ) : null
            }
            numColumns={2}
            columnWrapperStyle={styles.gridRow}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => onPressProduct(item)}
                style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.75 : 1 }]}
                testID={`marketplace-item-${item.id}`}
              >
                {item.photo ? (
                  <ProductPhoto shopId={item.shopId} productId={item.id} source={{ uri: item.photo }} style={[styles.tilePhoto, { backgroundColor: colors.muted }]} />
                ) : (
                  <View style={[styles.tilePhoto, styles.thumbFallback, { backgroundColor: colors.muted }]}>
                    <Feather name="package" size={28} color={colors.mutedForeground} />
                  </View>
                )}
                <Text style={[styles.price, { color: colors.foreground, marginTop: 6 }]} numberOfLines={1}>
                  {formatPrice(item.price, item.currency)}
                </Text>
                <Text style={[styles.shopLine, { color: colors.foreground }]} numberOfLines={1}>
                  {item.brand ? `${item.brand} ` : ""}{item.name}
                </Text>
                <Text style={[styles.distance, { color: colors.mutedForeground }]} numberOfLines={1}>
                  {item.shopName} · {formatDistance(item.distanceMeters)}
                  {item.shopIsOpen ? "" : ` · ${t("shop.closed")}`}
                </Text>
              </Pressable>
            )}
          />
        )
      ) : serviceSearchError ? (
        <EmptyState icon="alert-circle" title={t("search.errorTitle")} body={t("search.errorHint")} colors={colors} cta={<Button title={t("common.retry")} onPress={() => retryServices()} />} />
      ) : showServicesEmpty ? (
        <EmptyState
          icon="briefcase"
          title={t("search.hintTitleServices")}
          body={t("search.hintBodyServices")}
          colors={colors}
        />
      ) : showServicesNoResults ? (
        <EmptyState
          icon="alert-circle"
          title={t("search.noResultsServices")}
          body=""
          colors={colors}
        />
      ) : (
        <FlatList
          data={providerCards}
          keyExtractor={(p) => p.shopId}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            providerCards.length > 0 ? (
              <Text
                style={[styles.countLine, { color: colors.mutedForeground }]}
              >
                {t("search.providersCount", { count: providerCards.length })}
              </Text>
            ) : null
          }
          renderItem={({ item }) => (
            <ProviderRow
              card={item}
              onPress={() => onPressProvider(item.shopId)}
              t={t}
              colors={colors}
            />
          )}
        />
      )}

    </View>
  );
}

// ─── Subcomponents ─────────────────────────────────────────────────────────

type ColorTokens = ReturnType<typeof useColors>;

function ModeSegmented({
  mode,
  onChange,
  labelProducts,
  labelServices,
  colors,
}: {
  mode: Mode;
  onChange: (m: Mode) => void;
  labelProducts: string;
  labelServices: string;
  colors: ColorTokens;
}) {
  const items: { key: Mode; label: string; icon: keyof typeof Feather.glyphMap }[] =
    [
      { key: "products", label: labelProducts, icon: "package" },
      { key: "services", label: labelServices, icon: "briefcase" },
    ];
  return (
    <View
      style={[
        styles.segmented,
        { backgroundColor: colors.muted, borderColor: colors.border },
      ]}
    >
      {items.map((it) => {
        const active = it.key === mode;
        return (
          <Pressable
            key={it.key}
            onPress={() => onChange(it.key)}
            style={[
              styles.segItem,
               active && { backgroundColor: colors.card },
            ]}
          >
            <Feather
              name={it.icon}
              size={16}
              color={active ? colors.primary : colors.mutedForeground}
            />
            <Text
              style={[
                styles.segLabel,
                {
                  color: active ? colors.primary : colors.mutedForeground,
                  fontWeight: active ? "700" : "500",
                },
              ]}
            >
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function CategoryChips({
  categories,
  loading,
  selectedId,
  onSelect,
  allLabel,
  loadingLabel,
  colors,
}: {
  categories: Category[];
  loading: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  allLabel: string;
  loadingLabel: string;
  colors: ColorTokens;
}) {
  if (loading) {
    return (
      <View style={styles.chipsLoading}>
        <ActivityIndicator size="small" color={colors.mutedForeground} />
        <Text style={{ color: colors.mutedForeground, marginLeft: 8 }}>
          {loadingLabel}
        </Text>
      </View>
    );
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipsRow}
      style={styles.chipsScroll}
    >
      <CategoryChip
        label={allLabel}
        icon="grid"
        active={selectedId === null}
        onPress={() => onSelect(null)}
        colors={colors}
        testID="marketplace-category-all"
      />
      {categories.map((c) => (
        <CategoryChip
          key={c.id}
          label={c.name}
          icon={(c.icon as keyof typeof Feather.glyphMap) || "tag"}
          active={selectedId === c.id}
          onPress={() => onSelect(selectedId === c.id ? null : c.id)}
          colors={colors}
          testID={`marketplace-category-${c.id}`}
        />
      ))}
    </ScrollView>
  );
}

function CategoryChip({
  label,
  icon,
  active,
  onPress,
  colors,
  testID,
}: {
  label: string;
  icon: keyof typeof Feather.glyphMap;
  active: boolean;
  onPress: () => void;
  colors: ColorTokens;
  testID?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      testID={testID}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? colors.primary : colors.muted,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}
    >
      <Feather
        name={icon}
        size={14}
        color={active ? colors.primaryForeground : colors.mutedForeground}
      />
      <Text
        style={[
          styles.chipLabel,
          { color: active ? colors.primaryForeground : colors.foreground },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function EmptyState({
  icon,
  title,
  body,
  cta,
  colors,
}: {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  body: string;
  cta?: React.ReactNode;
  colors: ColorTokens;
}) {
  return (
    <View style={styles.center}>
      <Feather name={icon} size={40} color={colors.mutedForeground} />
      <Text style={[styles.hintTitle, { color: colors.foreground }]}>
        {title}
      </Text>
      {body ? (
        <Text style={[styles.hintBody, { color: colors.mutedForeground }]}>
          {body}
        </Text>
      ) : null}
      {cta ? (
        <>
          <View style={{ height: 16 }} />
          {cta}
        </>
      ) : null}
    </View>
  );
}

function ProviderRow({
  card,
  onPress,
  t,
  colors,
}: {
  card: {
    shopId: string;
    shopName: string;
    currency: ServiceSearchResult["shop"]["currency"];
    distanceKm: number;
    provider: ServiceSearchResult["provider"];
    services: ServiceSearchResult["service"][];
  };
  onPress: () => void;
  t: (key: string, opts?: Record<string, unknown>) => string;
  colors: ColorTokens;
}) {
  const { formatPrice } = useCurrency();
  const provider = card.provider;
  const displayName =
    provider?.firstName || provider?.lastName
      ? `${provider?.firstName ?? ""} ${provider?.lastName ?? ""}`.trim()
      : card.shopName;
  const photo = provider?.photoUrl ?? card.services[0]?.photos[0] ?? null;
  const firstSvc = card.services[0];
  const priceLine =
    firstSvc?.pricingType === "quote"
      ? t("search.onQuote")
      : firstSvc?.pricingType === "hourly"
        ? t("search.hourlyPrice", {
            price: firstSvc.price != null ? formatPrice(firstSvc.price * 100, card.currency) : "—",
          })
        : firstSvc?.price != null
          ? (firstSvc.pricingOptions?.length ?? 0) > 1
            ? t("search.fromPrice", { price: formatPrice(firstSvc.price * 100, card.currency) })
            : formatPrice(firstSvc.price * 100, card.currency)
          : "—";

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      {photo ? (
        <ZoomablePhoto source={{ uri: photo }} photos={card.services[0]?.photos} style={styles.thumb} />
      ) : (
        <View
          style={[
            styles.thumb,
            styles.thumbFallback,
            { backgroundColor: colors.muted },
          ]}
        >
          <Feather name="user" size={24} color={colors.mutedForeground} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text
          style={[styles.rowTitle, { color: colors.foreground }]}
          numberOfLines={1}
        >
          {displayName}
        </Text>
        <Text
          style={[styles.shopLine, { color: colors.mutedForeground }]}
          numberOfLines={1}
        >
          {firstSvc?.title ?? ""}
        </Text>
        <View style={styles.rowMetaLine}>
          <Text style={[styles.price, { color: colors.primary }]}>
            {priceLine}
          </Text>
          <Text style={[styles.dotSep, { color: colors.mutedForeground }]}>
            ·
          </Text>
          <Text style={[styles.distance, { color: colors.mutedForeground }]}>
            {formatKm(card.distanceKm)}
          </Text>
          {card.services.length > 1 ? (
            <>
              <Text
                style={[styles.dotSep, { color: colors.mutedForeground }]}
              >
                ·
              </Text>
              <Text
                style={[styles.distance, { color: colors.mutedForeground }]}
              >
                {t("search.servicesCount", { count: card.services.length })}
              </Text>
            </>
          ) : null}
        </View>
      </View>
      <Feather
        name="chevron-right"
        size={20}
        color={colors.mutedForeground}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  segmented: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    gap: 4,
  },
  segItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 8,
  },
  segLabel: { fontSize: 14 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 17,
    borderWidth: 1,
    marginBottom: 12,
  },
  input: { flex: 1, fontSize: 15, padding: 0 },
  chipsScroll: { flexGrow: 0, marginBottom: 12, marginHorizontal: -16 },
  chipsRow: { paddingHorizontal: 16, gap: 8, alignItems: "center" },
  atCustomerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  brandFilterBlock: { gap: 2, marginBottom: 4 },
  brandFilterLabel: { paddingHorizontal: 2, fontSize: 12, fontWeight: "600" },
  chipsLoading: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    marginBottom: 8,
  },
  brandLoading: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipLabel: { fontSize: 13, fontWeight: "600" },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 12,
  },
  hintTitle: { fontSize: 18, fontWeight: "700", textAlign: "center" },
  hintBody: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  list: { paddingBottom: 24 },
  countLine: { fontSize: 12, marginBottom: 10, paddingHorizontal: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 10,
  },
  thumb: { width: 56, height: 56, borderRadius: 10 },
  thumbFallback: { alignItems: "center", justifyContent: "center" },
  brand: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 1,
  },
  rowTitle: { fontSize: 15, fontWeight: "700", lineHeight: 19 },
  rowMetaLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
    flexWrap: "wrap",
  },
  price: { fontSize: 14, fontWeight: "700" },
  dotSep: { fontSize: 14 },
  shopLine: { fontSize: 13, flexShrink: 1 },
  distance: { fontSize: 12, marginTop: 2 },
  gridRow: { gap: 10 },
  tile: { flex: 1, maxWidth: "50%", marginBottom: 14 },
  tilePhoto: { width: "100%", aspectRatio: 1, borderRadius: 10 },
});
