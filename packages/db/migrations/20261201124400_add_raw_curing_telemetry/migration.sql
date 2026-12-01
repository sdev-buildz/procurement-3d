ALTER TABLE "karan-cloudworx"."CuringTelemetry"
    ADD COLUMN "cycleTimeSeconds" DECIMAL(65,30) NOT NULL DEFAULT 0,
    ADD COLUMN "cycleCount" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "cycleActive" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "mouldTopTemperatureC" DECIMAL(65,30) NOT NULL DEFAULT 0,
    ADD COLUMN "mouldBottomTemperatureC" DECIMAL(65,30) NOT NULL DEFAULT 0,
    ADD COLUMN "bladderTemperatureC" DECIMAL(65,30) NOT NULL DEFAULT 0,
    ADD COLUMN "steamPressureBar" DECIMAL(65,30) NOT NULL DEFAULT 0,
    ADD COLUMN "bladderPressureBar" DECIMAL(65,30) NOT NULL DEFAULT 0,
    ADD COLUMN "hydraulicOilTemperatureC" DECIMAL(65,30) NOT NULL DEFAULT 0,
    ADD COLUMN "clampForceKn" DECIMAL(65,30) NOT NULL DEFAULT 0,
    ADD COLUMN "doorInterlockClosed" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "alarmCode" TEXT NOT NULL DEFAULT '';

ALTER TABLE "karan-cloudworx"."CuringTelemetry"
    ALTER COLUMN "cycleTimeSeconds" DROP DEFAULT,
    ALTER COLUMN "cycleCount" DROP DEFAULT,
    ALTER COLUMN "cycleActive" DROP DEFAULT,
    ALTER COLUMN "mouldTopTemperatureC" DROP DEFAULT,
    ALTER COLUMN "mouldBottomTemperatureC" DROP DEFAULT,
    ALTER COLUMN "bladderTemperatureC" DROP DEFAULT,
    ALTER COLUMN "steamPressureBar" DROP DEFAULT,
    ALTER COLUMN "bladderPressureBar" DROP DEFAULT,
    ALTER COLUMN "hydraulicOilTemperatureC" DROP DEFAULT,
    ALTER COLUMN "clampForceKn" DROP DEFAULT,
    ALTER COLUMN "doorInterlockClosed" DROP DEFAULT,
    ALTER COLUMN "alarmCode" DROP DEFAULT;
