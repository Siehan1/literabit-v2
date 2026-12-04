import { mock } from "bun:test";
import * as actualNextServer from "next/server";

export type RecordedCookie = {
  value: string;
  options: Record<string, unknown> | undefined;
};

export const testCookieJar: Map<string, RecordedCookie> = new Map<string, RecordedCookie>();

const fakeCookieStore = {
  get(name: string): { name: string; value: string } | undefined {
    const entry = testCookieJar.get(name);
    if (entry === undefined) {
      return undefined;
    }
    return { name, value: entry.value };
  },
  set(name: string, value: string, options?: Record<string, unknown>): void {
    testCookieJar.set(name, { value, options });
  },
  delete(name: string): void {
    testCookieJar.delete(name);
  },
};

let installed = false;

export function installNextRouteMocks(): void {
  if (installed) {
    return;
  }
  installed = true;

  mock.module("next/headers", () => ({
    cookies: async () => fakeCookieStore,
  }));

  mock.module("next/server", () => ({
    ...actualNextServer,
    connection: async () => undefined,
  }));
}

export function extractSetCookieValue(response: Response, name: string): string {
  const header = response.headers.getSetCookie().find((entry) => entry.startsWith(`${name}=`));
  if (header === undefined) {
    return "";
  }
  return header.slice(name.length + 1).split(";")[0] ?? "";
}
