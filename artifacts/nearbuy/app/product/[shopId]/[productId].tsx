import React, { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Feather, Ionicons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@clerk/expo";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { getGetMyAgeVerificationQueryKey, type AgeVerificationStatus, useGetMyAgeVerification } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useCurrency } from "@/contexts/CurrencyContext";
import { Button } from "@/components/ui/Button";
import { ProductGallery } from "@/components/ProductGallery";
import { AgeVerificationModal } from "@/components/AgeVerificationModal";
import { CatalogReportModal } from "@/components/CatalogReportModal";
import { fetchShopDetail } from "@/lib/api/shops";
import { useCatalogLikes } from "@/lib/useCatalogLikes";
import { chatShopHref } from "@/lib/chatItemContext";

type ReportTarget = {
  targetType: "product";
  targetId: string;
  targetName: string;
  shopName: string;
};

export default function ProductDetails() {
  const { shopId = "", productId = "" } = useLocalSearchParams<{ shopId: string; productId: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { formatPrice } = useCurrency();
  const queryClient = useQueryClient();
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const returnTo = `/product/${shopId}/${productId}`;
  const [ageModalOpen, setAgeModalOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [bottomBarHeight, setBottomBarHeight] = useState(96);
  const ageQueryKey = [...getGetMyAgeVerificationQueryKey(), userId ?? "signed-out"];
  const shopQueryKey = ["public-shop", shopId, userId ?? "anonymous"];
  const ageVerification = useGetMyAgeVerification({
    query: {
      enabled: !!isLoaded && !!isSignedIn && !!userId,
      queryKey: ageQueryKey,
      staleTime: 30_000,
    },
  });
  const detail = useQuery({
    queryKey: shopQueryKey,
    queryFn: ({ signal }) => fetchShopDetail(shopId, {
      signal,
      getToken: async () => isSignedIn ? getToken() : null,
    }),
    enabled: !!shopId && !!productId,
  });
  const shop = detail.data?.shop;
  const product = detail.data?.products.find((item) => item.id === productId);
  const likes = useCatalogLikes(shopId, returnTo);
  const restricted = product?.ageRestricted === true || product?.ageRedacted === true;
  const locked = restricted &&
    (ageVerification.data?.result !== "adult" || product?.ageRedacted === true);
  const showProduct = !!product && !locked && product.ageRedacted !== true;

  const requestAgeAccess = () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push({ pathname: "/(auth)/sign-in", params: { next: returnTo } } as never);
      return;
    }
    if (ageVerification.data?.result === "underage") {
      Alert.alert(t("ageGate.title"), t("ageGate.underage"));
      return;
    }
    if (ageVerification.data?.result === "adult") {
      void queryClient.invalidateQueries({ queryKey: shopQueryKey });
      return;
    }
    setAgeModalOpen(true);
  };

  const handleAgeVerification = (result: AgeVerificationStatus) => {
    queryClient.setQueryData(ageQueryKey, result);
    setAgeModalOpen(false);
    if (result.result === "adult") {
      void queryClient.invalidateQueries({ queryKey: shopQueryKey });
    } else {
      Alert.alert(t("ageGate.title"), t("ageGate.underage"));
    }
  };

  const openReport = () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push({ pathname: "/(auth)/sign-in", params: { next: returnTo } } as never);
      return;
    }
    if (!product || !shop) return;
    setReportTarget({ targetType: "product", targetId: product.id, targetName: product.name, shopName: shop.name });
  };

  const askSeller = () => {
    if (!product || !shop) return;
    router.push(chatShopHref(shop.id, { kind: "product", id: product.id, name: product.name }) as never);
  };

  const text = { color: colors.foreground };
  const muted = { color: colors.mutedForeground };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: showProduct ? product?.name : t("productDetails.title") }} />
      {detail.isLoading ? (
        <ScrollView contentContainerStyle={styles.loading}>
          <View style={[styles.skeletonHero, { backgroundColor: colors.muted }]} />
          <View style={[styles.skeletonLine, { backgroundColor: colors.muted, width: "68%" }]} />
          <View style={[styles.skeletonLine, { backgroundColor: colors.muted, width: "42%" }]} />
          <View style={[styles.skeletonBlock, { backgroundColor: colors.muted }]} />
        </ScrollView>
      ) : detail.isError ? (
        <View style={styles.centerState}>
          <Feather name="wifi-off" size={30} color={colors.mutedForeground} />
          <Text style={[styles.stateTitle, text]}>{t("productDetails.loadError")}</Text>
          <Button title={t("common.retry")} onPress={() => void detail.refetch()} testID="product-detail-retry" />
        </View>
      ) : !product || !shop ? (
        <View style={styles.centerState}>
          <Feather name="package" size={30} color={colors.mutedForeground} />
          <Text style={[styles.stateTitle, text]}>{t("productDetails.unavailable")}</Text>
          <Button title={t("productDetails.backToShop")} variant="outline" onPress={() => router.replace(`/shop/${shopId}` as never)} />
        </View>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.content, { paddingBottom: bottomBarHeight + 20 }]}
          >
            <View style={styles.photoStage}>
              {showProduct && product.photos.length ? (
                <ProductGallery photos={product.photos} label={product.name} height={345} showThumbnails />
              ) : (
                <View style={[styles.photoFallback, { backgroundColor: colors.accent }]}>
                  <View style={[styles.fallbackCircle, styles.circleOne, { backgroundColor: colors.primary }]} />
                  <View style={[styles.fallbackCircle, styles.circleTwo, { backgroundColor: colors.brandNavy }]} />
                  <Feather name={locked ? "lock" : "package"} size={48} color={colors.primary} />
                  <Text style={[styles.fallbackCaption, { color: colors.accentForeground }]}>
                    {locked ? t("ageGate.hiddenProduct") : t("catalog.noPhoto")}
                  </Text>
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("common.back")}
                testID="product-detail-back"
                onPress={() => router.canGoBack() ? router.back() : router.replace(`/shop/${shopId}` as never)}
                style={({ pressed }) => [styles.backButton, { backgroundColor: colors.card, opacity: pressed ? 0.72 : 1 }]}
              >
                <Feather name="arrow-left" size={20} color={colors.foreground} />
              </Pressable>
              {showProduct && product.ageRestricted !== true ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(likes.getLike("product", product.id).likedByMe ? "productDetails.removeFavorite" : "productDetails.addFavorite", { name: product.name })}
                  accessibilityState={{ checked: likes.getLike("product", product.id).likedByMe, disabled: likes.isPending("product", product.id) }}
                  disabled={likes.isPending("product", product.id)}
                  testID={`product-detail-like-${product.id}`}
                  onPress={() => likes.toggle("product", product.id)}
                  style={({ pressed }) => [styles.likeButton, { backgroundColor: colors.card, opacity: pressed ? 0.72 : 1 }]}
                >
                  <Ionicons
                    name={likes.getLike("product", product.id).likedByMe ? "heart" : "heart-outline"}
                    size={20}
                    color={likes.getLike("product", product.id).likedByMe ? colors.primary : colors.foreground}
                  />
                  <Text style={[styles.likeCount, text]}>{likes.getLike("product", product.id).likeCount}</Text>
                </Pressable>
              ) : null}
            </View>

            {locked ? (
              <View style={[styles.lockedPanel, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.lockIcon, { backgroundColor: colors.accent }]}>
                  <Feather name="shield" size={21} color={colors.primary} />
                </View>
                <Text style={[styles.title, text]}>{t("ageGate.hiddenProduct")}</Text>
                <Text style={[styles.body, muted]}>{t("ageGate.hiddenSummary")}</Text>
                <Button title={t("ageGate.access")} onPress={requestAgeAccess} testID="product-detail-age-access" />
              </View>
            ) : showProduct ? (
              <>
                <View style={styles.identity}>
                  <View style={styles.nameBlock}>
                    {product.brand ? <Text style={[styles.brand, { color: colors.primary }]}>{product.brand}</Text> : null}
                    <Text style={[styles.title, text]}>{product.name}</Text>
                  </View>
                  {product.ageRestricted ? <Text style={[styles.ageTag, { color: colors.primary, borderColor: colors.border }]}>18+</Text> : null}
                </View>

                <Text style={[styles.price, { color: colors.primary }]}>{formatPrice(product.price, shop.currency)}</Text>
                <View style={styles.availability}>
                  <View style={[styles.stockDot, { backgroundColor: product.stockStatus === "in_stock" ? colors.success : colors.mutedForeground }]} />
                  <Text style={[styles.stockText, muted]}>{t(product.stockStatus === "in_stock" ? "shopDetails.inStock" : "shopDetails.outOfStock")}</Text>
                </View>

                {product.description ? (
                  <View style={styles.section}>
                    <Text style={[styles.sectionTitle, text]}>{t("productDetails.description")}</Text>
                    <Text style={[styles.body, muted]}>{product.description}</Text>
                  </View>
                ) : null}

                {product.colors?.length ? (
                  <View style={styles.section}>
                    <Text style={[styles.sectionTitle, text]}>{t("productDetails.availableColors")}</Text>
                    <View style={styles.pills}>{product.colors.map((color, i) => <View key={`${color}-${i}`} style={[styles.attributePill, { backgroundColor: colors.card, borderColor: colors.border }]}><Text style={[styles.attributeText, text]}>{color}</Text></View>)}</View>
                  </View>
                ) : null}
                {product.sizes?.length ? (
                  <View style={styles.section}>
                    <Text style={[styles.sectionTitle, text]}>{t("productDetails.availableSizes")}</Text>
                    <View style={styles.pills}>{product.sizes.map((size, i) => <View key={`${size}-${i}`} style={[styles.attributePill, { backgroundColor: colors.card, borderColor: colors.border }]}><Text style={[styles.attributeText, text]}>{size}</Text></View>)}</View>
                  </View>
                ) : null}
                {product.categories?.length ? (
                  <View style={styles.pills}>{product.categories.map((category) => <View key={category.id} style={[styles.categoryPill, { backgroundColor: colors.accent }]}><Text style={[styles.categoryText, { color: colors.accentForeground }]}>{category.name}</Text></View>)}</View>
                ) : null}

                <View style={[styles.shopCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={[styles.shopMark, { backgroundColor: colors.secondary }]}><Feather name="shopping-bag" size={18} color={colors.secondaryForeground} /></View>
                  <View style={styles.shopCopy}>
                    <Text style={[styles.shopName, text]} numberOfLines={1}>{shop.name}</Text>
                    {!!shop.marketName || !!shop.stallInfo ? <Text style={[styles.body, muted]} numberOfLines={2}>{[shop.marketName, shop.stallInfo].filter(Boolean).join(" · ")}</Text> : null}
                    {shop.ratingCount > 0 ? (
                      <View style={styles.shopRating}><Feather name="star" size={13} color={colors.warning} /><Text style={[styles.shopRatingText, muted]}>{t("shopDetails.rating", { rating: shop.ratingAvg.toFixed(1), count: shop.ratingCount })}</Text></View>
                    ) : null}
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={t("productDetails.openShop")} testID="product-detail-shop" onPress={() => router.push(`/shop/${shop.id}` as never)} hitSlop={10}>
                    <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
                  </Pressable>
                </View>
                {shop.fulfillment ? (
                  <View style={styles.fulfillment}>
                    <Feather name="map-pin" size={15} color={colors.primary} />
                    <Text style={[styles.body, text]}>
                      {t(`shopDetails.${shop.fulfillment}`)}
                      {shop.fulfillment !== "pickup_only" && shop.deliveryRadiusKm != null ? ` · ${t("shopDetails.deliveryRadius", { km: shop.deliveryRadiusKm })}` : ""}
                    </Text>
                  </View>
                ) : null}
                <Pressable accessibilityRole="button" accessibilityLabel={t("reports.reportProduct")} testID={`product-detail-report-${product.id}`} onPress={openReport} style={styles.reportLink}>
                  <Feather name="flag" size={15} color={colors.mutedForeground} />
                  <Text style={[styles.reportText, muted]}>{t("reports.reportProduct")}</Text>
                </Pressable>
              </>
            ) : null}
          </ScrollView>

          {showProduct ? (
            <View
              onLayout={event => {
                const height = event.nativeEvent.layout.height;
                if (Math.abs(height - bottomBarHeight) > 1) setBottomBarHeight(height);
              }}
              style={[styles.bottomBar, { backgroundColor: colors.background, borderColor: colors.border, paddingBottom: Math.max(insets.bottom, Platform.OS === "web" ? 34 : 12) }]}
            >
              <View style={styles.bottomPrice}>
                <Text style={[styles.bottomCaption, muted]} numberOfLines={2}>{t("productDetails.askSellerHint")}</Text>
                <Text style={[styles.bottomAmount, { color: colors.primary }]}>{formatPrice(product.price, shop.currency)}</Text>
              </View>
              <Button
                title={t("productDetails.askSeller")}
                size="sm"
                numberOfLines={2}
                onPress={askSeller}
                testID="product-detail-ask-seller"
                icon={<Feather name="message-circle" size={16} color={colors.primaryForeground} />}
                style={styles.askButton}
                textStyle={styles.askButtonText}
              />
            </View>
          ) : null}
        </>
      )}
      {ageModalOpen ? <AgeVerificationModal onClose={() => setAgeModalOpen(false)} onComplete={handleAgeVerification} /> : null}
      {reportTarget ? <CatalogReportModal key={`${reportTarget.targetType}:${reportTarget.targetId}`} target={reportTarget} onClose={() => setReportTarget(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: 16, paddingBottom: 24 },
  loading: { padding: 20, gap: 14 },
  skeletonHero: { height: 340, borderRadius: 24 },
  skeletonLine: { height: 18, borderRadius: 9 },
  skeletonBlock: { height: 104, borderRadius: 18, marginTop: 10 },
  centerState: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28, gap: 13 },
  stateTitle: { fontSize: 18, lineHeight: 25, fontWeight: "700", textAlign: "center" },
  photoStage: { marginHorizontal: 0, marginTop: 0, minHeight: 345 },
  photoFallback: { height: 345, alignItems: "center", justifyContent: "center", gap: 12, overflow: "hidden" },
  fallbackCircle: { position: "absolute", borderRadius: 999, opacity: 0.15 },
  circleOne: { width: 220, height: 220, top: -70, left: -40 },
  circleTwo: { width: 190, height: 190, bottom: -85, right: -30 },
  fallbackCaption: { fontSize: 13, fontWeight: "700" },
  backButton: { position: "absolute", top: 14, left: 14, height: 44, width: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  likeButton: { position: "absolute", top: 14, right: 14, minWidth: 54, height: 44, paddingHorizontal: 10, borderRadius: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  likeCount: { fontSize: 13, fontWeight: "700" },
  identity: { paddingHorizontal: 20, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  nameBlock: { flex: 1, gap: 3 },
  brand: { fontSize: 12, lineHeight: 16, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8 },
  title: { fontSize: 25, lineHeight: 31, fontWeight: "800", letterSpacing: -0.5 },
  ageTag: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, fontSize: 11, fontWeight: "800" },
  price: { paddingHorizontal: 20, fontSize: 24, lineHeight: 30, fontWeight: "800" },
  availability: { paddingHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 7 },
  stockDot: { width: 8, height: 8, borderRadius: 4 },
  stockText: { fontSize: 13, fontWeight: "600" },
  section: { gap: 7, paddingHorizontal: 20 },
  sectionTitle: { fontSize: 16, fontWeight: "800" },
  body: { fontSize: 14, lineHeight: 21 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 20 },
  attributePill: { minHeight: 36, paddingHorizontal: 13, borderWidth: 1, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  attributeText: { fontSize: 13, fontWeight: "600" },
  categoryPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  categoryText: { fontSize: 11, fontWeight: "700" },
  shopCard: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 20, padding: 14, borderWidth: 1, borderRadius: 18 },
  shopMark: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  shopCopy: { flex: 1, minWidth: 0, gap: 3 },
  shopName: { fontSize: 15, fontWeight: "800" },
  shopRating: { flexDirection: "row", alignItems: "center", gap: 5 },
  shopRatingText: { fontSize: 11, fontWeight: "600" },
  fulfillment: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20 },
  reportLink: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, minHeight: 44, marginHorizontal: 20, paddingHorizontal: 4 },
  reportText: { fontSize: 13, fontWeight: "600" },
  lockedPanel: { marginHorizontal: 20, marginTop: 4, padding: 20, borderWidth: 1, borderRadius: 20, alignItems: "center", gap: 10 },
  lockIcon: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopWidth: 1, paddingHorizontal: 18, paddingTop: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  bottomPrice: { minWidth: 0, flex: 1, gap: 2 },
  bottomCaption: { fontSize: 10, lineHeight: 14 },
  bottomAmount: { fontSize: 17, fontWeight: "800" },
  askButton: { width: 156, minHeight: 54, paddingHorizontal: 10, paddingVertical: 8, flexShrink: 0 },
  askButtonText: { fontSize: 13, lineHeight: 16 },
});
