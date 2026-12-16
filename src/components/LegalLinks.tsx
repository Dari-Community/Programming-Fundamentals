import { useLang, useT } from "./ui";

/** Links to the public Privacy Policy and Terms of Service (static pages at /privacy and /terms, src/legal/). */
export function LegalLinks({ className = "" }: { className?: string }) {
  const t = useT(), lang = useLang();
  const base = import.meta.env.BASE_URL;
  return (
    <footer className={`legal-links ${className}`.trim()}>
      <a href={`${base}privacy#${lang}`}>{t.privacyPolicy}</a>
      <span aria-hidden="true"> · </span>
      <a href={`${base}terms#${lang}`}>{t.termsOfService}</a>
    </footer>
  );
}
