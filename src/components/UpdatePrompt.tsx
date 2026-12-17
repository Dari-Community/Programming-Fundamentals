// The "update Barfi" popup (Android app). Optional updates can be put off with "Later"; below the minimum
// supported version it stays until the learner updates. Data and rules: lib/appUpdate.ts.
import { useEffect } from "react";
import { useStore } from "../store";
import { useX } from "../i18n/extra";
import { mascotImg } from "./ui";
import { fd } from "../lib/text";
import { isNative } from "../lib/platform";
import { checkForUpdate, storeUrlFor, updateLater, useUpdate } from "../lib/appUpdate";

export function UpdatePrompt() {
  const x = useX().update;
  const lang = useStore((s) => s.language) ?? "fa";
  const { need, release } = useUpdate();
  useEffect(() => {
    if (!isNative()) return;
    void checkForUpdate();
    const onResume = () => void checkForUpdate();
    window.addEventListener("barfi:resume", onResume);
    return () => window.removeEventListener("barfi:resume", onResume);
  }, []);
  if (need === "none" || !release) return null;
  const required = need === "required";
  const notes = (lang === "ps" ? release.notes_ps : release.notes_fa) || release.notes_en;
  const open = () => {
    const url = storeUrlFor(release.store_url, lang);
    void import("@capacitor/browser").then(({ Browser }) => Browser.open({ url, toolbarColor: "#3b78c2" })).catch(() => { window.open(url, "_blank"); });
  };
  return (
    <div className="reminder-ask update-prompt" role="alertdialog" aria-modal="true" aria-labelledby="update-title">
      <div className="card reminder-ask-card">
        <img src={mascotImg("celebrate")} alt="" />
        <h2 id="update-title">{x.title}</h2>
        <p>{required ? x.required : x.body(fd(release.latest_version))}</p>
        {notes && <p className="update-notes">{notes}</p>}
        <button className="btn primary wide" onClick={open}>{x.update}</button>
        {!required && <button className="btn ghost wide" onClick={updateLater}>{x.later}</button>}
      </div>
    </div>
  );
}
