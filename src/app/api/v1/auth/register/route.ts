import {
  apiError,
  apiSuccess,
  apiValidationError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";
import { attachSessionCookie, clearSecondaryAuthCookies } from "@/lib/session";
import { registerParentSchema } from "@/modules/auth/schemas";
import { registerParent } from "@/modules/auth/service";
import { handleAuthRouteError } from "../_lib/error-response";

const REGISTER_RATE_LIMITER = createRateLimiter({
  maxRequests: 10,
  windowMs: 15 * 60 * 1000,
});

export async function POST(request: Request): Promise<Response> {
  const rateLimit = REGISTER_RATE_LIMITER.consume(getClientIp(request));
  if (!rateLimit.allowed) {
    const response = apiError(
      429,
      "RATE_LIMIT_EXCEEDED",
      "Terlalu banyak percobaan registrasi. Silakan coba lagi beberapa saat lagi.",
      undefined,
      NO_STORE_HEADERS,
    );
    response.headers.set("Retry-After", String(rateLimit.retryAfterSeconds));
    return response;
  }

  const body = await parseJsonBody(request, undefined, NO_STORE_HEADERS);
  if (!body.ok) {
    return body.response;
  }

  const parsed = registerParentSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiValidationError(parsed.error, NO_STORE_HEADERS);
  }

  try {
    const user = await registerParent(parsed.data);
    const response = apiSuccess({ user }, { status: 201, headers: NO_STORE_HEADERS });

    await attachSessionCookie(response, { userId: user.id, role: user.role });
    clearSecondaryAuthCookies(response);

    return response;
  } catch (error: unknown) {
    return handleAuthRouteError(error);
  }
}
