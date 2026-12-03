import {
  apiError,
  apiSuccess,
  apiValidationError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireRoleSession } from "@/lib/guards";
import { createRateLimiter } from "@/lib/rate-limit";
import { attachParentGateCookie } from "@/lib/session";
import { verifyParentPinSchema } from "@/modules/auth/schemas";
import { verifyParentPin } from "@/modules/auth/service";
import { handleAuthRouteError } from "../../_lib/error-response";

// 4-digit PINs have only 10,000 combinations, so limit attempts per authenticated parent.
const PARENT_GATE_RATE_LIMITER = createRateLimiter({
  maxRequests: 5,
  windowMs: 15 * 60 * 1000,
});

export async function POST(request: Request): Promise<Response> {
  try {
    const session = await requireRoleSession("PARENT");

    const body = await parseJsonBody(request, undefined, NO_STORE_HEADERS);
    if (!body.ok) {
      return body.response;
    }

    const parsed = verifyParentPinSchema.safeParse(body.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error, NO_STORE_HEADERS);
    }

    const rateLimit = PARENT_GATE_RATE_LIMITER.consume(session.userId);
    if (!rateLimit.allowed) {
      return apiError(
        429,
        "RATE_LIMIT_EXCEEDED",
        "Terlalu banyak percobaan verifikasi PIN. Silakan coba lagi beberapa saat lagi.",
        undefined,
        {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      );
    }

    const { gatePayload, issuedAtSeconds, result } = await verifyParentPin({
      session,
      parentPin: parsed.data.parentPin,
    });

    const response = apiSuccess(result, { headers: NO_STORE_HEADERS });
    await attachParentGateCookie(response, gatePayload, issuedAtSeconds);

    return response;
  } catch (error: unknown) {
    return handleAuthRouteError(error);
  }
}
