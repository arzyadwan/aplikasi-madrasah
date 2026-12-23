CREATE TABLE "KoreksiJurnal" (
    "id" TEXT NOT NULL,
    "pertemuanId" TEXT NOT NULL,
    "olehId" TEXT,
    "olehNama" TEXT NOT NULL,
    "alasan" TEXT NOT NULL,
    "perubahan" JSONB NOT NULL,
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "KoreksiJurnal_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "KoreksiJurnal_pertemuanId_idx" ON "KoreksiJurnal"("pertemuanId");
ALTER TABLE "KoreksiJurnal" ADD CONSTRAINT "KoreksiJurnal_pertemuanId_fkey" FOREIGN KEY ("pertemuanId") REFERENCES "Pertemuan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "KoreksiJurnal" ADD CONSTRAINT "KoreksiJurnal_olehId_fkey" FOREIGN KEY ("olehId") REFERENCES "Pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;
