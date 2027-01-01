export function decodeHits(lines, count, size) {
  if (!Number.isSafeInteger(count) || count <= 0) {
    throw new Error("count must be a positive safe integer");
  }
  if (!Number.isSafeInteger(size) || size <= 0) {
    throw new Error("size must be a positive safe integer");
  }
  if (!Array.isArray(lines)) {
    throw new Error("lines must be an array");
  }
  if (lines.length !== count + 1) {
    throw new Error("lines length must be count + 1");
  }
  for (let i = 0; i < lines.length; i++) {
    if (!Object.hasOwn(lines, i)) throw new Error("sparse hit records");
  }

  const imports = parseLine(lines[0], "IMPORTS", size);

  const hitLists = [];
  for (let i = 0; i < count; i++) {
    const expectedTag = "HITS" + i;
    hitLists.push(parseLine(lines[i + 1], expectedTag, size));
  }

  const result = [];
  for (let i = 0; i < count; i++) {
    result.push(mergeSorted(imports, hitLists[i]));
  }
  return result;
}

function parseLine(line, expectedTag, size) {
  if (typeof line !== "string") {
    throw new Error("line must be a string");
  }
  if (line.length < 2 || line[0] !== "(" || line[line.length - 1] !== ")") {
    throw new Error("line must be exactly parenthesized");
  }
  const body = line.slice(1, -1);
  if (body.length === 0) {
    throw new Error("record must contain a tag");
  }

  let tokens;
  if (body.indexOf(" ") === -1) {
    tokens = [body];
  } else {
    tokens = body.split(" ");
  }

  const tag = tokens[0];
  if (tag !== expectedTag) {
    throw new Error("unexpected tag: " + tag);
  }
  if (!/^[A-Z]+[0-9]*$/.test(tag)) {
    throw new Error("malformed tag");
  }

  const ids = [];
  let previous = -1;
  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.length === 0) {
      throw new Error("invalid spacing in record");
    }
    if (!/^(0|[1-9][0-9]*)$/.test(token)) {
      throw new Error("invalid ID: " + token);
    }
    const value = Number(token);
    if (!Number.isSafeInteger(value)) {
      throw new Error("ID out of safe integer range: " + token);
    }
    if (value >= size) {
      throw new Error("ID out of range: " + token);
    }
    if (value <= previous) {
      throw new Error("IDs must be strictly increasing");
    }
    previous = value;
    ids.push(value);
  }
  return ids;
}

function mergeSorted(a, b) {
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] < b[j]) {
      out.push(a[i]);
      i++;
    } else if (a[i] > b[j]) {
      out.push(b[j]);
      j++;
    } else {
      out.push(a[i]);
      i++;
      j++;
    }
  }
  while (i < a.length) {
    out.push(a[i]);
    i++;
  }
  while (j < b.length) {
    out.push(b[j]);
    j++;
  }
  return out;
}

// Consume a single stream: each boundary must follow its own assertions.
export function sequence(lines, suite, cases) {
  let i = 0;
  const tags = [], labels = [], single = cases.length === 1;
  function expect(line) {
    if (lines[i++] !== line) throw Error(`${suite} record ${i}: expected ${line}`);
  }
  function tag(name) {
    const line = lines[i++];
    if (!new RegExp(`^\\(${name}(?: (?:0|[1-9][0-9]*))*\\)$`, 'u').test(line))
      throw Error(`${suite} record ${i}: expected ${name}`);
    return line;
  }
  if (!single) tags.push(tag('IMPORTS'));
  for (const [index, {name, checks}] of cases.entries()) {
    const prefix = `PASS  ${name}: `;
    for (let j = 0; j < checks; j++) {
      const line = lines[i++];
      if (!line?.startsWith(prefix) || line.length === prefix.length)
        throw Error(`${suite} record ${i}: expected assertion ${j + 1} for ${name}`);
      labels.push(line);
    }
    if (!single) tags.push(tag(`HITS${index}`));
  }
  expect(`== RESULT: ${labels.length}/${labels.length} checks passed ==`);
  expect(`"/home/tests/pet/test-${suite}.lisp"`);
  if (single) tags.push('(IMPORTS)', tag('PET_COVERAGE').replace('PET_COVERAGE', 'HITS0'));
  else expect('(PET_COVERAGE)');
  expect('PET_COVERAGE_COMPLETE');
  if (i !== lines.length) throw Error(`${suite}: unexpected trailing output`);
  return {tags, labels};
}
