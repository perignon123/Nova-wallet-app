import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useMemo, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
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

type TypeFilter = "all" | "income" | "expense";

type PeriodFilter = "7j" | "30j" | "3m" | "tout";

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  "7j": "7 jours",
  "30j": "30 jours",
  "3m": "3 mois",
  "tout": "Tout",
};

function fmt(n: number, currency: string): string {
  if (currency === "FCFA") return `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
  return `${n.toLocaleString("fr-FR", { minimumFractionDigits: 0 })} ${currency}`;
}

function fmtCompact(n: number, currency: string): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ${currency}`;
  if (Math.abs(n) >= 1_000) return `${Math.round(n / 1_000)}k ${currency}`;
  return `${Math.round(n)} ${currency}`;
}

function fmtDate(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

function getPeriodStart(period: PeriodFilter): string | null {
  if (period === "tout") return null;
  const d = new Date();
  if (period === "7j") d.setDate(d.getDate() - 7);
  else if (period === "30j") d.setDate(d.getDate() - 30);
  else if (period === "3m") d.setMonth(d.getMonth() - 3);
  return d.toISOString().slice(0, 10);
}

function groupByDate(txs: ReturnType<typeof useWallet>["transactions"]) {
  const map = new Map<string, typeof txs>();
  txs.forEach((t) => {
    if (!map.has(t.date)) map.set(t.date, []);
    map.get(t.date)!.push(t);
  });
  return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
}

export default function TransactionsScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { transactions, deleteTransaction, profile, getCategoryColor, fs } = useWallet();

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [period, setPeriod] = useState<PeriodFilter>("tout");
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [showCatPicker, setShowCatPicker] = useState(false);

  const inputRef = useRef<TextInput>(null);
  const topPt = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;

  // All unique categories
  const allCats = useMemo(() => {
    const cats = new Set(transactions.map((t) => t.category));
    return Array.from(cats).sort();
  }, [transactions]);

  // Apply all filters
  const filtered = useMemo(() => {
    const periodStart = getPeriodStart(period);
    const q = query.trim().toLowerCase();
    return transactions.filter((t) => {
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (periodStart && t.date < periodStart) return false;
      if (selectedCat && t.category !== selectedCat) return false;
      if (q && !t.category.toLowerCase().includes(q) && !t.note.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [transactions, typeFilter, period, selectedCat, query]);

  const filteredIncome = filtered.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const filteredExpense = filtered.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  const hasActiveFilter = typeFilter !== "all" || period !== "tout" || selectedCat !== null || query.trim() !== "";

  function clearAllFilters() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setQuery("");
    setTypeFilter("all");
    setPeriod("tout");
    setSelectedCat(null);
    setShowCatPicker(false);
  }

  function handleDelete(id: string) {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert("Supprimer", "Supprimer cette transaction ?", [
      { text: "Annuler", style: "cancel" },
      { text: "Supprimer", style: "destructive", onPress: () => deleteTransaction(id) },
    ]);
  }

  type ListItem =
    | { kind: "header"; date: string }
    | { kind: "tx"; id: string; type: "income" | "expense"; category: string; amount: number; date: string; note: string };

  const listData: ListItem[] = useMemo(() => {
    const items: ListItem[] = [];
    grouped.forEach(([date, txs]) => {
      items.push({ kind: "header", date });
      txs.forEach((t) => items.push({ kind: "tx", ...t }));
    });
    return items;
  }, [grouped]);

  function renderItem({ item }: { item: ListItem }) {
    if (item.kind === "header") {
      return (
        <Text style={[styles.dateHeader, { color: colors.mutedForeground, fontSize: fs.xs }]}>
          {fmtDate(item.date)}
        </Text>
      );
    }
    const catColor = getCategoryColor(item.category);
    return (
      <Pressable
        style={[styles.txRow, { backgroundColor: colors.card, borderColor: colors.border }]}
        onLongPress={() => handleDelete(item.id)}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          if (selectedCat === item.category) setSelectedCat(null);
          else setSelectedCat(item.category);
        }}
      >
        <View style={[styles.txIcon, { backgroundColor: `${catColor}18` }]}>
          <Feather name={item.type === "income" ? "arrow-down-left" : "arrow-up-right"} size={15} color={catColor} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.txCat, { color: "#fff", fontSize: fs.sm }]}>{item.category}</Text>
          {item.note ? <Text style={[styles.txNote, { color: colors.mutedForeground, fontSize: fs.xs }]}>{item.note}</Text> : null}
        </View>
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          <Text style={[styles.txAmount, { color: item.type === "income" ? colors.green : colors.red, fontSize: fs.sm }]}>
            {item.type === "income" ? "+" : "-"}{fmt(item.amount, profile.currency)}
          </Text>
          <Text style={[styles.txDate, { color: colors.mutedForeground, fontSize: fs.xs - 1 }]}>{item.date.slice(8)}/{item.date.slice(5, 7)}</Text>
        </View>
      </Pressable>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: topPt + 16 }]}>
        <Text style={[styles.title, { fontSize: fs.xl }]}>Transactions</Text>
        <Pressable
          style={[styles.addBtn, { backgroundColor: colors.green }]}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push("/add-transaction"); }}
        >
          <Feather name="plus" size={18} color="#000" />
        </Pressable>
      </View>

      {/* ── Search bar ── */}
      <View style={[styles.searchWrap, { backgroundColor: colors.card, borderColor: query ? `${colors.green}66` : colors.border }]}>
        <Feather name="search" size={15} color={query ? colors.green : colors.mutedForeground} />
        <TextInput
          ref={inputRef}
          value={query}
          onChangeText={setQuery}
          placeholder="Rechercher par catégorie ou note…"
          placeholderTextColor={colors.mutedForeground}
          style={[styles.searchInput, { color: "#fff", fontSize: fs.sm }]}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery("")}>
            <Feather name="x" size={14} color={colors.mutedForeground} />
          </Pressable>
        )}
      </View>

      {/* ── Type filter pills ── */}
      <View style={styles.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsScroll}>
          {(["all", "income", "expense"] as TypeFilter[]).map((f) => {
            const active = typeFilter === f;
            const activeColor = f === "income" ? colors.green : f === "expense" ? colors.red : colors.green;
            const activeBg = f === "income" ? colors.greenDim : f === "expense" ? colors.redDim : colors.accent;
            return (
              <Pressable
                key={f}
                style={[styles.pill, {
                  backgroundColor: active ? activeBg : "transparent",
                  borderColor: active ? `${activeColor}55` : colors.border,
                }]}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setTypeFilter(f); }}
              >
                {f !== "all" && <Feather name={f === "income" ? "arrow-down-left" : "arrow-up-right"} size={11} color={active ? activeColor : colors.mutedForeground} />}
                <Text style={[styles.pillText, { color: active ? activeColor : colors.mutedForeground, fontSize: fs.xs }]}>
                  {f === "all" ? "Tout" : f === "income" ? "Revenus" : "Dépenses"}
                </Text>
              </Pressable>
            );
          })}

          {/* Separator */}
          <View style={[styles.pillSep, { backgroundColor: colors.border }]} />

          {/* Period pills */}
          {(["7j", "30j", "3m", "tout"] as PeriodFilter[]).map((p) => (
            <Pressable
              key={p}
              style={[styles.pill, {
                backgroundColor: period === p ? colors.accent : "transparent",
                borderColor: period === p ? `${colors.green}55` : colors.border,
              }]}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setPeriod(p); }}
            >
              <Text style={[styles.pillText, { color: period === p ? colors.green : colors.mutedForeground, fontSize: fs.xs }]}>
                {PERIOD_LABELS[p]}
              </Text>
            </Pressable>
          ))}

          {/* Category filter button */}
          <Pressable
            style={[styles.pill, {
              backgroundColor: selectedCat ? `${colors.blue}18` : "transparent",
              borderColor: selectedCat ? `${colors.blue}55` : colors.border,
            }]}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowCatPicker((v) => !v); }}
          >
            <Feather name="tag" size={11} color={selectedCat ? colors.blue : colors.mutedForeground} />
            <Text style={[styles.pillText, { color: selectedCat ? colors.blue : colors.mutedForeground, fontSize: fs.xs }]}>
              {selectedCat ?? "Catégorie"}
            </Text>
            <Feather name={showCatPicker ? "chevron-up" : "chevron-down"} size={10} color={selectedCat ? colors.blue : colors.mutedForeground} />
          </Pressable>
        </ScrollView>
      </View>

      {/* ── Category picker dropdown ── */}
      {showCatPicker && (
        <View style={[styles.catDropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catPillsRow}>
            <Pressable
              style={[styles.catPill, { backgroundColor: selectedCat === null ? colors.greenDim : "transparent", borderColor: selectedCat === null ? `${colors.green}55` : colors.border }]}
              onPress={() => { setSelectedCat(null); setShowCatPicker(false); }}
            >
              <Text style={[styles.catPillText, { color: selectedCat === null ? colors.green : colors.mutedForeground, fontSize: fs.xs }]}>Toutes</Text>
            </Pressable>
            {allCats.map((cat) => {
              const catColor = getCategoryColor(cat);
              const active = selectedCat === cat;
              return (
                <Pressable
                  key={cat}
                  style={[styles.catPill, { backgroundColor: active ? `${catColor}18` : "transparent", borderColor: active ? `${catColor}55` : colors.border }]}
                  onPress={() => { setSelectedCat(active ? null : cat); setShowCatPicker(false); }}
                >
                  <View style={[styles.catDot, { backgroundColor: catColor }]} />
                  <Text style={[styles.catPillText, { color: active ? catColor : colors.mutedForeground, fontSize: fs.xs }]}>{cat}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* ── Summary strip ── */}
      {filtered.length > 0 && (
        <View style={[styles.summaryStrip, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.summaryItem}>
            <Feather name="arrow-down-left" size={11} color={colors.green} />
            <Text style={[styles.summaryVal, { color: colors.green, fontSize: fs.xs }]}>{fmtCompact(filteredIncome, profile.currency)}</Text>
          </View>
          <View style={[styles.summaryDiv, { backgroundColor: colors.border }]} />
          <View style={styles.summaryItem}>
            <Feather name="arrow-up-right" size={11} color={colors.red} />
            <Text style={[styles.summaryVal, { color: colors.red, fontSize: fs.xs }]}>{fmtCompact(filteredExpense, profile.currency)}</Text>
          </View>
          <View style={[styles.summaryDiv, { backgroundColor: colors.border }]} />
          <View style={styles.summaryItem}>
            <Feather name="layers" size={11} color={colors.mutedForeground} />
            <Text style={[styles.summaryVal, { color: colors.mutedForeground, fontSize: fs.xs }]}>{filtered.length} opération{filtered.length > 1 ? "s" : ""}</Text>
          </View>
          {hasActiveFilter && (
            <Pressable style={[styles.clearBtn, { backgroundColor: colors.redDim, borderColor: `${colors.red}33` }]} onPress={clearAllFilters}>
              <Feather name="x" size={10} color={colors.red} />
              <Text style={[styles.clearBtnText, { color: colors.red, fontSize: fs.xs - 1 }]}>Effacer</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* ── List ── */}
      {listData.length === 0 ? (
        <View style={styles.empty}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="search" size={28} color={colors.mutedForeground} />
          </View>
          <Text style={[styles.emptyText, { color: "#fff", fontSize: fs.md }]}>
            {hasActiveFilter ? "Aucun résultat" : "Aucune transaction"}
          </Text>
          <Text style={[styles.emptySub, { color: colors.mutedForeground, fontSize: fs.sm }]}>
            {hasActiveFilter ? "Essayez d'autres filtres" : "Ajoutez votre première transaction"}
          </Text>
          {hasActiveFilter && (
            <Pressable style={[styles.clearAllBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={clearAllFilters}>
              <Text style={[{ color: colors.green, fontSize: fs.sm, fontFamily: "Inter_600SemiBold" }]}>Effacer les filtres</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <FlatList
          data={listData}
          keyExtractor={(item) => (item.kind === "header" ? `h-${item.date}` : item.id)}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 100, paddingTop: 8, gap: 6 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    paddingHorizontal: 16, paddingBottom: 10,
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
  },
  title: { fontWeight: "700" as const, color: "#fff", fontFamily: "Inter_700Bold" },
  addBtn: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },

  // Search
  searchWrap: {
    flexDirection: "row", alignItems: "center", gap: 8,
    marginHorizontal: 14, marginBottom: 8,
    paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 14, borderWidth: 1,
  },
  searchInput: { flex: 1, fontFamily: "Inter_400Regular" },

  // Filter row
  filterRow: { marginBottom: 6 },
  pillsScroll: { paddingHorizontal: 14, gap: 6, alignItems: "center" },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  pillText: { fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  pillSep: { width: 1, height: 20, marginHorizontal: 2 },

  // Cat dropdown
  catDropdown: { marginHorizontal: 14, borderRadius: 14, borderWidth: 1, marginBottom: 6, paddingVertical: 10 },
  catPillsRow: { paddingHorizontal: 10, gap: 6, alignItems: "center" },
  catPill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, borderWidth: 1 },
  catPillText: { fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  catDot: { width: 6, height: 6, borderRadius: 3 },

  // Summary strip
  summaryStrip: {
    flexDirection: "row", alignItems: "center",
    marginHorizontal: 14, marginBottom: 6,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 12, borderWidth: 1, gap: 10,
  },
  summaryItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  summaryVal: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },
  summaryDiv: { width: 1, height: 14 },
  clearBtn: { marginLeft: "auto" as any, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, borderWidth: 1 },
  clearBtnText: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },

  // List items
  dateHeader: {
    fontWeight: "600" as const, fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase", letterSpacing: 0.4,
    paddingTop: 8, paddingBottom: 2,
  },
  txRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  txIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  txCat: { fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  txNote: { fontFamily: "Inter_400Regular", marginTop: 2 },
  txAmount: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  txDate: { fontFamily: "Inter_400Regular" },

  // Empty
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  emptyText: { fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  emptySub: { fontFamily: "Inter_400Regular" },
  clearAllBtn: { marginTop: 4, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
});
