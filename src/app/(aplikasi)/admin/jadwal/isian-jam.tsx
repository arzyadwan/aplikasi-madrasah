"use client";

type Jam = { jamKe: number; mulai: string; selesai: string };

/** Jam mulai dan selesai. Memilih jam mulai yang lebih akhir ikut memajukan jam selesainya, supaya tidak pernah terbalik. */
export function IsianJam({ jam, mulai, selesai }: { jam: Jam[]; mulai?: number; selesai?: number }) {
  return (
    <>
      <label>Jam mulai
        <select name="jamMulai" className="masukan" defaultValue={mulai} onChange={(e) => {
          const s = e.currentTarget.form?.elements.namedItem("jamSelesai");
          if (s instanceof HTMLSelectElement && Number(s.value) < Number(e.currentTarget.value)) s.value = e.currentTarget.value;
        }}>{jam.map((j) => <option key={j.jamKe} value={j.jamKe}>Jam {j.jamKe} ({j.mulai.replace(":", ".")})</option>)}</select>
      </label>
      <label>Jam selesai
        <select name="jamSelesai" className="masukan" defaultValue={selesai ?? mulai}>{jam.map((j) => <option key={j.jamKe} value={j.jamKe}>Jam {j.jamKe} ({j.selesai.replace(":", ".")})</option>)}</select>
      </label>
    </>
  );
}
