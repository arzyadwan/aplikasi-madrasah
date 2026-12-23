CREATE TABLE "NilaiSiswa" (
    "kelasId" TEXT NOT NULL REFERENCES "Kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "mapelId" TEXT NOT NULL REFERENCES "Mapel"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "semester" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL REFERENCES "Siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "kolom" TEXT NOT NULL CHECK ("kolom" IN ('T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'UH1', 'UH2', 'UH3', 'UH4', 'UH5', 'UH6', 'NU')),
    "nilai" DECIMAL(5,2) NOT NULL CHECK ("nilai" >= 0 AND "nilai" <= 100),
    CONSTRAINT "NilaiSiswa_pkey" PRIMARY KEY ("kelasId", "mapelId", "semester", "siswaId", "kolom")
);

CREATE INDEX "NilaiSiswa_siswaId_idx" ON "NilaiSiswa"("siswaId");
CREATE INDEX "NilaiSiswa_mapelId_idx" ON "NilaiSiswa"("mapelId");
