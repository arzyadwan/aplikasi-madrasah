import Ionicons from "@expo/vector-icons/Ionicons";
import { Fragment } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Tabs } from "expo-router";
import { useSaya } from "@/lib/sesi";
import { StatusSinkron } from "@/components/status-sinkron";
import { huruf, W } from "@/components/ui";
import { getar } from "@/components/v2";
import { useBelumDiperiksa } from "@/lib/lencana";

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
  const belumDiperiksa = useBelumDiperiksa();
  // Pimpinan yang tidak mengajar melihat papan langsung di "Hari ini"
  const tampak: Record<string, boolean> = {
    index: true, pantauan: pimpinan && mengajar, "kehadiran-guru": pimpinan && !mengajar, jurnal: pimpinan,
    buku: mengajar, kelas: u.kelasWali.length > 0, akun: true,
  };
  const urutan = Object.keys(tampak).filter(nama => tampak[nama]);
  return (
    <Tabs tabBar={({ state, descriptors, emitter, navigateToTab }) => { const tampil = urutan.flatMap(n => state.routes.filter(r => r.name === n)); return (
      <View style={{ backgroundColor: W.putih, borderTopWidth: 1, borderTopColor: W.garis, paddingBottom: insets.bottom + 4,
        paddingLeft: insets.left + 6, paddingRight: insets.right + 6, paddingTop: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
        {tampil.map(route => {
          const aktif = state.routes[state.index].key === route.key;
          const opsi = descriptors[route.key].options;
          const warna = aktif ? W.utama : W.redup;
          const label = typeof opsi.tabBarLabel === "string" ? opsi.tabBarLabel : opsi.title;
          return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: aktif }}
            accessibilityLabel={route.name === "jurnal" && belumDiperiksa ? `${opsi.title}, ${belumDiperiksa} belum diperiksa` : opsi.title} onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
            onPress={() => {
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!aktif && !event.defaultPrevented) { getar(); navigateToTab(route.key); }
            }}
            style={{ width: `${100 / tampil.length}%`, minHeight: 56, alignItems: "center", justifyContent: "center", gap: 3 }}>
            <View key={aktif ? "aktif" : "biasa"} style={{ height: 28, width: 50, borderRadius: 12, backgroundColor: aktif ? W.utama : "transparent", alignItems: "center", justifyContent: "center" }}>
              {opsi.tabBarIcon?.({ focused: aktif, color: aktif ? W.putih : warna, size: 22 })}
              {route.name === "jurnal" && belumDiperiksa > 0 && <View style={{ position: "absolute", top: -4, right: -6, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: W.merah, alignItems: "center", justifyContent: "center" }}>
                <Text maxFontSizeMultiplier={1} style={{ ...huruf(700), fontSize: 12, lineHeight: 16, color: W.putih }}>{belumDiperiksa}</Text>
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
      <Tabs.Screen name="index" options={{ title: "Hari ini", header: headerRingkas, tabBarIcon: ikon("home-outline", "home") }} />
      <Tabs.Screen name="pantauan" options={{ title: "Pantauan", header: headerRingkas, tabBarIcon: ikon("grid-outline", "grid"), href: tampak.pantauan ? undefined : null }} />
      <Tabs.Screen name="kehadiran-guru" options={{ title: "Guru", headerShown: false, tabBarIcon: ikon("people-outline", "people") }} />
      <Tabs.Screen name="jurnal" options={{ title: "Periksa", headerShown: false, tabBarIcon: ikon("checkbox-outline", "checkbox") }} />
      <Tabs.Screen name="buku" options={{ title: "Buku absen", header: headerRingkas, tabBarIcon: ikon("book-outline", "book") }} />
      <Tabs.Screen name="kelas" options={{ title: "Kelas saya", header: headerRingkas, tabBarIcon: ikon("people-outline", "people"), href: u.kelasWali.length ? undefined : null }} />
      <Tabs.Screen name="akun" options={{ title: "Akun", tabBarIcon: ikon("person-outline", "person") }} />
    </Tabs>
  );
}
