import { useLang, useT } from "./ui";
import { legalHref, openLegalLink } from "../lib/legalLinks";

/**
 * Links to the public Privacy Policy and Terms of Service (static pages at /privacy and /terms, src/legal/).
 * In the Android app they open https://barfiaf.vercel.app/… in the in-app browser (src/lib/legalLinks.ts).
 */
export function LegalLinks({ className = "" }: { className?: string }) {
  const t = useT(), lang = useLang();
  return (
    <footer className={`legal-links ${className}`.trim()}>
      <a href={legalHref("privacy", lang)} onClick={openLegalLink}>{t.privacyPolicy}</a>
      <span aria-hidden="true"> · </span>
      <a href={legalHref("terms", lang)} onClick={openLegalLink}>{t.termsOfService}</a>
    </footer>
  );
}
