-- CreateEnum
CREATE TYPE "KelompokPegawai" AS ENUM ('YAYASAN', 'KEPONDOKAN', 'STAF', 'GURU', 'BUMPES');

-- AlterEnum
ALTER TYPE "StatusGuru" ADD VALUE 'CUTI';

-- CreateTable
CREATE TABLE "Pegawai" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kelompok" "KelompokPegawai" NOT NULL,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "jabatan" TEXT,
    "tugasTambahan" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "penggunaId" TEXT,

    CONSTRAINT "Pegawai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RekapPegawai" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "bulan" DATE NOT NULL,
    "kehadiran" INTEGER,
    "sakit" INTEGER,
    "izin" INTEGER,
    "alpa" INTEGER,
    "dinas" INTEGER,
    "cuti" INTEGER,
    "wKamar" INTEGER,
    "piket" INTEGER,
    "pengajaranPondok" INTEGER,
    "suratTugas" INTEGER,
    "lainLain" INTEGER,
    "ket" TEXT,

    CONSTRAINT "RekapPegawai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TarifJpl" (
    "id" TEXT NOT NULL,
    "berlakuMulai" DATE NOT NULL,
    "rupiah" INTEGER NOT NULL,

    CONSTRAINT "TarifJpl_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Pegawai_penggunaId_key" ON "Pegawai"("penggunaId");

-- CreateIndex
CREATE INDEX "Pegawai_kelompok_urutan_idx" ON "Pegawai"("kelompok", "urutan");

-- CreateIndex
CREATE UNIQUE INDEX "RekapPegawai_pegawaiId_bulan_key" ON "RekapPegawai"("pegawaiId", "bulan");

-- CreateIndex
CREATE UNIQUE INDEX "TarifJpl_berlakuMulai_key" ON "TarifJpl"("berlakuMulai");

-- AddForeignKey
ALTER TABLE "Pegawai" ADD CONSTRAINT "Pegawai_penggunaId_fkey" FOREIGN KEY ("penggunaId") REFERENCES "Pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RekapPegawai" ADD CONSTRAINT "RekapPegawai_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "Pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

