import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
}

function scoreColor(s: number): string {
  if (s >= 70) return "#00ff88";
  if (s >= 50) return "#fbbf24";
  return "#ff3355";
}

function scoreLabel(s: number): string {
  if (s >= 85) return "Excellent";
  if (s >= 70) return "Bon";
  if (s >= 50) return "Moyen";
  return "À améliorer";
}

export function ScoreRing({ score, size = 120, strokeWidth = 10 }: ScoreRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(1, Math.max(0, score / 100));
  const strokeDashoffset = circumference * (1 - progress);
  const color = scoreColor(score);
  const label = scoreLabel(score);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(255,255,255,0.07)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.inner}>
        <Text style={[styles.score, { color }]}>{score}</Text>
        <Text style={styles.outOf}>/100</Text>
        <Text style={[styles.label, { color }]}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  inner: {
    alignItems: "center",
  },
  score: {
    fontSize: 28,
    fontWeight: "700" as const,
    fontFamily: "Inter_700Bold",
    lineHeight: 32,
  },
  outOf: {
    fontSize: 11,
    color: "#8a8a8a",
    fontFamily: "Inter_400Regular",
  },
  label: {
    fontSize: 10,
    fontWeight: "600" as const,
    fontFamily: "Inter_600SemiBold",
    marginTop: 2,
  },
});
