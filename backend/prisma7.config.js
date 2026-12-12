import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma CLI commands use this connection; application requests connect through the adapter
// configured in src/models/prisma.js.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
