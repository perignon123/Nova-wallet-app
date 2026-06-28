import React from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export function Card({ children, style }: CardProps) {
  return <View style={[styles.card, style]}>{children}</View>;
}

interface StatCardProps {
  label: string;
  value: string;
  color?: string;
  sub?: string;
  icon?: React.ReactNode;
  style?: ViewStyle;
}

export function StatCard({ label, value, color = "#fff", sub, icon, style }: StatCardProps) {
  return (
    <View style={[styles.statCard, style]}>
      <View style={styles.statHeader}>
        {icon}
        <Text style={styles.statLabel}>{label}</Text>
      </View>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </View>
  );
}

interface ProgressBarProps {
  value: number;
  max: number;
  color?: string;
  height?: number;
}

export function ProgressBar({ value, max, color = "#00ff88", height = 6 }: ProgressBarProps) {
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View style={[styles.progressTrack, { height }]}>
      <View
        style={[
          styles.progressFill,
          { width: `${pct * 100}%` as any, backgroundColor: color, height },
        ]}
      />
    </View>
  );
}

interface MiniBarChartProps {
  data: { label: string; value: number; isToday?: boolean }[];
  color?: string;
  height?: number;
}

export function MiniBarChart({ data, color = "#00ff88", height = 56 }: MiniBarChartProps) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <View style={[styles.barContainer, { height: height + 16 }]}>
      {data.map((d, i) => (
        <View key={i} style={styles.barCol}>
          <View style={[styles.barTrack, { height }]}>
            <View
              style={[
                styles.barFill,
                {
                  height: Math.max(3, (d.value / max) * height),
                  backgroundColor: d.isToday ? color : `${color}44`,
                },
              ]}
            />
          </View>
          <Text style={styles.barLabel}>{d.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(255,255,255,0.035)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    borderRadius: 14,
    overflow: "hidden",
  },
  statCard: {
    backgroundColor: "rgba(255,255,255,0.035)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  statHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "600" as const,
    color: "#8a8a8a",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    fontFamily: "Inter_600SemiBold",
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700" as const,
    fontFamily: "Inter_700Bold",
    marginTop: 2,
  },
  statSub: {
    fontSize: 11,
    color: "#8a8a8a",
    fontFamily: "Inter_400Regular",
  },
  progressTrack: {
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 99,
    overflow: "hidden",
  },
  progressFill: {
    borderRadius: 99,
  },
  barContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    justifyContent: "flex-end",
  },
  barTrack: {
    width: "100%",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  barFill: {
    width: "100%",
    borderRadius: 3,
  },
  barLabel: {
    fontSize: 9,
    color: "#8a8a8a",
    fontFamily: "Inter_400Regular",
  },
});
