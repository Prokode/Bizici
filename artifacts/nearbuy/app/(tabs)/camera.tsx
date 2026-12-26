import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useColors } from "@/hooks/useColors";
import { useCurrency } from "@/contexts/CurrencyContext";
import {
  fetchVisualSearch,
  VisualSearchError,
  type VisualMatch,
  type VisualSearchErrorCode,
} from "@/lib/api/visualSearch";
import { fetchShopDetail, type PublicShop } from "@/lib/api/shops";
import { ProductPhoto } from "@/components/ProductPhoto";
import { ShopBottomSheet } from "@/components/ShopBottomSheet";

const FALLBACK = { lat: 48.8566, lng: 2.3522 };

function formatDistance(m: number): string {
  if (m < 1000) return `${m} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

type Stage = "idle" | "captured" | "analyzing" | "results";

async function prepareWebPhoto(file: File): Promise<{
  dataUrl: string;
  base64: string;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = document.createElement("img");
    image.src = objectUrl;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Could not read image"));
    });

    const maxDimension = 1280;
    const scale = Math.min(
      1,
      maxDimension / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare image");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
    const comma = dataUrl.indexOf(",");
    if (comma < 0) throw new Error("Could not encode image");
    return { dataUrl, base64: dataUrl.slice(comma + 1) };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function CameraTab() {
  const { formatPrice } = useCurrency();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [stage, setStage] = useState<Stage>("idle");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<VisualSearchErrorCode | null>(
    null,
  );
  const [hint, setHint] = useState("");
  const [radiusKm, setRadiusKm] = useState(5);
  const [matches, setMatches] = useState<VisualMatch[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [openShop, setOpenShop] = useState<PublicShop | null>(null);
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(
    Platform.OS === "web" ? FALLBACK : null,
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Resolve the user's position once. Web: fallback already seeded; we still
  // try real geo and upgrade. Native: ask permission.
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (Platform.OS === "web") {
          if (typeof navigator === "undefined" || !navigator.geolocation) return;
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              if (!mounted) return;
              setCenter({
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
              });
            },
            () => {},
            { timeout: 4000 },
          );
          return;
        }
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          if (mounted) setCenter(FALLBACK);
          return;
        }
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (mounted) {
          setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        }
      } catch {
        if (mounted) setCenter(FALLBACK);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Visual search mutation
  const visualSearchMutation = useMutation({
    mutationFn: async ({ radius, scope, cursor }: {
      radius: number;
      scope?: "all";
      cursor?: string;
    }) => {
      if (!center) throw new Error(t("camera.positionUnavailable"));
      return fetchVisualSearch({
        lat: center.lat,
        lng: center.lng,
        radiusKm: radius,
        scope,
        cursor,
        imageBase64: photoBase64,
        imageMimeType: photoMimeType,
        hint: hint.trim() || undefined,
      });
    },
    onSuccess: (data, variables) => {
      setMatches((previous) => {
        const combined = variables.cursor ? [...previous, ...data.matches] : data.matches;
        return Array.from(new Map(combined.map((match) => [match.id, match])).values())
          .sort((a, b) => b.confidence - a.confidence || a.distanceMeters - b.distanceMeters);
      });
      setExpanded(variables.scope === "all");
      setNextCursor(data.nextCursor);
      setStage("results");
    },
    onError: (_error, variables) => {
      // Keep the photo so the user can retry
      if (!variables.cursor && !variables.scope) setStage("captured");
    },
  });

  // -------- Capture sources --------

  const launchCamera = async () => {
    if (Platform.OS === "web") {
      // expo-image-picker on web uses a hidden file input. Easier to drive
      // our own input so we can also set capture="environment".
      fileInputRef.current?.click();
      return;
    }
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          t("camera.permTitle"),
          t("camera.permBody"),
          [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("camera.permOpenGallery"), onPress: launchGallery },
          ],
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.6,
        base64: true,
        allowsEditing: false,
      });
      if (!result.canceled && result.assets[0]) {
        const a = result.assets[0];
        visualSearchMutation.reset();
        setPhotoUri(a.uri);
        setPhotoBase64(a.base64 ?? null);
        setPhotoMimeType(a.mimeType ?? "image/jpeg");
        setPhotoError(null);
        setStage("captured");
      }
    } catch {
      Alert.alert(t("camera.errorLabel"), t("camera.openCameraError"));
    }
  };

  const launchGallery = async () => {
    if (Platform.OS === "web") {
      fileInputRef.current?.click();
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        t("camera.galleryUnavailable"),
        t("camera.galleryUnavailableBody"),
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      quality: 0.6,
      base64: true,
      allowsEditing: false,
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
    });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      visualSearchMutation.reset();
      setPhotoUri(a.uri);
      setPhotoBase64(a.base64 ?? null);
      setPhotoMimeType(a.mimeType ?? "image/jpeg");
      setPhotoError(null);
      setStage("captured");
    }
  };

  // Web file input handler
  const onWebFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset so picking the same file twice still fires onChange
    e.target.value = "";
    visualSearchMutation.reset();
    setPhotoUri(null);
    setPhotoBase64(null);
    setPhotoMimeType(null);
    setPhotoError(null);
    setStage("captured");
    void prepareWebPhoto(file)
      .then(({ dataUrl, base64 }) => {
        setPhotoUri(dataUrl);
        setPhotoBase64(base64);
        setPhotoMimeType("image/jpeg");
        setStage("captured");
      })
      .catch(() => {
        setPhotoError("invalid_image");
        setStage("captured");
      });
  };

  const reset = () => {
    setStage("idle");
    setPhotoUri(null);
    setPhotoBase64(null);
    setPhotoMimeType(null);
    setPhotoError(null);
    setHint("");
    setMatches([]);
    setExpanded(false);
    setNextCursor(null);
    visualSearchMutation.reset();
  };

  const onAnalyze = () => {
    setStage("analyzing");
    visualSearchMutation.mutate({ radius: radiusKm });
  };

  const radiusPicker = (
    <Select
      label={t("camera.searchRadius")}
      value={String(radiusKm)}
      disabled={visualSearchMutation.isPending}
      options={[5, 10, 20, 50].map((km) => ({ label: `${km} km`, value: String(km) }))}
      onChange={(value) => {
        const radius = Number(value);
        setRadiusKm(radius);
        if (stage === "results") {
          setStage("analyzing");
          visualSearchMutation.mutate({ radius });
        }
      }}
    />
  );

  const onPressMatch = (m: VisualMatch) => {
    const stub: PublicShop = {
      id: m.shopId,
      sellerId: "",
      name: m.shopName,
      marketName: m.shopMarketName,
      stallInfo: null,
      longitude: 0,
      latitude: 0,
      isOpen: m.shopIsOpen,
      ratingAvg: 0,
      ratingCount: 0,
      distanceMeters: m.distanceMeters,
      productCount: 0,
      previewProducts: [
        { id: m.id, name: m.name, price: m.price, photo: m.photo },
      ],
    };
    setOpenShop(stub);
  };

  // -------- Renderers per stage --------

  const renderIdle = () => (
    <View style={styles.idleWrap}>
      <View style={styles.heroWrap}>
        <LinearGradient
          colors={[colors.primary, colors.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.heroCircle, { shadowColor: colors.shadow }]}
        >
          <Feather name="camera" size={64} color={colors.primaryForeground} />
        </LinearGradient>
      </View>

      <Text style={[styles.title, { color: colors.foreground }]}>
        {t("camera.title")}
      </Text>
      <Text style={[styles.body, { color: colors.mutedForeground }]}>
        {t("camera.subtitle")}
      </Text>

      <View style={{ height: 24 }} />

      <Button
        title={
          Platform.OS === "web"
            ? t("camera.uploadPhoto")
            : t("camera.takePhoto")
        }
        size="lg"
        fullWidth
        onPress={launchCamera}
        icon={<Feather name="camera" size={20} color={colors.primaryForeground} />}
      />
      {Platform.OS !== "web" && (
        <>
          <View style={{ height: 12 }} />
          <Button
            title={t("camera.pickGallery")}
            size="lg"
            variant="outline"
            fullWidth
            onPress={launchGallery}
            icon={<Feather name="image" size={20} color={colors.primary} />}
          />
        </>
      )}

      {Platform.OS === "web" && (
        // Hidden native file input — programmatic-only.
        // @ts-ignore — DOM-only props
        <input
          ref={fileInputRef as any}
          type="file"
          accept="image/*"
          // eslint-disable-next-line react/no-unknown-property
          capture="environment"
          onChange={onWebFileChange as any}
          style={{ display: "none" }}
        />
      )}
    </View>
  );

  const renderCaptured = (analyzing: boolean) => (
    <KeyboardAwareScrollViewCompat
      style={styles.capturedScroll}
      contentContainerStyle={styles.capturedScrollContent}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      bottomOffset={20}
    >
      <View style={styles.capturedWrap}>
        {radiusPicker}
        {photoUri && (
          <Image source={{ uri: photoUri }} style={styles.previewImg} />
        )}
        <Text style={[styles.label, { color: colors.foreground, marginTop: 16 }]}>
          {t("camera.hintLabel")}
        </Text>
        <Text
          style={[styles.labelHelp, { color: colors.mutedForeground }]}
        >
          {t("camera.hintHelp")}
        </Text>
        <TextInput
          value={hint}
          onChangeText={setHint}
          placeholder={t("camera.hintPlaceholder")}
          placeholderTextColor={colors.mutedForeground}
          editable={!analyzing}
          style={[
            styles.hintInput,
            {
              backgroundColor: colors.muted,
              color: colors.foreground,
              borderColor: colors.border,
            },
          ]}
        />

        {(photoError || visualSearchMutation.isError) && (
          <Text style={[styles.errorText, { color: colors.destructive }]}>
            {photoError
              ? t("camera.invalidImage")
              : visualSearchMutation.error instanceof VisualSearchError
                ? t(`camera.${visualSearchMutation.error.code}`)
                : t("camera.analyzeError")}
          </Text>
        )}

        <View style={{ height: 16 }} />
        <Button
          title={analyzing ? t("camera.analyzing") : t("camera.analyze")}
          size="lg"
          fullWidth
          onPress={onAnalyze}
          disabled={analyzing || !center || !photoBase64 || !!photoError}
          icon={
            analyzing ? (
              <ActivityIndicator size="small" color={colors.primaryForeground} />
            ) : (
              <Feather name="zap" size={20} color={colors.primaryForeground} />
            )
          }
        />
        <View style={{ height: 8 }} />
        <Button
          title={t("camera.retake")}
          variant="ghost"
          fullWidth
          onPress={reset}
          disabled={analyzing}
          icon={<Feather name="refresh-ccw" size={18} color={colors.primary} />}
        />
      </View>
    </KeyboardAwareScrollViewCompat>
  );

  const renderSearchActions = () => (
    <View style={{ gap: 12, padding: 20 }}>
      {visualSearchMutation.isPending ? (
        <View style={{ alignItems: "center", gap: 8 }}>
          <ActivityIndicator color={colors.primary} />
          <Text style={{ color: colors.mutedForeground }}>{t("search.searching")}</Text>
        </View>
      ) : visualSearchMutation.isError ? (
        <>
          <Text style={{ color: colors.destructive }}>{t("camera.analyzeError")}</Text>
          <Button
            title={t("search.retry")}
            onPress={() => {
              if (visualSearchMutation.variables) visualSearchMutation.mutate(visualSearchMutation.variables);
            }}
          />
        </>
      ) : (
        <>
          {nextCursor && (
            <Button
              title={t(expanded ? "camera.searchMoreCatalog" : "camera.searchMoreNearby")}
              variant="outline"
              onPress={() => visualSearchMutation.mutate({
                radius: radiusKm,
                scope: expanded ? "all" : undefined,
                cursor: nextCursor,
              })}
            />
          )}
          {!expanded && matches.length === 0 && (
            <>
              <Text style={{ color: colors.mutedForeground, textAlign: "center" }}>
                {t("search.expandHint", { radius: radiusKm })}
              </Text>
              <Button
                title={t("search.expandSearch")}
                onPress={() => visualSearchMutation.mutate({ radius: radiusKm, scope: "all" })}
                icon={<Feather name="globe" size={18} color={colors.primaryForeground} />}
              />
            </>
          )}
        </>
      )}
    </View>
  );

  const renderResults = () => (
    <View style={{ flex: 1 }}>
      <View style={styles.resultsHeader}>
        {photoUri && (
          <Image source={{ uri: photoUri }} style={styles.resultsThumb} />
        )}
        <View style={{ flex: 1 }}>
          <Text style={[styles.resultsTitle, { color: colors.foreground }]}>
            {matches.length > 0
              ? t("camera.matchesCount", { count: matches.length })
              : t("camera.noMatchesTitle")}
          </Text>
          <Text
            style={[styles.resultsSubtitle, { color: colors.mutedForeground }]}
          >
            {t("camera.withinRadius", { radius: radiusKm })}
          </Text>
        </View>
        <TouchableOpacity onPress={reset} disabled={visualSearchMutation.isPending} style={styles.iconBtn} hitSlop={8}>
          <Feather name="x" size={20} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: 20 }}>{radiusPicker}</View>
      {expanded && (
        <View style={{ gap: 8, paddingHorizontal: 20 }}>
          <Text style={{ color: colors.foreground, fontWeight: "700" }}>{t("search.expandedTitle")}</Text>
          <Text style={{ color: colors.mutedForeground }}>{t("search.expandedHint", { radius: radiusKm })}</Text>
          <Button
            title={t("search.backToNearby")}
            variant="ghost"
            disabled={visualSearchMutation.isPending}
            onPress={onAnalyze}
          />
        </View>
      )}
      {matches.length === 0 ? (
        <ScrollView contentContainerStyle={styles.emptyResults}>
          <Feather name="image" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            {t("camera.noMatches")}
          </Text>
          <Text
            style={[styles.emptyText, { color: colors.mutedForeground }]}
          >
            {t(nextCursor ? "camera.noBatchMatches" : expanded ? "search.noExpandedResults" : "camera.noMatchesHint")}
          </Text>
          {renderSearchActions()}
        </ScrollView>
      ) : (
        <FlatList
          data={matches}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListFooterComponent={renderSearchActions()}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onPressMatch(item)}
              style={({ pressed }) => [
                styles.matchCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              {item.photo ? (
                <ProductPhoto shopId={item.shopId} productId={item.id} source={{ uri: item.photo }} style={styles.matchThumb} />
              ) : (
                <View
                  style={[
                    styles.matchThumb,
                    styles.matchThumbFallback,
                    { backgroundColor: colors.muted },
                  ]}
                >
                  <Feather
                    name="package"
                    size={22}
                    color={colors.mutedForeground}
                  />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <View style={styles.matchTopRow}>
                  {item.brand && (
                    <Text
                      style={[
                        styles.matchBrand,
                        { color: colors.mutedForeground },
                      ]}
                      numberOfLines={1}
                    >
                      {item.brand}
                    </Text>
                  )}
                  <View
                    style={[
                      styles.confidencePill,
                      { backgroundColor: colors.primary + "22" },
                    ]}
                  >
                    <Text
                      style={[
                        styles.confidenceText,
                        { color: colors.primary },
                      ]}
                    >
                      {t("camera.matchPercent", { percent: Math.round(item.confidence * 100) })}
                    </Text>
                  </View>
                </View>
                <Text
                  style={[styles.matchName, { color: colors.foreground }]}
                  numberOfLines={2}
                >
                  {item.name}
                </Text>
                <View style={styles.matchMetaRow}>
                  <Text style={[styles.matchPrice, { color: colors.primary }]}>
                    {formatPrice(item.price, item.currency)}
                  </Text>
                  <Text
                    style={[styles.dotSep, { color: colors.mutedForeground }]}
                  >
                    ·
                  </Text>
                  <Text
                    style={[styles.matchShop, { color: colors.foreground }]}
                    numberOfLines={1}
                  >
                    {item.shopName}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.matchDistance,
                    { color: colors.mutedForeground },
                  ]}
                >
                  {formatDistance(item.distanceMeters)}
                  {item.shopIsOpen
                    ? `  ·  ${t("shop.openNow")}`
                    : `  ·  ${t("shop.closed")}`}
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={colors.mutedForeground}
              />
            </Pressable>
          )}
        />
      )}
    </View>
  );

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      {stage === "idle" && renderIdle()}
      {stage === "captured" && renderCaptured(false)}
      {stage === "analyzing" && renderCaptured(true)}
      {stage === "results" && renderResults()}

      <ShopBottomSheet shop={openShop} onClose={() => setOpenShop(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20 },
  idleWrap: { flex: 1, paddingTop: 12 },
  heroWrap: { alignItems: "center", marginTop: 12, marginBottom: 24 },
  heroCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 6,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 10,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    paddingHorizontal: 8,
  },

  capturedScroll: { flex: 1 },
  capturedScrollContent: { flexGrow: 1, paddingBottom: 24 },
  capturedWrap: { paddingTop: 4 },
  previewImg: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 14,
    backgroundColor: "#000",
  },
  label: { fontSize: 14, fontWeight: "700" },
  labelHelp: { fontSize: 12, marginTop: 2, marginBottom: 8 },
  hintInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  errorText: { fontSize: 13, marginTop: 12, fontWeight: "600" },

  resultsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  resultsThumb: { width: 48, height: 48, borderRadius: 8 },
  resultsTitle: { fontSize: 16, fontWeight: "700" },
  resultsSubtitle: { fontSize: 12, marginTop: 2 },
  iconBtn: { padding: 8 },
  emptyResults: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 24, paddingVertical: 16 },
  emptyTitle: { fontSize: 16, fontWeight: "700", textAlign: "center" },
  emptyText: { fontSize: 13, textAlign: "center", lineHeight: 18 },
  matchCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  matchThumb: { width: 64, height: 64, borderRadius: 10 },
  matchThumbFallback: { alignItems: "center", justifyContent: "center" },
  matchTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 2,
  },
  matchBrand: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    flex: 1,
  },
  confidencePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  confidenceText: { fontSize: 11, fontWeight: "700" },
  matchName: { fontSize: 14, fontWeight: "700", lineHeight: 18 },
  matchMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
    flexWrap: "wrap",
  },
  matchPrice: { fontSize: 14, fontWeight: "700" },
  matchShop: { fontSize: 12, flexShrink: 1 },
  dotSep: { fontSize: 13 },
  matchDistance: { fontSize: 11, marginTop: 2 },
});
