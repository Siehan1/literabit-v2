import { handleCmsRouteError } from "@/app/api/v1/_lib/cms-error-response";
import {
  apiSuccess,
  apiValidationError,
  NO_STORE_HEADERS,
  parseJsonBody,
} from "@/lib/api-response";
import { requireRoleSession } from "@/lib/guards";
import { categoryIdParamSchema, updateCategorySchema } from "@/modules/cms/schemas";
import { deleteAdminCategory, updateAdminCategory } from "@/modules/cms/service";

type CategoryRouteContext = {
  params: Promise<{ categoryId: string }>;
};

export async function PATCH(request: Request, context: CategoryRouteContext): Promise<Response> {
  try {
    const session = await requireRoleSession("ADMIN");

    const parsedParams = categoryIdParamSchema.safeParse(await context.params);
    if (!parsedParams.success) {
      return apiValidationError(parsedParams.error, NO_STORE_HEADERS);
    }

    const body = await parseJsonBody(request, undefined, NO_STORE_HEADERS);
    if (!body.ok) {
      return body.response;
    }

    const parsedBody = updateCategorySchema.safeParse(body.data);
    if (!parsedBody.success) {
      return apiValidationError(parsedBody.error, NO_STORE_HEADERS);
    }

    const result = await updateAdminCategory({
      session,
      categoryId: parsedParams.data.categoryId,
      data: parsedBody.data,
    });

    return apiSuccess(result, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleCmsRouteError(error);
  }
}

export async function DELETE(_request: Request, context: CategoryRouteContext): Promise<Response> {
  try {
    const session = await requireRoleSession("ADMIN");

    const parsedParams = categoryIdParamSchema.safeParse(await context.params);
    if (!parsedParams.success) {
      return apiValidationError(parsedParams.error, NO_STORE_HEADERS);
    }

    const result = await deleteAdminCategory({
      session,
      categoryId: parsedParams.data.categoryId,
    });

    return apiSuccess(result, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    return handleCmsRouteError(error);
  }
}
