import logger from "../util/Logger.js";
import { HttpError } from "../util/HttpError.js";

// Converts framework and database failures into the small public error contract exposed
// by the API. Unknown errors deliberately become a generic 500 response.
export function normalizeError(error) {
  if (error instanceof HttpError) return error;
  if (error?.code === "P2002")
    return new HttpError(409, "This record conflicts with an existing record");
  if (
    error?.code === "P2034" ||
    error?.code === "P2028" ||
    error?.code === "P2024"
  )
    return new HttpError(503, "Temporary database contention. Please retry.");
  if (error?.type === "entity.parse.failed")
    return new HttpError(400, "Malformed JSON");
  if (error?.type === "entity.too.large")
    return new HttpError(413, "Request is too large");
  return new HttpError(500, "Internal server error");
}

// The final Express error middleware logs internal details only on the server and sends a
// safe, consistent response to the client.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const safe = normalizeError(error);
  if (safe.statusCode >= 500)
    logger.error({
      endpoint: req.path,
      statusCode: safe.statusCode,
      code: error.code,
      message: error.message,
    });
  res.status(safe.statusCode).json({ success: false, error: safe.message });
}
