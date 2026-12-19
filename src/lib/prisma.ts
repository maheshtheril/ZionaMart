import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export const DEFAULT_TX_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
} as const;

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && !url.includes("username:password@ep-cool-sample"));
}

export function assertDatabaseReadyForProduction(): void {
  if (process.env.NODE_ENV === "production" && !isDatabaseConfigured()) {
    throw new Error(
      "DATABASE_URL is not configured. Refusing to use ephemeral local storage in production."
    );
  }
}
