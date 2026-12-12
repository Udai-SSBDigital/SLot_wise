// Writes one JSON object per line so container logs remain both readable and searchable.
const write = (level, data) => {
  const entry = JSON.stringify({
    time: new Date().toISOString(),
    level,
    ...data,
  });
  (level === "error" ? console.error : console.log)(entry);
};
export default {
  info: (data) => write("info", data),
  error: (data) => write("error", data),
};
