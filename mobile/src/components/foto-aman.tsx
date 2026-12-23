import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Image, View, type ImageStyle, type StyleProp, type ViewStyle } from "react-native";
import { W } from "./ui";
import { alamatServer, headerAuth } from "@/lib/api";

type Props = { absenId: string; label: string; style: StyleProp<ImageStyle> };

/** Foto absen dari server. Diunduh lewat fetch karena header token pada <Image> tidak selalu terkirim di Android. */
export function FotoAman(props: Props) {
  return <FotoUnduh key={props.absenId} {...props} />;
}

function FotoUnduh({ absenId, label, style }: Props) {
  const [uri, setUri] = useState<string | null>(null);
  const [gagal, setGagal] = useState(false);
  useEffect(() => {
    let batal = false;
    fetch(`${alamatServer()}/api/foto/${absenId}`, { headers: headerAuth() })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("gagal"))))
      .then((blob) => new Promise<string>((ok, tolak) => {
        const baca = new FileReader();
        baca.onloadend = () => (typeof baca.result === "string" ? ok(baca.result) : tolak(new Error("gagal")));
        baca.onerror = () => tolak(new Error("gagal"));
        baca.readAsDataURL(blob);
      }))
      .then((d) => { if (!batal) setUri(d); })
      .catch(() => { if (!batal) setGagal(true); });
    return () => { batal = true; };
  }, [absenId]);
  if (!uri) return <View accessible accessibilityLabel={gagal ? `${label} tidak bisa dimuat` : `Memuat ${label}`}
    style={[{ backgroundColor: W.garis, alignItems: "center", justifyContent: "center" }, style as StyleProp<ViewStyle>]}>
    {gagal && <Ionicons name="image-outline" size={24} color={W.redup} />}
  </View>;
  return <Image accessibilityLabel={label} source={{ uri }} resizeMethod="resize" resizeMode="cover" style={style} />;
}
