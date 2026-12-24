-- CreateTable
CREATE TABLE "PenunjukanPengganti" (
    "id" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "jadwalId" TEXT NOT NULL,
    "guruId" TEXT NOT NULL,
    "olehId" TEXT,
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PenunjukanPengganti_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PenunjukanPengganti_jadwalId_tanggal_key" ON "PenunjukanPengganti"("jadwalId", "tanggal");
CREATE INDEX "PenunjukanPengganti_tanggal_idx" ON "PenunjukanPengganti"("tanggal");
ALTER TABLE "PenunjukanPengganti" ADD CONSTRAINT "PenunjukanPengganti_jadwalId_fkey" FOREIGN KEY ("jadwalId") REFERENCES "Jadwal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PenunjukanPengganti" ADD CONSTRAINT "PenunjukanPengganti_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Pengguna"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PenunjukanPengganti" ADD CONSTRAINT "PenunjukanPengganti_olehId_fkey" FOREIGN KEY ("olehId") REFERENCES "Pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;
