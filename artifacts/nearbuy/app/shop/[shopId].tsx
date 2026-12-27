import React, { useState } from "react";
import { useCurrency } from "@/contexts/CurrencyContext";
import { CurrencyConversionNote, CurrencyPreference } from "@/components/CurrencyPreference";
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAuth } from "@clerk/expo";
import { getGetMyAgeVerificationQueryKey, type AgeVerificationStatus, useGetMyAgeVerification } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { Button } from "@/components/ui/Button";
import { fetchShopDetail } from "@/lib/api/shops";
import { fetchProviderDetail } from "@/lib/api/providers";
import { ShopReviewsSection } from "@/components/ShopReviewsSection";
import { chatShopHref } from "@/lib/chatItemContext";
import { BrandPhoto } from "@/components/BrandPhoto";
import { ZoomablePhoto } from "@/components/ZoomablePhoto";
import { ShopProductFilters, useShopProductFilters } from "@/components/ShopProductFilters";
import { ShopCatalog } from "@/components/ShopCatalog";
import { FavoriteShopButton } from "@/components/FavoriteShopButton";
import { AgeVerificationModal } from "@/components/AgeVerificationModal";
import { CatalogReportModal } from "@/components/CatalogReportModal";
import type { CatalogProduct } from "@/components/ShopCatalog";

type SocialNetwork = "instagram" | "tiktok" | "facebook";
type ReportTarget = {
  targetType: "product" | "shop";
  targetId: string;
  targetName: string;
  shopName?: string | null;
};

const SOCIAL_LINK_HOSTS: Record<SocialNetwork, ReadonlySet<string>> = {
  instagram: new Set(["instagram.com", "www.instagram.com"]),
  tiktok: new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com"]),
  facebook: new Set([
    "facebook.com",
    "www.facebook.com",
    "m.facebook.com",
    "fb.com",
    "www.fb.com",
  ]),
};

function isValidSocialUrl(network: SocialNetwork, value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      SOCIAL_LINK_HOSTS[network].has(url.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

export default function ShopDetails() {
  const { shopId } = useLocalSearchParams<{ shopId: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const [ageModalOpen, setAgeModalOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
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
    enabled: !!shopId,
  });
  const shop = detail.data?.shop;
  const productFilters = useShopProductFilters(detail.data?.products ?? [], shopId);
  const hasServices = shop?.kind === "services" || shop?.kind === "hybrid";
  const provider = useQuery({
    queryKey: ["provider-detail", shopId],
    queryFn: ({ signal }) => fetchProviderDetail(shopId, { signal }),
    enabled: !!shopId && hasServices,
    refetchInterval: 30_000,
  });
  const profile = provider.data?.provider;
  const { formatPrice } = useCurrency();
  const text = { color: colors.foreground };
  const muted = { color: colors.mutedForeground };
  const card = [styles.card, { backgroundColor: colors.card, borderColor: colors.border }];
  const socialLinks: { network: SocialNetwork; url: string }[] = shop
    ? (
        [
          ["instagram", shop.socialLinks?.instagram],
          ["tiktok", shop.socialLinks?.tiktok],
          ["facebook", shop.socialLinks?.facebook],
        ] as const
      )
        .filter(
          (entry): entry is readonly [SocialNetwork, string] =>
            typeof entry[1] === "string" &&
            isValidSocialUrl(entry[0], entry[1]),
        )
        .map(([network, url]) => ({ network, url }))
    : [];

  const openSocialPage = (network: SocialNetwork, url: string) => {
    if (!isValidSocialUrl(network, url)) {
      Alert.alert(t("shopSocial.openError"));
      return;
    }
    void Linking.openURL(url).catch(() =>
      Alert.alert(t("shopSocial.openError")),
    );
  };

  const openAgeRestrictedProduct = () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push({
        pathname: "/(auth)/sign-in",
        params: { next: `/shop/${shopId}` },
      } as never);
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

  const openReport = (target: ReportTarget) => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push({
        pathname: "/(auth)/sign-in",
        params: { next: `/shop/${shopId}` },
      } as never);
      return;
    }
    setReportTarget(target);
  };

  const handleAgeVerification = (result: AgeVerificationStatus) => {
    queryClient.setQueryData(ageQueryKey, result);
    setAgeModalOpen(false);
    if (result.result === "adult") {
      Alert.alert(t("ageGate.title"), t("ageGate.approved"));
      void queryClient.invalidateQueries({ queryKey: shopQueryKey });
    } else {
      Alert.alert(t("ageGate.title"), t("ageGate.underage"));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: shop?.name ?? t("shopDetails.title") }} />
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: insets.bottom + 24 }}>
        <View style={styles.shopIntro}>
          <View style={[styles.topBar, styles.topBarInset, { paddingTop: insets.top + 12 }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.back")}
              testID="shop-back"
              onPress={() => router.canGoBack() ? router.back() : router.replace("/")}
              style={({ pressed }) => [
                styles.back,
                {
                  backgroundColor: colors.secondary,
                  borderColor: colors.secondary,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <Feather name="arrow-left" size={18} color={colors.secondaryForeground} />
              <Text style={[styles.backText, { color: colors.secondaryForeground }]}>{t("common.back")}</Text>
            </Pressable>
            {shop && <CurrencyPreference compact showDetails={false} currencyCode={shop.currency?.code} />}
          </View>
          <View style={[styles.hero, { backgroundColor: colors.primary }]}>
            {detail.isLoading ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : detail.isError || !shop ? (
              <View style={[styles.errorPanel, { backgroundColor: colors.card }]}>
                <Text style={text}>{t("shopDetails.unavailable")}</Text>
                <Button title={t("common.retry")} onPress={() => detail.refetch()} />
              </View>
            ) : (
              <View style={styles.identityRow}>
                <View style={[styles.brandPhotoRing, { borderColor: colors.primaryForeground }]}>
                  <BrandPhoto uri={shop.brandPhotoUrl} name={shop.name} size={60} style={{ borderRadius: 16 }} />
                </View>
                <View style={styles.identityContent}>
                  <Text style={[styles.title, { color: colors.primaryForeground }]} numberOfLines={2}>{shop.name}</Text>
                  <View style={styles.chips}>
                    <View style={[styles.chip, { backgroundColor: colors.secondary }]}>
                      <View style={[styles.dot, { backgroundColor: shop.isOpen ? colors.success : colors.mutedForeground }]} />
                      <Text style={[styles.chipText, { color: colors.secondaryForeground }]}>{t(shop.isOpen ? "shop.openNow" : "shop.closed")}</Text>
                    </View>
                    <View style={[styles.chip, { backgroundColor: colors.secondary }]}>
                      <Feather name="star" size={13} color={colors.secondaryForeground} />
                      <Text style={[styles.chipText, { color: colors.secondaryForeground }]}>
                        {shop.ratingCount === 0
                          ? t("shopDetails.noReviews")
                          : t("shopDetails.rating", { rating: shop.ratingAvg.toFixed(1), count: shop.ratingCount })}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            )}
          </View>
          {!!shop && !detail.isError && (
            <View style={styles.contactPanel}>
              {!!(shop.marketName || shop.stallInfo) && (
                <Text style={[styles.heroSubtext, { color: colors.mutedForeground }]} numberOfLines={2}>
                  {[shop.marketName, shop.stallInfo].filter(Boolean).join(" · ")}
                </Text>
              )}
              {!!shop.fulfillment && (
                <View style={styles.infoRow}>
                  <Feather name="truck" size={15} color={colors.primary} />
                  <Text style={[styles.infoText, { color: colors.foreground }]} numberOfLines={2}>
                    {t(`shopDetails.${shop.fulfillment}`)}
                    {shop.fulfillment !== "pickup_only" && shop.deliveryRadiusKm != null ? ` · ${t("shopDetails.deliveryRadius", { km: shop.deliveryRadiusKm })}` : ""}
                  </Text>
                </View>
              )}
              <View style={styles.actions}>
                <FavoriteShopButton shopId={shop.id} name={shop.name} compact />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Button title={t("shop.directions")} variant="secondary" size="sm" numberOfLines={1} fullWidth icon={<Feather name="navigation" size={16} color={colors.secondaryForeground} />} onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${shop.latitude},${shop.longitude}`)} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Button title={t("shop.chatShort")} accessibilityLabel={t("shop.chat")} variant="secondary" size="sm" numberOfLines={1} fullWidth icon={<Feather name="message-circle" size={16} color={colors.secondaryForeground} />} onPress={() => router.push(chatShopHref(shop.id) as never)} />
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("reports.reportShop")}
                testID="shop-report"
                onPress={() => openReport({
                  targetType: "shop",
                  targetId: shop.id,
                  targetName: shop.name,
                })}
                style={({ pressed }) => [
                  styles.reportShop,
                  {
                    backgroundColor: colors.accent,
                    borderColor: colors.border,
                    opacity: pressed ? 0.76 : 1,
                  },
                ]}
              >
                <Feather name="flag" size={15} color={colors.accentForeground} />
                <Text style={{ color: colors.accentForeground, fontSize: 12, fontWeight: "600" }}>
                  {t("reports.reportShop")}
                </Text>
              </Pressable>
              {socialLinks.length > 0 && (
                <View style={styles.socialSection}>
                  <Text style={[styles.socialCaption, { color: colors.foreground }]}>{t("shopSocial.follow")}</Text>
                  <View style={styles.socialLinks}>
                    {socialLinks.map(({ network, url }) => (
                      <Pressable
                        key={network}
                        accessibilityRole="link"
                        accessibilityLabel={t("shopSocial.openPlatform", { platform: t(`shopSocial.${network}`) })}
                        testID={`shop-social-${network}`}
                        onPress={() => openSocialPage(network, url)}
                        style={({ pressed }) => [
                          styles.socialLink,
                          { backgroundColor: colors.secondary, opacity: pressed ? 0.78 : 1 },
                        ]}
                      >
                        <Feather name="external-link" size={14} color={colors.secondaryForeground} />
                        <Text style={[styles.socialLinkText, { color: colors.secondaryForeground }]}>{t(`shopSocial.${network}`)}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}
        </View>
        {!!shop && !detail.isError && (
          <View style={styles.detailSections}>
              <ShopCatalog
                shopId={shop.id}
                returnTo={`/shop/${shop.id}`}
                currency={shop.currency}
                products={detail.data?.products ?? []}
                filteredProducts={productFilters.filtered}
                services={provider.data?.services ?? []}
                productFiltersSlot={detail.data?.products.length ? <ShopProductFilters key={shop.id}
                  products={detail.data.products} {...productFilters} /> : null}
                selectedCategoryId={productFilters.filters.category}
                onSelectCategory={(category) => productFilters.setFilters(current => ({ ...current, category }))}
                formatPrice={formatPrice}
                onAskProduct={(item) => router.push(chatShopHref(shop.id, { kind: "product", id: item.id, name: item.name }) as never)}
                onAskService={(item) => router.push(chatShopHref(shop.id, { kind: "service", id: item.id, name: item.title }) as never)}
                onAccessAgeRestrictedProduct={(_item: CatalogProduct) => openAgeRestrictedProduct()}
                onReportProduct={(item) => openReport({
                  targetType: "product",
                  targetId: item.id,
                  targetName: item.ageRedacted ? t("ageGate.hiddenProduct") : item.name,
                  shopName: shop.name,
                })}
              />
              <CurrencyConversionNote />
              {hasServices && (
                <View style={card}>
                  <Text style={[styles.heading, text]}>{t("provider.aboutTitle")}</Text>
                  {provider.isLoading ? <ActivityIndicator color={colors.primary} /> :
                    provider.isError ? <Button title={t("common.retry")} onPress={() => provider.refetch()} /> : (
                      <>
                        {!!profile?.photoUrl && <ZoomablePhoto source={{ uri: profile.photoUrl }} photos={profile.portfolioPhotos} style={styles.photo} />}
                        <Text style={text}>{profile?.bio || t("provider.noBio")}</Text>
                        {profile?.yearsExperience != null && <Text style={muted}>{t("provider.yearsExperience", { count: profile.yearsExperience })}</Text>}
                        {profile?.serviceRadiusKm != null && <Text style={muted}>{t("provider.radiusLabel", { km: profile.serviceRadiusKm })}</Text>}
                        {!!profile?.certifications.length && <Text style={text}>{profile.certifications.join(" · ")}</Text>}
                        {profile?.portfolioPhotos.map(uri => <ZoomablePhoto key={uri} source={{ uri }} photos={profile.portfolioPhotos} style={styles.photo} />)}
                        <Button title={t("provider.openProfile")} variant="outline" onPress={() => router.push(`/provider/${shop.id}`)} />
                      </>
                    )}
                </View>
              )}
              <ShopReviewsSection
                shopId={shop.id}
                shopName={shop.name}
                ratingAvg={shop.ratingAvg}
                ratingCount={shop.ratingCount}
                returnTo={`/shop/${shop.id}`}
              />
          </View>
        )}
      </ScrollView>
      {ageModalOpen ? (
        <AgeVerificationModal
          onClose={() => setAgeModalOpen(false)}
          onComplete={handleAgeVerification}
        />
      ) : null}
      {reportTarget ? (
        <CatalogReportModal
          key={`${reportTarget.targetType}:${reportTarget.targetId}`}
          target={reportTarget}
          onClose={() => setReportTarget(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderWidth: 1, borderRadius: 18, gap: 12 },
  shopIntro: { gap: 12 },
  title: { fontSize: 25, lineHeight: 30, fontWeight: "800", letterSpacing: -0.4 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  topBarInset: { paddingHorizontal: 20 },
  back: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1 },
  backText: { fontSize: 15, fontWeight: "600" },
  hero: { marginHorizontal: 16, paddingHorizontal: 16, paddingVertical: 16, gap: 12, borderRadius: 28 },
  errorPanel: { borderRadius: 18, padding: 16, gap: 12 },
  identityRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  identityContent: { flex: 1, minWidth: 0, gap: 4 },
  brandPhotoRing: { borderRadius: 20, borderWidth: 2, padding: 3 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 5, paddingHorizontal: 8, borderRadius: 999 },
  chipText: { fontSize: 13, fontWeight: "600" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  infoText: { fontSize: 15, flex: 1, lineHeight: 20 },
  heroSubtext: { fontSize: 13, lineHeight: 18, opacity: 0.92 },
  actions: { flexDirection: "row", gap: 8, marginTop: 1 },
  contactPanel: { gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 2 },
  reportShop: { minHeight: 40, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1 },
  socialSection: { gap: 8 },
  socialCaption: { fontSize: 13, fontWeight: "700" },
  socialLinks: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  socialLink: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 12, borderRadius: 999 },
  socialLinkText: { fontSize: 13, fontWeight: "700" },
  detailSections: { gap: 16, paddingHorizontal: 20 },
  price: { fontSize: 18, fontWeight: "800" },
  heading: { fontSize: 18, fontWeight: "700" },
  section: { fontSize: 20, fontWeight: "800", marginTop: 8 },
  photo: { width: "100%", height: 210, borderRadius: 12, resizeMode: "cover" },
});
