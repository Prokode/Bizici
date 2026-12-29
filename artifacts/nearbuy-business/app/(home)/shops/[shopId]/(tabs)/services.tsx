import React, { useMemo, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/useColors";
import { useQuery } from "@tanstack/react-query";
import {
  getListShopServicesQueryOptions,
  getGetShopQueryOptions,
  type Service,
} from "@workspace/api-client-react";
import { router } from "expo-router";
import { useShopId } from "@/hooks/useShopId";
import { ServiceAccessGate } from "@/components/ServiceAccessGate";
import { PaginationControls } from "@/components/PaginationControls";
import { Feather } from "@expo/vector-icons";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatShopPrice, type ShopCurrency } from "@/lib/currency";

function pricingLabel(
  service: Service,
  t: (k: string, opts?: any) => string,
  currency: ShopCurrency | null | undefined,
  locale: string,
): string {
  if (service.pricingOptions?.length) {
    return service.pricingOptions.map((option) => {
      const amount = currency ? formatShopPrice(option.price * 100, currency, locale) : option.price.toFixed(2);
      return `${option.label ? `${option.label} · ` : ""}${t("services.duration", { minutes: option.durationMinutes })} · ${amount}`;
    }).join("\n");
  }
  const amount = service.price != null
    ? currency ? formatShopPrice(service.price, currency, locale) : (service.price / 100).toFixed(2)
    : "";
  switch (service.pricingType) {
    case "fixed":
      return service.price != null
        ? amount
        : t("services.pricingFixed");
    case "hourly":
      return service.price != null
        ? `${amount}/h`
        : t("services.pricingHourly");
    case "quote":
      return t("services.pricingQuote");
    default:
      return "";
  }
}

export default function ServicesScreen() {
  return <ServiceAccessGate><ServicesContent /></ServiceAccessGate>;
}

function ServicesContent() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const shopId = useShopId();
  const { data: shop } = useQuery({ ...getGetShopQueryOptions(shopId ?? ""), enabled: !!shopId });

  const {
    data: services,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    ...getListShopServicesQueryOptions(shopId as string),
    enabled: !!shopId,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const noCategoryId = "__no_category__";

  const categories = useMemo(() => {
    const categoryMap = new Map<string, string>();
    let hasUncategorized = false;
    for (const service of services ?? []) {
      if (service.categories?.length) {
        for (const category of service.categories) categoryMap.set(category.id, category.name);
      } else {
        hasUncategorized = true;
      }
    }
    const values = [...categoryMap].map(([id, name]) => ({ id, name }));
    if (hasUncategorized) values.push({ id: noCategoryId, name: t("services.noCategory") });
    return values.sort((a, b) => a.name.localeCompare(b.name, i18n.language));
  }, [i18n.language, services, t]);

  const visibleServices = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase();
    return (services ?? []).filter((service) => {
      const matchesCategory =
        selectedCategoryId === null ||
        (selectedCategoryId === noCategoryId
          ? !service.categories?.length
          : service.categories?.some((category) => category.id === selectedCategoryId));
      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;
      const searchableText = [
        service.title,
        service.description,
        ...(service.categories ?? []).map((category) => category.name),
        ...(service.tags ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase();
      return searchableText.includes(normalizedQuery);
    });
  }, [searchQuery, selectedCategoryId, services]);
  const totalPages = Math.max(1, Math.ceil(visibleServices.length / 10));
  const currentPage = Math.min(page, totalPages);
  const pageServices = visibleServices.slice((currentPage - 1) * 10, currentPage * 10);

  const renderItem = ({ item }: { item: Service }) => {
    const categoryLabel =
      item.categories && item.categories.length > 0
        ? item.categories.map((c) => c.name).join(", ")
        : "";
    return (
      <TouchableOpacity
        onPress={() =>
          router.push(
            `/(home)/shops/${shopId}/edit-service?serviceId=${item.id}`,
          )
        }
        activeOpacity={0.85}
      >
        <Card style={[styles.card, { borderColor: colors.border }]}>
          <View style={styles.cardRow}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.title,
                  {
                    color: colors.foreground,
                    fontFamily: "PlusJakartaSans_700Bold",
                  },
                ]}
                numberOfLines={1}
              >
                {item.title}
              </Text>
              {categoryLabel ? (
                <Text
                  style={{
                    color: colors.mutedForeground,
                    fontFamily: "PlusJakartaSans_400Regular",
                    fontSize: 12,
                    marginTop: 1,
                  }}
                  numberOfLines={1}
                >
                  {categoryLabel}
                </Text>
              ) : null}
              <View style={styles.metaRow}>
                <Text
                  style={[
                    styles.price,
                    {
                      color: colors.foreground,
                      fontFamily: "PlusJakartaSans_600SemiBold",
                    },
                  ]}
                >
                  {pricingLabel(item, t, shop?.currency, i18n.language)}
                </Text>
                {!item.pricingOptions?.length && item.durationMinutes ? (
                  <Text
                    style={{
                      color: colors.mutedForeground,
                      fontFamily: "PlusJakartaSans_500Medium",
                      fontSize: 13,
                    }}
                  >
                    · {t("services.duration", { minutes: item.durationMinutes })}
                  </Text>
                ) : null}
              </View>
            </View>
            <Badge variant={item.isActive ? "default" : "secondary"}>
              {item.isActive ? t("services.active") : t("services.inactive")}
            </Badge>
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.headerActions,
          { paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 8 },
        ]}
      >
        <Button
          title={t("providerProfile.screenTitle")}
          variant="ghost"
          icon={<Feather name="user" size={18} color={colors.primary} />}
          onPress={() =>
            router.push(`/(home)/shops/${shopId}/provider-profile`)
          }
          style={{ flex: 1, marginRight: 8 }}
        />
        <Button
          title={t("services.addCta")}
          icon={<Feather name="plus" size={18} color={colors.primaryForeground} />}
          onPress={() => router.push(`/(home)/shops/${shopId}/add-service`)}
          style={{ flex: 1 }}
        />
      </View>

      <KeyboardAvoidingView style={styles.listArea} behavior="padding">
        <View style={styles.filters}>
          <View style={[styles.searchBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
            <Feather name="search" size={17} color={colors.mutedForeground} />
            <TextInput
              testID="services-search"
              accessibilityLabel={t("services.searchPlaceholder")}
              value={searchQuery}
              onChangeText={(value) => {
                setSearchQuery(value);
                setPage(1);
              }}
              placeholder={t("services.searchPlaceholder")}
              placeholderTextColor={colors.mutedForeground}
              returnKeyType="search"
              autoCorrect={false}
              style={[styles.searchInput, { color: colors.foreground, fontFamily: "PlusJakartaSans_400Regular" }]}
            />
            {searchQuery.length > 0 ? (
              <TouchableOpacity
                testID="services-clear-search"
                accessibilityRole="button"
                accessibilityLabel={t("services.clearSearch")}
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
              testID="services-category-all"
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
                {t("services.allCategories")}
              </Text>
            </TouchableOpacity>
            {categories.map((category) => {
              const selected = selectedCategoryId === category.id;
              return (
                <TouchableOpacity
                  key={category.id}
                  testID={`services-category-${category.id}`}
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
          data={pageServices}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingHorizontal: 12,
            paddingTop: 2,
            paddingBottom: 96 + insets.bottom,
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          ListFooterComponent={
            <PaginationControls
              page={currentPage}
              totalPages={totalPages}
              onPageChange={setPage}
              testID="services-pagination"
            />
          }
          ListEmptyComponent={
            isLoading ? null : services?.length ? (
              <View style={styles.empty}>
                <Feather name="search" size={34} color={colors.mutedForeground} />
                <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: "PlusJakartaSans_700Bold" }]}>
                  {t("services.noMatches")}
                </Text>
                <Text style={[styles.emptyHint, { color: colors.mutedForeground, fontFamily: "PlusJakartaSans_400Regular" }]}>
                  {t("services.noMatchesHint")}
                </Text>
              </View>
            ) : (
            <View style={styles.empty}>
              <Feather
                name="inbox"
                size={48}
                color={colors.mutedForeground}
              />
              <Text
                style={[
                  styles.emptyTitle,
                  {
                    color: colors.foreground,
                    fontFamily: "PlusJakartaSans_700Bold",
                  },
                ]}
              >
                {t("services.empty")}
              </Text>
              <Text
                style={[
                  styles.emptyHint,
                  {
                    color: colors.mutedForeground,
                    fontFamily: "PlusJakartaSans_400Regular",
                  },
                ]}
              >
                {t("services.emptyHint")}
              </Text>
              <Button
                title={t("services.addFirst")}
                onPress={() =>
                  router.push(`/(home)/shops/${shopId}/add-service`)
                }
                style={{ marginTop: 16 }}
              />
            </View>
            )
          }
        />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerActions: { flexDirection: "row" },
  listArea: { flex: 1 },
  filters: { paddingHorizontal: 16, paddingBottom: 6 },
  searchBox: { height: 42, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8 },
  searchInput: { flex: 1, height: "100%", fontSize: 14, paddingVertical: 0 },
  clearSearch: { padding: 4 },
  categoryFilters: { gap: 7, paddingVertical: 8, paddingRight: 4 },
  categoryChip: { maxWidth: 180, minHeight: 30, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1, justifyContent: "center" },
  card: { padding: 11, marginBottom: 7, borderRadius: 16, borderWidth: 1 },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  title: { fontSize: 15 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
  price: { fontSize: 13 },
  empty: { alignItems: "center", paddingVertical: 64, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17, marginTop: 12 },
  emptyHint: { fontSize: 14, marginTop: 6, textAlign: "center" },
  promptCard: {
    padding: 24,
    margin: 24,
    borderRadius: 16,
    alignItems: "flex-start",
  },
  promptTitle: { fontSize: 20, marginTop: 12, marginBottom: 6 },
  promptBody: { fontSize: 14, lineHeight: 20 },
});
