ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "entraObjectId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "User_entraObjectId_key" ON "User" ("entraObjectId");
