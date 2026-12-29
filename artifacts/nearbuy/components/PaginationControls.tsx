import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/useColors";

type Props = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  testID: string;
};

export function PaginationControls({ page, totalPages, onPageChange, testID }: Props) {
  const colors = useColors();
  const { t } = useTranslation();
  if (totalPages <= 1) return null;

  return (
    <View style={styles.row} testID={testID}>
      <Pressable
        testID={`${testID}-previous`}
        accessibilityRole="button"
        accessibilityLabel={t("pagination.previous")}
        accessibilityState={{ disabled: page <= 1 }}
        disabled={page <= 1}
        onPress={() => onPageChange(page - 1)}
        style={({ pressed }) => [styles.button, { opacity: page <= 1 ? 0.35 : pressed ? 0.65 : 1 }]}
      >
        <Feather name="chevron-left" size={20} color={colors.primary} />
      </Pressable>
      <Text style={[styles.label, { color: colors.mutedForeground, fontFamily: "PlusJakartaSans_500Medium" }]}>
        {t("pagination.page", { page, total: totalPages })}
      </Text>
      <Pressable
        testID={`${testID}-next`}
        accessibilityRole="button"
        accessibilityLabel={t("pagination.next")}
        accessibilityState={{ disabled: page >= totalPages }}
        disabled={page >= totalPages}
        onPress={() => onPageChange(page + 1)}
        style={({ pressed }) => [styles.button, { opacity: page >= totalPages ? 0.35 : pressed ? 0.65 : 1 }]}
      >
        <Feather name="chevron-right" size={20} color={colors.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  button: { minWidth: 40, minHeight: 40, alignItems: "center", justifyContent: "center" },
  label: { minWidth: 92, fontSize: 13, textAlign: "center" },
});
