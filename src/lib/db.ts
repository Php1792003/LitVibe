import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  sqliteWalInitialized?: boolean;
};

const cached = globalForPrisma.prisma;

export const prisma =
  cached && "classChatMessage" in cached && "classChatReaction" in cached
    ? cached
    : new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error"] : ["error"],
    });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

// Enable SQLite WAL mode + busy timeout once per process so concurrent reads never stall on writes.
// Completely no-op when DATABASE_URL points to PostgreSQL.
if (!globalForPrisma.sqliteWalInitialized && process.env.DATABASE_URL?.startsWith("file:")) {
  globalForPrisma.sqliteWalInitialized = true;
  void (async () => {
    try {
      await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
      await prisma.$queryRawUnsafe("PRAGMA synchronous = NORMAL;");
      await prisma.$queryRawUnsafe("PRAGMA busy_timeout = 5000;");
      await prisma.$queryRawUnsafe("PRAGMA temp_store = MEMORY;");
    } catch {
      /* ignore if DB is read-only or unavailable during build */
    }
  })();
}
