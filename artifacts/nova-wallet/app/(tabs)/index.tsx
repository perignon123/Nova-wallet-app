import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useMemo } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, MiniBarChart, ProgressBar, StatCard } from "@/components/NovaCard";
import { ScoreRing } from "@/components/ScoreRing";
import { useWallet } from "@/context/WalletContext";
import { useColors } from "@/hooks/useColors";

function fmt(n: number, currency: string): string {
  if (currency === "FCFA") return `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
  return `${n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} ${currency}`;
}

const DAY_LABELS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { profile, transactions, budgets, goals, totalIncome, totalExpense, totalSavings, getCategoryColor } = useWallet();

  const last7 = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const iso = d.toISOString().slice(0, 10);
      const dayTxs = transactions.filter((t) => t.date === iso && t.type === "expense");
      const value = dayTxs.reduce((s, t) => s + t.amount, 0);
      const dayIdx = (d.getDay() + 6) % 7;
      return { label: DAY_LABELS[dayIdx], value, isToday: i === 6 };
    });
  }, [transactions]);

  const recentTxs = useMemo(
    () => transactions.slice(0, 5),
    [transactions],
  );

  const overBudgets = budgets.filter((b) => b.spent > b.limit);
  const savingsRate = totalIncome > 0 ? Math.round((totalSavings / totalIncome) * 100) : 0;

  const topCategories = useMemo(() => {
    const map: Record<string, number> = {};
    transactions.filter((t) => t.type === "expense").forEach((t) => {
      map[t.category] = (map[t.category] ?? 0) + t.amount;
    });
    return Object.entries(map)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 4)
      .map(([cat, amount]) => ({ cat, amount, pct: totalExpense > 0 ? amount / totalExpense : 0 }));
  }, [transactions, totalExpense]);

  const topPt = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingTop: topPt + 16, paddingBottom: 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Bonjour,</Text>
            <Text style={styles.name}>{profile.name}</Text>
          </View>
          <Pressable
            style={[styles.bellBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
          >
            <Feather name="bell" size={18} color={colors.mutedForeground} />
            {overBudgets.length > 0 && (
              <View style={[styles.badge, { backgroundColor: colors.red }]} />
            )}
          </Pressable>
        </View>

        {/* NOVA Score hero card */}
        <Card style={styles.scoreCard}>
          <View style={styles.scoreRow}>
            <ScoreRing score={profile.novaScore} size={110} strokeWidth={9} />
            <View style={styles.scoreInfo}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>SCORE NOVA</Text>
              <Text style={[styles.sectionTitle, { color: "#fff" }]}>Santé financière</Text>
              <View style={{ gap: 8, marginTop: 8 }}>
                <View style={styles.scoreMetric}>
                  <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>Taux d'épargne</Text>
                  <Text style={[styles.metricValue, { color: savingsRate >= 20 ? colors.green : colors.yellow }]}>
                    {savingsRate}%
                  </Text>
                </View>
                <View style={styles.scoreMetric}>
                  <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>Budget respectés</Text>
                  <Text style={[styles.metricValue, { color: colors.green }]}>
                    {budgets.filter((b) => b.spent <= b.limit).length}/{budgets.length}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </Card>

        {/* Balance stats */}
        <View style={styles.statsRow}>
          <StatCard
            label="Revenus"
            value={fmt(totalIncome, profile.currency)}
            color={colors.green}
            style={{ flex: 1 }}
          />
          <StatCard
            label="Dépenses"
            value={fmt(totalExpense, profile.currency)}
            color={colors.red}
            style={{ flex: 1 }}
          />
        </View>
        <StatCard
          label="Épargne nette"
          value={fmt(totalSavings, profile.currency)}
          color={totalSavings >= 0 ? colors.green : colors.red}
          sub={`${savingsRate}% de vos revenus`}
        />

        {/* 7-day chart */}
        <Card style={styles.chartCard}>
          <Text style={[styles.cardTitle, { color: colors.mutedForeground }]}>Dépenses — 7 derniers jours</Text>
          <MiniBarChart data={last7} color={colors.green} height={56} />
        </Card>

        {/* Budget alerts */}
        {overBudgets.length > 0 && (
          <Card style={[styles.alertCard, { borderColor: `${colors.red}44` }]}>
            <View style={styles.alertHeader}>
              <Feather name="alert-triangle" size={14} color={colors.red} />
              <Text style={[styles.alertTitle, { color: colors.red }]}>
                {overBudgets.length} budget{overBudgets.length > 1 ? "s" : ""} dépassé{overBudgets.length > 1 ? "s" : ""}
              </Text>
            </View>
            {overBudgets.map((b) => (
              <Text key={b.category} style={[styles.alertItem, { color: colors.mutedForeground }]}>
                · {b.category}: {fmt(b.spent, profile.currency)} / {fmt(b.limit, profile.currency)}
              </Text>
            ))}
          </Card>
        )}

        {/* Top categories */}
        {topCategories.length > 0 && (
          <Card style={styles.section}>
            <Text style={[styles.cardTitle, { color: colors.mutedForeground }]}>Top catégories</Text>
            <View style={{ gap: 10 }}>
              {topCategories.map(({ cat, amount, pct }) => (
                <View key={cat} style={styles.catRow}>
                  <View style={[styles.catDot, { backgroundColor: getCategoryColor(cat) }]} />
                  <Text style={[styles.catName, { color: "#fff" }]}>{cat}</Text>
                  <Text style={[styles.catPct, { color: colors.mutedForeground }]}>{Math.round(pct * 100)}%</Text>
                  <View style={{ flex: 1 }}>
                    <ProgressBar
                      value={amount}
                      max={totalExpense}
                      color={colors.green}
                      height={4}
                    />
                  </View>
                </View>
              ))}
            </View>
          </Card>
        )}

        {/* Recent transactions */}
        <Card style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.cardTitle, { color: colors.mutedForeground }]}>Récentes</Text>
            <Pressable onPress={() => router.push("/(tabs)/transactions")}>
              <Text style={[styles.seeAll, { color: colors.green }]}>Voir tout</Text>
            </Pressable>
          </View>
          {recentTxs.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Aucune transaction</Text>
          ) : (
            recentTxs.map((t) => (
              <View key={t.id} style={[styles.txRow, { borderBottomColor: colors.border }]}>
                <View style={[styles.txIcon, { backgroundColor: `${t.type === "income" ? colors.green : colors.red}18` }]}>
                  <Feather
                    name={t.type === "income" ? "arrow-down-left" : "arrow-up-right"}
                    size={14}
                    color={t.type === "income" ? colors.green : colors.red}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.txCat, { color: "#fff" }]}>{t.category}</Text>
                  <Text style={[styles.txNote, { color: colors.mutedForeground }]}>{t.note || t.date}</Text>
                </View>
                <Text style={[styles.txAmount, { color: t.type === "income" ? colors.green : colors.red }]}>
                  {t.type === "income" ? "+" : "-"}{fmt(t.amount, profile.currency)}
                </Text>
              </View>
            ))
          )}
        </Card>

        {/* Quick actions */}
        <View style={styles.statsRow}>
          <Pressable
            style={[styles.actionBtn, { backgroundColor: colors.greenDim, borderColor: `${colors.green}44` }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push({ pathname: "/add-transaction", params: { type: "income" } });
            }}
          >
            <Feather name="plus-circle" size={18} color={colors.green} />
            <Text style={[styles.actionLabel, { color: colors.green }]}>Revenu</Text>
          </Pressable>
          <Pressable
            style={[styles.actionBtn, { backgroundColor: colors.redDim, borderColor: `${colors.red}44` }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push({ pathname: "/add-transaction", params: { type: "expense" } });
            }}
          >
            <Feather name="minus-circle" size={18} color={colors.red} />
            <Text style={[styles.actionLabel, { color: colors.red }]}>Dépense</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 16, gap: 12 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  greeting: { fontSize: 13, color: "#8a8a8a", fontFamily: "Inter_400Regular" },
  name: { fontSize: 22, fontWeight: "700" as const, color: "#fff", fontFamily: "Inter_700Bold" },
  bellBtn: {
    width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center",
    borderWidth: 1, position: "relative",
  },
  badge: { width: 8, height: 8, borderRadius: 4, position: "absolute", top: 6, right: 6 },
  scoreCard: { padding: 16 },
  scoreRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  scoreInfo: { flex: 1 },
  label: { fontSize: 10, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.5, fontFamily: "Inter_600SemiBold" },
  sectionTitle: { fontSize: 16, fontWeight: "700" as const, fontFamily: "Inter_700Bold", marginTop: 2 },
  scoreMetric: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  metricLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  metricValue: { fontSize: 13, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  statsRow: { flexDirection: "row", gap: 10 },
  chartCard: { padding: 14, gap: 10 },
  cardTitle: { fontSize: 10, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.4, fontFamily: "Inter_600SemiBold" },
  alertCard: { padding: 14, borderWidth: 1, gap: 6 },
  alertHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  alertTitle: { fontSize: 13, fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  alertItem: { fontSize: 12, fontFamily: "Inter_400Regular" },
  section: { padding: 14, gap: 10 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  seeAll: { fontSize: 12, fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  catRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  catDot: { width: 8, height: 8, borderRadius: 4 },
  catName: { fontSize: 12, fontFamily: "Inter_500Medium", width: 90 },
  catPct: { fontSize: 11, fontFamily: "Inter_400Regular", width: 32, textAlign: "right" },
  txRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1 },
  txIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  txCat: { fontSize: 13, fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  txNote: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
  txAmount: { fontSize: 13, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 14, borderRadius: 14, borderWidth: 1 },
  actionLabel: { fontSize: 14, fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", paddingVertical: 8 },
});
