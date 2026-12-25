/**
 * Menyisipkan tanda hubung lunak di antara suku kata pada kata panjang. Tandanya baru terlihat bila kata itu tidak muat,
 * sehingga di kotak sempit terbaca "Matema-tika", bukan terpotong di sembarang huruf.
 */
export const penggalKata = (teks: string) => teks.replace(/\p{L}{8,}/gu, (kata) =>
  kata.replace(/\p{L}[aiueo](?:ng(?![aiueo])|n(?![gy])|s(?!y)|k(?!h)|[b-df-hjlmp-rtv-z])?(?=(?:ng|ny|sy|kh|[b-df-hj-np-tv-z])[aiueo]\p{L})/giu, "$&\u00ad"));
