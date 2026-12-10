import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRequireAdmin = vi.fn();
const mockQuery = vi.fn();
const mockWithTransaction = vi.fn();
const mockSendMail = vi.fn();
const mockRevalidatePath = vi.fn();

vi.mock("@/server/auth", () => ({ requireAdmin: () => mockRequireAdmin() }));
vi.mock("@/server/db", () => ({
  query: (...args: unknown[]) => mockQuery(...args),
  withTransaction: (fn: any) => mockWithTransaction(fn),
}));
vi.mock("@/server/mailer", () => ({ sendMail: (...args: unknown[]) => mockSendMail(...args) }));
vi.mock("next/cache", () => ({ revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args) }));

describe("updateTicket", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdmin.mockResolvedValue({ user: { id: "admin1", name: "Admin Satu", role: "admin" } });
    mockSendMail.mockResolvedValue(undefined);
  });

  it("menolak non-admin", async () => {
    mockRequireAdmin.mockRejectedValue(new Error("forbidden"));
    const { updateTicket } = await import("@/server/dashboard");
    await expect(updateTicket({
      ticketId: "t1", status: "Open", priority: "Medium", assignedAgentId: null, note: "", isInternalNote: false,
    })).rejects.toThrow("forbidden");
  });

  it("menulis komentar sistem saat status berubah", async () => {
    const client = {
      query: vi.fn()
        .mockResolvedValueOnce({ rows: [{ id: "t1", ticket_code: "EGZ-2026-0001", status: "Open", priority: "Medium", assigned_agent_id: null, assigned_agent_name: null, requester_email: "u@x.com", requester_name: "U" }] })
        .mockResolvedValueOnce({ rows: [] }) // update tickets
        .mockResolvedValueOnce({ rows: [] }), // insert system comment
    };
    mockWithTransaction.mockImplementation(async (fn: any) => fn(client));
    const { updateTicket } = await import("@/server/dashboard");
    const res = await updateTicket({
      ticketId: "t1", status: "Resolved", priority: "High", assignedAgentId: null, note: "", isInternalNote: false,
    });
    expect(res).toEqual({ ok: true });
    // third call is system comment insert
    const sysCall = client.query.mock.calls[2];
    expect(String(sysCall[0])).toContain("ticket_comments");
    expect(sysCall[1][2]).toBe("Sistem");
    expect(sysCall[1][3]).toContain("Status diubah dari Open menjadi Resolved");
    expect(sysCall[1][3]).toContain("Prioritas diubah dari Medium menjadi High");
  });

  it("menyimpan catatan agen sebagai internal bila dicentang", async () => {
    const client = {
      query: vi.fn()
        .mockResolvedValueOnce({ rows: [{ id: "t1", ticket_code: "EGZ-2026-0001", status: "Open", priority: "Medium", assigned_agent_id: null, assigned_agent_name: null, requester_email: "u@x.com", requester_name: "U" }] })
        .mockResolvedValueOnce({ rows: [] }) // update tickets
        .mockResolvedValueOnce({ rows: [] }) // system comment (no status change? actually status same)
        ,
    };
    // This case: no changes, only note
    client.query.mockReset();
    client.query
      .mockResolvedValueOnce({ rows: [{ id: "t1", ticket_code: "EGZ-2026-0001", status: "Open", priority: "Medium", assigned_agent_id: null, assigned_agent_name: null, requester_email: "u@x.com", requester_name: "U" }] })
      .mockResolvedValueOnce({ rows: [] }) // update
      .mockResolvedValueOnce({ rows: [] }); // note insert
    mockWithTransaction.mockImplementation(async (fn: any) => fn(client));

    const { updateTicket } = await import("@/server/dashboard");
    const res = await updateTicket({
      ticketId: "t1", status: "Open", priority: "Medium", assignedAgentId: null, note: "cek internal", isInternalNote: true,
    });
    expect(res).toEqual({ ok: true });
    // only update + note insert (no system change)
    expect(client.query).toHaveBeenCalledTimes(3);
    const noteCall = client.query.mock.calls[2];
    expect(String(noteCall[0])).toContain("ticket_comments");
    expect(noteCall[1][3]).toBe("cek internal");
    expect(noteCall[1][4]).toBe(true);
  });
});
