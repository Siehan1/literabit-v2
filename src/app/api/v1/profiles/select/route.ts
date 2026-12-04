import { handleAuthRouteError } from "@/app/api/v1/_lib/auth-error-response";
import {
  apiSuccess,
  apiValidationError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireRoleSession } from "@/lib/guards";
import {
  attachStudentCookie,
  clearParentGateCookie,
  getActiveParentGate,
  getActiveStudentCookie,
} from "@/lib/session";
import { selectProfileSchema } from "@/modules/auth/profile-schemas";
import { selectStudentProfile } from "@/modules/auth/profile-service";

export async function POST(request: Request): Promise<Response> {
  try {
    const session = await requireRoleSession("PARENT");

    const body = await parseJsonBody(request, undefined, NO_STORE_HEADERS);
    if (!body.ok) {
      return body.response;
    }

    const parsed = selectProfileSchema.safeParse(body.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error, NO_STORE_HEADERS);
    }

    const [activeStudentCookie, parentGate] = await Promise.all([
      getActiveStudentCookie(),
      getActiveParentGate(),
    ]);

    const { studentPayload, result } = await selectStudentProfile({
      session,
      studentId: parsed.data.studentId,
      activeStudentCookie,
      parentGate,
    });

    const response = apiSuccess(result, { headers: NO_STORE_HEADERS });
    await attachStudentCookie(response, studentPayload);
    // Lock Parent Gate when entering student mode so switching again always requires Parent PIN.
    clearParentGateCookie(response);

    return response;
  } catch (error: unknown) {
    return handleAuthRouteError(error);
  }
}
