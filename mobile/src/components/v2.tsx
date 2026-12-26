import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

const styles = StyleSheet.create({
  kerangka: { flexDirection: "row", gap: 12 },
  kerangkaJam: { width: 38, height: 13, marginTop: 11, borderRadius: 3, backgroundColor: "#EEF2F0" },
  kerangkaKartu: { flex: 1, height: 74, borderRadius: 5, backgroundColor: "#EEF2F0" },
});

/** Getaran halus untuk umpan balik ketukan (diam bila perangkat tidak mendukung). */
export function getar(jenis: "pilih" | "sukses" = "pilih") {
  const p = jenis === "sukses" ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.selectionAsync();
  p.catch(() => {});
}

/** Kerangka abu-abu berdenyut selama data dimuat. */
export function Kerangka({ baris = 3 }: { baris?: number }) {
  const nilai = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(nilai, { toValue: 1, duration: 650, useNativeDriver: true }),
      Animated.timing(nilai, { toValue: 0.55, duration: 650, useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, [nilai]);
  return <View accessibilityRole="progressbar" accessibilityLabel="Memuat data" style={{ gap: 6 }}>
    {Array.from({ length: baris }, (_, i) => <Animated.View key={i} style={[styles.kerangka, { opacity: nilai }]}>
      <View style={styles.kerangkaJam} />
      <View style={styles.kerangkaKartu} />
    </Animated.View>)}
  </View>;
}
