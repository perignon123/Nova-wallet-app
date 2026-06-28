import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useWallet } from "@/context/WalletContext";
import { useColors } from "@/hooks/useColors";

const EXPENSE_CATS = ["Alimentation", "Transport", "Logement", "Loisirs", "Santé", "Éducation", "Autre"];
const INCOME_CATS = ["Salaire", "Freelance", "Épargne", "Autre"];

export default function AddTransactionModal() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { addTransaction } = useWallet();
  const params = useLocalSearchParams<{ type?: string }>();

  const [type, setType] = useState<"income" | "expense">((params.type as "income" | "expense") ?? "expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [date] = useState(new Date().toISOString().slice(0, 10));

  const cats = type === "income" ? INCOME_CATS : EXPENSE_CATS;

  function handleSubmit() {
    const amt = parseFloat(amount.replace(/\s/g, "").replace(",", "."));
    if (!amt || amt <= 0 || !category) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addTransaction({ type, amount: amt, category, note: note.trim(), date });
    router.back();
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg2 }]}>
      {/* Handle */}
      <View style={[styles.handle, { backgroundColor: colors.borderMd }]} />

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.title}>Nouvelle transaction</Text>
        <Pressable onPress={() => router.back()} style={[styles.closeBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="x" size={16} color={colors.mutedForeground} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Type toggle */}
        <View style={[styles.typeRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable
            style={[styles.typeBtn, type === "income" && { backgroundColor: colors.greenDim, borderColor: `${colors.green}55` }]}
            onPress={() => { setType("income"); setCategory(""); }}
          >
            <Feather name="arrow-down-left" size={14} color={type === "income" ? colors.green : colors.mutedForeground} />
            <Text style={[styles.typeBtnText, { color: type === "income" ? colors.green : colors.mutedForeground }]}>Revenu</Text>
          </Pressable>
          <Pressable
            style={[styles.typeBtn, type === "expense" && { backgroundColor: colors.redDim, borderColor: `${colors.red}55` }]}
            onPress={() => { setType("expense"); setCategory(""); }}
          >
            <Feather name="arrow-up-right" size={14} color={type === "expense" ? colors.red : colors.mutedForeground} />
            <Text style={[styles.typeBtnText, { color: type === "expense" ? colors.red : colors.mutedForeground }]}>Dépense</Text>
          </Pressable>
        </View>

        {/* Amount */}
        <View>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>Montant</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={colors.mutedForeground}
            style={[styles.amountInput, {
              backgroundColor: colors.card,
              borderColor: amount ? (type === "income" ? `${colors.green}55` : `${colors.red}55`) : colors.border,
              color: type === "income" ? colors.green : colors.red,
            }]}
          />
        </View>

        {/* Category */}
        <View>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>Catégorie</Text>
          <View style={styles.catGrid}>
            {cats.map((c) => (
              <Pressable
                key={c}
                style={[
                  styles.catPill,
                  {
                    backgroundColor: category === c ? (type === "income" ? colors.greenDim : colors.redDim) : colors.card,
                    borderColor: category === c ? (type === "income" ? `${colors.green}55` : `${colors.red}55`) : colors.border,
                  },
                ]}
                onPress={() => setCategory(c)}
              >
                <Text style={[styles.catPillText, {
                  color: category === c ? (type === "income" ? colors.green : colors.red) : colors.mutedForeground,
                }]}>
                  {c}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Note */}
        <View>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>Note (optionnel)</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Description..."
            placeholderTextColor={colors.mutedForeground}
            style={[styles.noteInput, { backgroundColor: colors.card, borderColor: colors.border, color: "#fff" }]}
            maxLength={100}
          />
        </View>

        {/* Submit */}
        <Pressable
          style={[styles.submitBtn, {
            backgroundColor: amount && category ? (type === "income" ? colors.green : colors.red) : colors.card,
            borderColor: "transparent",
          }]}
          onPress={handleSubmit}
          disabled={!amount || !category}
        >
          <Feather name="check" size={16} color={amount && category ? "#000" : colors.mutedForeground} />
          <Text style={[styles.submitText, { color: amount && category ? "#000" : colors.mutedForeground }]}>
            Ajouter {type === "income" ? "le revenu" : "la dépense"}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 10 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingBottom: 16 },
  title: { fontSize: 20, fontWeight: "700" as const, color: "#fff", fontFamily: "Inter_700Bold" },
  closeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  content: { paddingHorizontal: 20, gap: 20, paddingBottom: 40 },
  typeRow: {
    flexDirection: "row", gap: 8, padding: 4, borderRadius: 14, borderWidth: 1,
  },
  typeBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: "transparent",
  },
  typeBtnText: { fontSize: 14, fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  label: { fontSize: 11, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.4, fontFamily: "Inter_600SemiBold", marginBottom: 8 },
  amountInput: {
    fontSize: 36, fontWeight: "700" as const, fontFamily: "Inter_700Bold",
    paddingHorizontal: 16, paddingVertical: 14, borderRadius: 14, borderWidth: 1.5, textAlign: "center",
  },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
  catPillText: { fontSize: 13, fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  noteInput: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  submitBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 16, borderRadius: 14,
  },
  submitText: { fontSize: 16, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
});
