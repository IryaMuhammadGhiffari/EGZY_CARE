import { describe, expect, it } from "vitest";

import {
  HttpError,
  requireAdminUser,
  requireSessionUser,
  type AppSession,
} from "@/server/authz";

const user: AppSession = { user: { id: "u1", role: "user" } };
const admin: AppSession = { user: { id: "a1", role: "admin" } };

describe("requireSessionUser", () => {
  it("menolak tanpa sesi dengan 401", () => {
    try {
      requireSessionUser(null);
      throw new Error("seharusnya melempar");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect((error as HttpError).status).toBe(401);
    }
  });

  it("menerima sesi pengguna", () => {
    expect(requireSessionUser(user).user.id).toBe("u1");
  });
});

describe("requireAdminUser", () => {
  it("menolak pengguna biasa dengan 403", () => {
    try {
      requireAdminUser(user);
      throw new Error("seharusnya melempar");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect((error as HttpError).status).toBe(403);
    }
  });

  it("menolak tanpa sesi dengan 401", () => {
    try {
      requireAdminUser(undefined);
      throw new Error("seharusnya melempar");
    } catch (error) {
      expect((error as HttpError).status).toBe(401);
    }
  });

  it("menerima admin", () => {
    expect(requireAdminUser(admin).user.role).toBe("admin");
  });
});
