import React, { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  getListBrandsQueryKey,
  useCreateShopBrand,
  useListBrands,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

type Props = {
  shopId: string;
  value: string;
  onChange: (value: string) => void;
};

function brandKey(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function BrandPicker({ shopId, value, onChange }: Props) {
  const colors = useColors();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: brands = [], isLoading } = useListBrands(undefined, {
    query: {
      queryKey: getListBrandsQueryKey(),
      staleTime: 5 * 60_000,
    },
  });
  const createBrand = useCreateShopBrand();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [createError, setCreateError] = useState(false);
  const normalizedQuery = brandKey(query);
  const filteredBrands = useMemo(
    () => brands
      .filter((brand) => !normalizedQuery || brandKey(brand.name).includes(normalizedQuery)),
    [brands, normalizedQuery],
  );
  const exactMatch = brands.some((brand) => brandKey(brand.name) === normalizedQuery);

  const select = (name: string) => {
    onChange(name);
    setQuery("");
    setIsOpen(false);
    setCreateError(false);
  };

  const addBrand = () => {
    const name = query.trim().replace(/\s+/g, " ");
    if (!name || !shopId || createBrand.isPending) return;
    setCreateError(false);
    createBrand.mutate(
      { shopId, data: { name } },
      {
        onSuccess: (created) => {
          queryClient.invalidateQueries({ queryKey: getListBrandsQueryKey() });
          select(created.name);
        },
        onError: () => setCreateError(true),
      },
    );
  };

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.foreground, fontFamily: "PlusJakartaSans_500Medium" }]}>
        {t("addProduct.brand")}
      </Text>
      <View style={[styles.inputWrap, { backgroundColor: colors.card, borderColor: isOpen ? colors.primary : colors.input, borderRadius: colors.radius }]}>
        <Feather name="tag" size={17} color={colors.mutedForeground} />
        <TextInput
          testID="product-brand-search"
          accessibilityLabel={t("addProduct.brand")}
          value={isOpen ? query : value}
          onFocus={() => {
            setQuery(value);
            setIsOpen(true);
          }}
          onChangeText={(next) => {
            setQuery(next);
            setIsOpen(true);
            setCreateError(false);
          }}
          placeholder={t("addProduct.brandPlaceholder")}
          placeholderTextColor={colors.mutedForeground}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={() => {
            if (normalizedQuery && !exactMatch) addBrand();
          }}
          style={[styles.input, { color: colors.foreground, fontFamily: "PlusJakartaSans_400Regular" }]}
        />
        {isLoading || createBrand.isPending ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : value ? (
          <Pressable
            testID="product-brand-clear"
            accessibilityRole="button"
            accessibilityLabel={t("addProduct.brandClear")}
            onPress={() => {
              onChange("");
              setQuery("");
              setIsOpen(false);
            }}
            hitSlop={8}
          >
            <Feather name="x-circle" size={17} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>

      {isOpen ? (
        <View style={[styles.options, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            style={styles.optionsScroll}
          >
            {filteredBrands.map((brand) => (
              <Pressable
                key={brand.name}
                testID={`product-brand-option-${brandKey(brand.name).replace(/[^a-z0-9]+/g, "-")}`}
                accessibilityRole="button"
                onPress={() => select(brand.name)}
                style={({ pressed }) => [styles.option, { borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
              >
                <Text style={[styles.optionText, { color: colors.foreground, fontFamily: "PlusJakartaSans_500Medium" }]}>
                  {brand.name}
                </Text>
                {brandKey(value) === brandKey(brand.name) ? <Feather name="check" size={17} color={colors.primary} /> : null}
              </Pressable>
            ))}
            {normalizedQuery && !exactMatch ? (
              <Pressable
                testID="product-brand-add"
                accessibilityRole="button"
                onPress={addBrand}
                disabled={createBrand.isPending}
                style={({ pressed }) => [styles.addOption, { opacity: pressed || createBrand.isPending ? 0.7 : 1 }]}
              >
                <Feather name="plus-circle" size={17} color={colors.primary} />
                <Text style={[styles.optionText, { color: colors.primary, fontFamily: "PlusJakartaSans_600SemiBold" }]}>
                  {t("addProduct.brandAdd", { name: query.trim() })}
                </Text>
              </Pressable>
            ) : null}
            {!isLoading && filteredBrands.length === 0 && !normalizedQuery ? (
              <Text style={[styles.empty, { color: colors.mutedForeground }]}>{t("addProduct.brandEmpty")}</Text>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
      {createError ? <Text style={[styles.error, { color: colors.destructive }]}>{t("addProduct.brandCreateError")}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  label: { fontSize: 14, marginBottom: 8 },
  inputWrap: { minHeight: 50, borderWidth: 1, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 9 },
  input: { flex: 1, minWidth: 0, fontSize: 16, paddingVertical: 12 },
  options: { marginTop: 6, borderWidth: 1, borderRadius: 14, overflow: "hidden" },
  optionsScroll: { maxHeight: 280 },
  option: { minHeight: 42, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: StyleSheet.hairlineWidth },
  optionText: { fontSize: 14 },
  addOption: { minHeight: 44, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 9 },
  empty: { padding: 12, fontSize: 13 },
  error: { marginTop: 6, fontSize: 12 },
});
