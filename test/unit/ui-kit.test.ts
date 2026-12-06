import { describe, expect, it } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { CardTitle } from "@/components/ui/card";
import { calculateProgress, Progress } from "@/components/ui/progress";

describe("calculateProgress", () => {
  it("computes normal percentages within range", () => {
    expect(calculateProgress(20, 100)).toEqual({
      safeMax: 100,
      clampedValue: 20,
      percentage: 20,
    });
    expect(calculateProgress(3, 4)).toEqual({
      safeMax: 4,
      clampedValue: 3,
      percentage: 75,
    });
  });

  it("clamps negative and overflow values safely", () => {
    expect(calculateProgress(-15, 100)).toEqual({
      safeMax: 100,
      clampedValue: 0,
      percentage: 0,
    });
    expect(calculateProgress(250, 100)).toEqual({
      safeMax: 100,
      clampedValue: 100,
      percentage: 100,
    });
  });

  it("handles NaN, Infinity, and non-positive max values defensively", () => {
    expect(calculateProgress(Number.NaN, 100)).toEqual({
      safeMax: 100,
      clampedValue: 0,
      percentage: 0,
    });
    expect(calculateProgress(Number.POSITIVE_INFINITY, 100)).toEqual({
      safeMax: 100,
      clampedValue: 0,
      percentage: 0,
    });
    expect(calculateProgress(40, 0)).toEqual({
      safeMax: 100,
      clampedValue: 40,
      percentage: 40,
    });
    expect(calculateProgress(40, -10)).toEqual({
      safeMax: 100,
      clampedValue: 40,
      percentage: 40,
    });
  });
});

describe("UI Kit SSR rendering", () => {
  it("renders Progress with accessible ARIA attributes and scaleX transform", () => {
    const html = renderToStaticMarkup(
      createElement(Progress, {
        value: 20,
        max: 100,
        label: "Progres XP menuju Level 3",
        variant: "xp",
      }),
    );

    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Progres XP menuju Level 3"');
    expect(html).toContain('aria-valuenow="20"');
    expect(html).toContain('aria-valuemax="100"');
    expect(html).toContain("scaleX(0.2)");
  });

  it("renders Button in loading and disabled states safely", () => {
    const loadingHtml = renderToStaticMarkup(
      createElement(Button, { isLoading: true }, "Menyimpan..."),
    );
    expect(loadingHtml).toContain("disabled");
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain("animate-spin");

    const disabledHtml = renderToStaticMarkup(
      createElement(Button, { disabled: true }, "Terkunci"),
    );
    expect(disabledHtml).toContain("disabled");
    expect(disabledHtml).not.toContain("aria-busy");
  });

  it("renders ButtonLink as a native anchor without role=button", () => {
    const html = renderToStaticMarkup(
      createElement(ButtonLink, { href: "#cara-kerja", variant: "cta" }, "Lihat Alur"),
    );
    expect(html).toContain("<a ");
    expect(html).toContain('href="#cara-kerja"');
    expect(html).not.toContain('role="button"');
  });

  it("allows CardTitle to change heading level to preserve outline", () => {
    const defaultHtml = renderToStaticMarkup(createElement(CardTitle, null, "Judul Default"));
    expect(defaultHtml).toContain("<h3 ");

    const paragraphHtml = renderToStaticMarkup(
      createElement(CardTitle, { as: "p" }, "Judul Pratinjau"),
    );
    expect(paragraphHtml).toContain("<p ");
  });
});
