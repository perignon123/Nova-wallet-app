import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useCallback, useRef, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useWallet } from "@/context/WalletContext";
import { useColors } from "@/hooks/useColors";

interface Message {
  id: string;
  role: "user" | "ai";
  text: string;
  ts: number;
}

const SUGGESTIONS = [
  "Analyse mes dépenses",
  "Comment améliorer mon score ?",
  "Budget dépassé ?",
  "Conseils pour épargner",
  "Progrès de mes objectifs",
  "Prévision fin de mois",
];

function generateAIResponse(userMsg: string, ctx: { income: number; expense: number; savings: number; score: number; budgets: { category: string; limit: number; spent: number }[]; goals: { title: string; current: number; target: number }[]; currency: string }): string {
  const { income, expense, savings, score, budgets, goals, currency } = ctx;
  const fmt = (n: number) => currency === "FCFA" ? `${Math.round(n).toLocaleString("fr-FR")} FCFA` : `${Math.round(n).toLocaleString()} ${currency}`;
  const savingsRate = income > 0 ? Math.round((savings / income) * 100) : 0;
  const overBudgets = budgets.filter((b) => b.spent > b.limit);
  const msg = userMsg.toLowerCase();

  if (msg.includes("dépense") || msg.includes("analyse")) {
    return `Voici votre analyse financière :\n\n• Revenus totaux : ${fmt(income)}\n• Dépenses totales : ${fmt(expense)}\n• Épargne nette : ${fmt(savings)}\n\nVotre taux d'épargne est de **${savingsRate}%**. ${savingsRate >= 20 ? "Excellent ! Vous êtes sur la bonne voie." : savingsRate >= 10 ? "Bien, mais vous pouvez viser 20%." : "À améliorer — essayez de réduire les dépenses non essentielles."}`;
  }

  if (msg.includes("score") || msg.includes("améliorer")) {
    const tips = [];
    if (savingsRate < 20) tips.push("Augmentez votre taux d'épargne à 20%");
    if (overBudgets.length > 0) tips.push(`Respectez vos budgets (${overBudgets.map((b) => b.category).join(", ")} dépassés)`);
    if (goals.some((g) => g.current / g.target < 0.5)) tips.push("Progressez vers vos objectifs financiers");
    return `Votre score NOVA actuel est **${score}/100**.\n\nPour l'améliorer :\n${tips.map((t, i) => `${i + 1}. ${t}`).join("\n")}\n\nChaque action compte — commencez par la plus simple !`;
  }

  if (msg.includes("budget") || msg.includes("dépassé")) {
    if (overBudgets.length === 0) return "Félicitations ! Aucun budget n'est dépassé ce mois. Continuez ainsi !";
    return `${overBudgets.length} budget(s) dépassé(s) :\n\n${overBudgets.map((b) => `• ${b.category}: ${fmt(b.spent)} / ${fmt(b.limit)} (+${fmt(b.spent - b.limit)} de dépassement)`).join("\n")}\n\nConseils : réduisez les dépenses dans ces catégories ou ajustez vos limites.`;
  }

  if (msg.includes("épargn") || msg.includes("conseil")) {
    return `Voici 3 conseils personnalisés :\n\n1. **Règle 50/30/20** : Allouez 50% aux besoins, 30% aux envies, 20% à l'épargne.\n\n2. **Automatisez** : Programmez un virement automatique dès réception du salaire.\n\n3. **Revue hebdo** : Passez 5 minutes chaque semaine à analyser vos dépenses.\n\nVotre épargne actuelle : ${fmt(savings)} (${savingsRate}% de vos revenus).`;
  }

  if (msg.includes("objectif") || msg.includes("progr")) {
    if (goals.length === 0) return "Vous n'avez pas encore d'objectifs. Allez dans l'onglet Budgets pour en créer un !";
    return `Vos objectifs en cours :\n\n${goals.map((g) => {
      const pct = g.target > 0 ? Math.round((g.current / g.target) * 100) : 0;
      return `• ${g.title}: ${pct}% atteint`;
    }).join("\n")}\n\nRestez régulier — la constance est la clé du succès financier !`;
  }

  if (msg.includes("prévision") || msg.includes("fin de mois")) {
    const dailyAvg = expense / 30;
    const projected = income - dailyAvg * 30;
    return `Projection de fin de mois :\n\n• Dépense journalière moyenne : ${fmt(dailyAvg)}\n• Épargne projetée : ${fmt(Math.max(0, projected))}\n\n${projected > 0 ? `Vous êtes en bonne voie pour épargner ${fmt(projected)} ce mois.` : "Attention — vos dépenses dépassent vos revenus. Réduisez les dépenses non essentielles."}`;
  }

  return `Je suis KUNA AI, votre assistant financier personnel !\n\nVoici un résumé rapide :\n• Score NOVA : ${score}/100\n• Épargne : ${fmt(savings)} (${savingsRate}%)\n• Budgets : ${budgets.filter((b) => b.spent <= b.limit).length}/${budgets.length} respectés\n\nPosez-moi une question sur vos finances !`;
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const wallet = useWallet();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "ai",
      text: `Bonjour ${wallet.profile.name} ! Je suis **KUNA AI**, votre conseiller financier intelligent.\n\nJe connais vos finances en temps réel. Comment puis-je vous aider aujourd'hui ?`,
      ts: Date.now(),
    },
  ]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const flatRef = useRef<FlatList>(null);

  const bottomPt = Platform.OS === "web" ? Math.max(insets.bottom, 34) : insets.bottom;
  const topPt = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;

  const sendMessage = useCallback(
    (text: string) => {
      if (!text.trim() || thinking) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const userMsg: Message = {
        id: Date.now().toString(),
        role: "user",
        text: text.trim(),
        ts: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setThinking(true);

      const ctx = {
        income: wallet.totalIncome,
        expense: wallet.totalExpense,
        savings: wallet.totalSavings,
        score: wallet.profile.novaScore,
        budgets: wallet.budgets,
        goals: wallet.goals,
        currency: wallet.profile.currency,
      };

      setTimeout(() => {
        const aiText = generateAIResponse(text, ctx);
        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          role: "ai",
          text: aiText,
          ts: Date.now(),
        };
        setMessages((prev) => [...prev, aiMsg]);
        setThinking(false);
      }, 900 + Math.random() * 600);
    },
    [thinking, wallet],
  );

  function renderMessage({ item }: { item: Message }) {
    const isUser = item.role === "user";
    return (
      <View style={[styles.msgRow, isUser && styles.msgRowRight]}>
        {!isUser && (
          <View style={[styles.avatar, { backgroundColor: colors.greenDim, borderColor: `${colors.green}44` }]}>
            <Feather name="zap" size={12} color={colors.green} />
          </View>
        )}
        <View
          style={[
            styles.bubble,
            {
              backgroundColor: isUser ? colors.green : colors.card,
              borderColor: isUser ? "transparent" : colors.border,
              maxWidth: "78%",
            },
          ]}
        >
          <Text style={[styles.bubbleText, { color: isUser ? "#000" : "#fff" }]}>
            {item.text}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPt + 16, borderBottomColor: colors.border }]}>
        <View style={[styles.kunaAvatar, { backgroundColor: colors.greenDim, borderColor: `${colors.green}44` }]}>
          <Feather name="zap" size={16} color={colors.green} />
        </View>
        <View>
          <Text style={styles.kunaTitle}>KUNA AI</Text>
          <Text style={[styles.kunaSub, { color: colors.green }]}>Conseiller financier · En ligne</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 12 }}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: true })}
          ListFooterComponent={
            thinking ? (
              <View style={[styles.msgRow]}>
                <View style={[styles.avatar, { backgroundColor: colors.greenDim, borderColor: `${colors.green}44` }]}>
                  <Feather name="zap" size={12} color={colors.green} />
                </View>
                <View style={[styles.bubble, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.thinkingDots, { color: colors.green }]}>● ● ●</Text>
                </View>
              </View>
            ) : null
          }
        />

        {/* Suggestions */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.suggestions}
          style={{ flexGrow: 0 }}
        >
          {SUGGESTIONS.map((s) => (
            <Pressable
              key={s}
              style={[styles.suggestion, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => sendMessage(s)}
            >
              <Text style={[styles.suggestionText, { color: colors.mutedForeground }]}>{s}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Input bar */}
        <View
          style={[
            styles.inputBar,
            { paddingBottom: bottomPt + 12, borderTopColor: colors.border, backgroundColor: colors.bg2 },
          ]}
        >
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Posez une question..."
            placeholderTextColor={colors.mutedForeground}
            style={[
              styles.input,
              { backgroundColor: colors.card, borderColor: colors.border, color: "#fff" },
            ]}
            multiline
            maxLength={300}
            onSubmitEditing={() => sendMessage(input)}
            returnKeyType="send"
          />
          <Pressable
            style={[styles.sendBtn, { backgroundColor: input.trim() ? colors.green : colors.card, borderColor: input.trim() ? "transparent" : colors.border }]}
            onPress={() => sendMessage(input)}
          >
            <Feather name="send" size={16} color={input.trim() ? "#000" : colors.mutedForeground} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  kunaAvatar: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: "center", justifyContent: "center", borderWidth: 1,
  },
  kunaTitle: { fontSize: 16, fontWeight: "700" as const, color: "#fff", fontFamily: "Inter_700Bold" },
  kunaSub: { fontSize: 11, fontFamily: "Inter_400Regular" },
  msgRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  msgRowRight: { justifyContent: "flex-end" },
  avatar: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  bubble: { padding: 12, borderRadius: 16, borderWidth: 1 },
  bubbleText: { fontSize: 14, lineHeight: 20, fontFamily: "Inter_400Regular" },
  thinkingDots: { fontSize: 10, letterSpacing: 3 },
  suggestions: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  suggestion: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1,
  },
  suggestionText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    maxHeight: 100,
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: "center", justifyContent: "center", borderWidth: 1,
  },
});
