import { connection } from "next/server";
import { handleCmsRouteError } from "@/app/api/v1/_lib/cms-error-response";
import {
  apiSuccess,
  apiValidationError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireRoleSession } from "@/lib/guards";
import { createCategorySchema } from "@/modules/cms/schemas";
import { createAdminCategory, listAdminCategories } from "@/modules/cms/service";

export async function GET(): Promise<Response> {
  await connection();

  try {
    const session = await requireRoleSession("ADMIN");
    const result = await listAdminCategories({ session });
    return apiSuccess(result, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleCmsRouteError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const session = await requireRoleSession("ADMIN");

    const body = await parseJsonBody(request, undefined, NO_STORE_HEADERS);
    if (!body.ok) {
      return body.response;
    }

    const parsed = createCategorySchema.safeParse(body.data);
    if (!parsed.success) {
      return apiValidationError(parsed.error, NO_STORE_HEADERS);
    }

    const result = await createAdminCategory({
      session,
      data: parsed.data,
    });

    return apiSuccess(result, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleCmsRouteError(error);
  }
}
