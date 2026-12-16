import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTACT_EMAIL, EFFECTIVE_DATE, LEGAL_DOCS, LEGAL_LANGS, PRIVACY } from "./content";
import { linkify, renderLegalPage } from "./render";
import { injectSiteVerification, siteVerificationToken } from "./plugin";

const HARDCODED_TOKEN = "jrpoqsRvjV2PAh0EVu5N6qQOe0o5NdX_SjL_SfW4Ees";

describe("legal pages", () => {
  it("has the same sections in English, Dari and Pashto", () => {
    for (const doc of Object.values(LEGAL_DOCS)) {
      const counts = LEGAL_LANGS.map((l) => doc[l].sections.length);
      expect(new Set(counts).size).toBe(1);
      for (const l of LEGAL_LANGS) {
        doc[l].sections.forEach((s, i) => {
          expect(s.heading.length).toBeGreaterThan(0);
          expect(!!s.list?.length).toBe(!!doc.en.sections[i].list?.length);
        });
      }
    }
  });

  it("renders complete static pages with the contact email and effective date", () => {
    for (const id of ["privacy", "terms"] as const) {
      const html = renderLegalPage(id, { base: "/" });
      expect(html.startsWith("<!doctype html>")).toBe(true);
      expect(html).toContain(`mailto:${CONTACT_EMAIL}`);
      expect(html).toContain(EFFECTIVE_DATE);
      for (const l of LEGAL_LANGS) expect(html).toContain(`<article id="${l}" lang="${l}"`);
      expect(html).toContain(`href="/${id === "privacy" ? "terms" : "privacy"}#en"`);
      expect(html).not.toMatch(/<script/i);
    }
  });

  it("states the Google user data commitments", () => {
    const en = JSON.stringify(PRIVACY.en);
    expect(en).toContain("Limited Use");
    expect(en).toContain("Google API Services User Data Policy");
    expect(en).toMatch(/openid, email and profile/);
    expect(en).toMatch(/never sell/);
  });

  it("respects a sub-path base", () => {
    expect(renderLegalPage("terms", { base: "/barfi/" })).toContain('href="/barfi/privacy#en"');
  });

  it("links emails and URLs, escaping everything else", () => {
    expect(linkify("Mail a@b.co <now>.")).toBe('Mail <a href="mailto:a@b.co" dir="ltr">a@b.co</a> &lt;now&gt;.');
    expect(linkify("See https://example.com/x.")).toBe('See <a href="https://example.com/x" dir="ltr">https://example.com/x</a>.');
  });
});

describe("Google site verification", () => {
  it("reads the token from either env name and rejects unsafe values", () => {
    expect(siteVerificationToken({ VITE_GOOGLE_SITE_VERIFICATION: " abcDEF_123-xyz " })).toBe("abcDEF_123-xyz");
    expect(siteVerificationToken({ NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: "abcDEF_123-xyz" })).toBe("abcDEF_123-xyz");
    expect(siteVerificationToken({ VITE_GOOGLE_SITE_VERIFICATION: '"><script>' })).toBeNull();
    expect(siteVerificationToken({})).toBeNull();
  });

  it("adds the env token once and never duplicates one already in the page", () => {
    const html = "<head></head>";
    expect(injectSiteVerification(html, "abcDEF_123-xyz")).toContain('<meta name="google-site-verification" content="abcDEF_123-xyz">');
    expect(injectSiteVerification(html, null)).toBe(html);
    const page = `<head><meta name="google-site-verification" content="${HARDCODED_TOKEN}" /></head>`;
    expect(injectSiteVerification(page, HARDCODED_TOKEN)).toBe(page);
  });

  it("keeps the hardcoded token in the home page", () => {
    expect(readFileSync("index.html", "utf8")).toContain(`<meta name="google-site-verification" content="${HARDCODED_TOKEN}" />`);
  });
});
