export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export type SessionUser = {
  id: string;
  email?: string;
  name?: string;
  role?: string | null;
};

export type AppSession = {
  user: SessionUser;
};

/** Lempar 401 bila tidak ada sesi. */
export function requireSessionUser(
  session: AppSession | null | undefined,
): AppSession {
  if (!session?.user?.id) {
    throw new HttpError(401, "Silakan masuk untuk melanjutkan.");
  }
  return session;
}

/** Lempar 403 bila bukan admin. */
export function requireAdminUser(
  session: AppSession | null | undefined,
): AppSession {
  const valid = requireSessionUser(session);
  if (valid.user.role !== "admin") {
    throw new HttpError(403, "Halaman ini hanya untuk admin.");
  }
  return valid;
}
