-- CreateTable
CREATE TABLE "HariLibur" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "dari" DATE NOT NULL,
    "sampai" DATE NOT NULL,
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HariLibur_pkey" PRIMARY KEY ("id")
);
