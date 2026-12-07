import { eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { users } from "@/db";
import type { LiterabitSchema } from "@/db";
import type { SessionPayload } from "@/lib/session";

export type CmsErrorCode = "CATEGORY_IN_USE" | "CONFLICT" | "NOT_FOUND" | "UNAUTHORIZED";

export type CmsErrorDetail = {
  field: string;
  message: string;
};

export class CmsError extends Error {
  readonly code: CmsErrorCode;
  readonly details: CmsErrorDetail[] | undefined;

  constructor(code: CmsErrorCode, message: string, details?: CmsErrorDetail[]) {
    super(message);
    this.name = "CmsError";
    this.code = code;
    this.details = details;
  }
}

export type CmsDatabase = PostgresJsDatabase<LiterabitSchema>;

export type AdminSession = SessionPayload & { role: "ADMIN" };

const INVALID_SESSION_MESSAGE = "Sesi tidak valid. Silakan masuk kembali.";

export async function assertActiveAdminAccount(adminId: string, db: CmsDatabase): Promise<void> {
  const userRows = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, adminId))
    .limit(1);

  const user = userRows[0];
  if (user === undefined || user.role !== "ADMIN") {
    throw new CmsError("UNAUTHORIZED", INVALID_SESSION_MESSAGE);
  }
}
