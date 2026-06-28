import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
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

import { ScoreRing } from "@/components/ScoreRing";
import { FontSize, useWallet } from "@/context/WalletContext";
import { useColors } from "@/hooks/useColors";

const FX: Record<string, Record<string, number>> = {
  FCFA: { EUR: 0.00152, USD: 0.00165, GBP: 0.00132, NGN: 2.56, GHS: 0.023 },
  EUR: { FCFA: 655.957, USD: 1.08, GBP: 0.86, NGN: 1680, GHS: 15.2 },
  USD: { FCFA: 607, EUR: 0.925, GBP: 0.79, NGN: 1555, GHS: 14.1 },
  GBP: { FCFA: 760, EUR: 1.165, USD: 1.265, NGN: 2127, GHS: 19.25 },
  NGN: { FCFA: 0.39, EUR: 0.00060, USD: 0.00064, GBP: 0.00047, GHS: 0.009 },
  GHS: { FCFA: 43.5, EUR: 0.066, USD: 0.071, GBP: 0.052, NGN: 110 },
};

const CURRENCIES = ["FCFA", "EUR", "USD", "GBP", "NGN", "GHS"] as const;
const FLAGS: Record<string, string> = { FCFA: "🇨🇲", EUR: "🇪🇺", USD: "🇺🇸", GBP: "🇬🇧", NGN: "🇳🇬", GHS: "🇬🇭" };

const FONT_SIZES: { id: FontSize; label: string; desc: string }[] = [
  { id: "small", label: "Petit", desc: "Aa" },
  { id: "medium", label: "Moyen", desc: "Aa" },
  { id: "large", label: "Grand", desc: "Aa" },
];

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
  const { profile, updateProfile, totalIncome, totalExpense, totalSavings, fs } = useWallet();

  const [name, setName] = useState(profile.name);
  const [income, setIncome] = useState(String(profile.income));
  const [currency, setCurrency] = useState(profile.currency);
  const [editing, setEditing] = useState(false);

  const [convAmount, setConvAmount] = useState("100000");
  const [fromCur, setFromCur] = useState<typeof CURRENCIES[number]>("FCFA");
  const [toCur, setToCur] = useState<typeof CURRENCIES[number]>("EUR");

  const topPt = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;
  const bottomPt = Platform.OS === "web" ? Math.max(insets.bottom, 34) : insets.bottom;

  const savingsRate = totalIncome > 0 ? Math.round((totalSavings / totalIncome) * 100) : 0;

  const converted = (() => {
    const amount = parseFloat(convAmount) || 0;
    if (fromCur === toCur) return amount;
    const rate = FX[fromCur]?.[toCur];
    return rate != null ? amount * rate : null;
  })();

  async function pickPhoto() {
    if (Platform.OS === "web") {
      Alert.alert("Non disponible", "La sélection de photo n'est pas disponible sur le web.");
      return;
    }
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission requise", "Autorisez l'accès à votre galerie pour choisir une photo.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        updateProfile({ photoUri: result.assets[0].uri });
      }
    } catch {
      Alert.alert("Erreur", "Impossible d'accéder à la galerie.");
    }
  }

  function handleSave() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const newIncome = parseFloat(income.replace(/\s/g, "")) || profile.income;
    updateProfile({ name: name.trim() || profile.name, income: newIncome, currency });
    setEditing(false);
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: topPt + 16, paddingBottom: bottomPt + 100 }]}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Titre ── */}
        <View style={styles.titleRow}>
          <Text style={[styles.pageTitle, { color: "#fff", fontSize: fs.xl }]}>Profil</Text>
          <Pressable
            style={[styles.editBtn, { backgroundColor: editing ? colors.green : colors.card, borderColor: editing ? "transparent" : colors.border }]}
            onPress={() => (editing ? handleSave() : setEditing(true))}
          >
            <Feather name={editing ? "check" : "edit-2"} size={14} color={editing ? "#000" : colors.mutedForeground} />
            <Text style={[styles.editBtnText, { color: editing ? "#000" : colors.mutedForeground, fontSize: fs.sm }]}>
              {editing ? "Sauvegarder" : "Modifier"}
            </Text>
          </Pressable>
        </View>

        {/* ── Avatar + identité ── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.identityRow}>
            {/* Avatar */}
            <Pressable onPress={pickPhoto} style={styles.avatarWrap}>
              <View style={[styles.avatarCircle, { borderColor: colors.greenMid }]}>
                {profile.photoUri ? (
                  <Image source={{ uri: profile.photoUri }} style={styles.avatarImg} contentFit="cover" />
                ) : (
                  <View style={[styles.avatarFallback, { backgroundColor: colors.greenDim }]}>
                    <Text style={[styles.avatarInitials, { color: colors.green, fontSize: fs.xxl }]}>
                      {getInitials(profile.name)}
                    </Text>
                  </View>
                )}
              </View>
              <View style={[styles.cameraBadge, { backgroundColor: colors.green }]}>
                <Feather name="camera" size={10} color="#000" />
              </View>
            </Pressable>

            {/* Name + score */}
            <View style={{ flex: 1, gap: 6 }}>
              {editing ? (
                <TextInput
                  value={name}
                  onChangeText={setName}
                  style={[styles.nameInput, { color: "#fff", borderColor: colors.green, backgroundColor: colors.card, fontSize: fs.lg }]}
                  maxLength={30}
                />
              ) : (
                <Text style={[styles.profileName, { color: "#fff", fontSize: fs.lg }]}>{profile.name}</Text>
              )}
              <Text style={[styles.profileSub, { color: colors.mutedForeground, fontSize: fs.sm }]}>
                {FLAGS[profile.currency]} {profile.currency}
              </Text>
              <View style={[styles.scoreBadge, { backgroundColor: colors.greenDim, borderColor: `${colors.green}44` }]}>
                <Text style={[styles.scoreBadgeText, { color: colors.green, fontSize: fs.sm }]}>
                  NOVA Score · {profile.novaScore}/100
                </Text>
              </View>
            </View>

            <ScoreRing score={profile.novaScore} size={76} strokeWidth={7} />
          </View>

          {/* Stats strip */}
          <View style={[styles.statsStrip, { borderTopColor: colors.border }]}>
            {[
              { label: "Revenus", val: fmt(totalIncome, profile.currency), color: colors.green },
              { label: "Dépenses", val: fmt(totalExpense, profile.currency), color: colors.red },
              { label: "Épargne", val: `${savingsRate}%`, color: savingsRate >= 20 ? colors.green : colors.yellow },
            ].map((s, i) => (
              <View key={s.label} style={[styles.stripItem, i > 0 && { borderLeftWidth: 1, borderLeftColor: colors.border }]}>
                <Text style={[styles.stripVal, { color: s.color, fontSize: fs.sm }]}>{s.val}</Text>
                <Text style={[styles.stripLabel, { color: colors.mutedForeground, fontSize: fs.xs }]}>{s.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── Paramètres du compte ── */}
        {editing && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.mutedForeground, fontSize: fs.xs }]}>COMPTE</Text>

            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs.sm }]}>Revenu mensuel</Text>
              <TextInput
                value={income}
                onChangeText={setIncome}
                keyboardType="numeric"
                style={[styles.fieldInput, { color: "#fff", borderColor: colors.border, backgroundColor: `${colors.card}`, fontSize: fs.md }]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs.sm }]}>Devise</Text>
              <View style={styles.pillsWrap}>
                {CURRENCIES.map((c) => (
                  <Pressable
                    key={c}
                    style={[styles.pill, {
                      backgroundColor: currency === c ? colors.greenDim : "transparent",
                      borderColor: currency === c ? `${colors.green}66` : colors.border,
                    }]}
                    onPress={() => setCurrency(c)}
                  >
                    <Text style={{ fontSize: 12 }}>{FLAGS[c]}</Text>
                    <Text style={[styles.pillText, { color: currency === c ? colors.green : colors.mutedForeground, fontSize: fs.xs }]}>{c}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* ── Taille d'écriture ── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.mutedForeground, fontSize: fs.xs }]}>TAILLE D'ÉCRITURE</Text>
          <View style={styles.fontSizeRow}>
            {FONT_SIZES.map((f) => {
              const active = profile.fontSize === f.id;
              const previewSizes = { small: 14, medium: 18, large: 24 };
              return (
                <Pressable
                  key={f.id}
                  style={[styles.fontCard, {
                    backgroundColor: active ? colors.greenDim : "rgba(255,255,255,0.02)",
                    borderColor: active ? `${colors.green}55` : colors.border,
                  }]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    updateProfile({ fontSize: f.id });
                  }}
                >
                  <Text style={[styles.fontPreview, { color: active ? colors.green : "#fff", fontSize: previewSizes[f.id] }]}>
                    {f.desc}
                  </Text>
                  <Text style={[styles.fontLabel, { color: active ? colors.green : colors.mutedForeground, fontSize: 11 }]}>
                    {f.label}
                  </Text>
                  {active && (
                    <View style={[styles.fontCheck, { backgroundColor: colors.green }]}>
                      <Feather name="check" size={8} color="#000" />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* ── Photo de profil ── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.mutedForeground, fontSize: fs.xs }]}>PHOTO DE PROFIL</Text>
          <View style={styles.photoRow}>
            <View style={[styles.photoPreview, { borderColor: colors.greenMid, backgroundColor: colors.greenDim }]}>
              {profile.photoUri ? (
                <Image source={{ uri: profile.photoUri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
              ) : (
                <Feather name="user" size={28} color={colors.green} />
              )}
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              <Pressable
                style={[styles.photoBtn, { backgroundColor: colors.greenDim, borderColor: `${colors.green}44` }]}
                onPress={pickPhoto}
              >
                <Feather name="image" size={14} color={colors.green} />
                <Text style={[styles.photoBtnText, { color: colors.green, fontSize: fs.sm }]}>
                  {profile.photoUri ? "Changer la photo" : "Choisir une photo"}
                </Text>
              </Pressable>
              {profile.photoUri && (
                <Pressable
                  style={[styles.photoBtn, { backgroundColor: colors.redDim, borderColor: `${colors.red}44` }]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    updateProfile({ photoUri: null });
                  }}
                >
                  <Feather name="trash-2" size={14} color={colors.red} />
                  <Text style={[styles.photoBtnText, { color: colors.red, fontSize: fs.sm }]}>Supprimer</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>

        {/* ── Convertisseur ── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.mutedForeground, fontSize: fs.xs }]}>CONVERTISSEUR DE DEVISES</Text>
          <TextInput
            value={convAmount}
            onChangeText={setConvAmount}
            keyboardType="numeric"
            placeholder="Montant"
            placeholderTextColor={colors.mutedForeground}
            style={[styles.convInput, { color: "#fff", borderColor: colors.border, backgroundColor: "rgba(255,255,255,0.03)", fontSize: fs.xl }]}
          />
          <View style={styles.convCols}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs.xs }]}>De</Text>
              <View style={styles.pillsWrap}>
                {CURRENCIES.map((c) => (
                  <Pressable
                    key={c}
                    style={[styles.pill, {
                      backgroundColor: fromCur === c ? colors.greenDim : "transparent",
                      borderColor: fromCur === c ? `${colors.green}66` : colors.border,
                    }]}
                    onPress={() => setFromCur(c)}
                  >
                    <Text style={{ fontSize: 11 }}>{FLAGS[c]}</Text>
                    <Text style={[styles.pillText, { color: fromCur === c ? colors.green : colors.mutedForeground, fontSize: fs.xs }]}>{c}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={[styles.convArrow, { backgroundColor: colors.border }]}>
              <Feather name="arrow-right" size={14} color={colors.mutedForeground} />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs.xs }]}>Vers</Text>
              <View style={styles.pillsWrap}>
                {CURRENCIES.map((c) => (
                  <Pressable
                    key={c}
                    style={[styles.pill, {
                      backgroundColor: toCur === c ? "rgba(56,189,248,0.12)" : "transparent",
                      borderColor: toCur === c ? "rgba(56,189,248,0.44)" : colors.border,
                    }]}
                    onPress={() => setToCur(c)}
                  >
                    <Text style={{ fontSize: 11 }}>{FLAGS[c]}</Text>
                    <Text style={[styles.pillText, { color: toCur === c ? colors.blue : colors.mutedForeground, fontSize: fs.xs }]}>{c}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
          {converted !== null && (
            <View style={[styles.convResult, { backgroundColor: colors.greenDim, borderColor: `${colors.green}33` }]}>
              <Text style={[styles.convVal, { color: colors.green, fontSize: fs.xxl }]}>{fmt(converted, toCur)}</Text>
              <Text style={[styles.convNote, { color: colors.mutedForeground, fontSize: fs.sm }]}>
                1 {fromCur} = {FX[fromCur]?.[toCur]?.toFixed(4) ?? "—"} {toCur}
              </Text>
            </View>
          )}
        </View>

        {/* ── App infos ── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.mutedForeground, fontSize: fs.xs }]}>APPLICATION</Text>
          {[
            { icon: "info", label: "À propos de Nova Wallet", action: () => Alert.alert("Nova Wallet", "Version 1.0.0 · Votre assistant financier personnel") },
            { icon: "shield", label: "Confidentialité", action: () => Alert.alert("Données", "Toutes vos données sont stockées localement sur votre appareil.") },
          ].map(({ icon, label, action }) => (
            <Pressable key={label} style={styles.infoRow} onPress={action}>
              <Feather name={icon as any} size={14} color={colors.mutedForeground} />
              <Text style={[styles.infoLabel, { color: "#fff", fontSize: fs.md }]}>{label}</Text>
              <Feather name="chevron-right" size={14} color={colors.mutedForeground} style={{ marginLeft: "auto" as any }} />
            </Pressable>
          ))}
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 14, gap: 12 },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pageTitle: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  editBtnText: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },

  card: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 12 },
  cardTitle: { fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.5, fontFamily: "Inter_600SemiBold" },

  // Identity
  identityRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatarWrap: { position: "relative" },
  avatarCircle: { width: 72, height: 72, borderRadius: 36, borderWidth: 2, overflow: "hidden" },
  avatarImg: { width: "100%", height: "100%" },
  avatarFallback: { flex: 1, alignItems: "center", justifyContent: "center" },
  avatarInitials: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  cameraBadge: { position: "absolute", bottom: 0, right: 0, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  profileName: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  profileSub: { fontFamily: "Inter_400Regular" },
  nameInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, fontFamily: "Inter_400Regular" },
  scoreBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, borderWidth: 1, alignSelf: "flex-start" },
  scoreBadgeText: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },

  // Stats strip
  statsStrip: { flexDirection: "row", borderTopWidth: 1, paddingTop: 10 },
  stripItem: { flex: 1, alignItems: "center", gap: 2 },
  stripVal: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  stripLabel: { fontFamily: "Inter_400Regular" },

  // Field
  field: { gap: 6 },
  fieldLabel: { fontFamily: "Inter_400Regular" },
  fieldInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontFamily: "Inter_400Regular" },
  pillsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, borderWidth: 1 },
  pillText: { fontWeight: "500" as const, fontFamily: "Inter_500Medium" },

  // Font size
  fontSizeRow: { flexDirection: "row", gap: 10 },
  fontCard: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 12, alignItems: "center", gap: 4, position: "relative" },
  fontPreview: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  fontLabel: { fontFamily: "Inter_500Medium", fontWeight: "500" as const },
  fontCheck: { position: "absolute", top: 6, right: 6, width: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center" },

  // Photo
  photoRow: { flexDirection: "row", gap: 12, alignItems: "center" },
  photoPreview: { width: 72, height: 72, borderRadius: 36, borderWidth: 2, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  photoBtn: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 12, borderWidth: 1 },
  photoBtnText: { fontWeight: "600" as const, fontFamily: "Inter_600SemiBold" },

  // Converter
  convInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  convCols: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  convArrow: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", marginTop: 24 },
  convResult: { borderRadius: 14, borderWidth: 1, padding: 14, alignItems: "center", gap: 4 },
  convVal: { fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  convNote: { fontFamily: "Inter_400Regular" },

  // App info
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  infoLabel: { fontFamily: "Inter_500Medium" },
});
