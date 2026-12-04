import type { NextResponse } from "next/server";
import { apiError, handleApiRouteError, NO_STORE_HEADERS } from "@/lib/api-response";
import type { ApiErrorEnvelope } from "@/lib/api-response";
import { AuthError } from "@/modules/auth/service";
import type { AuthErrorCode } from "@/modules/auth/service";

const AUTH_ERROR_STATUS: Record<AuthErrorCode, number> = {
  CONFLICT: 409,
  INVALID_CREDENTIALS: 401,
  INVALID_PARENT_PIN: 403,
  NOT_FOUND: 404,
  UNAUTHORIZED: 401,
};

export function handleAuthRouteError(
  error: unknown,
  headers: HeadersInit = NO_STORE_HEADERS,
): NextResponse<ApiErrorEnvelope> {
  if (error instanceof AuthError) {
    return apiError(
      AUTH_ERROR_STATUS[error.code],
      error.code,
      error.message,
      error.details,
      headers,
    );
  }
  return handleApiRouteError(error, headers);
}
