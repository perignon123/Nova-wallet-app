import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, ScoreRing } from "@/components";
import { useWallet } from "@/context/WalletContext";
import { useColors } from "@/hooks/useColors";

// Currency converter
const FX: Record<string, Record<string, number>> = {
  FCFA: { EUR: 0.00152, USD: 0.00165, GBP: 0.00132, NGN: 2.56, GHS: 0.023 },
  EUR: { FCFA: 655.957, USD: 1.08, GBP: 0.86, NGN: 1680, GHS: 15.2 },
  USD: { FCFA: 607, EUR: 0.925, GBP: 0.79, NGN: 1555, GHS: 14.1 },
  GBP: { FCFA: 760, EUR: 1.165, USD: 1.265, NGN: 2127, GHS: 19.25 },
  NGN: { FCFA: 0.39, EUR: 0.00060, USD: 0.00064, GBP: 0.00047, GHS: 0.009 },
  GHS: { FCFA: 43.5, EUR: 0.066, USD: 0.071, GBP: 0.052, NGN: 110 },
};

const CURRENCIES = ["FCFA", "EUR", "USD", "GBP", "NGN", "GHS"] as const;
const FLAGS: Record<string, string> = {
  FCFA: "🇨🇲", EUR: "🇪🇺", USD: "🇺🇸", GBP: "🇬🇧", NGN: "🇳🇬", GHS: "🇬🇭",
};

function getInitials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "??";
}

function fmt(n: number, currency: string): string {
  if (currency === "FCFA") return `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
  return `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { profile, updateProfile, totalIncome, totalExpense, totalSavings } = useWallet();

  const [name, setName] = useState(profile.name);
  const [income, setIncome] = useState(String(profile.income));
  const [currency, setCurrency] = useState(profile.currency);
  const [editing, setEditing] = useState(false);

  const [convAmount, setConvAmount] = useState("100000");
  const [fromCur, setFromCur] = useState<typeof CURRENCIES[number]>("FCFA");
  const [toCur, setToCur] = useState<typeof CURRENCIES[number]>("EUR");

  const topPt = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;
  const bottomPt = Platform.OS === "web" ? Math.max(insets.bottom, 34) : insets.bottom;

  function handleSave() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    updateProfile({ name: name.trim() || profile.name, income: parseFloat(income) || profile.income, currency });
    setEditing(false);
  }

  const converted = (() => {
    const amount = parseFloat(convAmount) || 0;
    if (fromCur === toCur) return amount;
    const rate = FX[fromCur]?.[toCur];
    if (!rate) return null;
    return amount * rate;
  })();

  const savingsRate = totalIncome > 0 ? Math.round((totalSavings / totalIncome) * 100) : 0;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: topPt + 16, paddingBottom: bottomPt + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar section */}
        <View style={styles.avatarSection}>
          <View style={[styles.avatarCircle, { backgroundColor: colors.greenDim, borderColor: `${colors.green}44` }]}>
            <Text style={[styles.initials, { color: colors.green }]}>{getInitials(profile.name)}</Text>
          </View>
          <Text style={styles.profileName}>{profile.name}</Text>
          <Text style={[styles.profileEmail, { color: colors.mutedForeground }]}>{profile.currency} · {profile.income.toLocaleString("fr-FR")} / mois</Text>
        </View>

        {/* NOVA Score */}
        <Card style={styles.scoreCard}>
          <View style={styles.scoreRow}>
            <ScoreRing score={profile.novaScore} size={90} strokeWidth={8} />
            <View style={{ flex: 1, gap: 10 }}>
              <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>SCORE NOVA</Text>
              <View style={styles.metricRow}>
                <Text style={[styles.metricKey, { color: colors.mutedForeground }]}>Revenus</Text>
                <Text style={[styles.metricVal, { color: colors.green }]}>{fmt(totalIncome, profile.currency)}</Text>
              </View>
              <View style={styles.metricRow}>
                <Text style={[styles.metricKey, { color: colors.mutedForeground }]}>Dépenses</Text>
                <Text style={[styles.metricVal, { color: colors.red }]}>{fmt(totalExpense, profile.currency)}</Text>
              </View>
              <View style={styles.metricRow}>
                <Text style={[styles.metricKey, { color: colors.mutedForeground }]}>Épargne</Text>
                <Text style={[styles.metricVal, { color: savingsRate >= 20 ? colors.green : colors.yellow }]}>{savingsRate}%</Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Edit profile */}
        <Card style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>PROFIL</Text>
            <Pressable onPress={() => (editing ? handleSave() : setEditing(true))}>
              <Text style={[styles.editBtn, { color: colors.green }]}>{editing ? "Sauvegarder" : "Modifier"}</Text>
            </Pressable>
          </View>
          <View style={{ gap: 12 }}>
            <View style={styles.fieldRow}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Nom</Text>
              {editing ? (
                <TextInput
                  value={name}
                  onChangeText={setName}
                  style={[styles.fieldInput, { color: "#fff", borderColor: colors.border, backgroundColor: colors.card }]}
                />
              ) : (
                <Text style={[styles.fieldValue, { color: "#fff" }]}>{profile.name}</Text>
              )}
            </View>
            <View style={styles.fieldRow}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Revenu mensuel</Text>
              {editing ? (
                <TextInput
                  value={income}
                  onChangeText={setIncome}
                  keyboardType="numeric"
                  style={[styles.fieldInput, { color: "#fff", borderColor: colors.border, backgroundColor: colors.card }]}
                />
              ) : (
                <Text style={[styles.fieldValue, { color: "#fff" }]}>{parseInt(income).toLocaleString("fr-FR")}</Text>
              )}
            </View>
            {editing && (
              <View>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Devise</Text>
                <View style={styles.currencyRow}>
                  {CURRENCIES.map((c) => (
                    <Pressable
                      key={c}
                      style={[
                        styles.currencyPill,
                        {
                          backgroundColor: currency === c ? colors.greenDim : colors.card,
                          borderColor: currency === c ? `${colors.green}55` : colors.border,
                        },
                      ]}
                      onPress={() => setCurrency(c)}
                    >
                      <Text style={{ fontSize: 11 }}>{FLAGS[c]}</Text>
                      <Text style={[styles.currencyLabel, { color: currency === c ? colors.green : colors.mutedForeground }]}>
                        {c}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </View>
        </Card>

        {/* Currency converter */}
        <Card style={styles.card}>
          <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>CONVERTISSEUR</Text>
          <TextInput
            value={convAmount}
            onChangeText={setConvAmount}
            keyboardType="numeric"
            style={[styles.convInput, { color: "#fff", borderColor: colors.border, backgroundColor: colors.card }]}
            placeholder="Montant"
            placeholderTextColor={colors.mutedForeground}
          />
          <View style={styles.convRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>De</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.currencyRow}>
                  {CURRENCIES.map((c) => (
                    <Pressable
                      key={c}
                      style={[
                        styles.currencyPill,
                        {
                          backgroundColor: fromCur === c ? colors.greenDim : colors.card,
                          borderColor: fromCur === c ? `${colors.green}55` : colors.border,
                        },
                      ]}
                      onPress={() => setFromCur(c)}
                    >
                      <Text style={{ fontSize: 10 }}>{FLAGS[c]}</Text>
                      <Text style={[styles.currencyLabel, { color: fromCur === c ? colors.green : colors.mutedForeground }]}>
                        {c}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </View>
          </View>
          <View style={styles.convRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Vers</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.currencyRow}>
                  {CURRENCIES.map((c) => (
                    <Pressable
                      key={c}
                      style={[
                        styles.currencyPill,
                        {
                          backgroundColor: toCur === c ? "rgba(56,189,248,0.12)" : colors.card,
                          borderColor: toCur === c ? `${colors.blue}55` : colors.border,
                        },
                      ]}
                      onPress={() => setToCur(c)}
                    >
                      <Text style={{ fontSize: 10 }}>{FLAGS[c]}</Text>
                      <Text style={[styles.currencyLabel, { color: toCur === c ? colors.blue : colors.mutedForeground }]}>
                        {c}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </View>
          </View>
          {converted !== null && (
            <View style={[styles.convResult, { backgroundColor: colors.greenDim, borderColor: `${colors.green}33` }]}>
              <Text style={[styles.convValue, { color: colors.green }]}>
                {fmt(converted, toCur)}
              </Text>
              <Text style={[styles.convNote, { color: colors.mutedForeground }]}>
                1 {fromCur} = {FX[fromCur]?.[toCur]?.toFixed(4) ?? "—"} {toCur}
              </Text>
            </View>
          )}
        </Card>

        {/* App info */}
        <Card style={styles.card}>
          <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>APP</Text>
          <Pressable
            style={styles.infoRow}
            onPress={() => Alert.alert("NOVA Wallet", "Version 1.0.0 · Votre assistant financier personnel")}
          >
            <Feather name="info" size={14} color={colors.mutedForeground} />
            <Text style={[styles.infoText, { color: "#fff" }]}>À propos</Text>
            <Feather name="chevron-right" size={14} color={colors.mutedForeground} style={{ marginLeft: "auto" as any }} />
          </Pressable>
          <Pressable
            style={styles.infoRow}
            onPress={() => Alert.alert("Données", "Toutes vos données sont stockées localement sur votre appareil.")}
          >
            <Feather name="shield" size={14} color={colors.mutedForeground} />
            <Text style={[styles.infoText, { color: "#fff" }]}>Confidentialité</Text>
            <Feather name="chevron-right" size={14} color={colors.mutedForeground} style={{ marginLeft: "auto" as any }} />
          </Pressable>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 16, gap: 12 },
  avatarSection: { alignItems: "center", gap: 8, paddingVertical: 8 },
  avatarCircle: {
    width: 80, height: 80, borderRadius: 40,
    alignItems: "center", justifyContent: "center",
    borderWidth: 2,
  },
  initials: { fontSize: 28, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  profileName: { fontSize: 22, fontWeight: "700" as const, color: "#fff", fontFamily: "Inter_700Bold" },
  profileEmail: { fontSize: 13, fontFamily: "Inter_400Regular" },
  scoreCard: { padding: 14 },
  scoreRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  metricRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  metricKey: { fontSize: 12, fontFamily: "Inter_400Regular" },
  metricVal: { fontSize: 13, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  card: { padding: 14, gap: 12 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardLabel: { fontSize: 10, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.4, fontFamily: "Inter_600SemiBold" },
  editBtn: { fontSize: 13, fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  fieldRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  fieldLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },
  fieldValue: { fontSize: 14, fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  fieldInput: {
    borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6,
    fontSize: 13, fontFamily: "Inter_400Regular", width: 140,
  },
  currencyRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  currencyPill: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, borderWidth: 1,
  },
  currencyLabel: { fontSize: 11, fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  convInput: {
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 22, fontWeight: "700" as const, fontFamily: "Inter_700Bold",
  },
  convRow: { gap: 6 },
  convResult: { padding: 14, borderRadius: 12, borderWidth: 1, alignItems: "center", gap: 4 },
  convValue: { fontSize: 22, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  convNote: { fontSize: 12, fontFamily: "Inter_400Regular" },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  infoText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
