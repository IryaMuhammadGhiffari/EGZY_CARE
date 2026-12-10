import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetSession = vi.fn();
const mockQuery = vi.fn();
const mockWithTransaction = vi.fn();
const mockGetStorage = vi.fn();

vi.mock("@/server/auth", () => ({
  getSession: () => mockGetSession(),
}));

vi.mock("@/server/db", () => ({
  query: (...args: unknown[]) => mockQuery(...args),
  withTransaction: (...args: unknown[]) => mockWithTransaction(...args),
}));

vi.mock("@/server/storage", () => ({
  getStorage: () => mockGetStorage(),
}));

describe("tickets server", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetStorage.mockReturnValue({
      createDownloadUrl: vi.fn(async (key: string) => `https://signed.example/${key}`),
    });
  });

  it("listMyTickets membatasi ke created_by pengguna biasa (login)", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u1", role: "user", email: "a@b.com" } });
    mockQuery.mockResolvedValue([]);
    const { listMyTickets } = await import("@/server/tickets");
    await listMyTickets();
    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [sql, params] = mockQuery.mock.calls[0];
    expect(String(sql)).toContain("created_by = $1");
    expect(params[0]).toBe("u1");
    expect(params[params.length - 1]).toBe(20);
  });

  it("mode publik: tanpa login dan tanpa kode pencarian tidak menampilkan tiket", async () => {
    mockGetSession.mockResolvedValue(null);
    const { listMyTickets } = await import("@/server/tickets");
    const res = await listMyTickets();
    expect(res).toEqual([]);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it("addRequesterComment publik (tanpa login) menyimpan balasan", async () => {
    mockGetSession.mockResolvedValue(null);
    mockQuery
      .mockResolvedValueOnce([{ id: "t1", created_by: null, requester_name: "Budi" }])
      .mockResolvedValueOnce([]);
    const { addRequesterComment } = await import("@/server/tickets");
    const res = await addRequesterComment("t1", "halo");
    expect(res).toEqual({ ok: true });
    const [sql, params] = mockQuery.mock.calls[1];
    expect(String(sql)).toContain("is_internal_note");
    expect(params).toEqual(["t1", "Budi", "halo"]);
  });
});
