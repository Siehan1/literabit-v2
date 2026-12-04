import { handleAuthRouteError } from "@/app/api/v1/_lib/auth-error-response";
import {
  apiSuccess,
  apiValidationError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireParentGateSession } from "@/lib/guards";
import { clearStudentCookie, getActiveStudentCookie } from "@/lib/session";
import { studentIdParamSchema, updateStudentProfileSchema } from "@/modules/auth/profile-schemas";
import { deleteStudentProfile, updateStudentProfile } from "@/modules/auth/profile-service";

type StudentRouteContext = {
  params: Promise<{ studentId: string }>;
};

export async function PATCH(request: Request, context: StudentRouteContext): Promise<Response> {
  try {
    const session = await requireParentGateSession();

    const parsedParams = studentIdParamSchema.safeParse(await context.params);
    if (!parsedParams.success) {
      return apiValidationError(parsedParams.error, NO_STORE_HEADERS);
    }

    const body = await parseJsonBody(request, undefined, NO_STORE_HEADERS);
    if (!body.ok) {
      return body.response;
    }

    const parsedBody = updateStudentProfileSchema.safeParse(body.data);
    if (!parsedBody.success) {
      return apiValidationError(parsedBody.error, NO_STORE_HEADERS);
    }

    const result = await updateStudentProfile({
      session,
      studentId: parsedParams.data.studentId,
      data: parsedBody.data,
    });

    return apiSuccess(result, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleAuthRouteError(error);
  }
}

export async function DELETE(_request: Request, context: StudentRouteContext): Promise<Response> {
  try {
    const session = await requireParentGateSession();

    const parsedParams = studentIdParamSchema.safeParse(await context.params);
    if (!parsedParams.success) {
      return apiValidationError(parsedParams.error, NO_STORE_HEADERS);
    }

    const result = await deleteStudentProfile({
      session,
      studentId: parsedParams.data.studentId,
    });

    const activeStudentCookie = await getActiveStudentCookie();
    const response = apiSuccess(result, { headers: NO_STORE_HEADERS });
    if (
      activeStudentCookie !== null &&
      activeStudentCookie.parentId === session.userId &&
      activeStudentCookie.studentId === result.studentId
    ) {
      clearStudentCookie(response);
    }

    return response;
  } catch (error: unknown) {
    return handleAuthRouteError(error);
  }
}
