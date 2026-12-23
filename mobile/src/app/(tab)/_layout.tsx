import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Fragment, useEffect, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, Tabs } from "expo-router";
import { useSaya } from "@/lib/sesi";
import { StatusSinkron } from "@/components/status-sinkron";
import { huruf, W } from "@/components/ui";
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
  const headerRingkas = () => <View style={{ paddingTop: insets.top, alignItems: "flex-end", backgroundColor: W.utama }}><StatusSinkron /></View>;
  const headerTerang = () => <View style={{ paddingTop: insets.top, backgroundColor: W.latar }}>
    <StatusBar style="dark" />
    <View importantForAccessibility="no-hide-descendants" style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}><StatusSinkron terang /></View>
  </View>;
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const tampil = Keyboard.addListener("keyboardDidShow", () => setKeyboard(true));
    const tutup = Keyboard.addListener("keyboardDidHide", () => setKeyboard(false));
    return () => { tampil.remove(); tutup.remove(); };
  }, []);
  const belumDiperiksa = useBelumDiperiksa();
  const tabGuru = [
    { label: "Beranda", ikon: "home-outline", aktif: "home", buka: () => router.navigate("/") },
    { label: "Jadwal", ikon: "calendar-outline", aktif: "calendar", buka: () => router.navigate("/jadwal") },
    { label: "Nilai", ikon: "book-outline", aktif: "book", buka: () => router.navigate("/nilai") },
    { label: "Riwayat", ikon: "time-outline", aktif: "time", buka: () => router.navigate("/buku") },
  ] as const;
  // Pimpinan yang tidak mengajar melihat papan langsung di "Hari ini"
  const tampak: Record<string, boolean> = {
    index: true, jadwal: mengajar, pantauan: pimpinan && mengajar, "kehadiran-guru": pimpinan && !mengajar, jurnal: pimpinan,
    buku: mengajar, kelas: u.kelasWali.length > 0, akun: true,
  };
  const urutan = Object.keys(tampak).filter(nama => tampak[nama]);
  return (
    <Tabs backBehavior="history" tabBar={({ state, descriptors, emitter, navigateToTab }) => { if (keyboard && state.routes[state.index].name === "nilai") return null; const tampil = urutan.flatMap(n => state.routes.filter(r => r.name === n)); return (
      <View style={{ backgroundColor: W.putih, borderTopWidth: 1, borderTopColor: W.garis, paddingBottom: insets.bottom + 4,
        paddingLeft: insets.left + 6, paddingRight: insets.right + 6, paddingTop: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
        {u.peran === "GURU" ? tabGuru.map((tab, i) => {
          const rute = state.routes[state.index].name;
          const aktif = rute === "jadwal" ? i === 1 : rute === "buku" ? i === 3 : rute === "nilai" ? i === 2 : (rute === "index" || rute === "antrean" || rute === "pengganti") && i === 0;
          const warna = aktif ? W.utama : W.redup;
          return <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected: aktif }} accessibilityLabel={tab.label}
            onPress={() => { if (rute !== "nilai") tab.buka(); else if (!aktif) lewatPenjaga(tab.buka); }} style={{ flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 4 }}>
            <Ionicons name={aktif ? tab.aktif : tab.ikon} size={22} color={warna} />
            <Text maxFontSizeMultiplier={1.15} style={{ ...huruf(aktif ? 700 : 500), fontSize: 12, color: warna }}>{tab.label}</Text>
          </Pressable>;
        }) : tampil.map(route => {
          const aktif = state.routes[state.index].key === route.key;
          const opsi = descriptors[route.key].options;
          const warna = aktif ? W.utama : W.redup;
          const label = typeof opsi.tabBarLabel === "string" ? opsi.tabBarLabel : opsi.title;
          return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: aktif }}
            accessibilityLabel={route.name === "jurnal" && belumDiperiksa ? `${opsi.title}, ${belumDiperiksa} belum diperiksa` : opsi.title} onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
            onPress={() => {
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!aktif && !event.defaultPrevented) lewatPenjaga(() => { getar(); navigateToTab(route.key); });
            }}
            style={{ width: `${100 / tampil.length}%`, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 4 }}>
            <View style={{ width: 44, alignItems: "center", justifyContent: "center" }}>
              {opsi.tabBarIcon?.({ focused: aktif, color: warna, size: 22 })}
              {route.name === "jurnal" && belumDiperiksa > 0 && <View style={{ position: "absolute", top: -7, right: -4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: W.merah, alignItems: "center", justifyContent: "center" }}>
                <Text maxFontSizeMultiplier={1} style={{ ...huruf(700), fontSize: 12, lineHeight: 16, color: W.putih }}>{belumDiperiksa > 99 ? "99+" : belumDiperiksa}</Text>
              </View>}
            </View>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.15} adjustsFontSizeToFit minimumFontScale={0.8}
              style={{ ...huruf(aktif ? 700 : 500), fontSize: 12, color: warna }}>{label}</Text>
          </Pressable>;
        })}
        </View>
      </View>
    ); }}
      // Ganti akun: isi tiap tab dimulai dari awal, tidak membawa pilihan akun sebelumnya
      screenLayout={({ children }) => <Fragment key={u.id}>{children}</Fragment>}
      screenOptions={{
        header: headerRingkas,
        headerStyle: { backgroundColor: W.utamaTua },
        headerTintColor: W.putih,
        headerTitleStyle: { fontWeight: "700", fontSize: 20 },
        headerRight: () => <StatusSinkron />,
        tabBarActiveTintColor: W.utama,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Beranda", header: headerTerang, tabBarIcon: ikon("home-outline", "home") }} />
      <Tabs.Screen name="jadwal" options={{ title: "Jadwal", header: headerTerang, href: mengajar ? undefined : null, tabBarIcon: ikon("calendar-outline", "calendar") }} />
      <Tabs.Screen name="nilai" options={{ title: "Buku Nilai", headerShown: false }} />
      <Tabs.Screen name="pengganti" options={{ title: "Guru Pengganti", headerShown: false }} />
      <Tabs.Screen name="antrean" options={{ title: "Antrean Lokal", headerShown: false }} />
      <Tabs.Screen name="pantauan" options={{ title: "Pantauan", header: headerTerang, tabBarIcon: ikon("grid-outline", "grid"), href: tampak.pantauan ? undefined : null }} />
      <Tabs.Screen name="kehadiran-guru" options={{ title: "Guru", headerShown: false, tabBarIcon: ikon("people-outline", "people") }} />
      <Tabs.Screen name="jurnal" options={{ title: "Periksa", headerShown: false, tabBarIcon: ikon("checkbox-outline", "checkbox") }} />
      <Tabs.Screen name="buku" options={{ title: "Riwayat", headerShown: false, tabBarIcon: ikon("time-outline", "time") }} />
      <Tabs.Screen name="kelas" options={{ title: "Kelas saya", headerShown: false, tabBarIcon: ikon("people-outline", "people"), href: u.kelasWali.length ? undefined : null }} />
      <Tabs.Screen name="akun" options={{ title: "Akun", headerShown: false, tabBarIcon: ikon("person-outline", "person") }} />
    </Tabs>
  );
}
