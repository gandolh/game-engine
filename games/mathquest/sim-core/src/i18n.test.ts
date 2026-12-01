import { describe, it, expect } from "vitest";
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, parseLocale } from "./i18n";

describe("DEFAULT_LOCALE", () => {
  it("is 'ro' (Romanian is the default language)", () => {
    expect(DEFAULT_LOCALE).toBe("ro");
  });
});

describe("LOCALE_STORAGE_KEY", () => {
  it("is the fixed, versioned storage key", () => {
    expect(LOCALE_STORAGE_KEY).toBe("mathquest.locale.v1");
  });
});

describe("parseLocale — validate-or-default-to-'ro'", () => {
  it("'ro' -> 'ro'", () => {
    expect(parseLocale("ro")).toBe("ro");
  });

  it("'en' -> 'en'", () => {
    expect(parseLocale("en")).toBe("en");
  });

  it("null -> 'ro' (fresh install / no stored preference)", () => {
    expect(parseLocale(null)).toBe("ro");
  });

  it("garbage/foreign values -> 'ro'", () => {
    expect(parseLocale("fr")).toBe("ro");
    expect(parseLocale("RO")).toBe("ro");
    expect(parseLocale("EN")).toBe("ro");
    expect(parseLocale("")).toBe("ro");
    expect(parseLocale("{not json")).toBe("ro");
    expect(parseLocale("null")).toBe("ro");
  });
});
