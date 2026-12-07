import type { NextResponse } from "next/server";
import { apiError, handleApiRouteError, NO_STORE_HEADERS } from "@/lib/api-response";
import type { ApiErrorEnvelope } from "@/lib/api-response";
import { CmsError } from "@/modules/cms/service";
import type { CmsErrorCode } from "@/modules/cms/service";

const CMS_ERROR_STATUS: Record<CmsErrorCode, number> = {
  CATEGORY_IN_USE: 422,
  CONFLICT: 409,
  NOT_FOUND: 404,
  UNAUTHORIZED: 401,
};

export function handleCmsRouteError(
  error: unknown,
  headers: HeadersInit = NO_STORE_HEADERS,
): NextResponse<ApiErrorEnvelope> {
  if (error instanceof CmsError) {
    return apiError(
      CMS_ERROR_STATUS[error.code],
      error.code,
      error.message,
      error.details,
      headers,
    );
  }
  return handleApiRouteError(error, headers);
}
