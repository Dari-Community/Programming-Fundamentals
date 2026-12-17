// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { BuddyRow, InvitePopup } from "./StudyBuddies";
import { CohortNote } from "./CohortNote";
import { useStore } from "../store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root, el: HTMLDivElement;
beforeEach(() => { el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el); useStore.setState({ language: "fa" }); });
afterEach(() => { act(() => root.unmount()); el.remove(); });

const buddy = { id: "f1", name: "Bano", username: null, avatar: null, level: 3, streak: 4, practicedToday: false, nudgedToday: false };

describe("buddy row", () => {
  it("shows a nudge button only when a nudge is allowed", () => {
    const onNudge = vi.fn();
    act(() => root.render(<ul><BuddyRow b={buddy} state="ready" onOpen={() => {}} onNudge={onNudge} /></ul>));
    const btn = el.querySelector<HTMLButtonElement>(".buddy-nudge")!;
    expect(btn.textContent).toContain("تشویق");
    act(() => btn.click());
    expect(onNudge).toHaveBeenCalledOnce();
    act(() => root.render(<ul><BuddyRow b={buddy} state="sent" onOpen={() => {}} onNudge={onNudge} /></ul>));
    expect(el.querySelector(".buddy-nudge")).toBeNull();
    expect(el.querySelector(".buddy-sent")!.textContent).toBe("تشویق شد");
    act(() => root.render(<ul><BuddyRow b={buddy} state="practiced" onOpen={() => {}} onNudge={onNudge} /></ul>));
    expect(el.querySelector(".buddy-done")).not.toBeNull();
  });
});

describe("invite popup", () => {
  it("shows the code, link and prize in the app language", () => {
    useStore.setState({ language: "ps" });
    act(() => root.render(<InvitePopup code="K7M2QX" onClose={() => {}} />));
    expect(el.querySelector(".ic-code")!.textContent).toBe("K7M2QX");
    expect(el.textContent).toContain("https://barfiaf.vercel.app/i/K7M2QX");
    expect(el.textContent).toContain("۲۰۰ الماس");
  });
});

describe("cohort note", () => {
  it("names the group size", () => {
    act(() => root.render(<CohortNote size={12} />));
    expect(el.textContent).toContain("۱۲");
  });
});
