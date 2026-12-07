import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq, inArray } from "drizzle-orm";
import { categories, closeDatabase, createDatabaseClient, materials, users } from "../../src/db";
import type { DatabaseClient } from "../../src/db";
import { hashSecret } from "../../src/lib/crypto";
import { resetServerEnvCacheForTests } from "../../src/lib/env";
import { LITERABIT_SESSION_COOKIE, signSessionToken } from "../../src/lib/session";
import { assertDisposableTestDatabase } from "../helpers/disposable-database";
import { installNextRouteMocks, testCookieJar as cookieJar } from "../helpers/next-route-mocks";

installNextRouteMocks();

const { GET: categoriesGet, POST: categoriesPost } =
  await import("../../src/app/api/v1/admin/categories/route");
const { DELETE: categoryDelete, PATCH: categoryPatch } =
  await import("../../src/app/api/v1/admin/categories/[categoryId]/route");

const shouldRunIntegration = Bun.env.RUN_INTEGRATION_TESTS === "1";
const describeIntegration = shouldRunIntegration ? describe : describe.skip;

type CategoryDto = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  materialCount: number;
  createdAt: string;
  updatedAt: string;
};

describeIntegration("admin categories API and delete guardrail integration", () => {
  const originalEnv = { ...process.env };
  let client: DatabaseClient;

  async function seedUser(role: "ADMIN" | "PARENT", emailPrefix: string): Promise<{ id: string }> {
    const passwordHash = await hashSecret("AdminPass123!");
    const parentPinHash = role === "PARENT" ? await hashSecret("1234") : null;
    const [created] = await client.db
      .insert(users)
      .values({
        fullName: role === "ADMIN" ? "Admin CMS Uji" : "Parent Uji",
        email: `${emailPrefix}-${crypto.randomUUID()}@literabit.test`,
        passwordHash,
        parentPinHash,
        role,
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
  });

  afterAll(async () => {
    cookieJar.clear();
    process.env = { ...originalEnv };
    resetServerEnvCacheForTests();
    await closeDatabase(client);
  });

  test("manages categories CRUD, unique slug conflict, toggle isActive, and material counts with ADMIN-only access", async () => {
    const admin = await seedUser("ADMIN", "cms-cat-admin");
    const parent = await seedUser("PARENT", "cms-cat-parent");
    const createdCategoryIds: string[] = [];
    const createdMaterialIds: string[] = [];
    const suffix = crypto.randomUUID().slice(0, 8);
    const slugA = `fabel-${suffix}`;
    const slugB = `sains-${suffix}`;
    const slugC = `sejarah-${suffix}`;

    try {
      const parentSession = await signSessionToken({ userId: parent.id, role: "PARENT" });
      const probeCategoryId = crypto.randomUUID();
      cookieJar.set(LITERABIT_SESSION_COOKIE, { value: parentSession, options: undefined });
      expect((await categoriesGet()).status).toBe(403);
      expect(
        (
          await categoriesPost(
            new Request("http://localhost/api/v1/admin/categories", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name: "Ditolak", slug: `ditolak-${suffix}` }),
            }),
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await categoryPatch(
            new Request(`http://localhost/api/v1/admin/categories/${probeCategoryId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ isActive: false }),
            }),
            { params: Promise.resolve({ categoryId: probeCategoryId }) },
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await categoryDelete(
            new Request(`http://localhost/api/v1/admin/categories/${probeCategoryId}`, {
              method: "DELETE",
            }),
            { params: Promise.resolve({ categoryId: probeCategoryId }) },
          )
        ).status,
      ).toBe(403);

      const adminSession = await signSessionToken({ userId: admin.id, role: "ADMIN" });
      cookieJar.set(LITERABIT_SESSION_COOKIE, { value: adminSession, options: undefined });

      const createARes = await categoriesPost(
        new Request("http://localhost/api/v1/admin/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "  Fabel Nusantara  ",
            slug: `  FABEL-${suffix} `,
            description: "  Cerita hewan bermoral. ",
          }),
        }),
      );
      expect(createARes.status).toBe(201);
      expect(createARes.headers.get("Cache-Control")).toBe("no-store");
      const categoryA = ((await createARes.json()) as { data: { category: CategoryDto } }).data
        .category;
      createdCategoryIds.push(categoryA.id);
      expect(categoryA).toMatchObject({
        name: "Fabel Nusantara",
        slug: slugA,
        description: "Cerita hewan bermoral.",
        isActive: true,
        materialCount: 0,
      });

      // Duplicate slug (including mixed-case input) must fail with 409 CONFLICT.
      const duplicateRes = await categoriesPost(
        new Request("http://localhost/api/v1/admin/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Fabel Duplikat",
            slug: slugA.toUpperCase(),
          }),
        }),
      );
      expect(duplicateRes.status).toBe(409);
      expect(await duplicateRes.json()).toEqual({
        success: false,
        error: {
          code: "CONFLICT",
          message: "Slug kategori sudah digunakan.",
          details: [{ field: "slug", message: "Slug kategori sudah digunakan." }],
        },
      });

      const createBRes = await categoriesPost(
        new Request("http://localhost/api/v1/admin/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Sains Anak",
            slug: slugB,
            isActive: false,
          }),
        }),
      );
      expect(createBRes.status).toBe(201);
      const categoryB = ((await createBRes.json()) as { data: { category: CategoryDto } }).data
        .category;
      createdCategoryIds.push(categoryB.id);
      expect(categoryB).toMatchObject({
        name: "Sains Anak",
        slug: slugB,
        description: null,
        isActive: false,
        materialCount: 0,
      });

      // Concurrent creates with identical slug resolve to one 201 and one 409.
      const [race1, race2] = await Promise.all([
        categoriesPost(
          new Request("http://localhost/api/v1/admin/categories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Sejarah 1", slug: slugC }),
          }),
        ),
        categoriesPost(
          new Request("http://localhost/api/v1/admin/categories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Sejarah 2", slug: slugC }),
          }),
        ),
      ]);
      const raceStatuses = [race1.status, race2.status].sort((a, b) => a - b);
      expect(raceStatuses).toEqual([201, 409]);
      const winner = race1.status === 201 ? race1 : race2;
      const winnerCategory = ((await winner.json()) as { data: { category: CategoryDto } }).data
        .category;
      createdCategoryIds.push(winnerCategory.id);

      const seededMaterials = await client.db
        .insert(materials)
        .values([
          {
            categoryId: categoryA.id,
            title: "Kancil dan Buaya",
            slug: `kancil-buaya-${suffix}`,
            difficultyLevel: "LEVEL_1",
            learningObjective: "Memahami tokoh dan alur cerita.",
            estimatedMinutes: 5,
            status: "DRAFT",
          },
          {
            categoryId: categoryA.id,
            title: "Semut dan Belalang",
            slug: `semut-belalang-${suffix}`,
            difficultyLevel: "LEVEL_1",
            learningObjective: "Menemukan pesan moral cerita.",
            estimatedMinutes: 6,
            status: "PUBLISHED",
          },
        ])
        .returning({ id: materials.id });
      for (const row of seededMaterials) {
        createdMaterialIds.push(row.id);
      }

      const listRes = await categoriesGet();
      expect(listRes.status).toBe(200);
      expect(listRes.headers.get("Cache-Control")).toBe("no-store");
      const listed = ((await listRes.json()) as { data: { categories: CategoryDto[] } }).data
        .categories;
      const listedA = listed.find((item) => item.id === categoryA.id);
      const listedB = listed.find((item) => item.id === categoryB.id);
      expect(listedA).toMatchObject({ isActive: true, materialCount: 2 });
      expect(listedB).toMatchObject({ isActive: false, materialCount: 0 });

      await Bun.sleep(10);
      const patchARes = await categoryPatch(
        new Request(`http://localhost/api/v1/admin/categories/${categoryA.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Fabel Pilihan",
            slug: slugA,
            description: null,
            isActive: false,
          }),
        }),
        { params: Promise.resolve({ categoryId: categoryA.id }) },
      );
      expect(patchARes.status).toBe(200);
      const patchedA = ((await patchARes.json()) as { data: { category: CategoryDto } }).data
        .category;
      expect(patchedA).toMatchObject({
        id: categoryA.id,
        name: "Fabel Pilihan",
        slug: slugA,
        description: null,
        isActive: false,
        materialCount: 2,
      });
      expect(Date.parse(patchedA.updatedAt)).toBeGreaterThan(Date.parse(categoryA.updatedAt));

      const patchSlugConflict = await categoryPatch(
        new Request(`http://localhost/api/v1/admin/categories/${categoryB.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: slugA }),
        }),
        { params: Promise.resolve({ categoryId: categoryB.id }) },
      );
      expect(patchSlugConflict.status).toBe(409);
      expect((await patchSlugConflict.json()).error.code).toBe("CONFLICT");

      const setDescRes = await categoryPatch(
        new Request(`http://localhost/api/v1/admin/categories/${categoryB.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ description: "Deskripsi sementara" }),
        }),
        { params: Promise.resolve({ categoryId: categoryB.id }) },
      );
      expect(setDescRes.status).toBe(200);
      expect(
        ((await setDescRes.json()) as { data: { category: CategoryDto } }).data.category
          .description,
      ).toBe("Deskripsi sementara");

      const clearDescRes = await categoryPatch(
        new Request(`http://localhost/api/v1/admin/categories/${categoryB.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ description: "   " }),
        }),
        { params: Promise.resolve({ categoryId: categoryB.id }) },
      );
      expect(clearDescRes.status).toBe(200);
      expect(
        ((await clearDescRes.json()) as { data: { category: CategoryDto } }).data.category
          .description,
      ).toBeNull();

      const missingCategoryId = crypto.randomUUID();
      const patchMissing = await categoryPatch(
        new Request(`http://localhost/api/v1/admin/categories/${missingCategoryId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: slugA }),
        }),
        { params: Promise.resolve({ categoryId: missingCategoryId }) },
      );
      expect(patchMissing.status).toBe(404);
      expect((await patchMissing.json()).error.code).toBe("NOT_FOUND");
    } finally {
      if (createdMaterialIds.length > 0) {
        await client.db.delete(materials).where(inArray(materials.id, createdMaterialIds));
      }
      if (createdCategoryIds.length > 0) {
        await client.db.delete(categories).where(inArray(categories.id, createdCategoryIds));
      }
      await client.db.delete(users).where(eq(users.id, admin.id));
      await client.db.delete(users).where(eq(users.id, parent.id));
    }
  });

  test("enforces AC-014.2 delete guardrail (422 CATEGORY_IN_USE) and allows deleting empty categories", async () => {
    const admin = await seedUser("ADMIN", "cms-del-admin");
    const suffix = crypto.randomUUID().slice(0, 8);
    let createdCategoryId: string | undefined;
    let createdMaterialId: string | undefined;

    try {
      const adminSession = await signSessionToken({ userId: admin.id, role: "ADMIN" });
      cookieJar.set(LITERABIT_SESSION_COOKIE, { value: adminSession, options: undefined });

      const createRes = await categoriesPost(
        new Request("http://localhost/api/v1/admin/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Kategori Uji Hapus",
            slug: `uji-hapus-${suffix}`,
          }),
        }),
      );
      expect(createRes.status).toBe(201);
      const category = ((await createRes.json()) as { data: { category: CategoryDto } }).data
        .category;
      createdCategoryId = category.id;

      const [material] = await client.db
        .insert(materials)
        .values({
          categoryId: category.id,
          title: "Materi Terkait",
          slug: `materi-terkait-${suffix}`,
          difficultyLevel: "LEVEL_2",
          learningObjective: "Memahami gagasan utama.",
          estimatedMinutes: 7,
          status: "DRAFT",
        })
        .returning({ id: materials.id });
      if (material === undefined) {
        throw new Error("Failed to seed test material");
      }
      createdMaterialId = material.id;

      const blockedDelete = await categoryDelete(
        new Request(`http://localhost/api/v1/admin/categories/${category.id}`, {
          method: "DELETE",
        }),
        { params: Promise.resolve({ categoryId: category.id }) },
      );
      expect(blockedDelete.status).toBe(422);
      expect(blockedDelete.headers.get("Cache-Control")).toBe("no-store");
      expect(await blockedDelete.json()).toEqual({
        success: false,
        error: {
          code: "CATEGORY_IN_USE",
          message:
            "Kategori masih memiliki materi terkait. Nonaktifkan kategori alih-alih menghapus.",
        },
      });

      const [stillPresent] = await client.db
        .select({ id: categories.id, isActive: categories.isActive })
        .from(categories)
        .where(eq(categories.id, category.id))
        .limit(1);
      expect(stillPresent).toEqual({ id: category.id, isActive: true });

      const deactivateRes = await categoryPatch(
        new Request(`http://localhost/api/v1/admin/categories/${category.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: false }),
        }),
        { params: Promise.resolve({ categoryId: category.id }) },
      );
      expect(deactivateRes.status).toBe(200);
      expect(
        ((await deactivateRes.json()) as { data: { category: CategoryDto } }).data.category,
      ).toMatchObject({ isActive: false, materialCount: 1 });

      // After related materials are removed, permanent deletion succeeds.
      await client.db.delete(materials).where(eq(materials.id, material.id));
      createdMaterialId = undefined;

      const deleteOk = await categoryDelete(
        new Request(`http://localhost/api/v1/admin/categories/${category.id}`, {
          method: "DELETE",
        }),
        { params: Promise.resolve({ categoryId: category.id }) },
      );
      expect(deleteOk.status).toBe(200);
      expect(await deleteOk.json()).toEqual({
        success: true,
        data: { deleted: true, categoryId: category.id },
      });
      createdCategoryId = undefined;

      const repeatDelete = await categoryDelete(
        new Request(`http://localhost/api/v1/admin/categories/${category.id}`, {
          method: "DELETE",
        }),
        { params: Promise.resolve({ categoryId: category.id }) },
      );
      expect(repeatDelete.status).toBe(404);
      expect((await repeatDelete.json()).error.code).toBe("NOT_FOUND");
    } finally {
      if (createdMaterialId !== undefined) {
        await client.db.delete(materials).where(eq(materials.id, createdMaterialId));
      }
      if (createdCategoryId !== undefined) {
        await client.db.delete(categories).where(eq(categories.id, createdCategoryId));
      }
      await client.db.delete(users).where(eq(users.id, admin.id));
    }
  });

  test("rejects stale ADMIN JWT with 401 UNAUTHORIZED after account role demotion", async () => {
    const admin = await seedUser("ADMIN", "cms-demote-admin");

    try {
      const adminSession = await signSessionToken({ userId: admin.id, role: "ADMIN" });
      cookieJar.set(LITERABIT_SESSION_COOKIE, { value: adminSession, options: undefined });

      expect((await categoriesGet()).status).toBe(200);

      await client.db.update(users).set({ role: "PARENT" }).where(eq(users.id, admin.id));

      const demotedGet = await categoriesGet();
      expect(demotedGet.status).toBe(401);
      expect(demotedGet.headers.get("Cache-Control")).toBe("no-store");
      expect((await demotedGet.json()).error.code).toBe("UNAUTHORIZED");

      const demotedPost = await categoriesPost(
        new Request("http://localhost/api/v1/admin/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Stale Admin",
            slug: `stale-${crypto.randomUUID().slice(0, 8)}`,
          }),
        }),
      );
      expect(demotedPost.status).toBe(401);
      expect((await demotedPost.json()).error.code).toBe("UNAUTHORIZED");
    } finally {
      await client.db.delete(users).where(eq(users.id, admin.id));
    }
  });
});
