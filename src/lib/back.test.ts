import { describe, expect, it } from "vitest";
import { pushBack, handleBack, backDepth } from "./back";

describe("Android back button layers", () => {
  it("closes the newest open layer first, and reports when nothing is open", () => {
    const log: string[] = [];
    const offSheet = pushBack(() => log.push("sheet"));
    const offDialog = pushBack(() => log.push("dialog"));
    expect(backDepth()).toBe(2);
    expect(handleBack()).toBe(true);
    expect(log).toEqual(["dialog"]);
    offDialog();
    expect(handleBack()).toBe(true);
    expect(log).toEqual(["dialog", "sheet"]);
    offSheet();
    offSheet(); // removing twice is harmless
    expect(handleBack()).toBe(false);
    expect(backDepth()).toBe(0);
  });
});
