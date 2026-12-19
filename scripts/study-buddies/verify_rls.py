# Usage: put the anon key in /tmp/.anon and the service-role key in /tmp/.srk (never commit them); the prize section also needs a Supabase management token for api.supabase.com. Creates throwaway test users barfi-rlstest-*@example.com: delete them afterwards.
# Live security check of study buddies / league cohorts / push tokens on Supabase (anon + three signed-in test users).
import json, urllib.request, urllib.error, uuid, sys, time
URL = "https://nrtferunhimpklnshqtk.supabase.co"
ANON = open('/tmp/.anon').read().strip(); SRK = open('/tmp/.srk').read().strip()
results = []
def call(method, path, token=None, body=None, key=ANON, headers=None):
    h = {"apikey": key, "Content-Type": "application/json", "Authorization": f"Bearer {token or key}"}
    if headers: h.update(headers)
    req = urllib.request.Request(URL + path, method=method, data=json.dumps(body).encode() if body is not None else None, headers=h)
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        try: return e.code, json.loads(t)
        except Exception: return e.code, t
def check(name, ok, detail=""):
    results.append((name, bool(ok), detail)); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  -> {detail}"))
denied = lambda s, b: s in (401, 403) or (isinstance(b, dict) and b.get("code") in ("42501", "PGRST202"))
run = uuid.uuid4().hex[:8]
users = {}
for n in "ABC":
    email = f"barfi-rlstest-{run}-{n.lower()}@example.com"; pw = "T3st-" + uuid.uuid4().hex
    s, b = call("POST", "/auth/v1/admin/users", key=SRK, body={"email": email, "password": pw, "email_confirm": True})
    assert s in (200, 201), (s, b)
    uid = b["id"]; time.sleep(1.1)
    s, b = call("POST", "/auth/v1/token?grant_type=password", body={"email": email, "password": pw})
    assert s == 200, (s, b)
    users[n] = {"id": uid, "jwt": b["access_token"]}
A, B, C = users["A"], users["B"], users["C"]
print("test users created")
TABLES = ["invite_codes", "device_marks", "referrals", "nudges", "entitlements", "league_cohorts", "league_cohort_members", "push_tokens"]
try:
    # ---------- anon ----------
    for t in TABLES:
        s, b = call("GET", f"/rest/v1/{t}?select=*")
        check(f"anon cannot read {t}", denied(s, b) or (s == 200 and b == []), (s, b))
    for fn, args in [("buddy_my_code", {}), ("buddy_preview", {"p_code": "K7M2QX"}), ("buddy_accept", {"p_code": "K7M2QX"}),
                     ("referral_claim", {}), ("buddy_list", {"p_today": "2026-12-19"}), ("buddy_nudge", {"p_to": A["id"]}),
                     ("buddy_inbox", {}), ("league_my_cohort", {"p_week": "2026-12-14"}), ("league_my_result", {"p_week": "2026-12-07"}),
                     ("league_place", {"p_user": A["id"], "p_week": "2026-12-14"}), ("league_assign_cohorts", {}), ("buddy_note_device", {"p_user": A["id"], "p_device": "x" * 32})]:
        s, b = call("POST", f"/rest/v1/rpc/{fn}", body=args)
        check(f"anon cannot call {fn}", denied(s, b), (s, b))
    s, b = call("POST", "/rest/v1/entitlements", body={"user_id": A["id"], "bonus_gems": 999})
    check("anon cannot insert entitlements", denied(s, b), (s, b))

    # ---------- signed in ----------
    s, codeA = call("POST", "/rest/v1/rpc/buddy_my_code", A["jwt"], {"p_device": "device-a-" + "a" * 24})
    check("A gets an invite code", s == 200 and isinstance(codeA, str) and len(codeA) == 6, (s, codeA))
    s, codeC = call("POST", "/rest/v1/rpc/buddy_my_code", C["jwt"], {"p_device": "device-c-" + "c" * 24})
    s, b = call("GET", "/rest/v1/invite_codes?select=*", C["jwt"])
    check("C reads only own invite code", s == 200 and len(b) == 1 and b[0]["user_id"] == C["id"], (s, b))
    s, b = call("GET", "/rest/v1/device_marks?select=*", A["jwt"])
    check("A cannot read device_marks", denied(s, b) or b == [], (s, b))
    for fn, args in [("buddy_note_device", {"p_user": C["id"], "p_device": "y" * 32}), ("league_place", {"p_user": C["id"], "p_week": "2026-12-14"}),
                     ("league_assign_cohorts", {}), ("league_finalize_weeks", {}), ("buddy_are_friends", {"p_a": A["id"], "p_b": C["id"]})]:
        s, b = call("POST", f"/rest/v1/rpc/{fn}", A["jwt"], args)
        check(f"signed-in cannot call internal {fn}", denied(s, b), (s, b))
    s, b = call("POST", "/rest/v1/rpc/buddy_preview", B["jwt"], {"p_code": codeA})
    check("B previews A's invite", s == 200 and b and b[0]["id"] == A["id"] and set(b[0].keys()) == {"id", "display_name", "username", "avatar", "level", "is_me", "already_friends"}, (s, b))
    s, b = call("POST", "/rest/v1/rpc/buddy_accept", A["jwt"], {"p_code": codeA})
    check("A cannot accept own code", s >= 400 and isinstance(b, dict) and b.get("hint") == "self", (s, b))
    s, b = call("POST", "/rest/v1/rpc/buddy_accept", B["jwt"], {"p_code": codeA, "p_device": "device-b-" + "b" * 24})
    check("B accepts A's invite", s == 200 and b == A["id"], (s, b))
    s, b = call("GET", "/rest/v1/referrals?select=*", B["jwt"])
    check("B sees own referral (pending)", s == 200 and len(b) == 1 and b[0]["status"] == "pending", (s, b))
    s, b = call("GET", "/rest/v1/referrals?select=*", C["jwt"])
    check("C cannot see A/B referral", s == 200 and b == [], (s, b))
    # gem self-grant attempts
    s, b = call("POST", "/rest/v1/entitlements", B["jwt"], {"user_id": B["id"], "bonus_gems": 5000})
    check("B cannot insert entitlements", denied(s, b), (s, b))
    s, b = call("PATCH", f"/rest/v1/entitlements?user_id=eq.{B['id']}", B["jwt"], {"bonus_gems": 5000}, headers={"Prefer": "return=representation"})
    check("B cannot update entitlements", denied(s, b) or b == [], (s, b))
    s, b = call("PATCH", f"/rest/v1/referrals?invitee_id=eq.{B['id']}", B["jwt"], {"status": "rewarded"}, headers={"Prefer": "return=representation"})
    check("B cannot update referral status", denied(s, b) or b == [], (s, b))
    s, b = call("POST", "/rest/v1/referrals", C["jwt"], {"invitee_id": C["id"], "inviter_id": A["id"]})
    check("C cannot insert a referral", denied(s, b), (s, b))
    s, b = call("POST", "/rest/v1/rpc/referral_claim", B["jwt"], {"p_device": "device-b-" + "b" * 24})
    check("B claim before a lesson -> pending", s == 200 and b == "pending", (s, b))
    s, b = call("POST", "/rest/v1/rpc/referral_claim", C["jwt"], {})
    check("C claim with no referral -> none", s == 200 and b == "none", (s, b))
    s, b = call("POST", "/rest/v1/lesson_days", B["jwt"], {"user_id": B["id"], "day": "2026-12-19"})
    check("B cannot insert lesson_days directly", denied(s, b), (s, b))
    # nudges
    s, b = call("POST", "/rest/v1/rpc/buddy_nudge", A["jwt"], {"p_to": B["id"]})
    check("A nudges buddy B", s in (200, 204), (s, b))
    s, b = call("POST", "/rest/v1/rpc/buddy_nudge", A["jwt"], {"p_to": B["id"]})
    check("A second nudge same day refused", s >= 400 and b.get("hint") == "already", (s, b))
    s, b = call("POST", "/rest/v1/rpc/buddy_nudge", C["jwt"], {"p_to": A["id"]})
    check("C (not a buddy) cannot nudge A", s >= 400 and b.get("hint") == "not_buddy", (s, b))
    s, b = call("POST", "/rest/v1/nudges", C["jwt"], {"from_id": C["id"], "to_id": A["id"]})
    check("C cannot insert nudges directly", denied(s, b), (s, b))
    s, b = call("GET", "/rest/v1/nudges?select=*", C["jwt"])
    check("C cannot see A->B nudge", s == 200 and b == [], (s, b))
    s, inbox = call("POST", "/rest/v1/rpc/buddy_inbox", B["jwt"], {})
    check("B inbox has A's nudge", s == 200 and len(inbox) == 1 and inbox[0]["from_id"] == A["id"], (s, inbox))
    s, b = call("POST", "/rest/v1/rpc/buddy_inbox_seen", C["jwt"], {"p_ids": [inbox[0]["id"]]})
    s, b = call("POST", "/rest/v1/rpc/buddy_inbox", B["jwt"], {})
    check("C cannot mark B's nudge seen", s == 200 and len(b) == 1, (s, b))
    s, b = call("POST", "/rest/v1/rpc/buddy_list", C["jwt"], {"p_today": "2026-12-19"})
    check("C buddy list empty", s == 200 and b == [], (s, b))
    s, b = call("POST", "/rest/v1/rpc/buddy_list", A["jwt"], {"p_today": "2026-12-19"})
    check("A buddy list = [B]", s == 200 and [x["id"] for x in b] == [B["id"]], (s, b))
    # push tokens
    s, b = call("POST", "/rest/v1/push_tokens", A["jwt"], {"user_id": B["id"], "token": "t" * 40})
    check("A cannot add a push token for B", denied(s, b), (s, b))
    s, b = call("POST", "/rest/v1/push_tokens", A["jwt"], {"user_id": A["id"], "token": "t" * 40})
    check("A can add own push token", s in (200, 201), (s, b))
    s, b = call("GET", "/rest/v1/push_tokens?select=*", B["jwt"])
    check("B cannot read A's push token", s == 200 and b == [], (s, b))
    # league cohorts
    s, b = call("GET", "/rest/v1/league_cohort_members?select=*", C["jwt"])
    check("C reads no one else's league group", s == 200 and all(r["user_id"] == C["id"] for r in b), (s, b))
    s, b = call("GET", "/rest/v1/league_cohorts?select=*", C["jwt"])
    check("C sees no league groups it is not in", s == 200 and b == [], (s, b))
    s, b = call("POST", "/rest/v1/league_cohort_members", C["jwt"], {"user_id": C["id"], "week_start": "2026-12-14", "cohort_id": str(uuid.uuid4())})
    check("C cannot write league groups", denied(s, b), (s, b))
    s, b = call("POST", "/rest/v1/rpc/league_my_cohort", C["jwt"], {"p_week": "1999-01-04"})
    check("league_my_cohort refuses an old week", s >= 400, (s, b))
    # ---------- the prize: only after a finished lesson, once, 200 each ----------
    def sql(q):
        req = urllib.request.Request("https://api.supabase.com/v1/projects/nrtferunhimpklnshqtk/database/query", method="POST",
            data=json.dumps({"query": q}).encode(), headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req) as r: return json.loads(r.read().decode())
    sql(f"insert into public.lesson_days (user_id, day) values ('{B['id']}', current_date) on conflict do nothing")
    s, b = call("POST", "/rest/v1/rpc/referral_claim", B["jwt"], {"p_device": "device-b-" + "b" * 24})
    check("B claim after a lesson -> rewarded", s == 200 and b == "rewarded", (s, b))
    s, b = call("POST", "/rest/v1/rpc/referral_claim", B["jwt"], {"p_device": "device-b-" + "b" * 24})
    check("B claim again -> done (no second prize)", s == 200 and b == "done", (s, b))
    s, b = call("GET", "/rest/v1/entitlements?select=user_id,bonus_gems", B["jwt"])
    check("B sees only own entitlements, 200 bonus gems", s == 200 and len(b) == 1 and b[0]["user_id"] == B["id"] and b[0]["bonus_gems"] == 200, (s, b))
    s, b = call("GET", "/rest/v1/entitlements?select=user_id,bonus_gems", A["jwt"])
    check("A (inviter) got 200 bonus gems", s == 200 and len(b) == 1 and b[0]["bonus_gems"] == 200, (s, b))
    s, b = call("GET", "/rest/v1/entitlements?select=user_id,bonus_gems", C["jwt"])
    check("C sees no one's entitlements", s == 200 and b == [], (s, b))
    s, b = call("POST", "/rest/v1/rpc/buddy_accept", C["jwt"], {"p_code": codeA, "p_device": "device-b-" + "b" * 24})
    sql(f"insert into public.lesson_days (user_id, day) values ('{C['id']}', current_date) on conflict do nothing")
    s, b = call("POST", "/rest/v1/rpc/referral_claim", C["jwt"], {"p_device": "device-b-" + "b" * 24})
    check("C on B's (already rewarded) device -> blocked", s == 200 and b == "blocked", (s, b))
    s, b = call("GET", "/rest/v1/entitlements?select=user_id,bonus_gems", C["jwt"])
    check("C got no gems", s == 200 and b == [], (s, b))
    json.dump({"A": A["id"], "B": B["id"], "C": C["id"], "codeA": codeA}, open("/tmp/rls_users.json", "w"))
finally:
    json.dump({"users": {k: v["id"] for k, v in users.items()}}, open("/tmp/rls_cleanup.json", "w"))
print(f"\n{sum(r[1] for r in results)}/{len(results)} checks passed")
