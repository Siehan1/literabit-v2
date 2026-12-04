import { handleAuthRouteError } from "@/app/api/v1/_lib/auth-error-response";
import {
  apiError,
  apiSuccess,
  apiValidationError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireParentGateSession } from "@/lib/guards";
import { createRateLimiter } from "@/lib/rate-limit";
import { createStudentProfileSchema } from "@/modules/auth/profile-schemas";
import { createStudentProfile } from "@/modules/auth/profile-service";

const CREATE_STUDENT_RATE_LIMITER = createRateLimiter({
  maxRequests: 20,
  windowMs: 15 * 60 * 1000,
});

export async function POST(request: Request): Promise<Response> {
  try {
    const session = await requireParentGateSession();

    const body = await parseJsonBody(request, undefined, NO_STORE_HEADERS);
    if (!body.ok) {
      return body.response;
    }

    const parsed = createStudentProfileSchema.safeParse(body.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error, NO_STORE_HEADERS);
    }

    const rateLimit = CREATE_STUDENT_RATE_LIMITER.consume(session.userId);
    if (!rateLimit.allowed) {
      return apiError(
        429,
        "RATE_LIMIT_EXCEEDED",
        "Terlalu banyak permintaan pembuatan profil anak. Silakan coba lagi beberapa saat lagi.",
        undefined,
        {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      );
    }

    const result = await createStudentProfile({
      session,
      data: parsed.data,
    });

    return apiSuccess(result, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleAuthRouteError(error);
  }
}
