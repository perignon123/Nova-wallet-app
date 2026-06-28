import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useWallet } from "@/context/WalletContext";
import { useColors } from "@/hooks/useColors";

type Filter = "all" | "income" | "expense";

function fmt(n: number, currency: string): string {
  if (currency === "FCFA") return `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
  return `${n.toLocaleString("fr-FR", { minimumFractionDigits: 0 })} ${currency}`;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

function groupByDate(transactions: ReturnType<typeof useWallet>["transactions"]) {
  const map = new Map<string, typeof transactions>();
  transactions.forEach((t) => {
    const key = t.date;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(t);
  });
  return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
}

export default function TransactionsScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { transactions, deleteTransaction, profile, getCategoryColor } = useWallet();
  const [filter, setFilter] = useState<Filter>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return transactions;
    return transactions.filter((t) => t.type === filter);
  }, [transactions, filter]);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  const topPt = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;

  function handleDelete(id: string) {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert("Supprimer", "Supprimer cette transaction ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer",
        style: "destructive",
        onPress: () => deleteTransaction(id),
      },
    ]);
  }

  type ListItem =
    | { kind: "header"; date: string }
    | { kind: "tx"; id: string; type: "income" | "expense"; category: string; amount: number; date: string; note: string };

  const listData: ListItem[] = useMemo(() => {
    const items: ListItem[] = [];
    grouped.forEach(([date, txs]) => {
      items.push({ kind: "header", date });
      txs.forEach((t) =>
        items.push({ kind: "tx", id: t.id, type: t.type, category: t.category, amount: t.amount, date: t.date, note: t.note }),
      );
    });
    return items;
  }, [grouped]);

  function renderItem({ item }: { item: ListItem }) {
    if (item.kind === "header") {
      return (
        <Text style={[styles.dateHeader, { color: colors.mutedForeground }]}>
          {fmtDate(item.date)}
        </Text>
      );
    }
    const catColor = getCategoryColor(item.category);
    return (
      <Pressable
        style={[styles.txRow, { backgroundColor: colors.card, borderColor: colors.border }]}
        onLongPress={() => handleDelete(item.id)}
      >
        <View style={[styles.txIcon, { backgroundColor: `${catColor}18` }]}>
          <Feather
            name={item.type === "income" ? "arrow-down-left" : "arrow-up-right"}
            size={15}
            color={catColor}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.txCat, { color: "#fff" }]}>{item.category}</Text>
          {item.note ? (
            <Text style={[styles.txNote, { color: colors.mutedForeground }]}>{item.note}</Text>
          ) : null}
        </View>
        <Text style={[styles.txAmount, { color: item.type === "income" ? colors.green : colors.red }]}>
          {item.type === "income" ? "+" : "-"}{fmt(item.amount, profile.currency)}
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPt + 16 }]}>
        <Text style={styles.title}>Transactions</Text>
        <Pressable
          style={[styles.addBtn, { backgroundColor: colors.green }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push("/add-transaction");
          }}
        >
          <Feather name="plus" size={18} color="#000" />
        </Pressable>
      </View>

      {/* Filter pills */}
      <View style={[styles.filters, { borderBottomColor: colors.border }]}>
        {(["all", "income", "expense"] as Filter[]).map((f) => (
          <Pressable
            key={f}
            style={[
              styles.pill,
              {
                backgroundColor: filter === f ? (f === "income" ? colors.greenDim : f === "expense" ? colors.redDim : colors.accent) : "transparent",
                borderColor: filter === f ? (f === "income" ? `${colors.green}55` : f === "expense" ? `${colors.red}55` : `${colors.green}55`) : colors.border,
              },
            ]}
            onPress={() => setFilter(f)}
          >
            <Text
              style={[
                styles.pillText,
                {
                  color: filter === f
                    ? f === "income" ? colors.green : f === "expense" ? colors.red : colors.green
                    : colors.mutedForeground,
                },
              ]}
            >
              {f === "all" ? "Tout" : f === "income" ? "Revenus" : "Dépenses"}
            </Text>
          </Pressable>
        ))}
      </View>

      {listData.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="inbox" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Aucune transaction</Text>
          <Text style={[styles.emptySub, { color: colors.mutedForeground }]}>Maintenez une ligne pour supprimer</Text>
        </View>
      ) : (
        <FlatList
          data={listData}
          keyExtractor={(item) => (item.kind === "header" ? `h-${item.date}` : item.id)}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100, paddingTop: 8, gap: 6 }}
          showsVerticalScrollIndicator={false}
          scrollEnabled={listData.length > 0}
        />
      )}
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
  filters: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
    borderBottomWidth: 1,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  pillText: { fontSize: 13, fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  dateHeader: {
    fontSize: 11,
    fontWeight: "600" as const,
    fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    paddingTop: 8,
    paddingBottom: 2,
  },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  txIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  txCat: { fontSize: 14, fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  txNote: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  txAmount: { fontSize: 14, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  emptyText: { fontSize: 16, fontWeight: "500" as const, fontFamily: "Inter_500Medium" },
  emptySub: { fontSize: 13, fontFamily: "Inter_400Regular" },
});
