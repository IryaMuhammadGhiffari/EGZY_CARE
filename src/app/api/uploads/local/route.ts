import { NextRequest, NextResponse } from "next/server";

import { readLocalFile, writeLocalFile } from "@/server/storage";

// Driver local hanya untuk pengembangan.
export async function PUT(request: NextRequest) {
  if (process.env.STORAGE_DRIVER === "r2") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const key = request.nextUrl.searchParams.get("key");
  if (!key) return NextResponse.json({ error: "Kunci file hilang." }, { status: 400 });

  const body = Buffer.from(await request.arrayBuffer());
  if (body.length > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "File terlalu besar." }, { status: 413 });
  }
  await writeLocalFile(key, body);
  return new NextResponse(null, { status: 200 });
}

export async function GET(request: NextRequest) {
  if (process.env.STORAGE_DRIVER === "r2") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const key = request.nextUrl.searchParams.get("key");
  if (!key) return NextResponse.json({ error: "Kunci file hilang." }, { status: 400 });
  try {
    const body = await readLocalFile(key);
    const bytes = Uint8Array.from(body);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "content-type": "application/octet-stream",
        "content-disposition": `inline; filename="${key.split("/").pop() ?? "lampiran"}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
  }
}
