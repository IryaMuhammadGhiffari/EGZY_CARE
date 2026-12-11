import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export type StoredFile = {
  fileKey: string;
  fileName: string;
  fileType: string;
  fileSize: number;
};

export type UploadTarget = {
  fileKey: string;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
};

export interface StorageDriver {
  createUploadUrl(file: StoredFile): Promise<UploadTarget>;
  createDownloadUrl(fileKey: string): Promise<string>;
  delete(fileKey: string): Promise<void>;
}

export const MAX_ATTACHMENTS = 6;
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const ALLOWED_ATTACHMENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "application/pdf",
  "text/plain",
  "application/octet-stream",
]);
export const ALLOWED_ATTACHMENT_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".pdf",
  ".log",
  ".txt",
]);

export function isAllowedAttachment(fileName: string, fileType: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_ATTACHMENT_TYPES.has(fileType) && !ALLOWED_ATTACHMENT_EXTENSIONS.has(ext)) {
    return false;
  }
  // log/txt boleh walau MIME tidak cocok.
  if (ext === ".log" || ext === ".txt") return true;
  return ALLOWED_ATTACHMENT_TYPES.has(fileType);
}

export function sanitizeFileName(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]+/g, "-");
  const trimmed = base.replace(/^-+|-+$/g, "").slice(0, 80);
  return trimmed || "lampiran";
}

export function buildObjectKey(
  userId: string,
  ticketId: string,
  originalName: string,
  now = Date.now(),
): string {
  const safeUser = sanitizeFileName(userId) || "user";
  const safeTicket = sanitizeFileName(ticketId) || "ticket";
  return `${safeUser}/${safeTicket}/${now}-${sanitizeFileName(originalName)}`;
}

function localRoot(): string {
  return path.join(process.cwd(), ".uploads");
}

function localPath(fileKey: string): string {
  // Normalisasi dan cegah keluar dari folder .uploads.
  const resolved = path.resolve(localRoot(), fileKey);
  const root = path.resolve(localRoot()) + path.sep;
  if (!resolved.startsWith(root)) {
    throw new Error("Kunci file tidak valid.");
  }
  return resolved;
}

class LocalStorageDriver implements StorageDriver {
  async createUploadUrl(file: StoredFile): Promise<UploadTarget> {
    const token = randomUUID();
    const url = `/api/uploads/local?key=${encodeURIComponent(file.fileKey)}&token=${token}`;
    return {
      fileKey: file.fileKey,
      uploadUrl: url,
      method: "PUT",
      headers: { "content-type": file.fileType || "application/octet-stream" },
    };
  }

  async createDownloadUrl(fileKey: string): Promise<string> {
    return `/api/uploads/local?key=${encodeURIComponent(fileKey)}`;
  }

  async delete(fileKey: string): Promise<void> {
    try {
      await unlink(localPath(fileKey));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
}

export async function writeLocalFile(fileKey: string, body: Buffer): Promise<void> {
  const full = localPath(fileKey);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, body);
}

export async function readLocalFile(fileKey: string): Promise<Buffer> {
  return readFile(localPath(fileKey));
}

class VercelBlobStorageDriver implements StorageDriver {
  async createUploadUrl(file: StoredFile): Promise<UploadTarget> {
    const token = randomUUID();
    const url = `/api/uploads/blob?key=${encodeURIComponent(file.fileKey)}&token=${token}&ct=${encodeURIComponent(file.fileType || "application/octet-stream")}&name=${encodeURIComponent(file.fileName)}`;
    return {
      fileKey: file.fileKey,
      uploadUrl: url,
      method: "PUT",
      headers: { "content-type": file.fileType || "application/octet-stream" },
    };
  }

  async createDownloadUrl(fileKey: string): Promise<string> {
    return `/api/uploads/blob?key=${encodeURIComponent(fileKey)}`;
  }

  async delete(fileKey: string): Promise<void> {
    const { del, list } = await import("@vercel/blob");
    const { blobs } = await list({ prefix: fileKey, limit: 10 });
    const matches = blobs.filter((b) => b.pathname === fileKey);
    if (matches.length > 0) {
      await del(matches.map((b) => b.url));
    }
  }
}

class R2StorageDriver implements StorageDriver {
  private endpoint: string;
  private bucket: string;
  private accessKeyId: string;
  private secretAccessKey: string;

  constructor() {
    const endpoint = process.env.R2_ENDPOINT;
    const bucket = process.env.R2_BUCKET;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
      throw new Error("Konfigurasi R2 belum lengkap.");
    }
    this.endpoint = endpoint.replace(/\/$/, "");
    this.bucket = bucket;
    this.accessKeyId = accessKeyId;
    this.secretAccessKey = secretAccessKey;
  }

  private async signedUrl(method: "GET" | "PUT", fileKey: string, contentType?: string): Promise<string> {
    // S3 presigned URL (SigV4) via AWS SDK v3 style minimal implementation.
    // To keep dependencies small we use the built-in crypto-based signer.
    const { S3RequestPresigner } = await import("./s3-presign");
    const presigner = new S3RequestPresigner({
      endpoint: this.endpoint,
      bucket: this.bucket,
      accessKeyId: this.accessKeyId,
      secretAccessKey: this.secretAccessKey,
      region: process.env.R2_REGION || "auto",
    });
    return presigner.presign(method, fileKey, 3600, contentType);
  }

  async createUploadUrl(file: StoredFile): Promise<UploadTarget> {
    return {
      fileKey: file.fileKey,
      uploadUrl: await this.signedUrl("PUT", file.fileKey, file.fileType),
      method: "PUT",
      headers: { "content-type": file.fileType || "application/octet-stream" },
    };
  }

  async createDownloadUrl(fileKey: string): Promise<string> {
    return this.signedUrl("GET", fileKey);
  }

  async delete(fileKey: string): Promise<void> {
    const { S3RequestPresigner } = await import("./s3-presign");
    const presigner = new S3RequestPresigner({
      endpoint: this.endpoint,
      bucket: this.bucket,
      accessKeyId: this.accessKeyId,
      secretAccessKey: this.secretAccessKey,
      region: process.env.R2_REGION || "auto",
    });
    const url = await presigner.presign("DELETE", fileKey, 60);
    await fetch(url, { method: "DELETE" });
  }
}

let cached: StorageDriver | null = null;

export function getStorage(): StorageDriver {
  if (cached) return cached;
  const driver = (process.env.STORAGE_DRIVER || "local").toLowerCase();
  if (driver === "r2") cached = new R2StorageDriver();
  else if (driver === "vercel-blob" || driver === "blob") cached = new VercelBlobStorageDriver();
  else cached = new LocalStorageDriver();
  return cached;
}
