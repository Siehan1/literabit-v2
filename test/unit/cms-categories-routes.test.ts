import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { installNextRouteMocks, testCookieJar as cookieJar } from "../helpers/next-route-mocks";

installNextRouteMocks();

const { resetServerEnvCacheForTests } = await import("../../src/lib/env");
const {
  LITERABIT_PARENT_GATE_COOKIE,
  LITERABIT_SESSION_COOKIE,
  signParentGateToken,
  signSessionToken,
} = await import("../../src/lib/session");
const { GET: categoriesGet, POST: categoriesPost } =
  await import("../../src/app/api/v1/admin/categories/route");
const { DELETE: categoryDelete, PATCH: categoryPatch } =
  await import("../../src/app/api/v1/admin/categories/[categoryId]/route");

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const PARENT_ID = "22222222-2222-4222-8222-222222222222";
const CATEGORY_ID = "33333333-3333-4333-8333-333333333333";

describe("admin categories route handler boundaries", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    cookieJar.clear();
    process.env.APP_ENV = "test";
    process.env.DATABASE_URL = "postgres://literabit:pass@localhost:5433/literabit_test";
    process.env.AUTH_SECRET = "0123456789abcdef0123456789abcdef";
    resetServerEnvCacheForTests();
  });

  afterEach(() => {
    cookieJar.clear();
    process.env = { ...originalEnv };
    resetServerEnvCacheForTests();
  });

  test("all /api/v1/admin/categories endpoints reject unauthenticated and PARENT sessions", async () => {
    const unauthGet = await categoriesGet();
    expect(unauthGet.status).toBe(401);
    expect(unauthGet.headers.get("Cache-Control")).toBe("no-store");
    expect((await unauthGet.json()).error.code).toBe("UNAUTHORIZED");

    const unauthPost = await categoriesPost(
      new Request("http://localhost/api/v1/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Fabel", slug: "fabel" }),
      }),
    );
    expect(unauthPost.status).toBe(401);
    expect((await unauthPost.json()).error.code).toBe("UNAUTHORIZED");

    const unauthPatch = await categoryPatch(
      new Request(`http://localhost/api/v1/admin/categories/${CATEGORY_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      }),
      { params: Promise.resolve({ categoryId: CATEGORY_ID }) },
    );
    expect(unauthPatch.status).toBe(401);
    expect((await unauthPatch.json()).error.code).toBe("UNAUTHORIZED");

    const unauthDelete = await categoryDelete(
      new Request(`http://localhost/api/v1/admin/categories/${CATEGORY_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ categoryId: CATEGORY_ID }) },
    );
    expect(unauthDelete.status).toBe(401);
    expect((await unauthDelete.json()).error.code).toBe("UNAUTHORIZED");

    // PARENT with active Parent Gate still receives 403 FORBIDDEN on admin endpoints.
    const parentToken = await signSessionToken({ userId: PARENT_ID, role: "PARENT" });
    const parentGate = await signParentGateToken({ userId: PARENT_ID, verifiedAt: Date.now() });
    cookieJar.set(LITERABIT_SESSION_COOKIE, { value: parentToken, options: undefined });
    cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: parentGate, options: undefined });

    const parentGet = await categoriesGet();
    expect(parentGet.status).toBe(403);
    expect(parentGet.headers.get("Cache-Control")).toBe("no-store");
    expect((await parentGet.json()).error.code).toBe("FORBIDDEN");

    const parentPost = await categoriesPost(
      new Request("http://localhost/api/v1/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Fabel", slug: "fabel" }),
      }),
    );
    expect(parentPost.status).toBe(403);
    expect((await parentPost.json()).error.code).toBe("FORBIDDEN");

    const parentPatch = await categoryPatch(
      new Request(`http://localhost/api/v1/admin/categories/${CATEGORY_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      }),
      { params: Promise.resolve({ categoryId: CATEGORY_ID }) },
    );
    expect(parentPatch.status).toBe(403);
    expect((await parentPatch.json()).error.code).toBe("FORBIDDEN");

    const parentDelete = await categoryDelete(
      new Request(`http://localhost/api/v1/admin/categories/${CATEGORY_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ categoryId: CATEGORY_ID }) },
    );
    expect(parentDelete.status).toBe(403);
    expect((await parentDelete.json()).error.code).toBe("FORBIDDEN");
  });

  test("POST /api/v1/admin/categories validates JSON syntax, object shape, payload cap, and schema", async () => {
    const adminToken = await signSessionToken({ userId: ADMIN_ID, role: "ADMIN" });
    cookieJar.set(LITERABIT_SESSION_COOKIE, { value: adminToken, options: undefined });

    const malformed = await categoriesPost(
      new Request("http://localhost/api/v1/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      }),
    );
    expect(malformed.status).toBe(400);
    expect(malformed.headers.get("Cache-Control")).toBe("no-store");
    expect((await malformed.json()).error.code).toBe("VALIDATION_ERROR");

    const nonObject = await categoriesPost(
      new Request("http://localhost/api/v1/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "[]",
      }),
    );
    expect(nonObject.status).toBe(400);
    expect(await nonObject.json()).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data yang dikirim tidak valid.",
        details: [{ field: "body", message: "Body permintaan harus berupa objek JSON." }],
      },
    });

    const oversized = await categoriesPost(
      new Request("http://localhost/api/v1/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "x".repeat(20_000), slug: "x" }),
      }),
    );
    expect(oversized.status).toBe(413);
    expect((await oversized.json()).error.code).toBe("PAYLOAD_TOO_LARGE");

    const invalidSlug = await categoriesPost(
      new Request("http://localhost/api/v1/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Cerita Baru", slug: "tidak valid!" }),
      }),
    );
    expect(invalidSlug.status).toBe(400);
    expect(await invalidSlug.json()).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data yang dikirim tidak valid.",
        details: [
          {
            field: "slug",
            message: "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung (-).",
          },
        ],
      },
    });
  });

  test("PATCH and DELETE /api/v1/admin/categories/[categoryId] validate UUID params and body boundaries", async () => {
    const adminToken = await signSessionToken({ userId: ADMIN_ID, role: "ADMIN" });
    cookieJar.set(LITERABIT_SESSION_COOKIE, { value: adminToken, options: undefined });

    const badParamPatch = await categoryPatch(
      new Request("http://localhost/api/v1/admin/categories/not-a-uuid", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      }),
      { params: Promise.resolve({ categoryId: "not-a-uuid" }) },
    );
    expect(badParamPatch.status).toBe(400);
    expect(await badParamPatch.json()).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data yang dikirim tidak valid.",
        details: [{ field: "categoryId", message: "ID kategori tidak valid." }],
      },
    });

    const malformedPatch = await categoryPatch(
      new Request(`http://localhost/api/v1/admin/categories/${CATEGORY_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      }),
      { params: Promise.resolve({ categoryId: CATEGORY_ID }) },
    );
    expect(malformedPatch.status).toBe(400);

    const nonObjectPatch = await categoryPatch(
      new Request(`http://localhost/api/v1/admin/categories/${CATEGORY_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: "null",
      }),
      { params: Promise.resolve({ categoryId: CATEGORY_ID }) },
    );
    expect(nonObjectPatch.status).toBe(400);

    const oversizedPatch = await categoryPatch(
      new Request(`http://localhost/api/v1/admin/categories/${CATEGORY_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "x".repeat(20_000) }),
      }),
      { params: Promise.resolve({ categoryId: CATEGORY_ID }) },
    );
    expect(oversizedPatch.status).toBe(413);
    expect((await oversizedPatch.json()).error.code).toBe("PAYLOAD_TOO_LARGE");

    const emptyPatch = await categoryPatch(
      new Request(`http://localhost/api/v1/admin/categories/${CATEGORY_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ categoryId: CATEGORY_ID }) },
    );
    expect(emptyPatch.status).toBe(400);
    expect((await emptyPatch.json()).error.code).toBe("VALIDATION_ERROR");

    const badParamDelete = await categoryDelete(
      new Request("http://localhost/api/v1/admin/categories/invalid-id", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ categoryId: "invalid-id" }) },
    );
    expect(badParamDelete.status).toBe(400);
    expect(await badParamDelete.json()).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data yang dikirim tidak valid.",
        details: [{ field: "categoryId", message: "ID kategori tidak valid." }],
      },
    });
  });
});
