import { HttpError } from "../util/HttpError.js";

// Validates one request section and stores the parsed value separately from Express's raw
// input. Controllers can then use normalized, typed values without parsing them again.
export const validate =
  (schema, source = "body") =>
  (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success)
      return next(
        new HttpError(
          400,
          result.error.issues.map((i) => i.message).join("; "),
        ),
      );
    req.validated ||= {};
    req.validated[source] = result.data;
    next();
  };
