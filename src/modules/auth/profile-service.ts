import { and, asc, eq } from "drizzle-orm";
import { getDb, isForeignKeyViolation, students, users } from "@/db";
import { GuardError } from "@/lib/guards";
import type { ParentGatePayload, SessionPayload, StudentSessionPayload } from "@/lib/session";
import type {
  CreateStudentProfileInput,
  DeleteStudentProfileResult,
  ProfilesListResult,
  SelectProfileResult,
  StudentAvatar,
  StudentProfileDto,
  StudentProfileMutationResult,
  UpdateStudentProfileInput,
} from "./profile-schemas";
import type { StudentDifficultyLevel } from "./schemas";
import { AuthError } from "./service";
import type { AuthDatabase } from "./service";

type StudentProfileRow = {
  id: string;
  displayName: string;
  birthYear: number;
  avatar: string;
  recommendedLevel: StudentDifficultyLevel;
  totalXp: number;
  level: number;
  createdAt: Date;
  updatedAt: Date;
};

const STUDENT_PROFILE_COLUMNS = {
  id: students.id,
  displayName: students.displayName,
  birthYear: students.birthYear,
  avatar: students.avatar,
  recommendedLevel: students.recommendedLevel,
  totalXp: students.totalXp,
  level: students.level,
  createdAt: students.createdAt,
  updatedAt: students.updatedAt,
};

const PROFILE_NOT_FOUND_MESSAGE = "Profil anak tidak ditemukan.";
const INVALID_SESSION_MESSAGE = "Sesi tidak valid. Silakan masuk kembali.";
const STUDENTS_PARENT_FK_CONSTRAINT = "students_parent_id_users_id_fk";

function mapStudentRowToDto(row: StudentProfileRow): StudentProfileDto {
  return {
    id: row.id,
    displayName: row.displayName,
    birthYear: row.birthYear,
    avatar: row.avatar,
    recommendedLevel: row.recommendedLevel,
    totalXp: row.totalXp,
    level: row.level,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function assertActiveParentAccount(parentId: string, db: AuthDatabase): Promise<void> {
  const userRows = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, parentId))
    .limit(1);

  const user = userRows[0];
  if (user === undefined || user.role !== "PARENT") {
    throw new AuthError("UNAUTHORIZED", INVALID_SESSION_MESSAGE);
  }
}

export type ListParentStudentProfilesInput = {
  session: SessionPayload & { role: "PARENT" };
  activeStudentCookie: StudentSessionPayload | null;
};

export async function listParentStudentProfiles(
  input: ListParentStudentProfilesInput,
  db: AuthDatabase = getDb(),
): Promise<ProfilesListResult> {
  await assertActiveParentAccount(input.session.userId, db);

  const rows = await db
    .select(STUDENT_PROFILE_COLUMNS)
    .from(students)
    .where(eq(students.parentId, input.session.userId))
    .orderBy(asc(students.createdAt), asc(students.id));

  const profiles = rows.map(mapStudentRowToDto);
  const candidateActiveId =
    input.activeStudentCookie !== null &&
    input.activeStudentCookie.parentId === input.session.userId
      ? input.activeStudentCookie.studentId
      : null;

  const activeStudentId =
    candidateActiveId !== null && profiles.some((profile) => profile.id === candidateActiveId)
      ? candidateActiveId
      : null;

  return {
    profiles,
    activeStudentId,
  };
}

export type SelectStudentProfileInput = {
  session: SessionPayload & { role: "PARENT" };
  studentId: string;
  activeStudentCookie: StudentSessionPayload | null;
  parentGate: ParentGatePayload | null;
};

export type SelectStudentProfileServiceResult = {
  studentPayload: StudentSessionPayload;
  result: SelectProfileResult;
};

export async function selectStudentProfile(
  input: SelectStudentProfileInput,
  db: AuthDatabase = getDb(),
): Promise<SelectStudentProfileServiceResult> {
  await assertActiveParentAccount(input.session.userId, db);

  // Enforce Parent Gate before looking up the target profile so an active child session cannot probe IDs.
  const hasValidParentGate =
    input.parentGate !== null && input.parentGate.userId === input.session.userId;

  if (
    !hasValidParentGate &&
    input.activeStudentCookie !== null &&
    input.activeStudentCookie.parentId === input.session.userId
  ) {
    const activeRows = await db
      .select({ id: students.id })
      .from(students)
      .where(
        and(
          eq(students.id, input.activeStudentCookie.studentId),
          eq(students.parentId, input.session.userId),
        ),
      )
      .limit(1);

    if (activeRows.length > 0) {
      throw new GuardError(
        403,
        "PARENT_GATE_REQUIRED",
        "Verifikasi PIN orang tua diperlukan untuk mengganti profil aktif.",
      );
    }
  }

  const targetRows = await db
    .select(STUDENT_PROFILE_COLUMNS)
    .from(students)
    .where(and(eq(students.id, input.studentId), eq(students.parentId, input.session.userId)))
    .limit(1);

  const student = targetRows[0];
  if (student === undefined) {
    throw new AuthError("NOT_FOUND", PROFILE_NOT_FOUND_MESSAGE);
  }

  return {
    studentPayload: {
      studentId: student.id,
      parentId: input.session.userId,
    },
    result: {
      activeStudent: mapStudentRowToDto(student),
      redirectTo: "/student",
    },
  };
}

export type CreateStudentProfileServiceInput = {
  session: SessionPayload & { role: "PARENT" };
  data: CreateStudentProfileInput;
};

export async function createStudentProfile(
  input: CreateStudentProfileServiceInput,
  db: AuthDatabase = getDb(),
): Promise<StudentProfileMutationResult> {
  await assertActiveParentAccount(input.session.userId, db);

  try {
    const rows = await db
      .insert(students)
      .values({
        parentId: input.session.userId,
        displayName: input.data.displayName.trim(),
        birthYear: input.data.birthYear,
        avatar: input.data.avatar,
        recommendedLevel: input.data.recommendedLevel,
      })
      .returning(STUDENT_PROFILE_COLUMNS);

    const created = rows[0];
    if (created === undefined) {
      throw new Error("Failed to persist student profile");
    }

    return {
      student: mapStudentRowToDto(created),
    };
  } catch (error: unknown) {
    if (isForeignKeyViolation(error, STUDENTS_PARENT_FK_CONSTRAINT)) {
      throw new AuthError("UNAUTHORIZED", INVALID_SESSION_MESSAGE);
    }
    throw error;
  }
}

export type UpdateStudentProfileServiceInput = {
  session: SessionPayload & { role: "PARENT" };
  studentId: string;
  data: UpdateStudentProfileInput;
};

export async function updateStudentProfile(
  input: UpdateStudentProfileServiceInput,
  db: AuthDatabase = getDb(),
): Promise<StudentProfileMutationResult> {
  await assertActiveParentAccount(input.session.userId, db);

  const updates: {
    displayName?: string;
    birthYear?: number;
    avatar?: StudentAvatar;
    recommendedLevel?: StudentDifficultyLevel;
    updatedAt: Date;
  } = {
    updatedAt: new Date(),
  };

  if (input.data.displayName !== undefined) {
    updates.displayName = input.data.displayName.trim();
  }
  if (input.data.birthYear !== undefined) {
    updates.birthYear = input.data.birthYear;
  }
  if (input.data.avatar !== undefined) {
    updates.avatar = input.data.avatar;
  }
  if (input.data.recommendedLevel !== undefined) {
    updates.recommendedLevel = input.data.recommendedLevel;
  }

  const rows = await db
    .update(students)
    .set(updates)
    .where(and(eq(students.id, input.studentId), eq(students.parentId, input.session.userId)))
    .returning(STUDENT_PROFILE_COLUMNS);

  const updated = rows[0];
  if (updated === undefined) {
    throw new AuthError("NOT_FOUND", PROFILE_NOT_FOUND_MESSAGE);
  }

  return {
    student: mapStudentRowToDto(updated),
  };
}

export type DeleteStudentProfileServiceInput = {
  session: SessionPayload & { role: "PARENT" };
  studentId: string;
};

export async function deleteStudentProfile(
  input: DeleteStudentProfileServiceInput,
  db: AuthDatabase = getDb(),
): Promise<DeleteStudentProfileResult> {
  await assertActiveParentAccount(input.session.userId, db);

  const rows = await db
    .delete(students)
    .where(and(eq(students.id, input.studentId), eq(students.parentId, input.session.userId)))
    .returning({ id: students.id });

  const deleted = rows[0];
  if (deleted === undefined) {
    throw new AuthError("NOT_FOUND", PROFILE_NOT_FOUND_MESSAGE);
  }

  return {
    deleted: true,
    studentId: deleted.id,
  };
}
