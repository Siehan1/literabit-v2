import {
  apiError,
  apiSuccess,
  apiValidationError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";
import { attachSessionCookie, clearSecondaryAuthCookies } from "@/lib/session";
import { loginSchema } from "@/modules/auth/schemas";
import { authenticateUser } from "@/modules/auth/service";
import { handleAuthRouteError } from "../_lib/error-response";

const LOGIN_RATE_LIMITER = createRateLimiter({
  maxRequests: 10,
  windowMs: 15 * 60 * 1000,
});

export async function POST(request: Request): Promise<Response> {
  const rateLimit = LOGIN_RATE_LIMITER.consume(getClientIp(request));
  if (!rateLimit.allowed) {
    return apiError(
      429,
      "RATE_LIMIT_EXCEEDED",
      "Terlalu banyak percobaan masuk. Silakan coba lagi beberapa saat lagi.",
      undefined,
      {
        ...NO_STORE_HEADERS,
        "Retry-After": String(rateLimit.retryAfterSeconds),
      },
    );
  }

  const body = await parseJsonBody(request, undefined, NO_STORE_HEADERS);
  if (!body.ok) {
    return body.response;
  }

  const parsed = loginSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiValidationError(parsed.error, NO_STORE_HEADERS);
  }

  try {
    const result = await authenticateUser(parsed.data);
    const response = apiSuccess(result, { headers: NO_STORE_HEADERS });

    await attachSessionCookie(response, {
      userId: result.user.id,
      role: result.user.role,
    });
    clearSecondaryAuthCookies(response);

    return response;
  } catch (error: unknown) {
    return handleAuthRouteError(error);
  }
}
