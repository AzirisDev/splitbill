/** Unguessable link id: 10 characters from a 31-character alphabet, about 50 bits. */
export function newBillId(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export const isBillId = (id: string) => /^[a-z0-9]{6,32}$/.test(id);
