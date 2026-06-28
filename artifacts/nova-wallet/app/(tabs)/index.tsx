import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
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

import { ProgressBar } from "@/components/NovaCard";
import { ScoreRing } from "@/components/ScoreRing";
import { useWallet } from "@/context/WalletContext";
import { useColors } from "@/hooks/useColors";

function fmt(n: number, currency: string): string {
  if (n === 0) return `0 ${currency}`;
  if (Math.abs(n) >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1)}M ${currency}`;
  }
  if (Math.abs(n) >= 1_000) {
    return `${Math.round(n / 1_000)}k ${currency}`;
  }
  return `${Math.round(n)} ${currency}`;
}

function fmtFull(n: number, currency: string): string {
  if (currency === "FCFA") return `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
  return `${n.toLocaleString("fr-FR", { minimumFractionDigits: 0 })} ${currency}`;
}

function getInitials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "??";
}

const DAY_SHORT = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { profile, transactions, budgets, goals, totalIncome, totalExpense, totalSavings, getCategoryColor, fs } = useWallet();

  const today = new Date().toISOString().slice(0, 10);
  const topPt = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;

  // Today's transactions
  const todayTxs = useMemo(() => transactions.filter((t) => t.date === today), [transactions, today]);
  const todayIncome = todayTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const todayExpense = todayTxs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  // Last 14 days — daily income + expense
  const dailyData = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (13 - i));
      const iso = d.toISOString().slice(0, 10);
      const dayTxs = transactions.filter((t) => t.date === iso);
      const income = dayTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
      const expense = dayTxs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
      const label = DAY_SHORT[d.getDay()];
      const isToday = iso === today;
      return { iso, label, income, expense, net: income - expense, isToday };
    });
  }, [transactions, today]);

  const maxDaily = useMemo(() => Math.max(...dailyData.map((d) => Math.max(d.income, d.expense)), 1), [dailyData]);

  // Top categories
  const topCats = useMemo(() => {
    const map: Record<string, number> = {};
    transactions.filter((t) => t.type === "expense").forEach((t) => { map[t.category] = (map[t.category] ?? 0) + t.amount; });
    return Object.entries(map).sort(([, a], [, b]) => b - a).slice(0, 4)
      .map(([cat, amount]) => ({ cat, amount, pct: totalExpense > 0 ? amount / totalExpense : 0 }));
  }, [transactions, totalExpense]);

  const recentTxs = useMemo(() => transactions.slice(0, 4), [transactions]);
  const overBudgets = budgets.filter((b) => b.spent > b.limit);
  const savingsRate = totalIncome > 0 ? Math.round((totalSavings / totalIncome) * 100) : 0;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: topPt + 14, paddingBottom: 100 }]}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Header ── */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.push("/(tabs)/profile")}
            style={[styles.avatarWrap, { borderColor: colors.greenMid }]}
          >
            {profile.photoUri ? (
              <Image source={{ uri: profile.photoUri }} style={styles.avatarImg} contentFit="cover" />
            ) : (
              <View style={[styles.avatarFallback, { backgroundColor: colors.greenDim }]}>
                <Text style={[styles.avatarInitials, { color: colors.green, fontSize: fs.md }]}>
                  {getInitials(profile.name)}
                </Text>
              </View>
            )}
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greet, { color: colors.mutedForeground, fontSize: fs.sm }]}>Bonjour,</Text>
            <Text style={[styles.nameText, { fontSize: fs.xl }]}>{profile.name}</Text>
          </View>
          <Pressable
            style={[styles.iconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
          >
            <Feather name="bell" size={16} color={colors.mutedForeground} />
            {overBudgets.length > 0 && <View style={[styles.dot, { backgroundColor: colors.red }]} />}
          </Pressable>
        </View>

        {/* ── Solde hero card ── */}
        <View style={[styles.heroCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroLabel, { color: colors.mutedForeground, fontSize: fs.xs }]}>SOLDE NET</Text>
              <Text style={[styles.heroBalance, { color: totalSavings >= 0 ? colors.green : colors.red, fontSize: fs.hero }]}>
                {fmtFull(totalSavings, profile.currency)}
              </Text>
              <Text style={[styles.heroSub, { color: colors.mutedForeground, fontSize: fs.sm }]}>
                Taux d'épargne · {savingsRate}%
              </Text>
            </View>
            <ScoreRing score={profile.novaScore} size={88} strokeWidth={8} />
          </View>
          <View style={[styles.heroDivider, { backgroundColor: colors.border }]} />
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <View style={[styles.heroStatDot, { backgroundColor: colors.greenDim }]}>
                <Feather name="arrow-down-left" size={10} color={colors.green} />
              </View>
              <View>
                <Text style={[styles.heroStatLabel, { color: colors.mutedForeground, fontSize: fs.xs }]}>Revenus</Text>
                <Text style={[styles.heroStatVal, { color: colors.green, fontSize: fs.sm }]}>{fmt(totalIncome, profile.currency)}</Text>
              </View>
            </View>
            <View style={[styles.heroDivV, { backgroundColor: colors.border }]} />
            <View style={styles.heroStat}>
              <View style={[styles.heroStatDot, { backgroundColor: colors.redDim }]}>
                <Feather name="arrow-up-right" size={10} color={colors.red} />
              </View>
              <View>
                <Text style={[styles.heroStatLabel, { color: colors.mutedForeground, fontSize: fs.xs }]}>Dépenses</Text>
                <Text style={[styles.heroStatVal, { color: colors.red, fontSize: fs.sm }]}>{fmt(totalExpense, profile.currency)}</Text>
              </View>
            </View>
            <View style={[styles.heroDivV, { backgroundColor: colors.border }]} />
            <View style={styles.heroStat}>
              <View style={[styles.heroStatDot, { backgroundColor: colors.yellowDim }]}>
                <Feather name="target" size={10} color={colors.yellow} />
              </View>
              <View>
                <Text style={[styles.heroStatLabel, { color: colors.mutedForeground, fontSize: fs.xs }]}>Objectifs</Text>
                <Text style={[styles.heroStatVal, { color: colors.yellow, fontSize: fs.sm }]}>{goals.length}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Aujourd'hui ── */}
        <View style={styles.todayRow}>
          <View style={[styles.todayCard, { backgroundColor: colors.greenDim, borderColor: `${colors.green}33` }]}>
            <Feather name="arrow-down-left" size={12} color={colors.green} />
            <View>
              <Text style={[styles.todayLabel, { color: colors.green, fontSize: fs.xs }]}>Revenus aujourd'hui</Text>
              <Text style={[styles.todayVal, { color: colors.green, fontSize: fs.md }]}>{fmt(todayIncome, profile.currency)}</Text>
            </View>
          </View>
          <View style={[styles.todayCard, { backgroundColor: colors.redDim, borderColor: `${colors.red}33` }]}>
            <Feather name="arrow-up-right" size={12} color={colors.red} />
            <View>
              <Text style={[styles.todayLabel, { color: colors.red, fontSize: fs.xs }]}>Dépenses aujourd'hui</Text>
              <Text style={[styles.todayVal, { color: colors.red, fontSize: fs.md }]}>{fmt(todayExpense, profile.currency)}</Text>
            </View>
          </View>
        </View>

        {/* ── Analyse journalière 14 jours ── */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: "#fff", fontSize: fs.md }]}>Analyse journalière</Text>
            <Text style={[styles.sectionSub, { color: colors.mutedForeground, fontSize: fs.xs }]}>14 derniers jours</Text>
          </View>

          {/* Legend */}
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.green }]} />
              <Text style={[styles.legendText, { color: colors.mutedForeground, fontSize: fs.xs }]}>Revenus</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.red }]} />
              <Text style={[styles.legendText, { color: colors.mutedForeground, fontSize: fs.xs }]}>Dépenses</Text>
            </View>
          </View>

          {/* Dual bars chart */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -2 }}>
            <View style={styles.chartRow}>
              {dailyData.map((day, i) => (
                <View key={day.iso} style={styles.chartCol}>
                  {/* Net indicator dot */}
                  <View style={[styles.netDot, { backgroundColor: day.net > 0 ? `${colors.green}55` : day.net < 0 ? `${colors.red}55` : "transparent" }]} />
                  {/* Dual bars */}
                  <View style={styles.barsWrap}>
                    {/* Income bar */}
                    <View style={styles.barSlot}>
                      <View style={[styles.bar, {
                        height: day.income > 0 ? Math.max(4, (day.income / maxDaily) * 60) : 0,
                        backgroundColor: day.isToday ? colors.green : `${colors.green}55`,
                      }]} />
                    </View>
                    {/* Expense bar */}
                    <View style={styles.barSlot}>
                      <View style={[styles.bar, {
                        height: day.expense > 0 ? Math.max(4, (day.expense / maxDaily) * 60) : 0,
                        backgroundColor: day.isToday ? colors.red : `${colors.red}55`,
                      }]} />
                    </View>
                  </View>
                  <Text style={[styles.dayLabel, { color: day.isToday ? "#fff" : colors.mutedForeground, fontSize: fs.xs - 1 }]}>
                    {day.isToday ? "Auj" : day.label}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>

          {/* Daily summary row */}
          <View style={[styles.dailySummaryRow, { borderTopColor: colors.border }]}>
            {[
              { label: "Meilleur jour", val: (() => { const best = dailyData.reduce((b, d) => d.income > b.income ? d : b, dailyData[0]); return best.income > 0 ? `+${fmt(best.income, profile.currency)}` : "—"; })(), color: colors.green },
              { label: "Pire dépense", val: (() => { const worst = dailyData.reduce((b, d) => d.expense > b.expense ? d : b, dailyData[0]); return worst.expense > 0 ? `-${fmt(worst.expense, profile.currency)}` : "—"; })(), color: colors.red },
              { label: "Jours positifs", val: `${dailyData.filter((d) => d.net > 0).length}/14`, color: colors.yellow },
            ].map((m) => (
              <View key={m.label} style={styles.dailySumItem}>
                <Text style={[styles.dailySumVal, { color: m.color, fontSize: fs.sm }]}>{m.val}</Text>
                <Text style={[styles.dailySumLabel, { color: colors.mutedForeground, fontSize: fs.xs - 1 }]}>{m.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── Budget alerts ── */}
        {overBudgets.length > 0 && (
          <View style={[styles.alertCard, { backgroundColor: colors.redDim, borderColor: `${colors.red}33` }]}>
            <View style={styles.alertHead}>
              <Feather name="alert-triangle" size={13} color={colors.red} />
              <Text style={[styles.alertTitle, { color: colors.red, fontSize: fs.sm }]}>
                {overBudgets.length} budget{overBudgets.length > 1 ? "s" : ""} dépassé{overBudgets.length > 1 ? "s" : ""}
              </Text>
              <Pressable onPress={() => router.push("/(tabs)/budget")} style={{ marginLeft: "auto" as any }}>
                <Text style={[{ color: colors.red, fontSize: fs.xs }, { fontFamily: "Inter_600SemiBold" }]}>Voir →</Text>
              </Pressable>
            </View>
            {overBudgets.map((b) => (
              <View key={b.category} style={styles.alertItem}>
                <Text style={[{ color: colors.red, fontSize: fs.xs - 1 }]}>· {b.category}</Text>
                <Text style={[{ color: colors.red, fontSize: fs.xs - 1 }]}>
                  {fmt(b.spent, profile.currency)} / {fmt(b.limit, profile.currency)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* ── Top catégories ── */}
        {topCats.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: "#fff", fontSize: fs.md }]}>Top catégories</Text>
            <View style={styles.catsGrid}>
              {topCats.map(({ cat, amount, pct }) => {
                const catColor = getCategoryColor(cat);
                return (
                  <View key={cat} style={[styles.catCard, { backgroundColor: `${catColor}0D`, borderColor: `${catColor}22` }]}>
                    <View style={[styles.catDot, { backgroundColor: catColor }]} />
                    <Text style={[styles.catName, { color: "#fff", fontSize: fs.sm }]}>{cat}</Text>
                    <Text style={[styles.catPct, { color: catColor, fontSize: fs.sm }]}>{Math.round(pct * 100)}%</Text>
                    <ProgressBar value={amount} max={totalExpense} color={catColor} height={3} />
                    <Text style={[styles.catAmt, { color: colors.mutedForeground, fontSize: fs.xs - 1 }]}>
                      {fmt(amount, profile.currency)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ── Transactions récentes ── */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: "#fff", fontSize: fs.md }]}>Récentes</Text>
            <Pressable onPress={() => router.push("/(tabs)/transactions")}>
              <Text style={[{ color: colors.green, fontSize: fs.xs }, { fontFamily: "Inter_600SemiBold" }]}>Tout voir →</Text>
            </Pressable>
          </View>
          {recentTxs.length === 0 ? (
            <View style={styles.emptyBox}>
              <Feather name="inbox" size={28} color={colors.mutedForeground} />
              <Text style={[{ color: colors.mutedForeground, fontSize: fs.sm }]}>Aucune transaction</Text>
            </View>
          ) : (
            recentTxs.map((t, idx) => (
              <View key={t.id} style={[styles.txRow, idx < recentTxs.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
                <View style={[styles.txIcon, { backgroundColor: `${t.type === "income" ? colors.green : colors.red}15` }]}>
                  <Feather name={t.type === "income" ? "arrow-down-left" : "arrow-up-right"} size={13} color={t.type === "income" ? colors.green : colors.red} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.txCat, { color: "#fff", fontSize: fs.sm }]}>{t.category}</Text>
                  {t.note ? <Text style={[styles.txNote, { color: colors.mutedForeground, fontSize: fs.xs }]}>{t.note}</Text> : null}
                </View>
                <Text style={[styles.txAmt, { color: t.type === "income" ? colors.green : colors.red, fontSize: fs.sm }]}>
                  {t.type === "income" ? "+" : "-"}{fmt(t.amount, profile.currency)}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* ── Rapport mensuel ── */}
        <Pressable
          style={[styles.reportBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push("/report"); }}
        >
          <View style={[styles.reportIcon, { backgroundColor: colors.greenDim }]}>
            <Feather name="bar-chart-2" size={16} color={colors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.reportTitle, { color: "#fff", fontSize: fs.md }]}>Rapport mensuel</Text>
            <Text style={[styles.reportSub, { color: colors.mutedForeground, fontSize: fs.xs }]}>Analyse détaillée · partage PDF</Text>
          </View>
          <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
        </Pressable>

        {/* ── Actions rapides ── */}
        <View style={styles.actionsRow}>
          <Pressable
            style={[styles.actionBtn, { backgroundColor: colors.greenDim, borderColor: `${colors.green}33` }]}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push({ pathname: "/add-transaction", params: { type: "income" } }); }}
          >
            <View style={[styles.actionIcon, { backgroundColor: `${colors.green}22` }]}>
              <Feather name="plus" size={14} color={colors.green} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.green, fontSize: fs.sm }]}>Revenu</Text>
          </Pressable>
          <Pressable
            style={[styles.actionBtn, { backgroundColor: colors.redDim, borderColor: `${colors.red}33` }]}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push({ pathname: "/add-transaction", params: { type: "expense" } }); }}
          >
            <View style={[styles.actionIcon, { backgroundColor: `${colors.red}22` }]}>
              <Feather name="minus" size={14} color={colors.red} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.red, fontSize: fs.sm }]}>Dépense</Text>
          </Pressable>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 14, gap: 10 },

  // Header
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatarWrap: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, overflow: "hidden" },
  avatarImg: { width: "100%", height: "100%" },
  avatarFallback: { flex: 1, alignItems: "center", justifyContent: "center" },
  avatarInitials: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  greet: { fontFamily: "Inter_400Regular" },
  nameText: { color: "#fff", fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: 1, position: "relative" },
  dot: { width: 7, height: 7, borderRadius: 4, position: "absolute", top: 5, right: 5 },

  // Hero card
  heroCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  heroLabel: { fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.4, fontFamily: "Inter_600SemiBold" },
  heroBalance: { fontWeight: "700" as const, fontFamily: "Inter_700Bold", marginTop: 2 },
  heroSub: { fontFamily: "Inter_400Regular", marginTop: 2 },
  heroDivider: { height: 1 },
  heroStats: { flexDirection: "row", alignItems: "center" },
  heroStat: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  heroStatDot: { width: 24, height: 24, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  heroStatLabel: { fontFamily: "Inter_400Regular" },
  heroStatVal: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  heroDivV: { width: 1, height: 28, marginHorizontal: 8 },

  // Today
  todayRow: { flexDirection: "row", gap: 8 },
  todayCard: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 14, borderWidth: 1 },
  todayLabel: { fontFamily: "Inter_400Regular" },
  todayVal: { fontWeight: "700" as const, fontFamily: "Inter_700Bold", marginTop: 1 },

  // Section
  section: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 12 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  sectionSub: { fontFamily: "Inter_400Regular" },

  // Legend
  legendRow: { flexDirection: "row", gap: 14 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 6, height: 6, borderRadius: 3 },
  legendText: { fontFamily: "Inter_400Regular" },

  // Chart
  chartRow: { flexDirection: "row", alignItems: "flex-end", gap: 3, paddingVertical: 4 },
  chartCol: { width: 30, alignItems: "center", gap: 3 },
  netDot: { width: 4, height: 4, borderRadius: 2 },
  barsWrap: { flexDirection: "row", gap: 2, alignItems: "flex-end", height: 60 },
  barSlot: { width: 11, justifyContent: "flex-end", height: 60 },
  bar: { width: "100%", borderRadius: 3 },
  dayLabel: { fontFamily: "Inter_400Regular", textAlign: "center" },

  // Daily summary
  dailySummaryRow: { flexDirection: "row", borderTopWidth: 1, paddingTop: 10 },
  dailySumItem: { flex: 1, alignItems: "center", gap: 2 },
  dailySumVal: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  dailySumLabel: { fontFamily: "Inter_400Regular", textAlign: "center" },

  // Alert
  alertCard: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 6 },
  alertHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  alertTitle: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  alertItem: { flexDirection: "row", justifyContent: "space-between" },

  // Categories grid
  catsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catCard: { width: "47%", borderRadius: 12, borderWidth: 1, padding: 10, gap: 6 },
  catDot: { width: 8, height: 8, borderRadius: 4 },
  catName: { fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  catPct: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  catAmt: { fontFamily: "Inter_400Regular" },

  // Transactions
  txRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  txIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  txCat: { fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  txNote: { fontFamily: "Inter_400Regular", marginTop: 1 },
  txAmt: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  emptyBox: { alignItems: "center", gap: 8, paddingVertical: 16 },

  // Report button
  reportBtn: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, borderWidth: 1 },
  reportIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  reportTitle: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  reportSub: { fontFamily: "Inter_400Regular", marginTop: 2 },

  // Actions
  actionsRow: { flexDirection: "row", gap: 8, marginBottom: 6 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 14, borderRadius: 14, borderWidth: 1 },
  actionIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  actionLabel: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
});
