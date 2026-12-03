import { connection } from "next/server";
import { apiSuccess, NO_STORE_HEADERS } from "@/lib/api-response";
import { requireAuthSession } from "@/lib/guards";
import { getActiveParentGate, getActiveStudentCookie } from "@/lib/session";
import { getAuthSessionContext } from "@/modules/auth/service";
import { handleAuthRouteError } from "../_lib/error-response";

export async function GET(): Promise<Response> {
  await connection();

  try {
    const session = await requireAuthSession();
    const [studentCookie, parentGate] = await Promise.all([
      getActiveStudentCookie(),
      getActiveParentGate(),
    ]);

    const result = await getAuthSessionContext({
      session,
      studentCookie,
      parentGate,
    });

    return apiSuccess(result, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleAuthRouteError(error);
  }
}
