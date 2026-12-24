import React, { useEffect, useMemo, useRef, useState } from "react";
import type MapView from "react-native-maps";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { Feather } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useColors, useThemeScheme } from "@/hooks/useColors";
import { useCurrency } from "@/contexts/CurrencyContext";
import { fetchNearbyShops, type PublicShop } from "@/lib/api/shops";
import { DARK_MAP_STYLE, LIGHT_MAP_STYLE } from "@/lib/mapStyles";
import { ProductPhoto } from "@/components/ProductPhoto";
import { getMapPinImage } from "@/lib/map-pin-images";
import { ShopBottomSheet } from "@/components/ShopBottomSheet";
import { ProviderBottomCard } from "@/components/ProviderBottomCard";

type MapFilter = "all" | "products" | "services";

function isServiceShop(s: PublicShop): boolean {
  return s.kind === "services" || s.kind === "hybrid";
}

type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

const INITIAL_MAP_DELTA = 0.0055;

const FALLBACK_REGION: Region = {
  latitude: 48.8566,
  longitude: 2.3522,
  latitudeDelta: INITIAL_MAP_DELTA,
  longitudeDelta: INITIAL_MAP_DELTA,
};

function formatDistance(m: number): string {
  if (m < 1000) return `${m} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

export default function MapTab() {
  const { formatPrice } = useCurrency();
  const colors = useColors();
  const themeScheme = useThemeScheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const router = useRouter();
  const { t } = useTranslation();
  const mapChromeBackground = themeScheme === "dark" ? colors.card : colors.brandNavy;
  const mapChromeForeground = themeScheme === "dark" ? colors.foreground : colors.onImage;
  const [region, setRegion] = useState<Region | null>(
    Platform.OS === "web" ? FALLBACK_REGION : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selectedShop, setSelectedShop] = useState<PublicShop | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<PublicShop | null>(
    null,
  );
  const [filter, setFilter] = useState<MapFilter>("all");
  const [radiusKm, setRadiusKm] = useState(5);
  const [radiusPickerVisible, setRadiusPickerVisible] = useState(false);
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const mapRef = useRef<MapView | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const initialCameraAppliedRef = useRef(false);
  // Keep zoom taps responsive; commit the search center when movement ends.
  const visibleRegionRef = useRef<Region | null>(null);
  const onMapRegionChangeComplete = (next: Region) => {
    visibleRegionRef.current = next;
    // Nearby queries are keyed by the rounded center and selected radius.
    // Panning refreshes results; zooming at the same center does not.
    setRegion(next);
  };
  const zoomMap = (factor: number) => {
    const current = visibleRegionRef.current ?? region;
    if (!current || !mapRef.current) return;
    const scale = Math.max(
      0.0005 / Math.min(current.latitudeDelta, current.longitudeDelta),
      Math.min(factor, 120 / Math.max(current.latitudeDelta, current.longitudeDelta)),
    );
    const next = {
      ...current,
      latitudeDelta: current.latitudeDelta * scale,
      longitudeDelta: current.longitudeDelta * scale,
    };
    visibleRegionRef.current = next;
    mapRef.current.animateToRegion(next, 200);
  };
  const [maps, setMaps] = useState<{
    MapView: any;
    Marker: any;
    Circle: any;
  } | null>(null);

  useEffect(() => {
    if (Platform.OS !== "web") {
      import("react-native-maps").then((mod) => {
        setMaps({
          MapView: mod.default,
          Marker: mod.Marker,
          Circle: mod.Circle,
        });
      });
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (Platform.OS === "web") {
          if (typeof navigator === "undefined" || !navigator.geolocation) {
            setRegion(FALLBACK_REGION);
            return;
          }
          const fallbackTimer = setTimeout(() => {
            if (mounted) setRegion((r) => r ?? FALLBACK_REGION);
          }, 800);
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              clearTimeout(fallbackTimer);
              if (!mounted) return;
              setRegion({
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                latitudeDelta: INITIAL_MAP_DELTA,
                longitudeDelta: INITIAL_MAP_DELTA,
              });
            },
            () => {
              clearTimeout(fallbackTimer);
              if (mounted) setRegion(FALLBACK_REGION);
            },
            { timeout: 4000 },
          );
          return;
        }

        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          setError(t("map.permissionDenied"));
          setRegion(FALLBACK_REGION);
          return;
        }
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!mounted) return;
        setRegion({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          latitudeDelta: INITIAL_MAP_DELTA,
          longitudeDelta: INITIAL_MAP_DELTA,
        });
      } catch {
        if (mounted) setRegion(FALLBACK_REGION);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [t]);

  const center = useMemo(() => {
    if (!region) return null;
    const lat = Math.round(region.latitude * 1000) / 1000;
    const lng = Math.round(region.longitude * 1000) / 1000;
    return { lat, lng };
  }, [region]);

  const { data: shops = [], isLoading: loadingShops } = useQuery({
    queryKey: ["public-shops", center?.lat, center?.lng, radiusKm],
    queryFn: ({ signal }) =>
      fetchNearbyShops({
        lat: center!.lat,
        lng: center!.lng,
        radiusKm,
        signal,
      }),
    enabled: !!center,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!mapReady || !region || initialCameraAppliedRef.current) return;
    const initialCamera = {
      ...region,
      latitudeDelta: INITIAL_MAP_DELTA,
      longitudeDelta: INITIAL_MAP_DELTA,
    };
    initialCameraAppliedRef.current = true;
    visibleRegionRef.current = initialCamera;
    mapRef.current?.animateToRegion(initialCamera, 250);
  }, [mapReady, region]);

  const onSubmitSearch = () => {
    const q = query.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  const showMap = Platform.OS !== "web" && maps && region;
  const mapActive = !!showMap && viewMode === "map";
  const NativeMap = maps?.MapView;
  const NativeMarker = maps?.Marker;
  const NativeCircle = maps?.Circle;

  const filteredShops = useMemo(() => {
    if (filter === "all") return shops;
    if (filter === "services") return shops.filter(isServiceShop);
    // "products" → keep pure-product shops AND hybrid (hybrid sells both).
    return shops.filter((s) => s.kind !== "services");
  }, [shops, filter]);

  const sortedShops = useMemo(
    () =>
      [...filteredShops].sort((a, b) => a.distanceMeters - b.distanceMeters),
    [filteredShops],
  );
  const trayCardWidth = Math.max(180, Math.min(286, windowWidth - 88));

  // When the active filter changes, drop any selection that no longer matches
  // so we don't leave a stale bottom sheet hanging over a hidden marker.
  useEffect(() => {
    if (selectedShop && !filteredShops.some((s) => s.id === selectedShop.id)) {
      setSelectedShop(null);
    }
    if (
      selectedProvider &&
      !filteredShops.some((s) => s.id === selectedProvider.id)
    ) {
      setSelectedProvider(null);
    }
  }, [filteredShops, selectedShop, selectedProvider]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {mapActive && NativeMap && NativeMarker && NativeCircle ? (
        <View style={styles.mapStage}>
          <NativeMap
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialRegion={region}
            userInterfaceStyle={themeScheme}
            customMapStyle={
              themeScheme === "dark" ? DARK_MAP_STYLE : LIGHT_MAP_STYLE
            }
            mapPadding={{
              top: insets.top + 228,
              bottom: insets.bottom + 172,
              left: 0,
              right: 0,
            }}
            onMapReady={() => {
              visibleRegionRef.current = region;
              setMapReady(true);
            }}
            onRegionChangeComplete={onMapRegionChangeComplete}
            showsUserLocation
            showsMyLocationButton={false}
            zoomControlEnabled={false}
          >
            {filteredShops.map((s) => {
              const isService = isServiceShop(s);
              return (
                <NativeMarker
                  key={s.id}
                  coordinate={{
                    latitude: s.latitude,
                    longitude: s.longitude,
                  }}
                  onPress={() => {
                    if (isService) {
                      setSelectedShop(null);
                      setSelectedProvider(s);
                    } else {
                      setSelectedProvider(null);
                      setSelectedShop(s);
                    }
                  }}
                  anchor={{ x: 0.5, y: 0.92 }}
                  image={getMapPinImage(s.name, isService)}
                  title={s.name}
                  tracksViewChanges={false}
                  accessibilityLabel={s.name}
                />
              );
            })}
            {selectedProvider?.serviceProvider?.serviceRadiusKm != null && (
              <NativeCircle
                center={{
                  latitude: selectedProvider.latitude,
                  longitude: selectedProvider.longitude,
                }}
                radius={selectedProvider.serviceProvider.serviceRadiusKm * 1000}
                strokeColor={colors.primary}
                fillColor={`${colors.primary}22`}
                strokeWidth={2}
              />
            )}
          </NativeMap>
          <View
            style={[
              styles.zoomControls,
                { top: insets.top + 236, backgroundColor: mapChromeBackground, borderColor: mapChromeBackground },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("map.zoomIn")}
              testID="map-zoom-in"
              onPress={() => zoomMap(0.5)}
              style={({ pressed }) => [styles.zoomButton, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Feather name="plus" size={22} color={mapChromeForeground} />
            </Pressable>
            <View style={{ height: 1, backgroundColor: colors.border }} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("map.zoomOut")}
              testID="map-zoom-out"
              onPress={() => zoomMap(2)}
              style={({ pressed }) => [styles.zoomButton, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Feather name="minus" size={22} color={mapChromeForeground} />
            </Pressable>
          </View>
          <View
            style={[
              styles.mapTray,
              { bottom: insets.bottom + 12, backgroundColor: colors.card, shadowColor: colors.foreground },
            ]}
          >
            <View style={styles.trayHeader}>
              <View>
                <Text style={[styles.trayTitle, { color: colors.foreground }]}>
                  {t("map.shopsCount", { count: filteredShops.length, radiusKm })}
                </Text>
                <Text style={[styles.trayCaption, { color: colors.mutedForeground }]}>
                  {t("map.searchPlaceholder")}
                </Text>
              </View>
              <Pressable
                accessibilityLabel={t("map.listView")}
                onPress={() => setViewMode("list")}
                style={[styles.trayAction, { backgroundColor: colors.primary }]}
              >
                <Feather name="list" size={16} color={colors.primaryForeground} />
              </Pressable>
            </View>
            <FlatList
              horizontal
              data={sortedShops}
              keyExtractor={(item) => item.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.trayList}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() =>
                    isServiceShop(item)
                      ? setSelectedProvider(item)
                      : setSelectedShop(item)
                  }
                  style={({ pressed }) => [
                    styles.trayCard,
                    {
                      width: trayCardWidth,
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <View style={styles.trayCardTop}>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.trayCardName, { color: colors.foreground }]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      <Text
                        style={[styles.trayCardPlace, { color: colors.mutedForeground }]}
                        numberOfLines={1}
                      >
                        {item.marketName || formatDistance(item.distanceMeters)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.trayStatus,
                        { backgroundColor: item.isOpen ? colors.accent : colors.muted },
                      ]}
                    >
                      <View
                        style={[
                          styles.openDot,
                          { backgroundColor: item.isOpen ? colors.success : colors.mutedForeground },
                        ]}
                      />
                    </View>
                  </View>
                  <View style={styles.trayFacts}>
                    <Feather name="navigation" size={12} color={colors.primary} />
                    <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                      {formatDistance(item.distanceMeters)}
                    </Text>
                    <Text style={[styles.dotSep, { color: colors.border }]}>·</Text>
                    <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                      {t("map.productsCount", { count: item.productCount })}
                    </Text>
                  </View>
                </Pressable>
              )}
              ListEmptyComponent={
                <Text style={[styles.trayEmpty, { color: colors.mutedForeground }]}>
                  {t("map.noShops", { radiusKm })}
                </Text>
              }
            />
          </View>
        </View>
      ) : (
        <FlatList
          data={sortedShops}
          keyExtractor={(s) => s.id}
          contentContainerStyle={[
            styles.listContent,
            // Keep the first list heading below the floating location/filter
            // controls; otherwise "0 shops" renders underneath the filter pill.
            { paddingTop: insets.top + 226, paddingBottom: 32 },
          ]}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <View style={styles.nearbyHeader}>
                <View>
                  <Text style={[styles.nearbyTitle, { color: colors.foreground }]}>
                    {t("map.shopsCount", { count: filteredShops.length, radiusKm })}
                  </Text>
                  <Text style={[styles.nearbySubtitle, { color: colors.mutedForeground }]}>
                    {t("map.searchPlaceholder")}
                  </Text>
                </View>
                <Feather name="compass" size={22} color={colors.primary} />
              </View>
              {Platform.OS === "web" && (
                <View
                  style={[
                    styles.webHint,
                    {
                      backgroundColor: colors.muted,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Feather name="info" size={14} color={colors.mutedForeground} />
                  <Text
                    style={[styles.webHintText, { color: colors.mutedForeground }]}
                  >
                    {t("map.webHint")}
                  </Text>
                </View>
              )}
            </View>
          }
          ListEmptyComponent={
            !center || loadingShops ? (
              <View style={styles.emptyCenter}>
                <ActivityIndicator color={colors.primary} />
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                  {!center ? t("map.locating") : t("map.loadingShops")}
                </Text>
              </View>
            ) : (
              <View style={styles.emptyCenter}>
                <Feather name="map-pin" size={40} color={colors.mutedForeground} />
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                  {t("map.noShops", { radiusKm })}
                </Text>
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                  {t("map.noShopsHint")}
                </Text>
              </View>
            )
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                if (isServiceShop(item)) {
                  setSelectedShop(null);
                  setSelectedProvider(item);
                } else {
                  setSelectedProvider(null);
                  setSelectedShop(item);
                }
              }}
              style={({ pressed }) => [
                styles.shopCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <View style={styles.shopHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.shopName, { color: colors.foreground }]}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                  {item.marketName && (
                    <Text
                      style={[
                        styles.shopMarket,
                        { color: colors.mutedForeground },
                      ]}
                      numberOfLines={1}
                    >
                      {item.marketName}
                    </Text>
                  )}
                </View>
                <View
                  style={[
                    styles.openBadge,
                    {
                      backgroundColor: item.isOpen
                        ? colors.accent
                        : colors.muted,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.openDot,
                      {
                        backgroundColor: item.isOpen
                          ? colors.success
                          : colors.mutedForeground,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.openText,
                      {
                        color: item.isOpen ? colors.success : colors.mutedForeground,
                      },
                    ]}
                  >
                    {item.isOpen ? t("shop.openNow") : t("shop.closed")}
                  </Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <Feather
                  name="navigation"
                  size={12}
                  color={colors.mutedForeground}
                />
                <Text
                  style={[styles.metaText, { color: colors.mutedForeground }]}
                >
                  {formatDistance(item.distanceMeters)}
                </Text>
                <Text
                  style={[styles.dotSep, { color: colors.mutedForeground }]}
                >
                  ·
                </Text>
                <Feather
                  name="package"
                  size={12}
                  color={colors.mutedForeground}
                />
                <Text
                  style={[styles.metaText, { color: colors.mutedForeground }]}
                >
                  {t("map.productsCount", { count: item.productCount })}
                </Text>
              </View>

              {item.previewProducts.length > 0 && (
                <View style={styles.previewRow}>
                  {item.previewProducts.slice(0, 4).map((p) => (
                    <View
                      key={p.id}
                      style={[
                        styles.previewItem,
                        { borderColor: colors.border },
                      ]}
                    >
                      {p.photo ? (
                        <ProductPhoto shopId={item.id} productId={p.id}
                          source={{ uri: p.photo }}
                          style={styles.previewThumb}
                        />
                      ) : (
                        <View
                          style={[
                            styles.previewThumb,
                            styles.previewThumbFallback,
                            { backgroundColor: colors.muted },
                          ]}
                        >
                          <Feather
                            name="package"
                            size={18}
                            color={colors.mutedForeground}
                          />
                        </View>
                      )}
                      <Text
                        style={[
                          styles.previewName,
                          { color: colors.foreground },
                        ]}
                        numberOfLines={1}
                      >
                        {p.name}
                      </Text>
                      <Text
                        style={[styles.previewPrice, { color: colors.primary }]}
                      >
                        {formatPrice(p.price, item.currency)}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </Pressable>
          )}
        />
      )}

      {Platform.OS !== "web" ? (
        <StatusBar
          style={themeScheme === "dark" ? "light" : "dark"}
          translucent
          backgroundColor="transparent"
        />
      ) : null}
      <Pressable
        onPress={() => setRadiusPickerVisible(true)}
        accessibilityRole="button"
        accessibilityLabel={t("map.radiusLabel", { radiusKm })}
        style={[
          styles.radiusControl,
          {
            top: insets.top + 2,
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
        ]}
        testID="map-radius-picker"
      >
        <Feather name="map-pin" size={12} color={colors.mutedForeground} />
        <Text style={[styles.radiusButtonText, { color: colors.mutedForeground }]}>
          {radiusKm} km
        </Text>
        <Feather name="chevron-down" size={12} color={colors.mutedForeground} />
      </Pressable>

      <View
        style={[
          styles.searchWrap,
          {
            top: insets.top + 38,
            right: Platform.OS !== "web" ? 72 : 16,
            backgroundColor: colors.card,
            borderColor: colors.border,
            shadowColor: colors.foreground,
          },
        ]}
      >
        <Feather name="search" size={20} color={colors.primary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t("map.searchPlaceholder")}
          placeholderTextColor={colors.mutedForeground}
          style={[styles.searchInput, { color: colors.foreground }]}
          returnKeyType="search"
          onSubmitEditing={onSubmitSearch}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery("")} hitSlop={12}>
            <Feather
              name="x-circle"
              size={18}
              color={colors.mutedForeground}
            />
          </Pressable>
        )}
      </View>

      {Platform.OS !== "web" && (
        <Pressable
          accessibilityLabel={viewMode === "map" ? t("map.listView") : t("map.mapView")}
          onPress={() => setViewMode((current) => (current === "map" ? "list" : "map"))}
          style={[
            styles.modeButton,
            {
              top: insets.top + 38,
              backgroundColor: colors.primary,
              shadowColor: colors.foreground,
            },
          ]}
        >
          <Feather
            name={viewMode === "map" ? "list" : "map"}
            size={19}
            color={colors.primaryForeground}
          />
        </Pressable>
      )}

      <View
        style={[
          styles.statusPill,
          {
            top: insets.top + 154,
            backgroundColor: mapChromeBackground,
            borderColor: mapChromeBackground,
          },
        ]}
      >
        {loadingShops || !center ? (
          <ActivityIndicator size="small" color={mapChromeForeground} />
        ) : (
          <Feather name="navigation" size={14} color={mapChromeForeground} />
        )}
        <Text style={[styles.statusText, { color: mapChromeForeground }]}>
          {!center
            ? t("map.locating")
            : loadingShops
              ? t("map.loadingShops")
                : shops.length === 0
                ? t("map.noShops", { radiusKm })
                : t("map.shopsCount", { count: shops.length, radiusKm })}
        </Text>
      </View>

      <Modal
        transparent
        visible={radiusPickerVisible}
        animationType="fade"
        onRequestClose={() => setRadiusPickerVisible(false)}
      >
        <Pressable style={styles.radiusBackdrop} onPress={() => setRadiusPickerVisible(false)}>
          <Pressable
            accessibilityRole="none"
            onPress={(event) => event.stopPropagation()}
            style={[styles.radiusDialog, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Text style={[styles.radiusTitle, { color: colors.foreground }]}>{t("map.selectRadius")}</Text>
            <View style={styles.radiusOptions}>
              {[1, 2, 5, 10, 20].map((option) => {
                const selected = radiusKm === option;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setRadiusKm(option);
                      setRadiusPickerVisible(false);
                    }}
                    style={[
                      styles.radiusOption,
                      { backgroundColor: selected ? colors.primary : colors.card, borderColor: colors.border },
                    ]}
                    testID={`map-radius-${option}`}
                  >
                    <Text style={{ color: selected ? colors.primaryForeground : colors.foreground, fontWeight: "700" }}>{option} km</Text>
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {error && (
        <View
          style={[
            styles.errorBanner,
            {
              top: insets.top + 202,
              backgroundColor: colors.destructive,
            },
          ]}
        >
                  <Text style={[styles.errorText, { color: colors.destructiveForeground }]}>{error}</Text>
        </View>
      )}

      <ShopBottomSheet
        shop={selectedShop}
        onClose={() => setSelectedShop(null)}
      />

      {selectedProvider && (
        <ProviderBottomCard
          shop={selectedProvider}
          onClose={() => setSelectedProvider(null)}
          onOpenProfile={() => {
            const id = selectedProvider.id;
            setSelectedProvider(null);
            router.push(`/shop/${id}`);
          }}
        />
      )}

      <View
        style={[
          styles.filterPill,
          {
            top: insets.top + 106,
            backgroundColor: colors.primary,
            borderColor: colors.primary,
          },
        ]}
        pointerEvents="box-none"
      >
        {(["all", "products", "services"] as MapFilter[]).map((f) => {
          const active = filter === f;
          const icon: keyof typeof Feather.glyphMap =
            f === "all" ? "globe" : f === "products" ? "package" : "scissors";
          return (
            <Pressable
              key={f}
              onPress={() => setFilter(f)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              testID={`map-filter-${f}`}
              style={[
                styles.filterItem,
                active && {
                  backgroundColor: colors.card,
                },
              ]}
            >
              <Feather
                name={icon}
                size={13}
                color={
                  active
                    ? colors.foreground
                    : colors.primaryForeground
                }
              />
              <Text
                style={[
                  styles.filterLabel,
                  {
                    color: active
                      ? colors.foreground
                      : colors.primaryForeground,
                    fontWeight: active ? "700" : "500",
                  },
                ]}
              >
                {t(`map.filter.${f}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  mapStage: { flex: 1 },
  zoomControls: {
    position: "absolute",
    right: 16,
    borderWidth: 1,
    borderRadius: 17,
    overflow: "hidden",
    elevation: 4,
  },
  zoomButton: { width: 46, height: 46, alignItems: "center", justifyContent: "center" },
  searchWrap: {
    position: "absolute",
    zIndex: 2,
    left: 16,
    right: 16,
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  searchInput: { flex: 1, fontSize: 15, padding: 0 },
  radiusControl: {
    position: "absolute",
    zIndex: 2,
    left: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  modeButton: {
    position: "absolute",
    zIndex: 2,
    right: 16,
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 5,
  },
  statusPill: {
    position: "absolute",
    zIndex: 2,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  statusText: { fontSize: 12, fontWeight: "700" },
  radiusButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 5,
    marginLeft: 2,
  },
  radiusButtonText: { fontSize: 11, fontWeight: "700" },
  radiusBackdrop: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: "rgba(0,0,0,0.35)" },
  radiusDialog: { width: "100%", maxWidth: 340, borderRadius: 22, borderWidth: 1, padding: 20, gap: 16 },
  radiusTitle: { fontSize: 18, fontWeight: "800" },
  radiusOptions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  radiusOption: { minWidth: 76, alignItems: "center", justifyContent: "center", paddingHorizontal: 14, paddingVertical: 11, borderRadius: 999, borderWidth: 1 },
  errorBanner: {
    position: "absolute",
    zIndex: 2,
    left: 16,
    right: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  errorText: { fontSize: 13, fontWeight: "600" },

  listContent: { paddingHorizontal: 16, gap: 12 },
  listHeader: { marginBottom: 12 },
  nearbyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    paddingHorizontal: 2,
  },
  nearbyTitle: { fontSize: 21, fontWeight: "800", letterSpacing: -0.4 },
  nearbySubtitle: { fontSize: 12, marginTop: 3 },
  webHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  webHintText: { fontSize: 12, flex: 1, lineHeight: 16 },
  emptyCenter: {
    paddingVertical: 80,
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 24,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", textAlign: "center" },
  emptyText: { fontSize: 13, textAlign: "center", lineHeight: 18 },
  shopCard: {
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: 12,
    gap: 10,
  },
  shopHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  shopName: { fontSize: 16, fontWeight: "700" },
  shopMarket: { fontSize: 12, marginTop: 2 },
  openBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  openDot: { width: 6, height: 6, borderRadius: 3 },
  openText: { fontSize: 11, fontWeight: "700" },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexWrap: "wrap",
  },
  metaText: { fontSize: 12 },
  dotSep: { fontSize: 12, marginHorizontal: 2 },
  previewRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  previewItem: {
    width: 80,
    borderRadius: 8,
    borderWidth: 1,
    padding: 6,
    gap: 4,
  },
  previewThumb: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 6,
  },
  previewThumbFallback: { alignItems: "center", justifyContent: "center" },
  previewName: { fontSize: 11, fontWeight: "600" },
  previewPrice: { fontSize: 11, fontWeight: "700" },

  mapTray: {
    position: "absolute",
    left: 12,
    right: 12,
    overflow: "hidden",
    paddingTop: 14,
    paddingBottom: 10,
    borderRadius: 26,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 9,
  },
  trayHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  trayTitle: { fontSize: 16, fontWeight: "800" },
  trayCaption: { fontSize: 11, marginTop: 2 },
  trayAction: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  trayList: { paddingHorizontal: 12, gap: 10 },
  trayCard: {
    width: 218,
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  trayCardTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  trayCardName: { fontSize: 13, fontWeight: "800" },
  trayCardPlace: { fontSize: 11, marginTop: 3 },
  trayStatus: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  trayFacts: { flexDirection: "row", alignItems: "center", gap: 5 },
  trayEmpty: { padding: 12, fontSize: 13 },

  filterPill: {
    position: "absolute",
    zIndex: 2,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  filterItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  filterLabel: { fontSize: 12 },
});
