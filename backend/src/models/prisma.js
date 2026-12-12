import "../config/constants.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

// Prisma 7 uses the PostgreSQL driver adapter. Keeping one shared client prevents every
// request from creating its own connection pool.
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  max: 10,
});

const prisma = new PrismaClient({ adapter });

export default prisma;
