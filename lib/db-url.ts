/**
 * Supabase's session pooler (port 5432) gives every client its own slot, so a few serverless
 * instances exhaust the pool (EMAXCONNSESSION). Its transaction pooler (port 6543) shares slots.
 * Keep queries free of session state (SET, LISTEN, named prepared statements) outside a transaction.
 */
export function toTransactionPooler(connectionString: string): string {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    return connectionString;
  }
  if (!url.hostname.endsWith(".pooler.supabase.com") || (url.port && url.port !== "5432")) return connectionString;
  url.port = "6543";
  return url.toString();
}
