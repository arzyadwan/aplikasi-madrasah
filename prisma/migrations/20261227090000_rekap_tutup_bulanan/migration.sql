-- AlterTable
ALTER TABLE "Pengaturan" ADD COLUMN "tanggalTutup" INTEGER NOT NULL DEFAULT 25;

-- CreateTable
CREATE TABLE "JamSeharusnya" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "bulan" DATE NOT NULL,
    "seterusnya" BOOLEAN NOT NULL,
    "jam" INTEGER,

    CONSTRAINT "JamSeharusnya_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "JamSeharusnya_pegawaiId_bulan_seterusnya_key" ON "JamSeharusnya"("pegawaiId", "bulan", "seterusnya");
ALTER TABLE "JamSeharusnya" ADD CONSTRAINT "JamSeharusnya_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "Pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;
