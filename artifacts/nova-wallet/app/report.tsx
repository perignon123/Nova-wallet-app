import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Polyline } from "react-native-svg";

import { ProgressBar } from "@/components/NovaCard";
import { ScoreRing } from "@/components/ScoreRing";
import { useWallet } from "@/context/WalletContext";
import { useColors } from "@/hooks/useColors";

const MONTHS_FR = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

function fmt(n: number, currency: string): string {
  if (currency === "FCFA") return `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
  return `${n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} ${currency}`;
}

function fmtCompact(n: number, currency: string): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ${currency}`;
  if (Math.abs(n) >= 1_000) return `${Math.round(n / 1_000)}k ${currency}`;
  return `${Math.round(n)} ${currency}`;
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

export default function ReportScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { transactions, budgets, goals, profile, fs } = useWallet();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-indexed

  const topPt = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;
  const bottomPt = Platform.OS === "web" ? Math.max(insets.bottom, 34) : insets.bottom;

  function prevMonth() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (month === 0) { setMonth(11); setYear((y) => y - 1); }
    else setMonth((m) => m - 1);
  }
  function nextMonth() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();
    if (isCurrentMonth) return;
    if (month === 11) { setMonth(0); setYear((y) => y + 1); }
    else setMonth((m) => m + 1);
  }

  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();

  // Filter transactions for selected month
  const monthTxs = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    return transactions.filter((t) => t.date.startsWith(prefix));
  }, [transactions, year, month]);

  const totalIncome = monthTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const totalExpense = monthTxs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const netSavings = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : 0;

  // Daily breakdown for the month
  const days = daysInMonth(year, month);
  const dailyData = useMemo(() => {
    return Array.from({ length: days }, (_, i) => {
      const day = i + 1;
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const dayTxs = monthTxs.filter((t) => t.date === iso);
      return {
        day,
        income: dayTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0),
        expense: dayTxs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0),
      };
    });
  }, [monthTxs, days, year, month]);

  const maxDay = useMemo(() => Math.max(...dailyData.map((d) => Math.max(d.income, d.expense)), 1), [dailyData]);

  // Category breakdown
  const catBreakdown = useMemo(() => {
    const map: Record<string, { income: number; expense: number }> = {};
    monthTxs.forEach((t) => {
      if (!map[t.category]) map[t.category] = { income: 0, expense: 0 };
      map[t.category][t.type] += t.amount;
    });
    return Object.entries(map)
      .map(([cat, { income, expense }]) => ({ cat, income, expense, total: income + expense }))
      .sort((a, b) => b.total - a.total);
  }, [monthTxs]);

  // Running balance line data (cumulative day by day)
  const runningBalance = useMemo(() => {
    let bal = 0;
    return dailyData.map((d) => {
      bal += d.income - d.expense;
      return bal;
    });
  }, [dailyData]);

  const minBal = Math.min(...runningBalance, 0);
  const maxBal = Math.max(...runningBalance, 1);

  // Sparkline path
  const CHART_W = 320;
  const CHART_H = 80;
  const sparkPoints = useMemo(() => {
    return runningBalance.map((v, i) => {
      const x = (i / Math.max(runningBalance.length - 1, 1)) * CHART_W;
      const y = CHART_H - ((v - minBal) / (maxBal - minBal)) * CHART_H;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");
  }, [runningBalance, minBal, maxBal, CHART_W, CHART_H]);

  const zeroY = CHART_H - ((0 - minBal) / (maxBal - minBal)) * CHART_H;

  // Weekly totals
  const weeklyData = useMemo(() => {
    const weeks: { label: string; income: number; expense: number }[] = [];
    for (let w = 0; w < 5; w++) {
      const startDay = w * 7 + 1;
      const endDay = Math.min(startDay + 6, days);
      if (startDay > days) break;
      const weekTxs = dailyData.slice(startDay - 1, endDay);
      weeks.push({
        label: `S${w + 1}`,
        income: weekTxs.reduce((s, d) => s + d.income, 0),
        expense: weekTxs.reduce((s, d) => s + d.expense, 0),
      });
    }
    return weeks;
  }, [dailyData, days]);

  const maxWeekly = useMemo(() => Math.max(...weeklyData.flatMap((w) => [w.income, w.expense]), 1), [weeklyData]);

  // Share report
  async function handleShare() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const catLines = catBreakdown
      .filter((c) => c.expense > 0)
      .slice(0, 5)
      .map((c) => `  • ${c.cat}: -${fmt(c.expense, profile.currency)}`)
      .join("\n");

    const text = [
      `📊 RAPPORT NOVA WALLET — ${MONTHS_FR[month]} ${year}`,
      "",
      `💰 Revenus : +${fmt(totalIncome, profile.currency)}`,
      `💸 Dépenses : -${fmt(totalExpense, profile.currency)}`,
      `📈 Épargne nette : ${netSavings >= 0 ? "+" : ""}${fmt(netSavings, profile.currency)}`,
      `📉 Taux d'épargne : ${savingsRate}%`,
      "",
      `🏷️ Top dépenses :`,
      catLines || "  Aucune dépense ce mois",
      "",
      `🎯 Objectifs : ${goals.length} en cours`,
      `✅ Budgets respectés : ${budgets.filter((b) => b.spent <= b.limit).length}/${budgets.length}`,
      "",
      `Score NOVA : ${profile.novaScore}/100`,
      "",
      "Généré par Nova Wallet 🌿",
    ].join("\n");

    try {
      await Share.share({ message: text, title: `Rapport ${MONTHS_FR[month]} ${year}` });
    } catch {
      Alert.alert("Erreur", "Impossible de partager le rapport.");
    }
  }

  const getCategoryColor = (cat: string): string => {
    const colors_map: Record<string, string> = {
      Alimentation: "#00ff88", Transport: "#38bdf8", Logement: "#c084fc",
      Loisirs: "#fbbf24", Santé: "#fb923c", Éducation: "#f472b6",
      Épargne: "#34d399", Salaire: "#00ff88", Freelance: "#38bdf8", Autre: "#8a8a8a",
    };
    return colors_map[cat] ?? "#8a8a8a";
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPt + 12, borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Feather name="arrow-left" size={16} color="#fff" />
        </Pressable>
        <Text style={[styles.headerTitle, { color: "#fff", fontSize: fs.lg }]}>Rapport mensuel</Text>
        <Pressable
          style={[styles.shareBtn, { backgroundColor: colors.greenDim, borderColor: `${colors.green}44` }]}
          onPress={handleShare}
        >
          <Feather name="share-2" size={14} color={colors.green} />
          <Text style={[styles.shareBtnText, { color: colors.green, fontSize: fs.sm }]}>Partager</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPt + 30 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Month selector */}
        <View style={[styles.monthRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable style={[styles.arrowBtn, { backgroundColor: colors.muted }]} onPress={prevMonth}>
            <Feather name="chevron-left" size={18} color="#fff" />
          </Pressable>
          <View style={styles.monthCenter}>
            <Text style={[styles.monthName, { color: "#fff", fontSize: fs.xl }]}>
              {MONTHS_FR[month]}
            </Text>
            <Text style={[styles.monthYear, { color: colors.mutedForeground, fontSize: fs.sm }]}>{year}</Text>
          </View>
          <Pressable
            style={[styles.arrowBtn, { backgroundColor: isCurrentMonth ? colors.card : colors.muted, opacity: isCurrentMonth ? 0.3 : 1 }]}
            onPress={nextMonth}
            disabled={isCurrentMonth}
          >
            <Feather name="chevron-right" size={18} color="#fff" />
          </Pressable>
        </View>

        {/* Summary KPIs */}
        <View style={styles.kpiGrid}>
          {[
            { label: "Revenus", value: fmt(totalIncome, profile.currency), color: colors.green, icon: "arrow-down-left", bg: colors.greenDim },
            { label: "Dépenses", value: fmt(totalExpense, profile.currency), color: colors.red, icon: "arrow-up-right", bg: colors.redDim },
            { label: "Épargne nette", value: fmt(netSavings, profile.currency), color: netSavings >= 0 ? colors.green : colors.red, icon: "trending-up", bg: netSavings >= 0 ? colors.greenDim : colors.redDim },
            { label: "Taux d'épargne", value: `${savingsRate}%`, color: savingsRate >= 20 ? colors.green : savingsRate >= 10 ? colors.yellow : colors.red, icon: "percent", bg: colors.yellowDim },
          ].map((k) => (
            <View key={k.label} style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.kpiIcon, { backgroundColor: k.bg }]}>
                <Feather name={k.icon as any} size={13} color={k.color} />
              </View>
              <Text style={[styles.kpiValue, { color: k.color, fontSize: fs.md }]}>{k.value}</Text>
              <Text style={[styles.kpiLabel, { color: colors.mutedForeground, fontSize: fs.xs }]}>{k.label}</Text>
            </View>
          ))}
        </View>

        {/* NOVA Score */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.scoreRow}>
            <ScoreRing score={profile.novaScore} size={90} strokeWidth={8} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.sectionTitle, { color: "#fff", fontSize: fs.md }]}>Score NOVA</Text>
              <Text style={[styles.sectionSub, { color: colors.mutedForeground, fontSize: fs.sm }]}>
                {savingsRate >= 20 ? "Excellent taux d'épargne !" : savingsRate >= 10 ? "Bon, visez 20% d'épargne." : "Réduisez vos dépenses."}
              </Text>
              <View style={{ marginTop: 8 }}>
                <ProgressBar value={profile.novaScore} max={100} color={colors.green} height={6} />
              </View>
            </View>
          </View>
        </View>

        {/* Running balance sparkline */}
        {monthTxs.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sectionHead}>
              <Text style={[styles.sectionTitle, { color: "#fff", fontSize: fs.md }]}>Solde cumulé</Text>
              <Text style={[styles.sectionSub, { color: netSavings >= 0 ? colors.green : colors.red, fontSize: fs.sm }]}>
                {netSavings >= 0 ? "+" : ""}{fmtCompact(netSavings, profile.currency)}
              </Text>
            </View>
            <View style={{ overflow: "hidden", borderRadius: 8 }}>
              <Svg width={CHART_W} height={CHART_H + 4}>
                {/* Zero line */}
                <Line x1="0" y1={zeroY} x2={CHART_W} y2={zeroY} stroke={colors.border} strokeWidth="1" strokeDasharray="4 4" />
                {/* Sparkline */}
                {sparkPoints.length > 0 && (
                  <Polyline
                    points={sparkPoints}
                    fill="none"
                    stroke={netSavings >= 0 ? colors.green : colors.red}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {/* Last point dot */}
                {runningBalance.length > 0 && (() => {
                  const last = runningBalance[runningBalance.length - 1];
                  const lx = CHART_W;
                  const ly = CHART_H - ((last - minBal) / (maxBal - minBal)) * CHART_H;
                  return (
                    <Circle cx={lx} cy={ly} r="4" fill={netSavings >= 0 ? colors.green : colors.red} />
                  );
                })()}
              </Svg>
            </View>
            <View style={styles.sparkLabels}>
              <Text style={[styles.sparkLabel, { color: colors.mutedForeground, fontSize: fs.xs }]}>1er {MONTHS_FR[month]}</Text>
              <Text style={[styles.sparkLabel, { color: colors.mutedForeground, fontSize: fs.xs }]}>{days} {MONTHS_FR[month]}</Text>
            </View>
          </View>
        )}

        {/* Weekly bars */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: "#fff", fontSize: fs.md }]}>Par semaine</Text>
            <View style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: colors.green }]} />
              <Text style={[{ color: colors.mutedForeground, fontSize: fs.xs }]}>Rev.</Text>
              <View style={[styles.legendDot, { backgroundColor: colors.red }]} />
              <Text style={[{ color: colors.mutedForeground, fontSize: fs.xs }]}>Dép.</Text>
            </View>
          </View>
          {weeklyData.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground, fontSize: fs.sm }]}>Aucune donnée</Text>
          ) : (
            <View style={styles.weeklyChart}>
              {weeklyData.map((w) => (
                <View key={w.label} style={styles.weekCol}>
                  <View style={styles.weekBars}>
                    {/* Income */}
                    <View style={[styles.weekBarTrack, { height: 80 }]}>
                      <View style={[styles.weekBar, {
                        height: Math.max(w.income > 0 ? 4 : 0, (w.income / maxWeekly) * 76),
                        backgroundColor: colors.green,
                      }]} />
                    </View>
                    {/* Expense */}
                    <View style={[styles.weekBarTrack, { height: 80 }]}>
                      <View style={[styles.weekBar, {
                        height: Math.max(w.expense > 0 ? 4 : 0, (w.expense / maxWeekly) * 76),
                        backgroundColor: colors.red,
                      }]} />
                    </View>
                  </View>
                  <Text style={[styles.weekLabel, { color: colors.mutedForeground, fontSize: fs.xs }]}>{w.label}</Text>
                  <Text style={[styles.weekNet, { color: w.income >= w.expense ? colors.green : colors.red, fontSize: fs.xs - 1 }]}>
                    {w.income >= w.expense ? "+" : ""}{fmtCompact(w.income - w.expense, "")}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Daily bar chart */}
        {monthTxs.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: "#fff", fontSize: fs.md }]}>Activité quotidienne</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.dailyChart}>
                {dailyData.map((d) => (
                  <View key={d.day} style={styles.dailyCol}>
                    <View style={styles.dailyBars}>
                      <View style={[styles.dailyBarSlot, { height: 50 }]}>
                        <View style={[styles.dailyBar, { height: d.income > 0 ? Math.max(3, (d.income / maxDay) * 46) : 0, backgroundColor: `${colors.green}88` }]} />
                      </View>
                      <View style={[styles.dailyBarSlot, { height: 50 }]}>
                        <View style={[styles.dailyBar, { height: d.expense > 0 ? Math.max(3, (d.expense / maxDay) * 46) : 0, backgroundColor: `${colors.red}88` }]} />
                      </View>
                    </View>
                    <Text style={[styles.dailyDayNum, {
                      color: d.day === now.getDate() && isCurrentMonth ? "#fff" : colors.mutedForeground,
                      fontSize: fs.xs - 1,
                    }]}>{d.day}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        {/* Category breakdown */}
        {catBreakdown.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: "#fff", fontSize: fs.md }]}>Répartition par catégorie</Text>
            <View style={{ gap: 12 }}>
              {catBreakdown.map(({ cat, income, expense }) => {
                const catColor = getCategoryColor(cat);
                return (
                  <View key={cat} style={styles.catRow}>
                    <View style={[styles.catDot, { backgroundColor: catColor }]} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.catHeader}>
                        <Text style={[styles.catName, { color: "#fff", fontSize: fs.sm }]}>{cat}</Text>
                        <View style={styles.catAmts}>
                          {income > 0 && (
                            <Text style={[styles.catIncome, { color: colors.green, fontSize: fs.xs }]}>
                              +{fmtCompact(income, "")}
                            </Text>
                          )}
                          {expense > 0 && (
                            <Text style={[styles.catExpense, { color: colors.red, fontSize: fs.xs }]}>
                              -{fmtCompact(expense, "")}
                            </Text>
                          )}
                        </View>
                      </View>
                      {expense > 0 && (
                        <ProgressBar value={expense} max={totalExpense} color={catColor} height={4} />
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Budget status */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: "#fff", fontSize: fs.md }]}>Budgets</Text>
            <Text style={[styles.sectionSub, { color: colors.green, fontSize: fs.sm }]}>
              {budgets.filter((b) => b.spent <= b.limit).length}/{budgets.length} respectés
            </Text>
          </View>
          {budgets.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground, fontSize: fs.sm }]}>Aucun budget défini</Text>
          ) : (
            budgets.map((b) => {
              const over = b.spent > b.limit;
              const pct = b.limit > 0 ? Math.round((b.spent / b.limit) * 100) : 0;
              return (
                <View key={b.category} style={styles.budgetRow}>
                  <View style={styles.budgetHeader}>
                    <View style={[styles.catDot, { backgroundColor: b.color }]} />
                    <Text style={[styles.catName, { color: "#fff", fontSize: fs.sm }]}>{b.category}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: over ? colors.redDim : colors.greenDim, borderColor: over ? `${colors.red}44` : `${colors.green}44` }]}>
                      <Text style={[styles.statusText, { color: over ? colors.red : colors.green, fontSize: fs.xs - 1 }]}>
                        {over ? `+${pct - 100}%` : `${pct}%`}
                      </Text>
                    </View>
                    <Text style={[styles.budgetAmt, { color: over ? colors.red : colors.mutedForeground, fontSize: fs.xs }]}>
                      {fmtCompact(b.spent, "")} / {fmtCompact(b.limit, "")}
                    </Text>
                  </View>
                  <ProgressBar value={b.spent} max={b.limit} color={over ? colors.red : b.color} height={5} />
                </View>
              );
            })
          )}
        </View>

        {/* Goals progress */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: "#fff", fontSize: fs.md }]}>Objectifs</Text>
            <Text style={[styles.sectionSub, { color: colors.green, fontSize: fs.sm }]}>
              {goals.filter((g) => g.current >= g.target).length}/{goals.length} atteints
            </Text>
          </View>
          {goals.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground, fontSize: fs.sm }]}>Aucun objectif</Text>
          ) : (
            goals.map((g) => {
              const pct = g.target > 0 ? g.current / g.target : 0;
              const done = pct >= 1;
              return (
                <View key={g.id} style={styles.goalRow}>
                  <View style={styles.goalHeader}>
                    <View style={[styles.catDot, { backgroundColor: g.color }]} />
                    <Text style={[styles.catName, { color: "#fff", fontSize: fs.sm }]}>{g.title}</Text>
                    <Text style={[styles.goalPct, { color: done ? colors.green : g.color, fontSize: fs.sm }]}>
                      {Math.round(pct * 100)}%
                    </Text>
                    {done && (
                      <View style={[styles.statusBadge, { backgroundColor: colors.greenDim, borderColor: `${colors.green}44` }]}>
                        <Feather name="check" size={10} color={colors.green} />
                      </View>
                    )}
                  </View>
                  <ProgressBar value={g.current} max={g.target} color={done ? colors.green : g.color} height={5} />
                  <Text style={[styles.goalAmts, { color: colors.mutedForeground, fontSize: fs.xs }]}>
                    {fmtCompact(g.current, profile.currency)} / {fmtCompact(g.target, profile.currency)}
                  </Text>
                </View>
              );
            })
          )}
        </View>

        {/* Empty state */}
        {monthTxs.length === 0 && (
          <View style={styles.emptyState}>
            <Feather name="bar-chart-2" size={48} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: "#fff", fontSize: fs.lg }]}>Aucune donnée</Text>
            <Text style={[styles.emptySub, { color: colors.mutedForeground, fontSize: fs.sm }]}>
              Aucune transaction enregistrée pour {MONTHS_FR[month]} {year}.
            </Text>
          </View>
        )}

        {/* Share CTA */}
        <Pressable
          style={[styles.shareCTA, { backgroundColor: colors.greenDim, borderColor: `${colors.green}44` }]}
          onPress={handleShare}
        >
          <Feather name="share-2" size={16} color={colors.green} />
          <View>
            <Text style={[styles.shareCTATitle, { color: colors.green, fontSize: fs.md }]}>Partager ce rapport</Text>
            <Text style={[styles.shareCTASub, { color: colors.mutedForeground, fontSize: fs.sm }]}>
              Envoyez un résumé par message ou email
            </Text>
          </View>
        </Pressable>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1,
  },
  backBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  headerTitle: { flex: 1, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  shareBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  shareBtnText: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },

  scroll: { paddingHorizontal: 14, paddingTop: 14, gap: 12 },

  // Month selector
  monthRow: { flexDirection: "row", alignItems: "center", borderRadius: 16, borderWidth: 1, padding: 8 },
  arrowBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  monthCenter: { flex: 1, alignItems: "center" },
  monthName: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  monthYear: { fontFamily: "Inter_400Regular", marginTop: 2 },

  // KPI grid
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  kpiCard: { width: "47.5%", borderRadius: 14, borderWidth: 1, padding: 12, gap: 6 },
  kpiIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  kpiValue: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  kpiLabel: { fontFamily: "Inter_400Regular" },

  // Sections
  section: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 12 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  sectionSub: { fontFamily: "Inter_400Regular" },

  // Score
  scoreRow: { flexDirection: "row", alignItems: "center", gap: 16 },

  // Sparkline
  sparkLabels: { flexDirection: "row", justifyContent: "space-between" },
  sparkLabel: { fontFamily: "Inter_400Regular" },

  // Legend
  legendRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 6, height: 6, borderRadius: 3 },

  // Weekly
  weeklyChart: { flexDirection: "row", gap: 8, alignItems: "flex-end" },
  weekCol: { flex: 1, alignItems: "center", gap: 4 },
  weekBars: { flexDirection: "row", gap: 3, alignItems: "flex-end" },
  weekBarTrack: { width: 16, justifyContent: "flex-end" },
  weekBar: { width: "100%", borderRadius: 3 },
  weekLabel: { fontFamily: "Inter_500Medium", fontWeight: "500" as const },
  weekNet: { fontFamily: "Inter_600SemiBold", fontWeight: "600" as const },

  // Daily
  dailyChart: { flexDirection: "row", alignItems: "flex-end", gap: 2, paddingVertical: 4 },
  dailyCol: { width: 18, alignItems: "center", gap: 2 },
  dailyBars: { flexDirection: "row", gap: 1, alignItems: "flex-end" },
  dailyBarSlot: { width: 7, justifyContent: "flex-end" },
  dailyBar: { width: "100%", borderRadius: 2 },
  dailyDayNum: { fontFamily: "Inter_400Regular" },

  // Categories
  catRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  catDot: { width: 9, height: 9, borderRadius: 5, marginTop: 4 },
  catHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  catName: { fontWeight: "500" as const, fontFamily: "Inter_500Medium", flex: 1 },
  catAmts: { flexDirection: "row", gap: 8 },
  catIncome: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  catExpense: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },

  // Budget
  budgetRow: { gap: 6 },
  budgetHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  statusBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, borderWidth: 1 },
  statusText: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  budgetAmt: { marginLeft: "auto" as any, fontFamily: "Inter_400Regular" },

  // Goals
  goalRow: { gap: 6 },
  goalHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  goalPct: { marginLeft: "auto" as any, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  goalAmts: { fontFamily: "Inter_400Regular" },

  // Empty
  emptyText: { fontFamily: "Inter_400Regular", textAlign: "center", paddingVertical: 8 },
  emptyState: { alignItems: "center", gap: 10, paddingVertical: 32 },
  emptyTitle: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  emptySub: { fontFamily: "Inter_400Regular", textAlign: "center" },

  // Share CTA
  shareCTA: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, borderWidth: 1 },
  shareCTATitle: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  shareCTASub: { fontFamily: "Inter_400Regular", marginTop: 2 },
});
