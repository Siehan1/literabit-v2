import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { installNextRouteMocks, testCookieJar as cookieJar } from "../helpers/next-route-mocks";

installNextRouteMocks();

const { resetServerEnvCacheForTests } = await import("../../src/lib/env");
const { resetAllRateLimitersForTests } = await import("../../src/lib/rate-limit");
const {
  LITERABIT_PARENT_GATE_COOKIE,
  LITERABIT_SESSION_COOKIE,
  PARENT_GATE_TTL_SECONDS,
  signParentGateToken,
  signSessionToken,
} = await import("../../src/lib/session");
const { GET: profilesGet } = await import("../../src/app/api/v1/profiles/route");
const { POST: profileSelectPost } = await import("../../src/app/api/v1/profiles/select/route");
const { POST: parentStudentsPost } = await import("../../src/app/api/v1/parent/students/route");
const { DELETE: parentStudentDelete, PATCH: parentStudentPatch } =
  await import("../../src/app/api/v1/parent/students/[studentId]/route");

const PARENT_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_PARENT_ID = "22222222-2222-4222-8222-222222222222";
const ADMIN_ID = "33333333-3333-4333-8333-333333333333";
const STUDENT_ID = "44444444-4444-4444-8444-444444444444";

describe("profiles and parent students route handler boundaries", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    cookieJar.clear();
    resetAllRateLimitersForTests();
    process.env.APP_ENV = "test";
    process.env.DATABASE_URL = "postgres://literabit:pass@localhost:5433/literabit_test";
    process.env.AUTH_SECRET = "0123456789abcdef0123456789abcdef";
    resetServerEnvCacheForTests();
  });

  afterEach(() => {
    cookieJar.clear();
    resetAllRateLimitersForTests();
    process.env = { ...originalEnv };
    resetServerEnvCacheForTests();
  });

  test("GET /api/v1/profiles enforces PARENT session", async () => {
    const unauthRes = await profilesGet();
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.headers.get("Cache-Control")).toBe("no-store");
    expect((await unauthRes.json()).error.code).toBe("UNAUTHORIZED");

    const adminToken = await signSessionToken({ userId: ADMIN_ID, role: "ADMIN" });
    cookieJar.set(LITERABIT_SESSION_COOKIE, { value: adminToken, options: undefined });

    const adminRes = await profilesGet();
    expect(adminRes.status).toBe(403);
    expect(adminRes.headers.get("Cache-Control")).toBe("no-store");
    expect((await adminRes.json()).error.code).toBe("FORBIDDEN");
  });

  test("POST /api/v1/profiles/select enforces PARENT role, JSON parsing, UUID validation, and payload cap", async () => {
    const unauthRes = await profileSelectPost(
      new Request("http://localhost/api/v1/profiles/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: STUDENT_ID }),
      }),
    );
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.headers.get("Cache-Control")).toBe("no-store");
    expect(unauthRes.headers.getSetCookie()).toEqual([]);

    const adminToken = await signSessionToken({ userId: ADMIN_ID, role: "ADMIN" });
    cookieJar.set(LITERABIT_SESSION_COOKIE, { value: adminToken, options: undefined });

    const adminRes = await profileSelectPost(
      new Request("http://localhost/api/v1/profiles/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: STUDENT_ID }),
      }),
    );
    expect(adminRes.status).toBe(403);
    expect((await adminRes.json()).error.code).toBe("FORBIDDEN");

    const parentToken = await signSessionToken({ userId: PARENT_ID, role: "PARENT" });
    cookieJar.set(LITERABIT_SESSION_COOKIE, { value: parentToken, options: undefined });

    const malformed = await profileSelectPost(
      new Request("http://localhost/api/v1/profiles/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      }),
    );
    expect(malformed.status).toBe(400);
    expect(malformed.headers.get("Cache-Control")).toBe("no-store");
    expect(malformed.headers.getSetCookie()).toEqual([]);

    const nonObject = await profileSelectPost(
      new Request("http://localhost/api/v1/profiles/select", {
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

    const badUuid = await profileSelectPost(
      new Request("http://localhost/api/v1/profiles/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: "not-a-uuid" }),
      }),
    );
    expect(badUuid.status).toBe(400);
    expect(await badUuid.json()).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data yang dikirim tidak valid.",
        details: [{ field: "studentId", message: "ID profil anak tidak valid." }],
      },
    });

    const oversized = await profileSelectPost(
      new Request("http://localhost/api/v1/profiles/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: "x".repeat(20_000) }),
      }),
    );
    expect(oversized.status).toBe(413);
    expect((await oversized.json()).error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  test("POST /api/v1/parent/students enforces auth, role, Parent Gate, body validation, and preserves rate quota on invalid payloads", async () => {
    const validPayload = JSON.stringify({
      displayName: "Alya",
      birthYear: 2017,
      avatar: "owl",
      recommendedLevel: "LEVEL_1",
    });

    const unauthRes = await parentStudentsPost(
      new Request("http://localhost/api/v1/parent/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: validPayload,
      }),
    );
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.headers.get("Cache-Control")).toBe("no-store");
    expect((await unauthRes.json()).error.code).toBe("UNAUTHORIZED");

    const adminToken = await signSessionToken({ userId: ADMIN_ID, role: "ADMIN" });
    cookieJar.set(LITERABIT_SESSION_COOKIE, { value: adminToken, options: undefined });

    const adminRes = await parentStudentsPost(
      new Request("http://localhost/api/v1/parent/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: validPayload,
      }),
    );
    expect(adminRes.status).toBe(403);
    expect((await adminRes.json()).error.code).toBe("FORBIDDEN");

    const parentToken = await signSessionToken({ userId: PARENT_ID, role: "PARENT" });
    cookieJar.set(LITERABIT_SESSION_COOKIE, { value: parentToken, options: undefined });

    const withoutGate = await parentStudentsPost(
      new Request("http://localhost/api/v1/parent/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: validPayload,
      }),
    );
    expect(withoutGate.status).toBe(403);
    expect(withoutGate.headers.get("Cache-Control")).toBe("no-store");
    expect((await withoutGate.json()).error.code).toBe("PARENT_GATE_REQUIRED");

    const foreignGateToken = await signParentGateToken({
      userId: OTHER_PARENT_ID,
      verifiedAt: Date.now(),
    });
    cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: foreignGateToken, options: undefined });

    const withForeignGate = await parentStudentsPost(
      new Request("http://localhost/api/v1/parent/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: validPayload,
      }),
    );
    expect(withForeignGate.status).toBe(403);
    expect((await withForeignGate.json()).error.code).toBe("PARENT_GATE_REQUIRED");

    const expiredIssuedAt = Math.floor(Date.now() / 1000) - PARENT_GATE_TTL_SECONDS - 1;
    const expiredGateToken = await signParentGateToken(
      { userId: PARENT_ID, verifiedAt: expiredIssuedAt * 1000 },
      expiredIssuedAt,
    );
    cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: expiredGateToken, options: undefined });

    const withExpiredGate = await parentStudentsPost(
      new Request("http://localhost/api/v1/parent/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: validPayload,
      }),
    );
    expect(withExpiredGate.status).toBe(403);
    expect((await withExpiredGate.json()).error.code).toBe("PARENT_GATE_REQUIRED");

    const validGateToken = await signParentGateToken({
      userId: PARENT_ID,
      verifiedAt: Date.now(),
    });
    cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: validGateToken, options: undefined });

    const malformed = await parentStudentsPost(
      new Request("http://localhost/api/v1/parent/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      }),
    );
    expect(malformed.status).toBe(400);
    expect(malformed.headers.get("Cache-Control")).toBe("no-store");

    const nonObject = await parentStudentsPost(
      new Request("http://localhost/api/v1/parent/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "[]",
      }),
    );
    expect(nonObject.status).toBe(400);
    expect((await nonObject.json()).error.code).toBe("VALIDATION_ERROR");

    const oversized = await parentStudentsPost(
      new Request("http://localhost/api/v1/parent/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "x".repeat(20_000) }),
      }),
    );
    expect(oversized.status).toBe(413);
    expect((await oversized.json()).error.code).toBe("PAYLOAD_TOO_LARGE");

    for (let attempt = 0; attempt < 22; attempt += 1) {
      const invalidBody = await parentStudentsPost(
        new Request("http://localhost/api/v1/parent/students", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: "",
            birthYear: 1990,
            avatar: "unknown",
            recommendedLevel: "LEVEL_0",
          }),
        }),
      );
      expect(invalidBody.status).toBe(400);
      expect(invalidBody.headers.get("Cache-Control")).toBe("no-store");
    }
  });

  test("PATCH and DELETE /api/v1/parent/students/[studentId] enforce auth, role, Parent Gate, UUID param, and payload validation", async () => {
    const unauthPatch = await parentStudentPatch(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Alya" }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(unauthPatch.status).toBe(401);

    const unauthDelete = await parentStudentDelete(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(unauthDelete.status).toBe(401);

    const adminToken = await signSessionToken({ userId: ADMIN_ID, role: "ADMIN" });
    cookieJar.set(LITERABIT_SESSION_COOKIE, { value: adminToken, options: undefined });

    const adminPatch = await parentStudentPatch(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Alya" }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(adminPatch.status).toBe(403);
    expect((await adminPatch.json()).error.code).toBe("FORBIDDEN");

    const adminDelete = await parentStudentDelete(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(adminDelete.status).toBe(403);
    expect((await adminDelete.json()).error.code).toBe("FORBIDDEN");

    const parentToken = await signSessionToken({ userId: PARENT_ID, role: "PARENT" });
    cookieJar.set(LITERABIT_SESSION_COOKIE, { value: parentToken, options: undefined });

    const noGatePatch = await parentStudentPatch(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Alya" }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(noGatePatch.status).toBe(403);
    expect((await noGatePatch.json()).error.code).toBe("PARENT_GATE_REQUIRED");

    const noGateDelete = await parentStudentDelete(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(noGateDelete.status).toBe(403);
    expect((await noGateDelete.json()).error.code).toBe("PARENT_GATE_REQUIRED");

    const foreignGateToken = await signParentGateToken({
      userId: OTHER_PARENT_ID,
      verifiedAt: Date.now(),
    });
    cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: foreignGateToken, options: undefined });

    const foreignGatePatch = await parentStudentPatch(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Alya" }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(foreignGatePatch.status).toBe(403);
    expect((await foreignGatePatch.json()).error.code).toBe("PARENT_GATE_REQUIRED");

    const expiredIssuedAt = Math.floor(Date.now() / 1000) - PARENT_GATE_TTL_SECONDS - 1;
    const expiredGateToken = await signParentGateToken(
      { userId: PARENT_ID, verifiedAt: expiredIssuedAt * 1000 },
      expiredIssuedAt,
    );
    cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: expiredGateToken, options: undefined });

    const expiredGatePatch = await parentStudentPatch(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Alya" }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(expiredGatePatch.status).toBe(403);
    expect((await expiredGatePatch.json()).error.code).toBe("PARENT_GATE_REQUIRED");

    const validGateToken = await signParentGateToken({
      userId: PARENT_ID,
      verifiedAt: Date.now(),
    });
    cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: validGateToken, options: undefined });

    const badParamPatch = await parentStudentPatch(
      new Request("http://localhost/api/v1/parent/students/not-a-uuid", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Alya" }),
      }),
      { params: Promise.resolve({ studentId: "not-a-uuid" }) },
    );
    expect(badParamPatch.status).toBe(400);
    expect(await badParamPatch.json()).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data yang dikirim tidak valid.",
        details: [{ field: "studentId", message: "ID profil anak tidak valid." }],
      },
    });

    const malformedPatch = await parentStudentPatch(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(malformedPatch.status).toBe(400);

    const nonObjectPatch = await parentStudentPatch(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: "[]",
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(nonObjectPatch.status).toBe(400);

    const oversizedPatch = await parentStudentPatch(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "x".repeat(20_000) }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(oversizedPatch.status).toBe(413);
    expect((await oversizedPatch.json()).error.code).toBe("PAYLOAD_TOO_LARGE");

    const emptyBodyPatch = await parentStudentPatch(
      new Request(`http://localhost/api/v1/parent/students/${STUDENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ studentId: STUDENT_ID }) },
    );
    expect(emptyBodyPatch.status).toBe(400);
    expect((await emptyBodyPatch.json()).error.code).toBe("VALIDATION_ERROR");

    const badParamDelete = await parentStudentDelete(
      new Request("http://localhost/api/v1/parent/students/invalid-id", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ studentId: "invalid-id" }) },
    );
    expect(badParamDelete.status).toBe(400);
    expect((await badParamDelete.json()).error.code).toBe("VALIDATION_ERROR");
  });
});
