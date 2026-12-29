import React, { useMemo, useState } from "react";
import { ProductGallery } from "@/components/ProductGallery";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Switch,
  Platform,
  Alert,
  ScrollView,
  TextInput,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/useColors";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getListProductsQueryOptions,
  getListProductsQueryKey,
  getGetShopQueryOptions,
  getGetShopSummaryQueryKey,
  useUpdateProduct,
  useDeleteProduct,
  type Product,
} from "@workspace/api-client-react";
import { router } from "expo-router";
import { useShopId } from "@/hooks/useShopId";
import { Feather } from "@expo/vector-icons";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { HeaderSummary } from "@/components/HeaderSummary";
import { PaginationControls } from "@/components/PaginationControls";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { formatShopPrice } from "@/lib/currency";

export default function InventoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { t, i18n } = useTranslation();
  const shopId = useShopId();

  const {
    data: products,
    isLoading: isProductsLoading,
    refetch,
    isRefetching,
  } = useQuery({
    ...getListProductsQueryOptions(shopId as string),
    enabled: !!shopId,
  });
  const { data: shop } = useQuery({
    ...getGetShopQueryOptions(shopId as string),
    enabled: !!shopId,
  });

  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteErrorId, setDeleteErrorId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const noCategoryId = "__no_category__";

  const categories = useMemo(() => {
    const categoryMap = new Map<string, string>();
    let hasUncategorized = false;

    for (const product of products ?? []) {
      if (product.categories?.length) {
        for (const category of product.categories) categoryMap.set(category.id, category.name);
      } else if (product.category?.trim()) {
        const legacyCategory = product.category.trim();
        categoryMap.set(`legacy:${legacyCategory.toLocaleLowerCase()}`, legacyCategory);
      } else {
        hasUncategorized = true;
      }
    }

    const values = [...categoryMap].map(([id, name]) => ({ id, name }));
    if (hasUncategorized) values.push({ id: noCategoryId, name: t("inventory.noCategory") });
    return values.sort((a, b) => a.name.localeCompare(b.name, i18n.language));
  }, [i18n.language, products, t]);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase();
    return (products ?? []).filter((product) => {
      const matchesCategory =
        selectedCategoryId === null ||
        (selectedCategoryId === noCategoryId
          ? !product.categories?.length && !product.category?.trim()
          : product.categories?.some((category) => category.id === selectedCategoryId) ||
            (product.category?.trim() &&
              `legacy:${product.category.trim().toLocaleLowerCase()}` === selectedCategoryId));
      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;

      const searchableText = [
        product.name,
        product.brand,
        product.description,
        product.category,
        ...(product.categories ?? []).map((category) => category.name),
        ...(product.tags ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase();
      return searchableText.includes(normalizedQuery);
    });
  }, [products, searchQuery, selectedCategoryId]);
  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / 10));
  const currentPage = Math.min(page, totalPages);
  const pageProducts = visibleProducts.slice((currentPage - 1) * 10, currentPage * 10);

  const handleEdit = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/(home)/shops/[shopId]/add-product", params: { shopId: shopId as string, productId: id } });
  };

  const performDelete = (item: Product) => {
    if (deletingId) return;
    setDeletingId(item.id);
    setDeleteErrorId(null);
    const queryKey = getListProductsQueryKey(shopId as string);
    deleteProduct.mutate(
      { shopId: shopId as string, id: item.id },
      {
        onSuccess: () => {
          queryClient.setQueryData(queryKey, (old: Product[] | undefined) => old?.filter((p) => p.id !== item.id));
          queryClient.invalidateQueries({ queryKey });
          queryClient.invalidateQueries({ queryKey: getGetShopSummaryQueryKey(shopId as string) });
        },
        onError: () => {
          setDeleteErrorId(item.id);
          Alert.alert(t("common.error"), t("inventory.deleteError"));
        },
        onSettled: () => setDeletingId(null),
      }
    );
  };

  const confirmDelete = (item: Product) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const title = t("inventory.deleteTitle");
    const message = t("inventory.deleteMessage", { name: item.name });
    if (Platform.OS === "web") {
      // eslint-disable-next-line no-alert
      if (typeof window !== "undefined" && window.confirm(`${title}\n\n${message}`)) performDelete(item);
      return;
    }
    Alert.alert(title, message, [
      { text: t("inventory.cancel"), style: "cancel" },
      { text: t("inventory.delete"), style: "destructive", onPress: () => performDelete(item) },
    ]);
  };

  const handleToggleStock = (id: string, currentStock: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newStatus = currentStock === "in_stock" ? "out_of_stock" : "in_stock";
    const queryKey = getListProductsQueryKey(shopId as string);

    queryClient.setQueryData(queryKey, (old: Product[] | undefined) => {
      if (!old) return old;
      return old.map((p) => (p.id === id ? { ...p, stockStatus: newStatus as Product["stockStatus"] } : p));
    });

    updateProduct.mutate(
      { shopId: shopId as string, id, data: { stockStatus: newStatus as Product["stockStatus"] } },
      {
        onSuccess: () =>
          queryClient.invalidateQueries({ queryKey: getGetShopSummaryQueryKey(shopId as string) }),
        onError: () => queryClient.invalidateQueries({ queryKey }),
      }
    );
  };

  const renderItem = ({ item }: { item: Product }) => {
    const firstPhoto = item.photos?.[0] ?? item.imageUrl ?? null;
    const categoryLabel =
      (item.categories && item.categories.length > 0 && item.categories.map((c) => c.name).join(", ")) ||
      item.category ||
      t("inventory.noCategory");
    return (
    <Card style={[styles.card, { borderColor: colors.border }]}>
      <View style={styles.cardHeader}>
        {firstPhoto ? (
          <View style={[styles.thumb, { borderRadius: colors.radius, backgroundColor: colors.muted }]}>
            <ProductGallery photos={item.photos?.length ? item.photos : [firstPhoto]} label={item.name} height={46} />
          </View>
        ) : null}
        <View style={styles.cardTitleArea}>
          {item.brand ? (
            <Text
              style={{
                color: colors.mutedForeground,
                fontFamily: "PlusJakartaSans_500Medium",
                fontSize: 10,
                marginBottom: 1,
                textTransform: "uppercase",
                letterSpacing: 0.5,
              }}
            >
              {item.brand}
            </Text>
          ) : null}
          <Text
            numberOfLines={1}
            style={[styles.productName, { color: colors.foreground, fontFamily: "PlusJakartaSans_700Bold" }]}
          >
            {item.name}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.productCategory, { color: colors.mutedForeground, fontFamily: "PlusJakartaSans_400Regular" }]}
          >
            {categoryLabel}
          </Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <View style={styles.stockToggle}>
          <Switch
            testID={`product-stock-${item.id}`}
            value={item.stockStatus === "in_stock"}
            onValueChange={() => handleToggleStock(item.id, item.stockStatus)}
            trackColor={{ false: colors.muted, true: colors.success || colors.primary }}
            thumbColor={colors.background}
          />
          <Badge
            variant={item.stockStatus === "in_stock" ? "success" : "destructive"}
            style={{ marginLeft: 2, paddingHorizontal: 7, paddingVertical: 3 }}
          >
            {item.stockStatus === "in_stock" ? t("inventory.inStock") : t("inventory.outOfStock")}
          </Badge>
        </View>
        <Text numberOfLines={1} style={[styles.productPrice, { color: colors.foreground, fontFamily: "PlusJakartaSans_600SemiBold" }]}>
          {item.price != null
            ? formatShopPrice(item.price, shop?.currency, i18n.language)
            : t("inventory.priceNotSet")}
        </Text>
        <View style={styles.itemActions}>
          <TouchableOpacity
            testID={`product-edit-${item.id}`}
            accessibilityLabel={t("inventory.editA11y", { name: item.name })}
            accessibilityRole="button"
            disabled={deletingId === item.id}
            onPress={() => handleEdit(item.id)}
            style={styles.itemActionBtn}
          >
            <Feather name="edit-2" size={17} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            testID={`product-delete-${item.id}`}
            accessibilityLabel={t("inventory.deleteA11y", { name: item.name })}
            accessibilityRole="button"
            disabled={!!deletingId && deletingId !== item.id}
            onPress={() => confirmDelete(item)}
            style={styles.itemActionBtn}
          >
            {deletingId === item.id ? (
              <Feather name="loader" size={17} color={colors.destructive} />
            ) : (
              <Feather name="trash-2" size={17} color={colors.destructive} />
            )}
          </TouchableOpacity>
        </View>
      </View>
      {deleteErrorId === item.id && (
        <Text accessibilityRole="alert" style={{ color: colors.destructive, marginTop: 8, fontSize: 13 }}>
          {t("inventory.deleteError")}
        </Text>
      )}
    </Card>
    );
  };

  if (!shopId) return null;

  if (isProductsLoading) {
    return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
          <Skeleton height={76} style={{ marginBottom: 10 }} />
          <Skeleton height={76} style={{ marginBottom: 10 }} />
          <Skeleton height={100} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior="padding"
    >
      <HeaderSummary shopId={shopId as string} />
      <View style={styles.filters}>
        <View style={[styles.searchBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Feather name="search" size={17} color={colors.mutedForeground} />
          <TextInput
            testID="inventory-search"
            accessibilityLabel={t("inventory.searchPlaceholder")}
            value={searchQuery}
            onChangeText={(value) => {
              setSearchQuery(value);
              setPage(1);
            }}
            placeholder={t("inventory.searchPlaceholder")}
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.searchInput, { color: colors.foreground, fontFamily: "PlusJakartaSans_400Regular" }]}
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity
              testID="inventory-clear-search"
              accessibilityRole="button"
              accessibilityLabel={t("inventory.clearSearch")}
              onPress={() => {
                setSearchQuery("");
                setPage(1);
              }}
              style={styles.clearSearch}
            >
              <Feather name="x-circle" size={17} color={colors.mutedForeground} />
            </TouchableOpacity>
          ) : null}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryFilters}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            testID="inventory-category-all"
            accessibilityRole="button"
            accessibilityState={{ selected: selectedCategoryId === null }}
            onPress={() => {
              setSelectedCategoryId(null);
              setPage(1);
            }}
            style={[
              styles.categoryChip,
              {
                backgroundColor: selectedCategoryId === null ? colors.primary : colors.card,
                borderColor: selectedCategoryId === null ? colors.primary : colors.border,
              },
            ]}
          >
            <Text style={{ color: selectedCategoryId === null ? colors.primaryForeground : colors.foreground, fontFamily: "PlusJakartaSans_600SemiBold", fontSize: 12 }}>
              {t("inventory.allCategories")}
            </Text>
          </TouchableOpacity>
          {categories.map((category) => {
            const selected = selectedCategoryId === category.id;
            return (
              <TouchableOpacity
                key={category.id}
                testID={`inventory-category-${category.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  setSelectedCategoryId(selected ? null : category.id);
                  setPage(1);
                }}
                style={[
                  styles.categoryChip,
                  {
                    backgroundColor: selected ? colors.primary : colors.card,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text numberOfLines={1} style={{ color: selected ? colors.primaryForeground : colors.foreground, fontFamily: "PlusJakartaSans_500Medium", fontSize: 12 }}>
                  {category.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
      <FlatList
        data={pageProducts}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        extraData={`${deletingId}:${deleteErrorId}`}
        contentContainerStyle={[
          styles.content,
          Platform.OS === "web" && { paddingTop: 4, paddingBottom: 84 + 100 },
          Platform.OS !== "web" && { paddingBottom: 100 },
        ]}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Feather name={products?.length ? "search" : "package"} size={36} color={colors.mutedForeground} style={{ marginBottom: 12 }} />
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: "PlusJakartaSans_700Bold" }]}>
              {products?.length ? t("inventory.noMatches") : t("inventory.emptyTitle")}
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground, fontFamily: "PlusJakartaSans_400Regular" }]}>
              {products?.length ? t("inventory.noMatchesHint") : t("inventory.emptyHint")}
            </Text>
          </View>
        }
        ListFooterComponent={
          <PaginationControls
            page={currentPage}
            totalPages={totalPages}
            onPageChange={setPage}
            testID="inventory-pagination"
          />
        }
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      />

      <TouchableOpacity
        style={[
          styles.fab,
          { backgroundColor: colors.primary, shadowColor: colors.shadow, bottom: (Platform.OS === "web" ? 84 : insets.bottom + 60) + 16 },
        ]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.push(`/(home)/shops/${shopId}/add-product`);
        }}
        activeOpacity={0.8}
      >
        <Feather name="plus" size={24} color={colors.primaryForeground} />
        <Text style={[styles.fabText, { color: colors.primaryForeground, fontFamily: "PlusJakartaSans_600SemiBold" }]}>
          {t("inventory.addProduct")}
        </Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 12, paddingTop: 4 },
  filters: { paddingHorizontal: 16, paddingBottom: 6 },
  searchBox: { height: 42, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8 },
  searchInput: { flex: 1, height: "100%", fontSize: 14, paddingVertical: 0 },
  clearSearch: { padding: 4 },
  categoryFilters: { gap: 7, paddingVertical: 8, paddingRight: 4 },
  categoryChip: { maxWidth: 180, minHeight: 30, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1, justifyContent: "center" },
  card: { padding: 10, marginBottom: 8, borderRadius: 16, borderWidth: 1 },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 7 },
  thumb: { width: 46, height: 46, marginRight: 9, overflow: "hidden" },
  cardTitleArea: { flex: 1, minWidth: 0 },
  productName: { fontSize: 15, marginBottom: 1 },
  productCategory: { fontSize: 12 },
  productPrice: { fontSize: 12, flexShrink: 1, textAlign: "right", marginHorizontal: 4 },
  cardFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 2 },
  itemActions: { flexDirection: "row", alignItems: "center", gap: 2 },
  itemActionBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  stockToggle: { flexDirection: "row", alignItems: "center" },
  emptyContainer: { alignItems: "center", justifyContent: "center", paddingVertical: 42, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17, marginBottom: 6, textAlign: "center" },
  emptyDesc: { fontSize: 13, textAlign: "center" },
  fab: {
    position: "absolute",
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 999,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  fabText: { marginLeft: 8, fontSize: 16 },
});
