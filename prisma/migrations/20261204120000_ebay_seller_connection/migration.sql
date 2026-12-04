CREATE TABLE "EbaySellerConnection" (
  "workspaceId" TEXT PRIMARY KEY REFERENCES "Workspace"("id") ON DELETE CASCADE,
  "environment" TEXT NOT NULL,
  "stateHash" TEXT,
  "stateExpiresAt" TIMESTAMP(3),
  "refreshCredential" TEXT,
  "refreshExpiresAt" TIMESTAMP(3)
);

ALTER TABLE "EbaySellerConnection" ENABLE ROW LEVEL SECURITY;
