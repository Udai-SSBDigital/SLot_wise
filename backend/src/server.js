import * as Config from "./config/constants.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import logger from "./util/Logger.js";
import prisma from "./models/prisma.js";
import AuthRouter from "./routes/auth.routes.js";
import SlotRouter from "./routes/slot.routes.js";
import BookingRouter from "./routes/booking.routes.js";
import { loadSpec } from "./docs/loadSpec.js";
import { errorHandler } from "./middlewares/error.js";
import { HttpError } from "./util/HttpError.js";
import { asyncHandler } from "./util/asyncHandler.js";
import { pathToFileURL } from "node:url";

// Creates the Express application without opening a port, which lets integration tests
// run the real HTTP stack on an ephemeral port.
export function createApp() {
  const app = express();
  app.disable("x-powered-by");

  // Swagger UI uses inline styles, so its CSP is relaxed here. The application itself
  // does not render user content or use cookie-based authentication.
  app.use(
    helmet({ contentSecurityPolicy: false, strictTransportSecurity: false }),
  );
  app.use(cors({ origin: Config.CORS_ORIGIN, credentials: false }));
  app.use((req, res, next) => {
    const start = process.hrtime.bigint();

    // Express changes req.path while nested routers unwind. Capture it now so the
    // completion log always contains the full API path.
    const endpoint = req.path;
    res.on("finish", () =>
      logger.info({
        method: req.method,
        endpoint,
        statusCode: res.statusCode,
        responseTimeMs: Number(process.hrtime.bigint() - start) / 1e6,
      }),
    );
    next();
  });
  app.use(express.json({ limit: "32kb" }));
  app.get("/", (req, res) =>
    res.json({ message: "Slotwise API", status: "running" }),
  );
  app.get(
    "/api/health",
    asyncHandler(async (req, res) => {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        success: true,
        status: "healthy",
        timestamp: new Date().toISOString(),
      });
    }),
  );
  const openapiSpec = loadSpec();
  app.get("/api-docs.json", (req, res) => res.json(openapiSpec));
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openapiSpec));
  app.use("/api/v1/auth", AuthRouter);
  app.use("/api/v1/slots", SlotRouter);
  app.use("/api/v1/bookings", BookingRouter);
  app.use((req, res, next) => next(new HttpError(404, "Route not found")));
  app.use(errorHandler);
  return app;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const server = createApp().listen(Config.PORT, "0.0.0.0", () =>
    logger.info({ message: "Slotwise API running", port: Config.PORT }),
  );
  let stopping = false;

  // Stop accepting new requests, let in-flight work finish, then close the database pool.
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 20000).unref();
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
