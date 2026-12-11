import { NextRequest, NextResponse } from "next/server";
import { del, list, put } from "@vercel/blob";

function bad(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

function getKey(request: NextRequest): string | null {
  return request.nextUrl.searchParams.get("key");
}

export async function PUT(request: NextRequest) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return bad(500, "BLOB_READ_WRITE_TOKEN belum dikonfigurasi.");
  }
  const key = getKey(request);
  if (!key) return bad(400, "Kunci file hilang.");

  const contentType = request.nextUrl.searchParams.get("ct") || request.headers.get("content-type") || "application/octet-stream";
  const body = await request.arrayBuffer();
  if (body.byteLength > 10 * 1024 * 1024) {
    return bad(413, "File terlalu besar.");
  }

  await put(key, body, {
    access: "public",
    addRandomSuffix: false,
    contentType,
  });

  return new NextResponse(null, { status: 200 });
}

export async function GET(request: NextRequest) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return bad(500, "BLOB_READ_WRITE_TOKEN belum dikonfigurasi.");
  }
  const key = getKey(request);
  if (!key) return bad(400, "Kunci file hilang.");

  const { blobs } = await list({ prefix: key, limit: 10 });
  const match = blobs.find((b) => b.pathname === key) ?? blobs[0];
  if (!match) return bad(404, "File tidak ditemukan.");

  return NextResponse.redirect(match.url, 302);
}

export async function DELETE(request: NextRequest) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return bad(500, "BLOB_READ_WRITE_TOKEN belum dikonfigurasi.");
  }
  const key = getKey(request);
  if (!key) return bad(400, "Kunci file hilang.");
  const { blobs } = await list({ prefix: key, limit: 10 });
  const matches = blobs.filter((b) => b.pathname === key);
  if (matches.length > 0) await del(matches.map((b) => b.url));
  return new NextResponse(null, { status: 200 });
}
