/**
 * Strips the redundant "Motylek Market" prefix (and optional store number)
 * so compact UI slots display the store locality cleanly.
 */
export function formatStoreLocality(storeName: string): string {
  return storeName.replace(/^Motylek Market\s+(?:\d+\s+)?/i, "").trim();
}
