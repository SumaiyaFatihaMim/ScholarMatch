import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cvContentType, safeCvName } from "./cv-file";

export type StoredCv = { name: string; size: number; savedAt: string };
type CvObject = StoredCv & { key: string };

// The secret key bypasses Storage policies: callers must pass the signed-in user's own id.
function getConfig() {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  return url && key ? { url, key } : null;
}

export const isCvStorageConfigured = () => getConfig() !== null;

function bucket() {
  const config = getConfig();
  if (!config) throw new Error("CV storage is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY.");
  const client = createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client.storage.from(process.env.SUPABASE_CV_BUCKET?.trim() || "cvs");
}

function folderFor(userId: string): string {
  if (!/^\d+$/.test(String(userId))) throw new Error("Invalid CV owner.");
  return String(userId);
}

/** Newest first. Keys look like `<userId>/<timestamp>-<name>`. */
async function listCvs(userId: string): Promise<CvObject[]> {
  const folder = folderFor(userId);
  const { data, error } = await bucket().list(folder, { limit: 100, sortBy: { column: "name", order: "desc" } });
  if (error) throw error;
  return data.flatMap((item) => {
    const match = item.name.match(/^(\d{13})-(.+)$/);
    if (!match) return [];
    return [{
      key: `${folder}/${item.name}`,
      name: match[2],
      size: Number(item.metadata?.size) || 0,
      savedAt: new Date(Number(match[1])).toISOString(),
    }];
  });
}

async function removeCvs(items: CvObject[]): Promise<void> {
  if (!items.length) return;
  const { error } = await bucket().remove(items.map((item) => item.key));
  if (error) throw error;
}

const toStoredCv = ({ name, size, savedAt }: CvObject): StoredCv => ({ name, size, savedAt });

export async function getStoredCv(userId: string): Promise<StoredCv | null> {
  const [latest] = await listCvs(userId);
  return latest ? toStoredCv(latest) : null;
}

export async function saveStoredCv(userId: string, fileName: string, bytes: Uint8Array): Promise<StoredCv> {
  const contentType = cvContentType(fileName);
  if (!contentType) throw new Error("Unsupported CV type.");
  const previous = await listCvs(userId);
  const savedAt = Date.now();
  const name = safeCvName(fileName);
  // Upload first, so a failed upload never loses the CV already saved.
  const { error } = await bucket().upload(`${folderFor(userId)}/${savedAt}-${name}`, bytes, { contentType });
  if (error) throw error;
  try {
    await removeCvs(previous);
  } catch (cause) {
    console.error("Could not remove the replaced CV; the next save or delete retries it", cause);
  }
  return { name, size: bytes.byteLength, savedAt: new Date(savedAt).toISOString() };
}

export async function readStoredCv(userId: string): Promise<{ name: string; bytes: ArrayBuffer } | null> {
  const [latest] = await listCvs(userId);
  if (!latest) return null;
  const { data, error } = await bucket().download(latest.key);
  if (error) throw error;
  return { name: latest.name, bytes: await data.arrayBuffer() };
}

export async function deleteStoredCvs(userId: string): Promise<void> {
  if (!isCvStorageConfigured()) return;
  let items: CvObject[];
  try {
    items = await listCvs(userId);
  } catch (error) {
    // No bucket means no CVs, which must not block account deletion.
    if (error instanceof Error && /bucket not found/i.test(error.message)) return;
    throw error;
  }
  await removeCvs(items);
}

/** Admin-only listing: returns the newest stored CV metadata keyed by numeric user ID. */
export async function listAllStoredCvMap(): Promise<Map<string, StoredCv>> {
  const result = new Map<string, StoredCv>();
  if (!isCvStorageConfigured()) return result;

  let folders: string[];
  try {
    const { data, error } = await bucket().list("", {
      limit: 1000,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw error;
    folders = data
      .map((item) => item.name)
      .filter((name) => /^\d+$/.test(name));
  } catch (error) {
    if (error instanceof Error && /bucket not found/i.test(error.message)) return result;
    console.error("Could not list CV storage folders", error);
    return result;
  }

  const batchSize = 8;
  for (let i = 0; i < folders.length; i += batchSize) {
    const slice = folders.slice(i, i + batchSize);
    await Promise.all(
      slice.map(async (userId) => {
        try {
          const latest = await getStoredCv(userId);
          if (latest) result.set(userId, latest);
        } catch (error) {
          console.error(`Could not inspect CV folder for user ${userId}`, error);
        }
      }),
    );
  }
  return result;
}
