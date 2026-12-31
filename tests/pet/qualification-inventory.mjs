export function verifyInventory(actual, expected, complete) {
  if (Array.isArray(actual) || actual === null || typeof actual !== "object" ||
      Array.isArray(expected) || expected === null || typeof expected !== "object" ||
      typeof complete !== "boolean") {
    throw new Error("invalid inventory arguments");
  }

  const allowed = new Set([
    "manifest.json",
    "result.json",
    "failure.json",
  ]);

  const VMS = ["reference", "compiled"];
  const MODES = ["isolated", "grouped"];
  const EXTS = [".out", ".err", ".jsonl", ".json", ".exit.json", ".time"];

  const armNames = [];
  for (const vm of VMS) {
    for (const mode of MODES) {
      for (const ext of EXTS) {
        const name = `${vm}-${mode}${ext}`;
        armNames.push(name);
        allowed.add(name);
      }
    }
  }

  const hex64 = /^[0-9a-f]{64}$/;

  const actualKeys = Object.keys(actual);
  const expectedKeys = Object.keys(expected);

  if (expectedKeys.length !== actualKeys.length) {
    throw new Error("key sets differ");
  }

  const actualKeySet = new Set(actualKeys);
  for (const key of expectedKeys) {
    if (!actualKeySet.has(key)) {
      throw new Error(`key sets differ: ${key}`);
    }
  }

  for (const key of actualKeys) {
    if (!allowed.has(key)) {
      throw new Error(`name not allowlisted: ${key}`);
    }
    const a = actual[key];
    const e = expected[key];
    if (typeof a !== "string" || !hex64.test(a)) {
      throw new Error(`malformed digest in actual: ${key}`);
    }
    if (typeof e !== "string" || !hex64.test(e)) {
      throw new Error(`malformed digest in expected: ${key}`);
    }
    if (a !== e) {
      throw new Error(`digest mismatch: ${key}`);
    }
  }

  if (!actualKeySet.has("manifest.json")) {
    throw new Error("manifest.json missing");
  }


  if (complete) {
    for (const name of armNames) {
      if (!actualKeySet.has(name)) {
        throw new Error(`complete inventory missing arm file: ${name}`);
      }
    }
    if (!actualKeySet.has("result.json")) {
      throw new Error("complete inventory missing result.json");
    }
    if (actualKeySet.has("failure.json")) {
      throw new Error("complete inventory must not contain failure.json");
    }
  } else {
    if (!actualKeySet.has("failure.json")) {
      throw new Error("incomplete inventory missing failure.json");
    }
    if (actualKeySet.has("result.json")) {
      throw new Error("incomplete inventory must not contain result.json");
    }
  }

  return actualKeys.sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
}
