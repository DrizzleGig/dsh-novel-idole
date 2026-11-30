import { randomBytes } from "node:crypto";

const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";

function stamp() {
  return Date.now().toString(36);
}

function randomPart(size = 6) {
  const bytes = randomBytes(size);
  let out = "";
  for (const byte of bytes) out += ALPHABET[byte % ALPHABET.length];
  return out;
}

export function newId(prefix) {
  return `${prefix}_${stamp()}_${randomPart(6)}`;
}

export const ids = {
  project: () => newId("p"),
  subject: () => newId("s"),
  cp: () => newId("cp"),
  asset: () => newId("a"),
  candidate: () => newId("cand"),
  identity: () => newId("ic"),
  claim: () => newId("c"),
  event: () => newId("e"),
  fanwork: () => newId("f"),
  brief: () => newId("b"),
  summary: () => newId("sm"),
  job: () => newId("j"),
  source: () => newId("src"),
  export: () => newId("x"),
};

export function isId(value, prefix) {
  return typeof value === "string" && value.startsWith(`${prefix}_`) && value.length > 4;
}
