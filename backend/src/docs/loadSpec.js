import fs from "node:fs";
const read = (file) =>
  JSON.parse(fs.readFileSync(new URL(file, import.meta.url), "utf8"));

// Combines independently maintained OpenAPI fragments without replacing methods that
// share the same path.
export function mergeFragment(base, fragment) {
  const tags = new Map(
    [...(base.tags || []), ...(fragment.tags || [])].map((tag) => [
      tag.name,
      tag,
    ]),
  );
  base.tags = [...tags.values()];
  for (const [key, value] of Object.entries(fragment.components || {})) {
    base.components ||= {};
    base.components[key] = { ...base.components[key], ...value };
  }
  for (const [path, methods] of Object.entries(fragment.paths || {})) {
    base.paths[path] = { ...base.paths[path], ...methods };
  }
  return base;
}

// Builds the complete API document once when the application starts.
export function loadSpec() {
  const spec = read("./openapi.json");
  for (const file of [
    "./openapi.auth.json",
    "./openapi.slot.json",
    "./openapi.booking.json",
  ])
    mergeFragment(spec, read(file));
  return spec;
}
