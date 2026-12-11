const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

/** URL に使う短いランダム ID（紛らわしい文字を除く） */
export function newId(length = 10): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}
