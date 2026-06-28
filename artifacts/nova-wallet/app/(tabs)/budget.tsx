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
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, ProgressBar } from "@/components/NovaCard";
import { useWallet } from "@/context/WalletContext";
import { useColors } from "@/hooks/useColors";

type Tab = "budgets" | "goals" | "recurring";

function fmt(n: number, currency: string): string {
  if (currency === "FCFA") return `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
  return `${n.toLocaleString("fr-FR", { minimumFractionDigits: 0 })} ${currency}`;
}

function pctText(v: number, max: number) {
  return max > 0 ? `${Math.round((v / max) * 100)}%` : "0%";
}

function daysUntil(iso: string) {
  const diff = Math.ceil((new Date(iso).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  if (diff < 0) return `${Math.abs(diff)}j de retard`;
  if (diff === 0) return "Aujourd'hui";
  return `Dans ${diff}j`;
}

export default function BudgetScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { budgets, goals, recurring, profile, deleteBudget, deleteGoal, toggleRecurring, deleteRecurring, updateGoal } = useWallet();
  const [tab, setTab] = useState<Tab>("budgets");

  const topPt = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;

  const TABS: { id: Tab; label: string }[] = [
    { id: "budgets", label: "Budgets" },
    { id: "goals", label: "Objectifs" },
    { id: "recurring", label: "Récurrentes" },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { paddingTop: topPt + 16 }]}>
        <Text style={styles.title}>Finance</Text>
        <Pressable
          style={[styles.addBtn, { backgroundColor: colors.green }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            if (tab === "goals") router.push("/add-goal");
          }}
        >
          <Feather name="plus" size={18} color="#000" />
        </Pressable>
      </View>

      {/* Tabs */}
      <View style={[styles.tabRow, { borderBottomColor: colors.border }]}>
        {TABS.map((t) => (
          <Pressable
            key={t.id}
            style={[styles.tabBtn, tab === t.id && { borderBottomColor: colors.green, borderBottomWidth: 2 }]}
            onPress={() => setTab(t.id)}
          >
            <Text style={[styles.tabLabel, { color: tab === t.id ? colors.green : colors.mutedForeground }]}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 100, gap: 12 }}
        showsVerticalScrollIndicator={false}
      >
        {/* BUDGETS TAB */}
        {tab === "budgets" && (
          <>
            {budgets.length === 0 ? (
              <View style={styles.empty}>
                <Feather name="bar-chart-2" size={36} color={colors.mutedForeground} />
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Aucun budget</Text>
              </View>
            ) : (
              budgets.map((b) => {
                const over = b.spent > b.limit;
                const pct = b.limit > 0 ? b.spent / b.limit : 0;
                return (
                  <Card key={b.category} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={[styles.catDot, { backgroundColor: b.color }]} />
                      <Text style={[styles.catName, { color: "#fff" }]}>{b.category}</Text>
                      {over && (
                        <View style={[styles.overBadge, { backgroundColor: colors.redDim, borderColor: `${colors.red}44` }]}>
                          <Text style={[styles.overText, { color: colors.red }]}>Dépassé</Text>
                        </View>
                      )}
                      <Pressable
                        style={{ marginLeft: "auto" }}
                        onPress={() =>
                          Alert.alert("Supprimer", `Supprimer le budget ${b.category} ?`, [
                            { text: "Annuler", style: "cancel" },
                            { text: "Supprimer", style: "destructive", onPress: () => deleteBudget(b.category) },
                          ])
                        }
                      >
                        <Feather name="trash-2" size={14} color={colors.mutedForeground} />
                      </Pressable>
                    </View>
                    <ProgressBar value={b.spent} max={b.limit} color={over ? colors.red : b.color} height={6} />
                    <View style={styles.budgetAmounts}>
                      <Text style={[styles.amountText, { color: over ? colors.red : colors.green }]}>
                        {fmt(b.spent, profile.currency)}
                      </Text>
                      <Text style={[styles.amountMuted, { color: colors.mutedForeground }]}>
                        / {fmt(b.limit, profile.currency)} · {pctText(b.spent, b.limit)}
                      </Text>
                    </View>
                  </Card>
                );
              })
            )}
          </>
        )}

        {/* GOALS TAB */}
        {tab === "goals" && (
          <>
            {goals.length === 0 ? (
              <View style={styles.empty}>
                <Feather name="target" size={36} color={colors.mutedForeground} />
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Aucun objectif</Text>
                <Text style={[styles.emptySub, { color: colors.mutedForeground }]}>Appuyez sur + pour ajouter</Text>
              </View>
            ) : (
              goals.map((g) => {
                const pct = g.target > 0 ? g.current / g.target : 0;
                const done = pct >= 1;
                return (
                  <Card key={g.id} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={[styles.catDot, { backgroundColor: g.color }]} />
                      <Text style={[styles.catName, { color: "#fff" }]}>{g.title}</Text>
                      {done && (
                        <View style={[styles.overBadge, { backgroundColor: colors.greenDim, borderColor: `${colors.green}44` }]}>
                          <Text style={[styles.overText, { color: colors.green }]}>Atteint</Text>
                        </View>
                      )}
                      <Pressable
                        style={{ marginLeft: "auto" }}
                        onPress={() =>
                          Alert.alert("Options", g.title, [
                            { text: "Annuler", style: "cancel" },
                            {
                              text: "+10 000",
                              onPress: () => updateGoal(g.id, { current: Math.min(g.target, g.current + 10000) }),
                            },
                            { text: "Supprimer", style: "destructive", onPress: () => deleteGoal(g.id) },
                          ])
                        }
                      >
                        <Feather name="more-horizontal" size={16} color={colors.mutedForeground} />
                      </Pressable>
                    </View>
                    <ProgressBar value={g.current} max={g.target} color={done ? colors.green : g.color} height={8} />
                    <View style={styles.budgetAmounts}>
                      <Text style={[styles.amountText, { color: g.color }]}>
                        {fmt(g.current, profile.currency)}
                      </Text>
                      <Text style={[styles.amountMuted, { color: colors.mutedForeground }]}>
                        / {fmt(g.target, profile.currency)} · {pctText(g.current, g.target)}
                      </Text>
                    </View>
                  </Card>
                );
              })
            )}
          </>
        )}

        {/* RECURRING TAB */}
        {tab === "recurring" && (
          <>
            {recurring.length === 0 ? (
              <View style={styles.empty}>
                <Feather name="refresh-cw" size={36} color={colors.mutedForeground} />
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Aucune récurrente</Text>
              </View>
            ) : (
              recurring.map((r) => (
                <Card key={r.id} style={[styles.card, !r.active && { opacity: 0.5 }]}>
                  <View style={styles.recurRow}>
                    <View style={[styles.recurIcon, { backgroundColor: `${r.type === "income" ? colors.green : colors.red}18` }]}>
                      <Feather
                        name={r.type === "income" ? "arrow-down-left" : "arrow-up-right"}
                        size={14}
                        color={r.type === "income" ? colors.green : colors.red}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.catName, { color: "#fff" }]}>{r.category}</Text>
                      <Text style={[styles.recurNote, { color: colors.mutedForeground }]}>
                        {r.frequency === "monthly" ? "Mensuel" : r.frequency === "weekly" ? "Hebdo" : "Journalier"} · {daysUntil(r.nextDate)}
                      </Text>
                    </View>
                    <Text style={[styles.txAmount, { color: r.type === "income" ? colors.green : colors.red }]}>
                      {r.type === "income" ? "+" : "-"}{fmt(r.amount, profile.currency)}
                    </Text>
                    <Pressable
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        toggleRecurring(r.id);
                      }}
                    >
                      <View
                        style={[
                          styles.toggle,
                          {
                            backgroundColor: r.active ? colors.green : colors.border,
                          },
                        ]}
                      />
                    </Pressable>
                  </View>
                </Card>
              ))
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { fontSize: 24, fontWeight: "700" as const, color: "#fff", fontFamily: "Inter_700Bold" },
  addBtn: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  tabRow: { flexDirection: "row", paddingHorizontal: 16, borderBottomWidth: 1, marginBottom: 4 },
  tabBtn: { flex: 1, paddingVertical: 10, alignItems: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabLabel: { fontSize: 13, fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  card: { padding: 14, gap: 10 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  catDot: { width: 10, height: 10, borderRadius: 5 },
  catName: { fontSize: 14, fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  overBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, borderWidth: 1 },
  overText: { fontSize: 10, fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  budgetAmounts: { flexDirection: "row", alignItems: "center", gap: 6 },
  amountText: { fontSize: 14, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  amountMuted: { fontSize: 12, fontFamily: "Inter_400Regular" },
  recurRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  recurIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  recurNote: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  txAmount: { fontSize: 13, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  toggle: { width: 22, height: 12, borderRadius: 6 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, marginTop: 60 },
  emptyText: { fontSize: 15, fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  emptySub: { fontSize: 13, fontFamily: "Inter_400Regular" },
});
