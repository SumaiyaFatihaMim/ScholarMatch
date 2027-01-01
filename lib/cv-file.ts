export const MAX_STORED_CV_BYTES = 4 * 1024 * 1024; // Vercel rejects request bodies above 4.5 MB.

const CV_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  md: "text/plain",
};

const extensionOf = (name: string) => name.toLowerCase().match(/\.([a-z]+)$/)?.[1] ?? "";

export function cvContentType(name: string): string | null {
  const extension = extensionOf(name);
  return Object.hasOwn(CV_TYPES, extension) ? CV_TYPES[extension] : null;
}

/** Checks the file's first bytes, so a renamed file is not stored as a CV. */
export function hasCvSignature(name: string, bytes: Uint8Array): boolean {
  const startsWith = (text: string) => [...text].every((char, index) => bytes[index] === char.charCodeAt(0));
  const extension = extensionOf(name);
  if (extension === "pdf") return startsWith("%PDF-");
  if (extension === "docx") return startsWith("PK");
  return !bytes.includes(0);
}

/** Storage keys accept a limited ASCII set, and the name is reused in a response header. */
export function safeCvName(name: string): string {
  const extension = extensionOf(name);
  const base = name
    .slice(0, name.length - extension.length - 1)
    .replace(/[^A-Za-z0-9 ()-]+/g, "_")
    .replace(/^[_ ]+|[_ ]+$/g, "")
    .slice(0, 80);
  return `${base || "cv"}.${extension}`;
}
