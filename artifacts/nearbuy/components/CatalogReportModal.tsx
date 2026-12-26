import React, { useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCreateCatalogReport } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { Button } from "@/components/ui/Button";

type ReportReason = "misleading" | "inappropriate" | "age_check_needed";
type ReportTarget = {
  targetType: "product" | "shop";
  targetId: string;
  targetName: string;
  shopName?: string | null;
};

export function CatalogReportModal({
  target,
  onClose,
}: {
  target: ReportTarget;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [reason, setReason] = useState<ReportReason>("misleading");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const createReport = useCreateCatalogReport();
  const reasons: ReportReason[] =
    target.targetType === "product"
      ? ["misleading", "inappropriate", "age_check_needed"]
      : ["misleading", "inappropriate"];

  const submit = () => {
    setError("");
    createReport.mutate(
      {
        data: {
          targetType: target.targetType,
          targetId: target.targetId,
          reason,
          ...(message.trim() ? { message: message.trim() } : {}),
        },
      },
      {
        onSuccess: () => {
          Alert.alert(t("reports.sentTitle"), t("reports.sentBody"));
          onClose();
        },
        onError: (mutationError) => {
          const status = (mutationError as { status?: number })?.status;
          setError(
            status === 409
              ? t("reports.duplicate")
              : t("reports.error"),
          );
        },
      },
    );
  };

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.overlay, { backgroundColor: colors.overlay }]}
      >
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              paddingBottom:
                Math.max(insets.bottom, Platform.OS === "web" ? 34 : 12) + 12,
            },
          ]}
        >
          <View style={styles.heading}>
            <View style={[styles.icon, { backgroundColor: colors.secondary }]}>
              <Feather name="flag" size={19} color={colors.primary} />
            </View>
            <View style={styles.headingCopy}>
              <Text style={[styles.title, { color: colors.foreground }]}>
                {t("reports.title")}
              </Text>
              <Text style={[styles.target, { color: colors.mutedForeground }]} numberOfLines={2}>
                {target.targetName || t("ageGate.hiddenProduct")}
                {target.targetType === "product" && target.shopName
                  ? ` · ${target.shopName}`
                  : ""}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
              testID="report-close"
              onPress={onClose}
              style={styles.close}
            >
              <Feather name="x" size={21} color={colors.foreground} />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <Text style={[styles.label, { color: colors.foreground }]}>
              {t("reports.reasonLabel")}
            </Text>
            {reasons.map((value) => {
              const selected = reason === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  testID={`report-reason-${value}`}
                  onPress={() => setReason(value)}
                  style={[
                    styles.reason,
                    {
                      backgroundColor: selected ? colors.secondary : colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.radio,
                      { borderColor: selected ? colors.primary : colors.mutedForeground },
                    ]}
                  >
                    {selected ? <View style={[styles.radioDot, { backgroundColor: colors.primary }]} /> : null}
                  </View>
                  <Text style={[styles.reasonText, { color: colors.foreground }]}>
                    {t(`reports.reason.${value === "age_check_needed" ? "ageCheckNeeded" : value}`)}
                  </Text>
                </Pressable>
              );
            })}

            <View style={styles.messageHeading}>
              <Text style={[styles.label, { color: colors.foreground }]}>
                {t("reports.message")}
              </Text>
              <Text style={[styles.counter, { color: colors.mutedForeground }]}>
                {t("reports.charCount", { count: message.length })}
              </Text>
            </View>
            <TextInput
              accessibilityLabel={t("reports.message")}
              testID="report-message"
              value={message}
              onChangeText={setMessage}
              placeholder={t("reports.messagePlaceholder")}
              placeholderTextColor={colors.mutedForeground}
              multiline
              maxLength={1000}
              textAlignVertical="top"
              style={[
                styles.input,
                { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border },
              ]}
            />
            {error ? (
              <Text accessibilityRole="alert" style={[styles.error, { color: colors.destructive }]}>
                {error}
              </Text>
            ) : null}
          </ScrollView>

          <View style={styles.actions}>
            <Button
              title={t("common.cancel")}
              variant="outline"
              fullWidth
              disabled={createReport.isPending}
              onPress={onClose}
              testID="report-cancel"
            />
            <Button
              title={t(createReport.isPending ? "reports.sending" : "reports.submit")}
              fullWidth
              loading={createReport.isPending}
              disabled={createReport.isPending}
              onPress={submit}
              testID="report-submit"
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", paddingTop: 30 },
  sheet: { maxHeight: "92%", borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, paddingHorizontal: 20, paddingTop: 18 },
  heading: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 15 },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  headingCopy: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontSize: 19, fontWeight: "800" },
  target: { fontSize: 12, lineHeight: 16 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  content: { gap: 10, paddingBottom: 18 },
  label: { fontSize: 14, fontWeight: "700" },
  reason: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 11, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 10 },
  radio: { width: 19, height: 19, borderWidth: 2, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 9, height: 9, borderRadius: 5 },
  reasonText: { flex: 1, fontSize: 14, lineHeight: 19, fontWeight: "600" },
  messageHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 },
  counter: { fontSize: 11 },
  input: { minHeight: 92, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 12, fontSize: 14 },
  error: { fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: "row", gap: 10, paddingTop: 8 },
});
