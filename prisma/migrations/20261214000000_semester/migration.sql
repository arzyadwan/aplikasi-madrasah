ALTER TABLE "Pengaturan"
ADD COLUMN "ganjilMulai" DATE,
ADD COLUMN "ganjilSelesai" DATE,
ADD COLUMN "genapMulai" DATE,
ADD COLUMN "genapSelesai" DATE,
ADD COLUMN "kuotaJpPerMinggu" INTEGER NOT NULL DEFAULT 24;
