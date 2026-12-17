// The Privacy Policy / Terms links: next to the app on the web, the public site in an in-app browser in the app.
import { afterEach, describe, expect, it, vi } from "vitest";

const open = vi.fn(() => Promise.resolve());
vi.mock("@capacitor/browser", () => ({ Browser: { open } }));

import { legalHref, openLegalLink } from "./legalLinks";
import { PUBLIC_SITE } from "./platform";

const click = (href: string) => ({ preventDefault: vi.fn(), currentTarget: { href } });
const flush = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => open.mockClear());

describe("legal links", () => {
  it("point next to the app on the web", () => {
    expect(legalHref("privacy", "fa", false, "/")).toBe("/privacy#fa");
    expect(legalHref("terms", "en", false, "/barfi/")).toBe("/barfi/terms#en");
  });

  it("point to the public https site in the app", () => {
    expect(PUBLIC_SITE).toBe("https://barfiaf.vercel.app/");
    expect(legalHref("privacy", "ps", true)).toBe("https://barfiaf.vercel.app/privacy#ps");
    expect(legalHref("terms", "fa", true)).toBe("https://barfiaf.vercel.app/terms#fa");
  });

  it("open in the in-app browser in the app", async () => {
    const e = click("https://barfiaf.vercel.app/terms#fa");
    openLegalLink(e, true);
    await flush();
    expect(e.preventDefault).toHaveBeenCalled();
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ url: "https://barfiaf.vercel.app/terms#fa" }));
  });

  it("are left to the browser on the web", async () => {
    const e = click("https://barfiaf.vercel.app/privacy#en");
    openLegalLink(e, false);
    await flush();
    expect(e.preventDefault).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });
});
