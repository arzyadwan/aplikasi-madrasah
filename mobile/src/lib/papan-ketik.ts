import { useEffect, useState } from "react";
import { Keyboard } from "react-native";

/** true selama papan ketik HP terbuka. */
export function usePapanKetik() {
  const [terbuka, setTerbuka] = useState(false);
  useEffect(() => {
    const tampil = Keyboard.addListener("keyboardDidShow", () => setTerbuka(true));
    const tutup = Keyboard.addListener("keyboardDidHide", () => setTerbuka(false));
    return () => { tampil.remove(); tutup.remove(); };
  }, []);
  return terbuka;
}
