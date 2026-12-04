export function hasPostgresErrorCode(
  error: unknown,
  pgCode: string,
  constraintName: string,
): boolean {
  let current: unknown = error;

  for (let depth = 0; depth < 4 && current !== null && typeof current === "object"; depth += 1) {
    const record = current as Record<string, unknown>;
    if (record.code === pgCode) {
      const pgConstraint = record.constraint_name ?? record.constraint;
      if (pgConstraint === undefined || pgConstraint === constraintName) {
        return true;
      }
    }
    current = record.cause;
  }

  return false;
}

export function isUniqueConstraintViolation(error: unknown, constraintName: string): boolean {
  return hasPostgresErrorCode(error, "23505", constraintName);
}

export function isForeignKeyViolation(error: unknown, constraintName: string): boolean {
  return hasPostgresErrorCode(error, "23503", constraintName);
}
