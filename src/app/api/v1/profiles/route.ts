import { connection } from "next/server";
import { handleAuthRouteError } from "@/app/api/v1/_lib/auth-error-response";
import { apiSuccess, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireRoleSession } from "@/lib/guards";
import { getActiveStudentCookie } from "@/lib/session";
import { listParentStudentProfiles } from "@/modules/auth/profile-service";

export async function GET(): Promise<Response> {
  await connection();

  try {
    const session = await requireRoleSession("PARENT");
    const activeStudentCookie = await getActiveStudentCookie();
    const result = await listParentStudentProfiles({
      session,
      activeStudentCookie,
    });

    return apiSuccess(result, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleAuthRouteError(error);
  }
}
