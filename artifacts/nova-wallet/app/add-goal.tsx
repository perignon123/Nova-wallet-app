import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useWallet } from "@/context/WalletContext";
import { useColors } from "@/hooks/useColors";

const GOAL_COLORS = ["#00ff88", "#38bdf8", "#c084fc", "#fbbf24", "#fb923c", "#f472b6", "#34d399", "#ff3355"];

export default function AddGoalModal() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { addGoal } = useWallet();

  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [color, setColor] = useState(GOAL_COLORS[0]);

  function handleSubmit() {
    const t = parseFloat(target.replace(/\s/g, "").replace(",", "."));
    if (!title.trim() || !t || t <= 0) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addGoal({ title: title.trim(), current: 0, target: t, color });
    router.back();
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg2 }]}>
      <View style={[styles.handle, { backgroundColor: colors.borderMd }]} />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.title}>Nouvel objectif</Text>
        <Pressable onPress={() => router.back()} style={[styles.closeBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="x" size={16} color={colors.mutedForeground} />
        </Pressable>
      </View>

      <View style={styles.content}>
        <View>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>Titre</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Ex: Voyage Europe"
            placeholderTextColor={colors.mutedForeground}
            style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: "#fff" }]}
            maxLength={40}
          />
        </View>

        <View>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>Montant cible</Text>
          <TextInput
            value={target}
            onChangeText={setTarget}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={colors.mutedForeground}
            style={[styles.input, { backgroundColor: colors.card, borderColor: title ? `${color}55` : colors.border, color }]}
          />
        </View>

        <View>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>Couleur</Text>
          <View style={styles.colorRow}>
            {GOAL_COLORS.map((c) => (
              <Pressable
                key={c}
                style={[styles.colorDot, { backgroundColor: c, borderWidth: color === c ? 3 : 0, borderColor: "#fff" }]}
                onPress={() => setColor(c)}
              />
            ))}
          </View>
        </View>

        <Pressable
          style={[styles.submitBtn, { backgroundColor: title && target ? color : colors.card }]}
          onPress={handleSubmit}
        >
          <Feather name="target" size={16} color={title && target ? "#000" : colors.mutedForeground} />
          <Text style={[styles.submitText, { color: title && target ? "#000" : colors.mutedForeground }]}>
            Créer l'objectif
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 10 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingBottom: 16 },
  title: { fontSize: 20, fontWeight: "700" as const, color: "#fff", fontFamily: "Inter_700Bold" },
  closeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  content: { paddingHorizontal: 20, gap: 20 },
  label: { fontSize: 11, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.4, fontFamily: "Inter_600SemiBold", marginBottom: 8 },
  input: { paddingHorizontal: 16, paddingVertical: 14, borderRadius: 14, borderWidth: 1.5, fontSize: 16, fontFamily: "Inter_400Regular" },
  colorRow: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  colorDot: { width: 32, height: 32, borderRadius: 16 },
  submitBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16, borderRadius: 14, marginTop: 8 },
  submitText: { fontSize: 16, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
});
