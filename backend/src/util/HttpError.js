// Represents an expected HTTP failure while preserving a normal Error stack for logging.
export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}
