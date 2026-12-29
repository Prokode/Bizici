import React, { useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Feather, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/useColors";
import { ProductGallery } from "@/components/ProductGallery";
import { Button } from "@/components/ui/Button";
import { PaginationControls } from "@/components/PaginationControls";
import { useCatalogLikes } from "@/lib/useCatalogLikes";
import type { ShopCurrency } from "@/lib/currency";
import { filterCatalogCategory, sortCatalogMostLiked, sortCatalogNewest } from "@/lib/catalogSections";

export type CatalogProduct = {
  id: string; name: string; description?: string | null; brand?: string | null;
  price: number; photos: string[]; stockStatus?: "in_stock" | "out_of_stock";
  ageRestricted?: boolean; ageRedacted?: boolean;
  categories?: { id: string; name: string }[]; createdAt?: string | null;
};
export type CatalogService = {
  id: string; title: string; description?: string | null; price: number | null;
  pricingType: "fixed" | "hourly" | "quote"; photos: string[];
  durationMinutes?: number | null; categories: { id: string; name: string }[];
  pricingOptions?: { label?: string | null; durationMinutes: number; price: number }[];
  effectiveServiceLocation?: "at_shop" | "at_customer" | "both"; createdAt?: string | null;
};

type Props = {
  shopId: string;
  returnTo: string;
  currency?: ShopCurrency | null;
  products?: CatalogProduct[];
  filteredProducts?: CatalogProduct[];
  services?: CatalogService[];
  productFiltersSlot?: React.ReactNode;
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  formatPrice: (minor: number, currency?: ShopCurrency | null) => string;
  onOpenProduct?: (item: CatalogProduct) => void;
  onAskService?: (item: CatalogService) => void;
};

export function ShopCatalog({
  shopId, returnTo, currency, products = [], filteredProducts = products, services = [], productFiltersSlot, selectedCategoryId,
  onSelectCategory, formatPrice, onOpenProduct, onAskService,
}: Props) {
  const colors = useColors();
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const likes = useCatalogLikes(shopId, returnTo);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [productPage, setProductPage] = useState(1);
  const [servicePage, setServicePage] = useState(1);
  const browseableProducts = useMemo(
    () => products.filter((item) => item.ageRedacted !== true),
    [products],
  );
  const categories = useMemo(() => {
    const map = new Map<string, string>();
    [...browseableProducts.flatMap((item) => item.categories ?? []), ...services.flatMap((item) => item.categories ?? [])]
      .forEach((category) => map.set(category.id, category.name));
    return [...map].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [browseableProducts, services]);
  const newestProducts = sortCatalogNewest(browseableProducts).slice(0, 10);
  const newestServices = sortCatalogNewest(services).slice(0, 10);
  const likedProducts = sortCatalogMostLiked(browseableProducts, (item) => likes.getLike("product", item.id)).slice(0, 10);
  const likedServices = sortCatalogMostLiked(services, (item) => likes.getLike("service", item.id)).slice(0, 10);
  const visibleProducts = filterCatalogCategory(filteredProducts, selectedCategoryId);
  const visibleServices = filterCatalogCategory(services, selectedCategoryId);
  const muted = { color: colors.mutedForeground };
  const featuredCardWidth = Math.max(220, Math.min(340, windowWidth - 64));

  const section = (
    title: string,
    kind: "product" | "service",
    items: (CatalogProduct | CatalogService)[],
    horizontal = true,
    popular = false,
    pagination?: { page: number; onPageChange: (page: number) => void; testID: string },
  ) => {
    const totalPages = Math.max(1, Math.ceil(items.length / 10));
    const page = Math.min(pagination?.page ?? 1, totalPages);
    const pageItems = pagination ? items.slice((page - 1) * 10, page * 10) : items;
    return (
      <View style={styles.section} key={`${kind}-${title}`}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
        {items.length ? (
          horizontal ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {pageItems.map((item) => renderCard(item as CatalogProduct & CatalogService, kind, true))}
          </ScrollView> : <View style={styles.grid}>{pageItems.map((item) => renderCard(item as CatalogProduct & CatalogService, kind, false))}</View>
        ) : null}
        {pagination ? (
          <PaginationControls
            page={page}
            totalPages={totalPages}
            onPageChange={pagination.onPageChange}
            testID={pagination.testID}
          />
        ) : null}
        {!items.length && popular && !likes.isLoading && !likes.isError ? (
          <Text style={[styles.emptyHint, muted]}>{t("catalog.noLikes")}</Text>
        ) : null}
      </View>
    );
  };

  function renderCard(item: CatalogProduct & CatalogService, kind: "product" | "service", compact: boolean) {
    const product = kind === "product";
    const catalogProduct = product ? item as CatalogProduct : null;
    const redacted = catalogProduct?.ageRedacted === true;
    const title = product
      ? redacted ? t("ageGate.hiddenProduct") : item.name
      : item.title;
    const itemKey = `${kind}:${item.id}`;
    const like = likes.getLike(kind, item.id);
    const offers = product ? [] : item.pricingOptions ?? [];
    const amount = product
      ? formatPrice(item.price, currency)
      : item.pricingType === "quote" ? t("search.onQuote")
        : item.price == null ? "—"
          : item.pricingType === "hourly" ? t("search.hourlyPrice", { price: formatPrice(item.price * 100, currency) })
            : formatPrice(item.price * 100, currency);
    const price = offers.length > 1 ? t("search.fromPrice", { price: amount }) : amount;
    const open = !!expanded[itemKey];
    const canAsk = !!onAskService;
    const ask = () => onAskService?.(item as CatalogService);
    return <View key={itemKey} style={[
      styles.card,
      { backgroundColor: colors.card, borderColor: colors.border },
      compact ? styles.railCard : styles.gridCard,
    ]}>
      {redacted ? (
        <View style={[styles.restrictedPlaceholder, { backgroundColor: colors.muted }]}>
          <Feather name="lock" size={25} color={colors.primary} />
          <Text style={[styles.restrictedTitle, { color: colors.foreground }]}>{t("ageGate.hiddenProduct")}</Text>
          <Text style={[styles.description, muted]}>{t("ageGate.hiddenSummary")}</Text>
        </View>
      ) : (
        <View style={styles.photoWrap}>
          {item.photos?.length ? (
            <ProductGallery photos={item.photos} label={title} height={compact ? 138 : 132} />
          ) : (
            <View style={[styles.catalogNoPhoto, { height: compact ? 138 : 132, backgroundColor: colors.accent }]}>
              <Feather name="package" size={27} color={colors.primary} />
              <Text style={[styles.catalogNoPhotoText, { color: colors.accentForeground }]}>{t("catalog.noPhoto")}</Text>
            </View>
          )}
        </View>
      )}
      {!product && !redacted && <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(like.likedByMe ? "catalog.unlike" : "catalog.like", { name: title })}
          accessibilityState={{ checked: like.likedByMe, disabled: likes.isPending(kind, item.id) }}
          disabled={likes.isPending(kind, item.id)}
          testID={`catalog-like-${kind}-${item.id}`}
          onPress={() => likes.toggle(kind, item.id)}
          style={({ pressed }) => [styles.heart, { backgroundColor: colors.background, opacity: pressed ? 0.72 : 1 }]}
        >
          <Ionicons name={like.likedByMe ? "heart" : "heart-outline"} size={18} color={like.likedByMe ? colors.primary : colors.foreground} />
          <Text style={[styles.likeCount, { color: colors.foreground }]}>{like.likeCount}</Text>
        </Pressable>
      }
      <View style={styles.titleLine}>
        <Text numberOfLines={2} style={[styles.itemTitle, { color: colors.foreground }]}>{title}</Text>
        {product && catalogProduct?.ageRestricted && !redacted ? (
          <Text style={[styles.ageBadge, { color: colors.primary, borderColor: colors.border }]}>18+</Text>
        ) : null}
      </View>
      {!redacted && product && item.brand ? <Text numberOfLines={1} style={[styles.meta, muted]}>{item.brand}</Text> : null}
      {!!item.categories?.length ? <Text numberOfLines={1} style={[styles.meta, muted]}>{item.categories.map((category) => category.name).join(" · ")}</Text> : null}
      {!redacted && <Text numberOfLines={1} style={[styles.price, { color: colors.primary }]}>{price}</Text>}
      {offers.map((offer, index) => (
        <View key={index} style={styles.offer} testID={`catalog-offer-${item.id}-${index}`}>
          {offer.label ? <Text style={[styles.meta, { color: colors.foreground }]}>{offer.label}</Text> : null}
          <Text style={[styles.description, { color: colors.foreground }]}>
            {t("shopDetails.duration", { minutes: offer.durationMinutes })} · {formatPrice(offer.price * 100, currency)}
          </Text>
        </View>
      ))}
      {!redacted && product && item.stockStatus ? <Text style={[styles.meta, muted]}>{t(item.stockStatus === "in_stock" ? "shopDetails.inStock" : "shopDetails.outOfStock")}</Text> : null}
      {!product && item.effectiveServiceLocation ? <Text style={[styles.meta, muted]}>{t(`catalog.location.${item.effectiveServiceLocation}`)}</Text> : null}
      {!redacted && item.description ? <>
        <Text numberOfLines={open ? undefined : 2} style={[styles.description, muted]}>{item.description}</Text>
        {item.description.length > 72 ? <Pressable accessibilityRole="button" onPress={() => setExpanded((prev) => ({ ...prev, [itemKey]: !open }))} hitSlop={6}>
          <Text style={[styles.more, { color: colors.primary }]}>{t(open ? "catalog.less" : "catalog.more")}</Text>
        </Pressable> : null}
      </> : null}
      {!offers.length && item.durationMinutes != null ? <Text style={[styles.meta, muted]}>{t("shopDetails.duration", { minutes: item.durationMinutes })}</Text> : null}
      {product && onOpenProduct ? (
        <Button
          title={t("catalog.viewProduct")}
          size="sm"
          fullWidth
          onPress={() => onOpenProduct?.(catalogProduct!)}
          testID={`catalog-open-product-${item.id}`}
          style={{ marginTop: 2, borderRadius: 14 }}
        />
      ) : !product && canAsk && !redacted ? <Button
        title={t("askItem.askService")}
        size="sm"
        fullWidth
        numberOfLines={2}
        textStyle={{ fontSize: 13, lineHeight: 16 }}
        icon={<Feather name="message-circle" size={16} color={colors.primaryForeground} />}
        onPress={ask}
        testID={`catalog-ask-${kind}-${item.id}`}
        style={{ marginTop: 2, borderRadius: 14 }}
      /> : null}
    </View>;
  }

  const renderNewestProducts = () => (
    <View style={styles.section} testID="catalog-new-product-carousel">
      <View style={styles.featuredHeading}>
        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            {t("catalog.newProducts")}
          </Text>
        </View>
        <Feather name="arrow-right" size={20} color={colors.primary} />
      </View>
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.featuredRail}
        testID="catalog-new-product-rail"
      >
        {newestProducts.map((item, index) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={t("shopSocial.productOpen", { name: item.name })}
            testID={`catalog-new-product-${item.id}`}
            onPress={() => onOpenProduct?.(item)}
            style={({ pressed }) => [
              styles.featuredCard,
              { width: featuredCardWidth, backgroundColor: colors.muted, opacity: pressed ? 0.9 : 1 },
            ]}
          >
            {item.photos?.[0] ? (
              <Image
                source={{ uri: item.photos[0] }}
                style={styles.featuredImage}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
              />
            ) : (
              <View pointerEvents="none" style={[styles.featuredNoPhoto, { backgroundColor: colors.accent }]}>
                <View style={[styles.noPhotoOrb, styles.noPhotoOrbUpper, { backgroundColor: colors.primary }]} />
                <View style={[styles.noPhotoOrb, styles.noPhotoOrbLower, { backgroundColor: colors.brandNavy }]} />
                <View style={styles.noPhotoContent}>
                  <View style={[styles.noPhotoIcon, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Feather name="shopping-bag" size={30} color={colors.primary} />
                  </View>
                  <View style={[styles.noPhotoLabel, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.noPhotoLabelText, { color: colors.accentForeground }]}>
                      {t("catalog.noPhoto")}
                    </Text>
                  </View>
                </View>
              </View>
            )}
            <LinearGradient
              pointerEvents="none"
              colors={["transparent", "transparent", colors.overlay]}
              locations={[0.2, 0.52, 1]}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.featuredTopRow}>
              <View style={[styles.featuredBadge, { backgroundColor: colors.primary }]}>
                <Text style={[styles.featuredBadgeText, { color: colors.primaryForeground }]}>
                  {t("shopSocial.newArrival")}
                </Text>
              </View>
              <Text style={[styles.featuredIndex, { color: colors.onImage, backgroundColor: colors.overlay }]}>
                {index + 1} / {newestProducts.length}
              </Text>
            </View>
            <View style={styles.featuredInfo}>
              {item.brand ? (
                <Text style={[styles.featuredBrand, { color: colors.onImage }]} numberOfLines={1}>
                  {item.brand}
                </Text>
              ) : null}
              <Text style={[styles.featuredName, { color: colors.onImage }]} numberOfLines={2}>
                {item.name}
              </Text>
              <View style={styles.featuredBottomRow}>
                <Text style={[styles.featuredPrice, { color: colors.onImage }]}>
                  {formatPrice(item.price, currency)}
                </Text>
                  <View style={[styles.featuredAction, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.featuredActionText, { color: colors.primaryForeground }]}>
                    {t("catalog.viewProduct")}
                  </Text>
                    <Feather name="arrow-right" size={15} color={colors.primaryForeground} />
                </View>
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  return <View style={styles.root}>
    {newestProducts.length > 0 ? renderNewestProducts() : null}
    <View style={styles.headingRow}>
      <View><Text style={[styles.catalogTitle, { color: colors.foreground }]}>{t("catalog.title")}</Text>
        <Text style={[styles.catalogSubtitle, muted]}>{t("catalog.subtitle")}</Text></View>
      {(likes.isLoading || likes.isError) ? <Pressable accessibilityRole="button" accessibilityLabel={t("common.retry")} accessibilityState={{ disabled: likes.isLoading }} disabled={likes.isLoading} testID="catalog-likes-retry" onPress={() => likes.refetch()} style={styles.retry}>
        {likes.isLoading ? <View style={styles.loadingLikes}><ActivityIndicator size="small" color={colors.primary} /><Text style={[styles.meta, muted]}>{t("catalog.likesLoading")}</Text></View> :
          <View style={styles.loadingLikes}><Feather name="refresh-cw" size={16} color={colors.primary} /><Text style={[styles.meta, muted]}>{t("catalog.likesError")}</Text></View>}
      </Pressable> : null}
    </View>
    {services.length > 0 && section(t("catalog.newServices"), "service", newestServices)}
    {products.length > 0 && section(t("catalog.mostLikedProducts"), "product", likedProducts, true, true)}
    {services.length > 0 && section(t("catalog.mostLikedServices"), "service", likedServices, true, true)}
    {productFiltersSlot}
    <View style={styles.categoryBlock}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{t("catalog.browse")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {[{ id: "", name: t("catalog.all") }, ...categories].map((category) => {
          const selected = category.id === selectedCategoryId;
          return <Pressable key={category.id || "all"} accessibilityRole="button" accessibilityState={{ selected }}
            testID={`catalog-category-${category.id || "all"}`} onPress={() => {
              onSelectCategory(category.id);
              setProductPage(1);
              setServicePage(1);
            }}
            style={[styles.category, { backgroundColor: selected ? colors.primary : colors.card, borderColor: selected ? colors.primary : colors.border }]}>
            <Text style={{ color: selected ? colors.primaryForeground : colors.foreground, fontSize: 13, fontWeight: "700" }}>{category.name}</Text>
          </Pressable>;
        })}
      </ScrollView>
    </View>
    {products.length > 0 ? section(t("catalog.allProducts"), "product", visibleProducts, false, false, { page: productPage, onPageChange: setProductPage, testID: "shop-products-pagination" }) : null}
    {services.length > 0 ? section(t("catalog.allServices"), "service", visibleServices, false, false, { page: servicePage, onPageChange: setServicePage, testID: "shop-services-pagination" }) : null}
    {(products.length > 0 || services.length > 0) && visibleProducts.length === 0 && visibleServices.length === 0
      ? <Text style={[styles.emptyHint, muted]}>{t("shopProductFilters.noMatches")}</Text> : null}
    {!products.length && !services.length ? <View style={[styles.empty, { backgroundColor: colors.card, borderColor: colors.border }]}><Feather name="grid" size={23} color={colors.mutedForeground} /><Text style={[styles.emptyHint, muted]}>{t("catalog.empty")}</Text></View> : null}
  </View>;
}

const styles = StyleSheet.create({
  root: { gap: 16 },
  headingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  catalogTitle: { fontSize: 23, fontWeight: "800", letterSpacing: -0.4 },
  catalogSubtitle: { fontSize: 13, marginTop: 3 },
  retry: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  loadingLikes: { flexDirection: "row", alignItems: "center", gap: 6 },
  section: { gap: 9 },
  sectionTitle: { fontSize: 17, fontWeight: "800" },
  featuredHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  featuredRail: { gap: 12, paddingRight: 20 },
  featuredCard: { aspectRatio: 1.3, borderRadius: 24, overflow: "hidden", justifyContent: "space-between" },
  featuredImage: { ...StyleSheet.absoluteFillObject },
  featuredNoPhoto: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  noPhotoOrb: { position: "absolute", borderRadius: 999, opacity: 0.17 },
  noPhotoOrbUpper: { width: 210, height: 210, top: -94, left: -42 },
  noPhotoOrbLower: { width: 190, height: 190, bottom: -98, right: -35 },
  noPhotoContent: { alignItems: "center", gap: 10 },
  noPhotoIcon: { width: 68, height: 68, alignItems: "center", justifyContent: "center", borderRadius: 34, borderWidth: 1 },
  noPhotoLabel: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  noPhotoLabelText: { fontSize: 11, fontWeight: "700" },
  featuredTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14 },
  featuredBadge: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  featuredBadgeText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5, textTransform: "uppercase" },
  featuredIndex: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999, fontSize: 11, fontWeight: "700" },
  featuredInfo: { padding: 14, gap: 4 },
  featuredBrand: { fontSize: 11, fontWeight: "700", opacity: 0.9, textTransform: "uppercase" },
  featuredName: { fontSize: 20, lineHeight: 24, fontWeight: "800" },
  featuredBottomRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 5 },
  featuredPrice: { fontSize: 17, fontWeight: "800", flexShrink: 1 },
  featuredAction: { minHeight: 36, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, paddingHorizontal: 11, borderRadius: 999 },
  featuredActionText: { fontSize: 12, fontWeight: "800" },
  rail: { gap: 10, paddingRight: 18 },
  card: { borderWidth: 1, borderRadius: 16, padding: 10, gap: 6, overflow: "hidden" },
  restrictedPlaceholder: { height: 132, borderRadius: 11, alignItems: "center", justifyContent: "center", padding: 14, gap: 7 },
  restrictedTitle: { fontSize: 14, fontWeight: "800", textAlign: "center" },
  titleLine: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  ageBadge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, fontSize: 10, fontWeight: "800" },
  railCard: { width: 214 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  gridCard: { width: "48%", flexGrow: 0, flexBasis: "48%" },
  photoWrap: { position: "relative", borderRadius: 11, overflow: "hidden" },
  catalogNoPhoto: { alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 11 },
  catalogNoPhotoText: { fontSize: 11, fontWeight: "700" },
  heart: { alignSelf: "flex-end", minWidth: 44, height: 44, paddingHorizontal: 8, borderRadius: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  likeCount: { fontSize: 12, fontWeight: "700" },
  itemTitle: { fontSize: 14, lineHeight: 19, fontWeight: "700", minHeight: 36 },
  price: { fontSize: 14, fontWeight: "800" },
  offer: { gap: 2, paddingVertical: 3 },
  meta: { fontSize: 11, lineHeight: 15 },
  description: { fontSize: 12, lineHeight: 17 },
  more: { fontSize: 12, fontWeight: "700", paddingVertical: 3 },
  categoryBlock: { gap: 9 },
  category: { minHeight: 44, paddingHorizontal: 15, borderRadius: 24, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  empty: { borderWidth: 1, borderRadius: 16, padding: 20, alignItems: "center", gap: 8 },
  emptyHint: { fontSize: 13, lineHeight: 18 },
});
