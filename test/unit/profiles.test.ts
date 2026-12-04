import { afterEach, describe, expect, test } from "bun:test";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { NextResponse } from "next/server";
import { handleAuthRouteError } from "../../src/app/api/v1/_lib/auth-error-response";
import type { LiterabitSchema } from "../../src/db";
import { resetServerEnvCacheForTests } from "../../src/lib/env";
import { GuardError } from "../../src/lib/guards";
import {
  attachStudentCookie,
  clearParentGateCookie,
  clearStudentCookie,
  LITERABIT_PARENT_GATE_COOKIE,
  LITERABIT_STUDENT_COOKIE,
  SESSION_TTL_SECONDS,
  verifyStudentToken,
} from "../../src/lib/session";
import {
  createStudentProfileSchema,
  getBirthYearBounds,
  selectProfileSchema,
  STUDENT_AVATARS,
  studentIdParamSchema,
  updateStudentProfileSchema,
} from "../../src/modules/auth/profile-schemas";
import {
  createStudentProfile,
  deleteStudentProfile,
  listParentStudentProfiles,
  selectStudentProfile,
  updateStudentProfile,
} from "../../src/modules/auth/profile-service";
import { AuthError } from "../../src/modules/auth/service";

const PARENT_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_PARENT_ID = "22222222-2222-4222-8222-222222222222";
const STUDENT_A_ID = "33333333-3333-4333-8333-333333333333";
const STUDENT_B_ID = "44444444-4444-4444-8444-444444444444";

const CREATED_AT = new Date("2026-11-01T08:00:00.000Z");
const UPDATED_AT = new Date("2026-11-02T09:30:00.000Z");

type StubStudentRow = {
  id: string;
  displayName: string;
  birthYear: number;
  avatar: string;
  recommendedLevel: "LEVEL_1" | "LEVEL_2" | "LEVEL_3";
  totalXp: number;
  level: number;
  createdAt: Date;
  updatedAt: Date;
};

function makeStudentRow(overrides?: Partial<StubStudentRow>): StubStudentRow {
  return {
    id: STUDENT_A_ID,
    displayName: "Alya",
    birthYear: 2017,
    avatar: "owl",
    recommendedLevel: "LEVEL_1",
    totalXp: 120,
    level: 2,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

function createFakeProfilesDb(options: {
  selectQueue?: unknown[][];
  insertReturning?: unknown[];
  insertError?: unknown;
  updateReturning?: unknown[];
  deleteReturning?: unknown[];
}): {
  db: PostgresJsDatabase<LiterabitSchema>;
  selectCount: () => number;
  insertedValues: Record<string, unknown>[];
  updatedValues: Record<string, unknown>[];
} {
  let selectIndex = 0;
  const selectQueue = options.selectQueue ?? [];
  const insertedValues: Record<string, unknown>[] = [];
  const updatedValues: Record<string, unknown>[] = [];

  const nextSelectRows = (): unknown[] => {
    const rows = selectQueue[selectIndex] ?? [];
    selectIndex += 1;
    return rows;
  };

  const fakeDb = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => nextSelectRows(),
          orderBy: async () => nextSelectRows(),
        }),
      }),
    }),
    insert: () => ({
      values: (value: Record<string, unknown>) => {
        insertedValues.push(value);
        return {
          returning: async () => {
            if (options.insertError !== undefined) {
              throw options.insertError;
            }
            return options.insertReturning ?? [];
          },
        };
      },
    }),
    update: () => ({
      set: (value: Record<string, unknown>) => {
        updatedValues.push(value);
        return {
          where: () => ({
            returning: async () => options.updateReturning ?? [],
          }),
        };
      },
    }),
    delete: () => ({
      where: () => ({
        returning: async () => options.deleteReturning ?? [],
      }),
    }),
  };

  return {
    db: fakeDb as unknown as PostgresJsDatabase<LiterabitSchema>,
    selectCount: () => selectIndex,
    insertedValues,
    updatedValues,
  };
}

describe("student profile Zod schemas", () => {
  test("computes dynamic birth year bounds from reference year", () => {
    expect(getBirthYearBounds(2026)).toEqual({ min: 2008, max: 2022 });
    expect(getBirthYearBounds(2027)).toEqual({ min: 2009, max: 2023 });
  });

  test("validates selectProfileSchema and studentIdParamSchema UUID constraints", () => {
    expect(selectProfileSchema.safeParse({ studentId: STUDENT_A_ID })).toEqual({
      success: true,
      data: { studentId: STUDENT_A_ID },
    });

    expect(studentIdParamSchema.safeParse({ studentId: STUDENT_A_ID })).toEqual({
      success: true,
      data: { studentId: STUDENT_A_ID },
    });

    const nonObject = selectProfileSchema.safeParse(null);
    expect(nonObject.success).toBe(false);
    if (!nonObject.success) {
      expect(nonObject.error.issues[0]?.message).toBe("Body permintaan harus berupa objek JSON.");
    }

    const missing = selectProfileSchema.safeParse({});
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.error.issues[0]?.path).toEqual(["studentId"]);
      expect(missing.error.issues[0]?.message).toBe("ID profil anak wajib diisi.");
    }

    for (const invalidId of ["", "not-a-uuid", ` ${STUDENT_A_ID} `, 1234, null]) {
      const parsed = selectProfileSchema.safeParse({ studentId: invalidId });
      expect(parsed.success).toBe(false);
    }
  });

  test("validates createStudentProfileSchema, trims displayName, and strips privileged fields", () => {
    const { min, max } = getBirthYearBounds();

    const parsed = createStudentProfileSchema.safeParse({
      displayName: "  Alya Putri  ",
      birthYear: min,
      avatar: "owl",
      recommendedLevel: "LEVEL_1",
      parentId: OTHER_PARENT_ID,
      totalXp: 9999,
      level: 99,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        displayName: "Alya Putri",
        birthYear: min,
        avatar: "owl",
        recommendedLevel: "LEVEL_1",
      });
      expect("parentId" in parsed.data).toBe(false);
      expect("totalXp" in parsed.data).toBe(false);
      expect("level" in parsed.data).toBe(false);
    }

    expect(
      createStudentProfileSchema.safeParse({
        displayName: "A".repeat(40),
        birthYear: max,
        avatar: STUDENT_AVATARS[STUDENT_AVATARS.length - 1],
        recommendedLevel: "LEVEL_3",
      }).success,
    ).toBe(true);
  });

  test("rejects invalid createStudentProfileSchema boundaries and types in Indonesian", () => {
    const { min, max } = getBirthYearBounds();

    const missing = createStudentProfileSchema.safeParse({});
    expect(missing.success).toBe(false);
    if (!missing.success) {
      const byField = Object.fromEntries(
        missing.error.issues.map((issue) => [issue.path.join("."), issue.message]),
      );
      expect(byField.displayName).toBe("Nama panggilan anak wajib diisi.");
      expect(byField.birthYear).toBe("Tahun lahir anak wajib diisi.");
      expect(byField.avatar).toBe("Avatar anak wajib dipilih.");
      expect(byField.recommendedLevel).toBe("Tingkat bacaan rekomendasi wajib dipilih.");
    }

    const blankAndLong = createStudentProfileSchema.safeParse({
      displayName: "   ",
      birthYear: 2017.5,
      avatar: "dragon",
      recommendedLevel: "LEVEL_9",
    });
    expect(blankAndLong.success).toBe(false);
    if (!blankAndLong.success) {
      const byField = Object.fromEntries(
        blankAndLong.error.issues.map((issue) => [issue.path.join("."), issue.message]),
      );
      expect(byField.displayName).toBe("Nama panggilan anak wajib diisi.");
      expect(byField.birthYear).toBe("Tahun lahir anak harus berupa bilangan bulat.");
      expect(byField.avatar).toBe("Pilihan avatar tidak valid.");
      expect(byField.recommendedLevel).toBe("Tingkat bacaan rekomendasi tidak valid.");
    }

    expect(
      createStudentProfileSchema.safeParse({
        displayName: "A".repeat(41),
        birthYear: min,
        avatar: "owl",
        recommendedLevel: "LEVEL_1",
      }).success,
    ).toBe(false);

    const tooOld = createStudentProfileSchema.safeParse({
      displayName: "Bima",
      birthYear: min - 1,
      avatar: "fox",
      recommendedLevel: "LEVEL_2",
    });
    expect(tooOld.success).toBe(false);
    if (!tooOld.success) {
      expect(tooOld.error.issues[0]?.message).toBe(
        `Tahun lahir anak harus antara ${min} dan ${max}.`,
      );
    }

    const tooYoung = createStudentProfileSchema.safeParse({
      displayName: "Bima",
      birthYear: max + 1,
      avatar: "fox",
      recommendedLevel: "LEVEL_2",
    });
    expect(tooYoung.success).toBe(false);
  });

  test("validates updateStudentProfileSchema partial payloads and rejects empty object", () => {
    const emptyParsed = updateStudentProfileSchema.safeParse({});
    expect(emptyParsed.success).toBe(false);
    if (!emptyParsed.success) {
      expect(emptyParsed.error.issues[0]?.message).toBe(
        "Minimal satu data profil anak harus diisi untuk diperbarui.",
      );
    }

    const partial = updateStudentProfileSchema.safeParse({
      displayName: "  Alya Baru ",
      recommendedLevel: "LEVEL_2",
      parentId: OTHER_PARENT_ID,
    });
    expect(partial.success).toBe(true);
    if (partial.success) {
      expect(partial.data).toEqual({
        displayName: "Alya Baru",
        recommendedLevel: "LEVEL_2",
      });
      expect("parentId" in partial.data).toBe(false);
    }

    const invalidNullField = updateStudentProfileSchema.safeParse({ birthYear: null });
    expect(invalidNullField.success).toBe(false);
  });
});

describe("student profile service domain rules", () => {
  test("listParentStudentProfiles returns mapped DTOs and resolves activeStudentId safely", async () => {
    const fake = createFakeProfilesDb({
      selectQueue: [
        [{ id: PARENT_ID, role: "PARENT" }],
        [
          makeStudentRow({ id: STUDENT_A_ID, displayName: "Alya" }),
          makeStudentRow({ id: STUDENT_B_ID, displayName: "Bima", avatar: "fox" }),
        ],
      ],
    });

    const result = await listParentStudentProfiles(
      {
        session: { userId: PARENT_ID, role: "PARENT" },
        activeStudentCookie: { studentId: STUDENT_B_ID, parentId: PARENT_ID },
      },
      fake.db,
    );

    expect(result).toEqual({
      profiles: [
        {
          id: STUDENT_A_ID,
          displayName: "Alya",
          birthYear: 2017,
          avatar: "owl",
          recommendedLevel: "LEVEL_1",
          totalXp: 120,
          level: 2,
          createdAt: CREATED_AT.toISOString(),
          updatedAt: UPDATED_AT.toISOString(),
        },
        {
          id: STUDENT_B_ID,
          displayName: "Bima",
          birthYear: 2017,
          avatar: "fox",
          recommendedLevel: "LEVEL_1",
          totalXp: 120,
          level: 2,
          createdAt: CREATED_AT.toISOString(),
          updatedAt: UPDATED_AT.toISOString(),
        },
      ],
      activeStudentId: STUDENT_B_ID,
    });
    expect("parentId" in (result.profiles[0] ?? {})).toBe(false);

    const foreignCookieFake = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "PARENT" }], [makeStudentRow({ id: STUDENT_A_ID })]],
    });
    const withForeignCookie = await listParentStudentProfiles(
      {
        session: { userId: PARENT_ID, role: "PARENT" },
        activeStudentCookie: { studentId: STUDENT_A_ID, parentId: OTHER_PARENT_ID },
      },
      foreignCookieFake.db,
    );
    expect(withForeignCookie.activeStudentId).toBeNull();
  });

  test("selectStudentProfile allows initial selection without parent gate and blocks switching without valid gate", async () => {
    const initialFake = createFakeProfilesDb({
      selectQueue: [
        [{ id: PARENT_ID, role: "PARENT" }],
        [makeStudentRow({ id: STUDENT_A_ID, displayName: "Alya" })],
      ],
    });

    const initial = await selectStudentProfile(
      {
        session: { userId: PARENT_ID, role: "PARENT" },
        studentId: STUDENT_A_ID,
        activeStudentCookie: null,
        parentGate: null,
      },
      initialFake.db,
    );
    expect(initial.studentPayload).toEqual({ studentId: STUDENT_A_ID, parentId: PARENT_ID });
    expect(initial.result.redirectTo).toBe("/student");
    expect(initial.result.activeStudent.id).toBe(STUDENT_A_ID);

    const blockedSwitchFake = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "PARENT" }], [{ id: STUDENT_A_ID }]],
    });
    await expect(
      selectStudentProfile(
        {
          session: { userId: PARENT_ID, role: "PARENT" },
          studentId: STUDENT_B_ID,
          activeStudentCookie: { studentId: STUDENT_A_ID, parentId: PARENT_ID },
          parentGate: null,
        },
        blockedSwitchFake.db,
      ),
    ).rejects.toMatchObject({ status: 403, code: "PARENT_GATE_REQUIRED" });
    expect(blockedSwitchFake.selectCount()).toBe(2);

    const foreignGateFake = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "PARENT" }], [{ id: STUDENT_A_ID }]],
    });
    await expect(
      selectStudentProfile(
        {
          session: { userId: PARENT_ID, role: "PARENT" },
          studentId: STUDENT_B_ID,
          activeStudentCookie: { studentId: STUDENT_A_ID, parentId: PARENT_ID },
          parentGate: { userId: OTHER_PARENT_ID, verifiedAt: Date.now() },
        },
        foreignGateFake.db,
      ),
    ).rejects.toBeInstanceOf(GuardError);

    // Verified Parent Gate skips the extra active-student existence query (2 selects total).
    const verifiedSwitchFake = createFakeProfilesDb({
      selectQueue: [
        [{ id: PARENT_ID, role: "PARENT" }],
        [makeStudentRow({ id: STUDENT_B_ID, displayName: "Bima", avatar: "fox" })],
      ],
    });
    const switched = await selectStudentProfile(
      {
        session: { userId: PARENT_ID, role: "PARENT" },
        studentId: STUDENT_B_ID,
        activeStudentCookie: { studentId: STUDENT_A_ID, parentId: PARENT_ID },
        parentGate: { userId: PARENT_ID, verifiedAt: Date.now() },
      },
      verifiedSwitchFake.db,
    );
    expect(switched.studentPayload).toEqual({ studentId: STUDENT_B_ID, parentId: PARENT_ID });
    expect(switched.result.activeStudent.id).toBe(STUDENT_B_ID);
    expect(verifiedSwitchFake.selectCount()).toBe(2);

    // Stale student cookie pointing to a deleted child should not block selecting another child.
    const staleCookieFake = createFakeProfilesDb({
      selectQueue: [
        [{ id: PARENT_ID, role: "PARENT" }],
        [],
        [makeStudentRow({ id: STUDENT_B_ID, displayName: "Bima" })],
      ],
    });
    const recovered = await selectStudentProfile(
      {
        session: { userId: PARENT_ID, role: "PARENT" },
        studentId: STUDENT_B_ID,
        activeStudentCookie: { studentId: STUDENT_A_ID, parentId: PARENT_ID },
        parentGate: null,
      },
      staleCookieFake.db,
    );
    expect(recovered.studentPayload.studentId).toBe(STUDENT_B_ID);

    const notFoundFake = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "PARENT" }], []],
    });
    await expect(
      selectStudentProfile(
        {
          session: { userId: PARENT_ID, role: "PARENT" },
          studentId: STUDENT_B_ID,
          activeStudentCookie: null,
          parentGate: null,
        },
        notFoundFake.db,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  test("create, update, and delete student profiles bind session parentId and map missing rows to NOT_FOUND", async () => {
    const createFake = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "PARENT" }]],
      insertReturning: [
        makeStudentRow({ id: STUDENT_A_ID, displayName: "Alya", totalXp: 0, level: 1 }),
      ],
    });
    const created = await createStudentProfile(
      {
        session: { userId: PARENT_ID, role: "PARENT" },
        data: {
          displayName: "  Alya  ",
          birthYear: 2017,
          avatar: "owl",
          recommendedLevel: "LEVEL_1",
        },
      },
      createFake.db,
    );
    expect(created.student.id).toBe(STUDENT_A_ID);
    expect(createFake.insertedValues[0]).toEqual({
      parentId: PARENT_ID,
      displayName: "Alya",
      birthYear: 2017,
      avatar: "owl",
      recommendedLevel: "LEVEL_1",
    });

    const updateFake = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "PARENT" }]],
      updateReturning: [
        makeStudentRow({ id: STUDENT_A_ID, displayName: "Alya Baru", avatar: "cat" }),
      ],
    });
    const updated = await updateStudentProfile(
      {
        session: { userId: PARENT_ID, role: "PARENT" },
        studentId: STUDENT_A_ID,
        data: { displayName: "  Alya Baru  ", avatar: "cat" },
      },
      updateFake.db,
    );
    expect(updated.student.displayName).toBe("Alya Baru");
    expect(updateFake.updatedValues[0]?.displayName).toBe("Alya Baru");
    expect(updateFake.updatedValues[0]?.avatar).toBe("cat");
    expect(updateFake.updatedValues[0]?.updatedAt).toBeInstanceOf(Date);
    expect("birthYear" in (updateFake.updatedValues[0] ?? {})).toBe(false);

    const updateMissingFake = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "PARENT" }]],
      updateReturning: [],
    });
    await expect(
      updateStudentProfile(
        {
          session: { userId: PARENT_ID, role: "PARENT" },
          studentId: STUDENT_B_ID,
          data: { displayName: "Bima" },
        },
        updateMissingFake.db,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const deleteFake = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "PARENT" }]],
      deleteReturning: [{ id: STUDENT_A_ID }],
    });
    expect(
      await deleteStudentProfile(
        { session: { userId: PARENT_ID, role: "PARENT" }, studentId: STUDENT_A_ID },
        deleteFake.db,
      ),
    ).toEqual({ deleted: true, studentId: STUDENT_A_ID });

    const deleteMissingFake = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "PARENT" }]],
      deleteReturning: [],
    });
    await expect(
      deleteStudentProfile(
        { session: { userId: PARENT_ID, role: "PARENT" }, studentId: STUDENT_B_ID },
        deleteMissingFake.db,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  test("rejects deleted or non-PARENT accounts with AuthError UNAUTHORIZED", async () => {
    const missingUser = createFakeProfilesDb({ selectQueue: [[]] });
    await expect(
      listParentStudentProfiles(
        { session: { userId: PARENT_ID, role: "PARENT" }, activeStudentCookie: null },
        missingUser.db,
      ),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    const demotedUser = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "ADMIN" }]],
    });
    await expect(
      deleteStudentProfile(
        { session: { userId: PARENT_ID, role: "PARENT" }, studentId: STUDENT_A_ID },
        demotedUser.db,
      ),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    // Concurrent deletion of parent row between check and insert hits FK 23503 and maps to UNAUTHORIZED.
    const fkRaceFake = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "PARENT" }]],
      insertError: new Error("Failed query", {
        cause: { code: "23503", constraint_name: "students_parent_id_users_id_fk" },
      }),
    });
    await expect(
      createStudentProfile(
        {
          session: { userId: PARENT_ID, role: "PARENT" },
          data: {
            displayName: "Alya",
            birthYear: 2017,
            avatar: "owl",
            recommendedLevel: "LEVEL_1",
          },
        },
        fkRaceFake.db,
      ),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    const unrelatedFkError = new Error("Unexpected FK", {
      cause: { code: "23503", constraint_name: "other_fk_constraint" },
    });
    const unrelatedFkFake = createFakeProfilesDb({
      selectQueue: [[{ id: PARENT_ID, role: "PARENT" }]],
      insertError: unrelatedFkError,
    });
    await expect(
      createStudentProfile(
        {
          session: { userId: PARENT_ID, role: "PARENT" },
          data: {
            displayName: "Alya",
            birthYear: 2017,
            avatar: "owl",
            recommendedLevel: "LEVEL_1",
          },
        },
        unrelatedFkFake.db,
      ),
    ).rejects.toBe(unrelatedFkError);
  });
});

describe("student cookie helpers and NOT_FOUND HTTP mapping", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetServerEnvCacheForTests();
  });

  test("attachStudentCookie and clearStudentCookie enforce signed HTTP-only cookie attributes", async () => {
    process.env.APP_ENV = "production";
    process.env.DATABASE_URL = "postgres://literabit:pass@localhost:5433/literabit_test";
    process.env.AUTH_SECRET = "0123456789abcdef0123456789abcdef";
    resetServerEnvCacheForTests();

    const attachRes = NextResponse.json({ success: true });
    await attachStudentCookie(attachRes, { studentId: STUDENT_A_ID, parentId: PARENT_ID });

    const attachHeader =
      attachRes.headers
        .getSetCookie()
        .find((entry) => entry.startsWith(`${LITERABIT_STUDENT_COOKIE}=`)) ?? "";
    const lowerAttach = attachHeader.toLowerCase();
    expect(lowerAttach).toContain("httponly");
    expect(lowerAttach).toContain("samesite=lax");
    expect(lowerAttach).toContain("path=/");
    expect(lowerAttach).toContain("secure");
    expect(lowerAttach).toContain(`max-age=${SESSION_TTL_SECONDS}`);

    const token = attachRes.cookies.get(LITERABIT_STUDENT_COOKIE)?.value ?? "";
    expect(await verifyStudentToken(token)).toEqual({
      studentId: STUDENT_A_ID,
      parentId: PARENT_ID,
    });

    const clearRes = NextResponse.json({ success: true });
    clearStudentCookie(clearRes);
    clearParentGateCookie(clearRes);
    for (const cookieName of [LITERABIT_STUDENT_COOKIE, LITERABIT_PARENT_GATE_COOKIE]) {
      const clearHeader =
        clearRes.headers.getSetCookie().find((entry) => entry.startsWith(`${cookieName}=`)) ?? "";
      const lowerClear = clearHeader.toLowerCase();
      expect(lowerClear).toContain("httponly");
      expect(lowerClear).toContain("samesite=lax");
      expect(lowerClear).toContain("path=/");
      expect(lowerClear).toContain("secure");
      expect(lowerClear).toContain("max-age=0");
      expect(lowerClear).toContain("expires=thu, 01 jan 1970 00:00:00 gmt");
    }
  });

  test("handleAuthRouteError maps NOT_FOUND to HTTP 404 with no-store headers", async () => {
    const response = handleAuthRouteError(
      new AuthError("NOT_FOUND", "Profil anak tidak ditemukan."),
    );
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "Profil anak tidak ditemukan.",
      },
    });
  });
});
