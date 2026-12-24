import Ionicons from "@expo/vector-icons/Ionicons";
import { Fragment } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, Tabs } from "expo-router";
import { useSaya } from "@/lib/sesi";
import { huruf, W } from "@/components/ui";
import { usePapanKetik } from "@/lib/papan-ketik";
import { getar } from "@/components/v2";
import { useBelumDiperiksa } from "@/lib/lencana";
import { lewatPenjaga } from "@/lib/penjaga";

type NamaIkon = keyof typeof Ionicons.glyphMap;
function ikon(nama: NamaIkon, aktif: NamaIkon) {
  return function IkonTab({ focused, color, size }: { focused: boolean; color: unknown; size: number }) {
    return <Ionicons name={focused ? aktif : nama} color={color as string} size={size} />;
  };
}

export default function LayoutTab() {
  const { pengguna: u } = useSaya();
  const mengajar = u.peran === "GURU" || u.mengajar;
  const pimpinan = u.peran === "KEPALA" || u.peran === "ADMIN";
  const insets = useSafeAreaInsets();
  const keyboard = usePapanKetik();
  const belumDiperiksa = useBelumDiperiksa();
  const tabGuru = [
    { label: "Beranda", ikon: "home-outline", aktif: "home", buka: () => router.navigate("/") },
    { label: "Jadwal", ikon: "calendar-outline", aktif: "calendar", buka: () => router.navigate("/jadwal") },
    { label: "Nilai", ikon: "book-outline", aktif: "book", buka: () => router.navigate("/nilai") },
    { label: "Riwayat", ikon: "time-outline", aktif: "time", buka: () => router.navigate("/buku") },
  ] as const;
  // Pimpinan yang juga mengajar membuka jadwal, nilai, dan kelas binaan dari Beranda, supaya menunya tetap lima
  const tampak: Record<string, boolean> = {
    index: true, pantauan: pimpinan && mengajar, "kehadiran-guru": pimpinan && !mengajar, jurnal: pimpinan,
    buku: mengajar, kelas: u.kelasWali.length > 0 && !mengajar, akun: true,
  };
  const urutan = Object.keys(tampak).filter(nama => tampak[nama]);
  return (
    <Tabs backBehavior="history" tabBar={({ state, descriptors, emitter, navigateToTab }) => { if (keyboard) return null; const tampil = urutan.flatMap(n => state.routes.filter(r => r.name === n)); return (
      <View style={{ backgroundColor: W.putih, borderTopWidth: 1, borderTopColor: W.garis, paddingBottom: insets.bottom + 4,
        paddingLeft: insets.left + 6, paddingRight: insets.right + 6, paddingTop: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
        {u.peran === "GURU" ? tabGuru.map((tab, i) => {
          const rute = state.routes[state.index].name;
          const aktif = rute === "jadwal" ? i === 1 : rute === "buku" ? i === 3 : rute === "nilai" ? i === 2 : (rute === "index" || rute === "antrean" || rute === "pengganti" || rute === "kelas" || rute === "akun") && i === 0;
          const warna = aktif ? W.utamaTua : W.redup;
          return <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected: aktif }} accessibilityLabel={tab.label}
            onPress={() => { if (rute !== "nilai") tab.buka(); else if (!aktif) lewatPenjaga(tab.buka); }} style={{ flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 4 }}>
            <Ionicons name={aktif ? tab.aktif : tab.ikon} size={23} color={warna} />
            <Text maxFontSizeMultiplier={1.15} style={{ ...huruf(aktif ? 800 : 600), fontSize: 13, color: warna }}>{tab.label}</Text>
          </Pressable>;
        }) : tampil.map(route => {
          const aktif = state.routes[state.index].key === route.key;
          const opsi = descriptors[route.key].options;
          const warna = aktif ? W.utamaTua : W.redup;
          const label = typeof opsi.tabBarLabel === "string" ? opsi.tabBarLabel : opsi.title;
          return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: aktif }}
            accessibilityLabel={route.name === "jurnal" && belumDiperiksa ? `${opsi.title}, ${belumDiperiksa} belum diperiksa` : opsi.title} onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
            onPress={() => {
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!aktif && !event.defaultPrevented) lewatPenjaga(() => { getar(); navigateToTab(route.key); });
            }}
            style={{ width: `${100 / tampil.length}%`, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 4 }}>
            <View style={{ width: 44, alignItems: "center", justifyContent: "center" }}>
              {opsi.tabBarIcon?.({ focused: aktif, color: warna, size: 23 })}
              {route.name === "jurnal" && belumDiperiksa > 0 && <View style={{ position: "absolute", top: -7, right: -4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: W.merah, alignItems: "center", justifyContent: "center" }}>
                <Text maxFontSizeMultiplier={1} style={{ ...huruf(700), fontSize: 12, lineHeight: 16, color: W.putih }}>{belumDiperiksa > 99 ? "99+" : belumDiperiksa}</Text>
              </View>}
            </View>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.15} adjustsFontSizeToFit minimumFontScale={0.8}
              style={{ ...huruf(aktif ? 800 : 600), fontSize: 13, color: warna }}>{label}</Text>
          </Pressable>;
        })}
        </View>
      </View>
    ); }}
      // Ganti akun: isi tiap tab dimulai dari awal, tidak membawa pilihan akun sebelumnya
      screenLayout={({ children }) => <Fragment key={u.id}>{children}</Fragment>}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: "Beranda", tabBarIcon: ikon("home-outline", "home") }} />
      <Tabs.Screen name="jadwal" options={{ title: "Jadwal", tabBarIcon: ikon("calendar-outline", "calendar") }} />
      <Tabs.Screen name="nilai" options={{ title: "Nilai" }} />
      <Tabs.Screen name="pengganti" options={{ title: "Gantikan guru lain" }} />
      <Tabs.Screen name="antrean" options={{ title: "Belum terkirim" }} />
      <Tabs.Screen name="pantauan" options={{ title: "Semua kelas", tabBarIcon: ikon("grid-outline", "grid") }} />
      <Tabs.Screen name="kehadiran-guru" options={{ title: "Pegawai", tabBarIcon: ikon("people-outline", "people") }} />
      <Tabs.Screen name="jurnal" options={{ title: "Periksa", tabBarIcon: ikon("checkbox-outline", "checkbox") }} />
      <Tabs.Screen name="buku" options={{ title: "Riwayat", tabBarIcon: ikon("time-outline", "time") }} />
      <Tabs.Screen name="kelas" options={{ title: "Kelas binaan", tabBarIcon: ikon("school-outline", "school") }} />
      <Tabs.Screen name="akun" options={{ title: "Akun", tabBarIcon: ikon("person-outline", "person") }} />
    </Tabs>
  );
}
