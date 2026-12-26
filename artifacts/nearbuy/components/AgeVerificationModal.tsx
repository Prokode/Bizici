import React, { useState } from "react";
import {
  Modal,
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
import {
  useRecordMyAgeVerification,
  type AgeVerificationStatus,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { Button } from "@/components/ui/Button";

function formatBirthDateInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function toIsoDate(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== `${match[3]}-${match[2]}-${match[1]}`) {
    return null;
  }
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function AgeVerificationModal({
  onClose,
  onComplete,
}: {
  onClose: () => void;
  onComplete: (result: AgeVerificationStatus) => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [birthDate, setBirthDate] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const recordAge = useRecordMyAgeVerification();

  const submit = () => {
    setError("");
    if (!confirmed) {
      setError(t("ageGate.notConfirmed"));
      return;
    }
    const isoDate = toIsoDate(birthDate);
    if (!isoDate) {
      setError(t("ageGate.invalidDate"));
      return;
    }
    recordAge.mutate(
      { data: { birthDate: isoDate, confirmed: true } },
      {
        onSuccess: (result) => {
          setBirthDate("");
          onComplete(result);
        },
        onError: () => setError(t("ageGate.error")),
      },
    );
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={[
          styles.overlay,
          {
            backgroundColor: colors.overlay,
            paddingTop: insets.top + 18,
            paddingBottom: insets.bottom + 18,
          },
        ]}
      >
        <View style={[styles.dialog, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={[styles.icon, { backgroundColor: colors.secondary }]}>
              <Feather name="shield" size={24} color={colors.primary} />
            </View>
            <Text style={[styles.title, { color: colors.foreground }]}>
              {t("ageGate.title")}
            </Text>
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              {t("ageGate.privacy")}
            </Text>
            <Text style={[styles.label, { color: colors.foreground }]}>
              {t("ageGate.birthDate")}
            </Text>
            <TextInput
              accessibilityLabel={t("ageGate.birthDate")}
              testID="age-birth-date"
              value={birthDate}
              onChangeText={(value) => setBirthDate(formatBirthDateInput(value))}
              placeholder={t("ageGate.birthDatePlaceholder")}
              placeholderTextColor={colors.mutedForeground}
              keyboardType="number-pad"
              maxLength={10}
              style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
            />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: confirmed }}
              testID="age-confirm-checkbox"
              onPress={() => setConfirmed((value) => !value)}
              style={styles.confirmRow}
            >
              <View style={[
                styles.checkbox,
                { borderColor: confirmed ? colors.primary : colors.border, backgroundColor: confirmed ? colors.primary : "transparent" },
              ]}>
                {confirmed ? <Feather name="check" size={14} color={colors.primaryForeground} /> : null}
              </View>
              <Text style={[styles.confirmText, { color: colors.foreground }]}>
                {t("ageGate.confirm")}
              </Text>
            </Pressable>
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
              disabled={recordAge.isPending}
              onPress={onClose}
              testID="age-cancel"
            />
            <Button
              title={t(recordAge.isPending ? "ageGate.checking" : "ageGate.submit")}
              fullWidth
              loading={recordAge.isPending}
              disabled={recordAge.isPending}
              onPress={submit}
              testID="age-submit"
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", padding: 18 },
  dialog: { width: "100%", maxWidth: 460, maxHeight: "92%", borderWidth: 1, borderRadius: 24, padding: 20 },
  content: { gap: 12, paddingBottom: 12 },
  icon: { width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  title: { fontSize: 21, lineHeight: 27, fontWeight: "800", textAlign: "center" },
  description: { fontSize: 13, lineHeight: 19, textAlign: "center" },
  label: { fontSize: 14, fontWeight: "700", marginTop: 4 },
  input: { minHeight: 50, borderWidth: 1, borderRadius: 13, paddingHorizontal: 14, fontSize: 16 },
  confirmRow: { flexDirection: "row", alignItems: "center", gap: 11, minHeight: 48 },
  checkbox: { width: 23, height: 23, borderWidth: 1.5, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  confirmText: { flex: 1, fontSize: 14, lineHeight: 19, fontWeight: "600" },
  error: { fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: "row", gap: 10, paddingTop: 8 },
});
