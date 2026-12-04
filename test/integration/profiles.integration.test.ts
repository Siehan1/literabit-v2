import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { closeDatabase, createDatabaseClient, students, users } from "../../src/db";
import type { DatabaseClient } from "../../src/db";
import { hashSecret } from "../../src/lib/crypto";
import { resetServerEnvCacheForTests } from "../../src/lib/env";
import { resetAllRateLimitersForTests } from "../../src/lib/rate-limit";
import {
  LITERABIT_PARENT_GATE_COOKIE,
  LITERABIT_SESSION_COOKIE,
  LITERABIT_STUDENT_COOKIE,
  PARENT_GATE_TTL_SECONDS,
  SESSION_TTL_SECONDS,
  signParentGateToken,
  signSessionToken,
  signStudentToken,
  verifyStudentToken,
} from "../../src/lib/session";
import { assertDisposableTestDatabase } from "../helpers/disposable-database";
import {
  extractSetCookieValue,
  installNextRouteMocks,
  testCookieJar as cookieJar,
} from "../helpers/next-route-mocks";

installNextRouteMocks();

const { GET: meGet } = await import("../../src/app/api/v1/auth/me/route");
const { POST: parentGateVerifyPost } =
  await import("../../src/app/api/v1/auth/parent-gate/verify/route");
const { GET: profilesGet } = await import("../../src/app/api/v1/profiles/route");
const { POST: profileSelectPost } = await import("../../src/app/api/v1/profiles/select/route");
const { POST: parentStudentsPost } = await import("../../src/app/api/v1/parent/students/route");
const { DELETE: parentStudentDelete, PATCH: parentStudentPatch } =
  await import("../../src/app/api/v1/parent/students/[studentId]/route");

const shouldRunIntegration = Bun.env.RUN_INTEGRATION_TESTS === "1";
const describeIntegration = shouldRunIntegration ? describe : describe.skip;

function expectClearedCookie(response: Response, cookieName: string): void {
  const header =
    response.headers.getSetCookie().find((entry) => entry.startsWith(`${cookieName}=`)) ?? "";
  const lower = header.toLowerCase();
  expect(header.startsWith(`${cookieName}=`)).toBe(true);
  expect(lower).toContain("httponly");
  expect(lower).toContain("samesite=lax");
  expect(lower).toContain("path=/");
  expect(lower).toContain("max-age=0");
}

describeIntegration("student profiles CRUD and profile switcher integration", () => {
  const originalEnv = { ...process.env };
  let client: DatabaseClient;

  async function seedUser(input: {
    fullName: string;
    emailPrefix: string;
    role: "PARENT" | "ADMIN";
    pin?: string;
  }): Promise<{ id: string }> {
    const passwordHash = await hashSecret("FamilyPass123!");
    const parentPinHash = input.pin === undefined ? null : await hashSecret(input.pin);
    const [created] = await client.db
      .insert(users)
      .values({
        fullName: input.fullName,
        email: `${input.emailPrefix}-${crypto.randomUUID()}@literabit.test`,
        passwordHash,
        parentPinHash,
        role: input.role,
      })
      .returning({ id: users.id });

    if (created === undefined) {
      throw new Error("Failed to seed test user");
    }
    return created;
  }

  beforeAll(() => {
    const databaseUrl = Bun.env.TEST_DATABASE_URL ?? Bun.env.DATABASE_URL;
    if (databaseUrl === undefined || databaseUrl.length === 0) {
      throw new Error("TEST_DATABASE_URL or DATABASE_URL is required for integration tests");
    }
    assertDisposableTestDatabase(databaseUrl);
    process.env.APP_ENV = "test";
    process.env.DATABASE_URL = databaseUrl;
    process.env.AUTH_SECRET =
      Bun.env.AUTH_SECRET && Bun.env.AUTH_SECRET.length >= 32
        ? Bun.env.AUTH_SECRET
        : "0123456789abcdef0123456789abcdef";
    resetServerEnvCacheForTests();
    client = createDatabaseClient(databaseUrl);
  });

  beforeEach(() => {
    cookieJar.clear();
    resetAllRateLimitersForTests();
  });

  afterAll(async () => {
    cookieJar.clear();
    resetAllRateLimitersForTests();
    process.env = { ...originalEnv };
    resetServerEnvCacheForTests();
    await closeDatabase(client);
  });

  test("creates, lists, updates, and deletes student profiles with strict cross-family and role isolation", async () => {
    const parentA = await seedUser({
      fullName: "Keluarga A",
      emailPrefix: "crud-a",
      role: "PARENT",
      pin: "2468",
    });
    const parentB = await seedUser({
      fullName: "Keluarga B",
      emailPrefix: "crud-b",
      role: "PARENT",
      pin: "1357",
    });
    const admin = await seedUser({
      fullName: "Admin Uji",
      emailPrefix: "crud-admin",
      role: "ADMIN",
    });

    try {
      const parentASession = await signSessionToken({ userId: parentA.id, role: "PARENT" });
      const parentAGate = await signParentGateToken({ userId: parentA.id, verifiedAt: Date.now() });
      const parentBSession = await signSessionToken({ userId: parentB.id, role: "PARENT" });
      const parentBGate = await signParentGateToken({ userId: parentB.id, verifiedAt: Date.now() });

      cookieJar.set(LITERABIT_SESSION_COOKIE, { value: parentBSession, options: undefined });
      cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: parentBGate, options: undefined });
      const createBRes = await parentStudentsPost(
        new Request("http://localhost/api/v1/parent/students", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: "Bima",
            birthYear: 2015,
            avatar: "fox",
            recommendedLevel: "LEVEL_2",
          }),
        }),
      );
      expect(createBRes.status).toBe(201);
      const studentB = ((await createBRes.json()) as { data: { student: { id: string } } }).data
        .student;

      // ADMIN must be rejected across all profile and parent student endpoints.
      cookieJar.clear();
      const adminSession = await signSessionToken({ userId: admin.id, role: "ADMIN" });
      cookieJar.set(LITERABIT_SESSION_COOKIE, { value: adminSession, options: undefined });
      expect((await profilesGet()).status).toBe(403);
      expect(
        (
          await profileSelectPost(
            new Request("http://localhost/api/v1/profiles/select", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ studentId: studentB.id }),
            }),
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await parentStudentsPost(
            new Request("http://localhost/api/v1/parent/students", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                displayName: "AdminChild",
                birthYear: 2017,
                avatar: "owl",
                recommendedLevel: "LEVEL_1",
              }),
            }),
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await parentStudentPatch(
            new Request(`http://localhost/api/v1/parent/students/${studentB.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ displayName: "Blocked" }),
            }),
            { params: Promise.resolve({ studentId: studentB.id }) },
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await parentStudentDelete(
            new Request(`http://localhost/api/v1/parent/students/${studentB.id}`, {
              method: "DELETE",
            }),
            { params: Promise.resolve({ studentId: studentB.id }) },
          )
        ).status,
      ).toBe(403);

      cookieJar.clear();
      cookieJar.set(LITERABIT_SESSION_COOKIE, { value: parentASession, options: undefined });
      cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: parentAGate, options: undefined });

      // Spoofed parentId/totalXp/level in the request body must be stripped and derived server-side.
      const createA1Res = await parentStudentsPost(
        new Request("http://localhost/api/v1/parent/students", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: "  Alya  ",
            birthYear: 2017,
            avatar: "owl",
            recommendedLevel: "LEVEL_1",
            parentId: parentB.id,
            totalXp: 500,
            level: 9,
          }),
        }),
      );
      expect(createA1Res.status).toBe(201);
      expect(createA1Res.headers.get("Cache-Control")).toBe("no-store");
      const studentA1 = (
        (await createA1Res.json()) as {
          data: {
            student: {
              id: string;
              displayName: string;
              totalXp: number;
              level: number;
              updatedAt: string;
            };
          };
        }
      ).data.student;
      expect(studentA1).toMatchObject({ displayName: "Alya", totalXp: 0, level: 1 });

      const createA2Res = await parentStudentsPost(
        new Request("http://localhost/api/v1/parent/students", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: "Raka",
            birthYear: 2016,
            avatar: "cat",
            recommendedLevel: "LEVEL_2",
          }),
        }),
      );
      expect(createA2Res.status).toBe(201);
      const studentA2 = ((await createA2Res.json()) as { data: { student: { id: string } } }).data
        .student;

      cookieJar.delete(LITERABIT_PARENT_GATE_COOKIE);
      const listRes = await profilesGet();
      expect(listRes.status).toBe(200);
      expect(listRes.headers.get("Cache-Control")).toBe("no-store");
      const listBody = (await listRes.json()) as {
        data: { profiles: { id: string; displayName: string }[]; activeStudentId: string | null };
      };
      expect(listBody.data.activeStudentId).toBeNull();
      expect(listBody.data.profiles.map((profile) => profile.id)).toEqual([
        studentA1.id,
        studentA2.id,
      ]);

      cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: parentAGate, options: undefined });
      await Bun.sleep(10);
      const patchOwnRes = await parentStudentPatch(
        new Request(`http://localhost/api/v1/parent/students/${studentA1.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: "Alya Zahra",
            avatar: "panda",
            recommendedLevel: "LEVEL_2",
          }),
        }),
        { params: Promise.resolve({ studentId: studentA1.id }) },
      );
      expect(patchOwnRes.status).toBe(200);
      const patchedA1 = (
        (await patchOwnRes.json()) as {
          data: {
            student: {
              displayName: string;
              avatar: string;
              recommendedLevel: string;
              birthYear: number;
              updatedAt: string;
            };
          };
        }
      ).data.student;
      expect(patchedA1).toMatchObject({
        displayName: "Alya Zahra",
        avatar: "panda",
        recommendedLevel: "LEVEL_2",
        birthYear: 2017,
      });
      expect(Date.parse(patchedA1.updatedAt)).toBeGreaterThan(Date.parse(studentA1.updatedAt));

      const listAfterPatch = (
        (await (await profilesGet()).json()) as {
          data: { profiles: { id: string; displayName: string; avatar: string }[] };
        }
      ).data.profiles;
      expect(listAfterPatch[0]).toMatchObject({
        id: studentA1.id,
        displayName: "Alya Zahra",
        avatar: "panda",
      });

      const patchForeignRes = await parentStudentPatch(
        new Request(`http://localhost/api/v1/parent/students/${studentB.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ displayName: "Hacked" }),
        }),
        { params: Promise.resolve({ studentId: studentB.id }) },
      );
      expect(patchForeignRes.status).toBe(404);
      expect((await patchForeignRes.json()).error.code).toBe("NOT_FOUND");

      const deleteForeignRes = await parentStudentDelete(
        new Request(`http://localhost/api/v1/parent/students/${studentB.id}`, {
          method: "DELETE",
        }),
        { params: Promise.resolve({ studentId: studentB.id }) },
      );
      expect(deleteForeignRes.status).toBe(404);
      expect((await deleteForeignRes.json()).error.code).toBe("NOT_FOUND");

      const [stillIntactB] = await client.db
        .select({ id: students.id, displayName: students.displayName })
        .from(students)
        .where(eq(students.id, studentB.id))
        .limit(1);
      expect(stillIntactB).toEqual({ id: studentB.id, displayName: "Bima" });

      const deleteRes = await parentStudentDelete(
        new Request(`http://localhost/api/v1/parent/students/${studentA1.id}`, {
          method: "DELETE",
        }),
        { params: Promise.resolve({ studentId: studentA1.id }) },
      );
      expect(deleteRes.status).toBe(200);
      expect(await deleteRes.json()).toEqual({
        success: true,
        data: { deleted: true, studentId: studentA1.id },
      });

      const listAfterDelete = (
        (await (await profilesGet()).json()) as { data: { profiles: { id: string }[] } }
      ).data.profiles;
      expect(listAfterDelete.map((profile) => profile.id)).toEqual([studentA2.id]);

      const repeatDeleteRes = await parentStudentDelete(
        new Request(`http://localhost/api/v1/parent/students/${studentA1.id}`, {
          method: "DELETE",
        }),
        { params: Promise.resolve({ studentId: studentA1.id }) },
      );
      expect(repeatDeleteRes.status).toBe(404);
      expect((await repeatDeleteRes.json()).error.code).toBe("NOT_FOUND");
    } finally {
      await client.db.delete(users).where(eq(users.id, parentA.id));
      await client.db.delete(users).where(eq(users.id, parentB.id));
      await client.db.delete(users).where(eq(users.id, admin.id));
    }
  });

  test("enforces Parent Gate on profile switch and clears literabit_parent_gate upon selecting a child", async () => {
    const parentA = await seedUser({
      fullName: "Keluarga Switch A",
      emailPrefix: "switch-a",
      role: "PARENT",
      pin: "2468",
    });
    const parentB = await seedUser({
      fullName: "Keluarga Switch B",
      emailPrefix: "switch-b",
      role: "PARENT",
      pin: "1357",
    });

    try {
      const [studentA1, studentA2, studentB] = await client.db
        .insert(students)
        .values([
          {
            parentId: parentA.id,
            displayName: "Alya",
            birthYear: 2017,
            avatar: "owl",
            recommendedLevel: "LEVEL_1",
          },
          {
            parentId: parentA.id,
            displayName: "Raka",
            birthYear: 2016,
            avatar: "cat",
            recommendedLevel: "LEVEL_2",
          },
          {
            parentId: parentB.id,
            displayName: "Bima",
            birthYear: 2015,
            avatar: "fox",
            recommendedLevel: "LEVEL_2",
          },
        ])
        .returning({ id: students.id });

      if (studentA1 === undefined || studentA2 === undefined || studentB === undefined) {
        throw new Error("Failed to seed students");
      }

      const parentASession = await signSessionToken({ userId: parentA.id, role: "PARENT" });
      cookieJar.set(LITERABIT_SESSION_COOKIE, { value: parentASession, options: undefined });

      const selectForeignRes = await profileSelectPost(
        new Request("http://localhost/api/v1/profiles/select", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId: studentB.id }),
        }),
      );
      expect(selectForeignRes.status).toBe(404);
      expect(selectForeignRes.headers.getSetCookie()).toEqual([]);

      const initialSelectRes = await profileSelectPost(
        new Request("http://localhost/api/v1/profiles/select", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId: studentA1.id }),
        }),
      );
      expect(initialSelectRes.status).toBe(200);
      expect(initialSelectRes.headers.get("Cache-Control")).toBe("no-store");
      expect(await initialSelectRes.json()).toMatchObject({
        success: true,
        data: {
          activeStudent: { id: studentA1.id, displayName: "Alya" },
          redirectTo: "/student",
        },
      });

      const studentCookieHeader =
        initialSelectRes.headers
          .getSetCookie()
          .find((entry) => entry.startsWith(`${LITERABIT_STUDENT_COOKIE}=`)) ?? "";
      expect(studentCookieHeader.toLowerCase()).toContain("httponly");
      expect(studentCookieHeader.toLowerCase()).toContain("samesite=lax");
      expect(studentCookieHeader.toLowerCase()).toContain("path=/");
      expect(studentCookieHeader.toLowerCase()).toContain(`max-age=${SESSION_TTL_SECONDS}`);
      expectClearedCookie(initialSelectRes, LITERABIT_PARENT_GATE_COOKIE);

      const studentA1Token = extractSetCookieValue(initialSelectRes, LITERABIT_STUDENT_COOKIE);
      expect(await verifyStudentToken(studentA1Token)).toEqual({
        studentId: studentA1.id,
        parentId: parentA.id,
      });
      cookieJar.set(LITERABIT_STUDENT_COOKIE, { value: studentA1Token, options: undefined });

      // Both switching to a sibling and re-selecting the active child require Parent Gate.
      for (const targetId of [studentA2.id, studentA1.id]) {
        const blockedRes = await profileSelectPost(
          new Request("http://localhost/api/v1/profiles/select", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ studentId: targetId }),
          }),
        );
        expect(blockedRes.status).toBe(403);
        expect(blockedRes.headers.getSetCookie()).toEqual([]);
        expect((await blockedRes.json()).error.code).toBe("PARENT_GATE_REQUIRED");
      }

      const foreignGate = await signParentGateToken({ userId: parentB.id, verifiedAt: Date.now() });
      cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: foreignGate, options: undefined });
      const foreignGateSwitch = await profileSelectPost(
        new Request("http://localhost/api/v1/profiles/select", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId: studentA2.id }),
        }),
      );
      expect(foreignGateSwitch.status).toBe(403);
      expect((await foreignGateSwitch.json()).error.code).toBe("PARENT_GATE_REQUIRED");

      const expiredIssuedAt = Math.floor(Date.now() / 1000) - PARENT_GATE_TTL_SECONDS - 1;
      const expiredGate = await signParentGateToken(
        { userId: parentA.id, verifiedAt: expiredIssuedAt * 1000 },
        expiredIssuedAt,
      );
      cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: expiredGate, options: undefined });
      const expiredGateSwitch = await profileSelectPost(
        new Request("http://localhost/api/v1/profiles/select", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId: studentA2.id }),
        }),
      );
      expect(expiredGateSwitch.status).toBe(403);
      expect((await expiredGateSwitch.json()).error.code).toBe("PARENT_GATE_REQUIRED");

      const verifyRes = await parentGateVerifyPost(
        new Request("http://localhost/api/v1/auth/parent-gate/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ parentPin: "2468" }),
        }),
      );
      expect(verifyRes.status).toBe(200);
      const parentAGate = extractSetCookieValue(verifyRes, LITERABIT_PARENT_GATE_COOKIE);
      cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: parentAGate, options: undefined });

      const switchA2Res = await profileSelectPost(
        new Request("http://localhost/api/v1/profiles/select", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId: studentA2.id }),
        }),
      );
      expect(switchA2Res.status).toBe(200);
      const studentA2Token = extractSetCookieValue(switchA2Res, LITERABIT_STUDENT_COOKIE);
      expect(await verifyStudentToken(studentA2Token)).toEqual({
        studentId: studentA2.id,
        parentId: parentA.id,
      });
      expectClearedCookie(switchA2Res, LITERABIT_PARENT_GATE_COOKIE);

      // Reflect browser applying Set-Cookie headers: student is now A2 and Parent Gate is cleared.
      cookieJar.set(LITERABIT_STUDENT_COOKIE, { value: studentA2Token, options: undefined });
      cookieJar.delete(LITERABIT_PARENT_GATE_COOKIE);

      const secondSwitchWithoutPin = await profileSelectPost(
        new Request("http://localhost/api/v1/profiles/select", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId: studentA1.id }),
        }),
      );
      expect(secondSwitchWithoutPin.status).toBe(403);
      expect((await secondSwitchWithoutPin.json()).error.code).toBe("PARENT_GATE_REQUIRED");

      const createWithoutPinAfterSwitch = await parentStudentsPost(
        new Request("http://localhost/api/v1/parent/students", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: "BlockedChild",
            birthYear: 2018,
            avatar: "bear",
            recommendedLevel: "LEVEL_1",
          }),
        }),
      );
      expect(createWithoutPinAfterSwitch.status).toBe(403);
      expect((await createWithoutPinAfterSwitch.json()).error.code).toBe("PARENT_GATE_REQUIRED");
    } finally {
      await client.db.delete(users).where(eq(users.id, parentA.id));
      await client.db.delete(users).where(eq(users.id, parentB.id));
    }
  });

  test("clears active student cookie on active delete and recovers from stale student cookie", async () => {
    const parentA = await seedUser({
      fullName: "Keluarga Cookie",
      emailPrefix: "cookie-a",
      role: "PARENT",
      pin: "2468",
    });

    try {
      const [studentA1, studentA2, studentA3] = await client.db
        .insert(students)
        .values([
          {
            parentId: parentA.id,
            displayName: "Alya",
            birthYear: 2017,
            avatar: "owl",
            recommendedLevel: "LEVEL_1",
          },
          {
            parentId: parentA.id,
            displayName: "Raka",
            birthYear: 2016,
            avatar: "cat",
            recommendedLevel: "LEVEL_2",
          },
          {
            parentId: parentA.id,
            displayName: "Nadia",
            birthYear: 2018,
            avatar: "rabbit",
            recommendedLevel: "LEVEL_1",
          },
        ])
        .returning({ id: students.id });

      if (studentA1 === undefined || studentA2 === undefined || studentA3 === undefined) {
        throw new Error("Failed to seed students");
      }

      const parentASession = await signSessionToken({ userId: parentA.id, role: "PARENT" });
      const parentAGate = await signParentGateToken({ userId: parentA.id, verifiedAt: Date.now() });
      const activeA2Token = await signStudentToken({
        studentId: studentA2.id,
        parentId: parentA.id,
      });

      cookieJar.set(LITERABIT_SESSION_COOKIE, { value: parentASession, options: undefined });
      cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: parentAGate, options: undefined });
      cookieJar.set(LITERABIT_STUDENT_COOKIE, { value: activeA2Token, options: undefined });

      const deleteInactiveRes = await parentStudentDelete(
        new Request(`http://localhost/api/v1/parent/students/${studentA1.id}`, {
          method: "DELETE",
        }),
        { params: Promise.resolve({ studentId: studentA1.id }) },
      );
      expect(deleteInactiveRes.status).toBe(200);
      expect(deleteInactiveRes.headers.getSetCookie()).toEqual([]);

      const deleteActiveRes = await parentStudentDelete(
        new Request(`http://localhost/api/v1/parent/students/${studentA2.id}`, {
          method: "DELETE",
        }),
        { params: Promise.resolve({ studentId: studentA2.id }) },
      );
      expect(deleteActiveRes.status).toBe(200);
      expectClearedCookie(deleteActiveRes, LITERABIT_STUDENT_COOKIE);

      cookieJar.delete(LITERABIT_STUDENT_COOKIE);
      const meAfterDelete = await meGet();
      expect(meAfterDelete.status).toBe(200);
      expect(
        ((await meAfterDelete.json()) as { data: { activeStudent: unknown } }).data.activeStudent,
      ).toBeNull();

      // Stale student cookie pointing to a deleted student does not trap Parent A from selecting a new child.
      cookieJar.set(LITERABIT_STUDENT_COOKIE, { value: activeA2Token, options: undefined });
      cookieJar.delete(LITERABIT_PARENT_GATE_COOKIE);

      const recoverSelectRes = await profileSelectPost(
        new Request("http://localhost/api/v1/profiles/select", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId: studentA3.id }),
        }),
      );
      expect(recoverSelectRes.status).toBe(200);
      const recoveredToken = extractSetCookieValue(recoverSelectRes, LITERABIT_STUDENT_COOKIE);
      expect(await verifyStudentToken(recoveredToken)).toEqual({
        studentId: studentA3.id,
        parentId: parentA.id,
      });
    } finally {
      await client.db.delete(users).where(eq(users.id, parentA.id));
    }
  });

  test("enforces per-parent rate limit on POST /api/v1/parent/students without blocking other parents", async () => {
    const parentA = await seedUser({
      fullName: "Rate Limit Parent A",
      emailPrefix: "rate-student-a",
      role: "PARENT",
      pin: "2468",
    });
    const parentB = await seedUser({
      fullName: "Rate Limit Parent B",
      emailPrefix: "rate-student-b",
      role: "PARENT",
      pin: "1357",
    });

    try {
      const parentASession = await signSessionToken({ userId: parentA.id, role: "PARENT" });
      const parentAGate = await signParentGateToken({ userId: parentA.id, verifiedAt: Date.now() });
      cookieJar.set(LITERABIT_SESSION_COOKIE, { value: parentASession, options: undefined });
      cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: parentAGate, options: undefined });

      for (let index = 1; index <= 20; index += 1) {
        const res = await parentStudentsPost(
          new Request("http://localhost/api/v1/parent/students", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              displayName: `Anak ${index}`,
              birthYear: 2017,
              avatar: "owl",
              recommendedLevel: "LEVEL_1",
            }),
          }),
        );
        expect(res.status).toBe(201);
      }

      const limitedRes = await parentStudentsPost(
        new Request("http://localhost/api/v1/parent/students", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: "Anak 21",
            birthYear: 2017,
            avatar: "owl",
            recommendedLevel: "LEVEL_1",
          }),
        }),
      );
      expect(limitedRes.status).toBe(429);
      expect(limitedRes.headers.get("Cache-Control")).toBe("no-store");
      expect(Number(limitedRes.headers.get("Retry-After"))).toBeGreaterThan(0);
      expect((await limitedRes.json()).error.code).toBe("RATE_LIMIT_EXCEEDED");

      const parentBSession = await signSessionToken({ userId: parentB.id, role: "PARENT" });
      const parentBGate = await signParentGateToken({ userId: parentB.id, verifiedAt: Date.now() });
      cookieJar.set(LITERABIT_SESSION_COOKIE, { value: parentBSession, options: undefined });
      cookieJar.set(LITERABIT_PARENT_GATE_COOKIE, { value: parentBGate, options: undefined });

      const parentBRes = await parentStudentsPost(
        new Request("http://localhost/api/v1/parent/students", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: "Bima",
            birthYear: 2016,
            avatar: "fox",
            recommendedLevel: "LEVEL_2",
          }),
        }),
      );
      expect(parentBRes.status).toBe(201);
    } finally {
      await client.db.delete(users).where(eq(users.id, parentA.id));
      await client.db.delete(users).where(eq(users.id, parentB.id));
    }
  });
});
