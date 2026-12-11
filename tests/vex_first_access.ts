/**
 * Integration checks for the one-time Master initialization, against the connected backend.
 * Uses random temporary accounts and restores the uninitialized state afterwards.
 * Refuses to run on a platform that already has a Master or any account.
 * Run: VEX_ALLOW_BOOTSTRAP_TEST=1 bun tests/vex_first_access.ts
 * Needs server-only backend credentials. Reopening initialization afterwards is owner-only:
 * the script prints the statement the database owner must run.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { completeInitialMaster, prepareInitialMaster } from "@/features/auth/bootstrap.server";

const URL_ = process.env["SUPABASE_URL"]!;
const PUBLIC = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
let failures = 0;
function check(ok: boolean, label: string) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}: ${label}`);
}
function anon(): SupabaseClient {
  return createClient(URL_, PUBLIC, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}
const pass = () => randomBytes(24).toString("base64url") + "aA1!";
const mail = () => `vex-test-${randomUUID().replace(/-/g, "")}@example.com`;
async function usersWith(email: string) {
  const list = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (list.error) throw list.error;
  return list.data.users.filter((u) => u.email === email);
}
async function masters() {
  const r = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "master");
  if (r.error) throw r.error;
  return r.data.map((x) => x.user_id);
}
async function state() {
  const r = await supabaseAdmin.from("platform_state").select("*").single();
  if (r.error) throw r.error;
  return r.data;
}
/** Follows a real single-use recovery link (without sending e-mail) and sets a password. */
async function recoverAndSetPassword(email: string, password: string) {
  const link = await supabaseAdmin.auth.admin.generateLink({ type: "recovery", email });
  if (link.error) throw link.error;
  const client = anon();
  const token_hash = link.data.properties.hashed_token;
  const session = await client.auth.verifyOtp({ token_hash, type: "recovery" });
  if (session.error) throw session.error;
  const updated = await client.auth.updateUser({ password });
  if (updated.error) throw updated.error;
  const reuse = await anon().auth.verifyOtp({ token_hash, type: "recovery" });
  const token = session.data.session!.access_token;
  const amr: unknown = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString())["amr"];
  return { client, amr, linkIsSingleUse: Boolean(reuse.error) };
}

const LINK = [{ method: "recovery" }];
const created: string[] = [];
const workspaces: string[] = [];
let testMaster: string | null = null;

async function main() {
  if (process.env["VEX_ALLOW_BOOTSTRAP_TEST"] !== "1") throw new Error("set VEX_ALLOW_BOOTSTRAP_TEST=1");
  const before = await state();
  const existing = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1 });
  if (before.status !== "not_initialized" || (await masters()).length || existing.data.users.length)
    throw new Error("refusing to run: platform already has accounts or a Master");

  const owner = mail();
  const other = mail();

  // 2 — different e-mail cannot start provisioning
  check((await prepareInitialMaster(other, owner)) === false, "2a other e-mail does not open first access");
  check((await usersWith(other)).length === 0, "2b no account is created for another e-mail");
  check((await prepareInitialMaster(owner, undefined)) === false, "2c nobody is authorized while the e-mail is not configured");

  // 1 — authorized e-mail, no Master
  check((await prepareInitialMaster(owner.toUpperCase(), owner)) === true, "1a authorized e-mail opens first access");
  const ownerUsers = await usersWith(owner);
  check(ownerUsers.length === 1, "1b the owner account was created by the backend");
  const ownerId = ownerUsers[0]!.id;
  created.push(ownerId);
  check((await masters()).length === 0, "1c requesting the link alone grants nothing");
  check((await completeInitialMaster(ownerId, owner, LINK)) === false, "1d Master is not granted before the owner signs in through the link");

  // 4 — repetition / concurrency of the request
  const repeat = await Promise.all([1, 2, 3].map(() => prepareInitialMaster(owner, owner)));
  check(repeat.every(Boolean) && (await usersWith(owner)).length === 1, "4 repeated and parallel requests keep a single account");

  // common user
  const otherPassword = pass();
  const made = await supabaseAdmin.auth.admin.createUser({ email: other, password: otherPassword, email_confirm: true });
  if (made.error) throw made.error;
  const otherId = made.data.user.id;
  created.push(otherId);
  check((await completeInitialMaster(otherId, owner, LINK)) === false, "2d another signed-in account cannot become Master");

  // 3 + 5 — owner follows the link, sets the password, completion runs twice at once
  const ownerPassword = pass();
  const ownerSession = await recoverAndSetPassword(owner, ownerPassword);
  check(ownerSession.linkIsSingleUse, "3a the password link cannot be used twice");
  console.log("INFO: link session methods =", JSON.stringify(ownerSession.amr));
  check((await completeInitialMaster(ownerId, owner, [{ method: "password" }])) === false, "3d a password-typed session cannot complete first access");
  check((await masters()).length === 0, "3e no Master before the valid completion");
  const race = await Promise.all([completeInitialMaster(ownerId, owner, ownerSession.amr), completeInitialMaster(ownerId, owner, ownerSession.amr)]);
  testMaster = ownerId;
  check(race.filter(Boolean).length === 1, "5a two simultaneous completions: exactly one succeeds");
  const afterMasters = await masters();
  check(afterMasters.length === 1 && afterMasters[0] === ownerId, "5b exactly one Master exists in the database");
  const st = await state();
  check(st.status === "initialized" && st.master_user_id === ownerId, "3b platform state is initialized for the owner");
  const login = anon();
  const signed = await login.auth.signInWithPassword({ email: owner, password: ownerPassword });
  const im = await login.rpc("is_master");
  check(!signed.error && im.data === true, "3c owner signs in with the new password and the backend reports Master");

  // 6 — closed after initialization
  check((await prepareInitialMaster(other, other)) === false, "6a first access no longer opens, even if the configured e-mail changed");
  check((await prepareInitialMaster(owner, owner)) === false, "6b first access no longer opens for the owner either");
  check((await completeInitialMaster(otherId, other, LINK)) === false, "6c another account cannot be promoted after initialization");
  const late = mail();
  check((await prepareInitialMaster(late, late)) === false && (await usersWith(late)).length === 0, "6d no account is created after initialization");
  check((await masters()).length === 1, "6e still exactly one Master");

  // 7 — normal recovery keeps working
  const newPassword = pass();
  const otherSession = await recoverAndSetPassword(other, newPassword);
  check((await completeInitialMaster(otherId, other, otherSession.amr)) === false, "7c a real recovery by another user after initialization grants nothing");
  const user = anon();
  const userLogin = await user.auth.signInWithPassword({ email: other, password: newPassword });
  const oldLogin = await anon().auth.signInWithPassword({ email: other, password: otherPassword });
  check(!userLogin.error && Boolean(oldLogin.error), "7a existing user recovers the password and signs in with the new one");
  check((await user.rpc("is_master")).data === false, "7b recovering a password does not grant Master");

  // 8 — self-elevation through the Data API as a common user
  const ins = await user.from("user_roles").insert({ user_id: otherId, role: "master" });
  const upd = await user.from("user_roles").update({ role: "master" }).eq("user_id", otherId).select();
  const rpc1 = await user.rpc("complete_initial_master", { p_user_id: otherId, p_authorized_email: other });
  const rpc2 = await user.rpc("mark_initial_master_requested");
  const read = await user.from("platform_state").select("*");
  const write = await user.from("platform_state").update({ status: "not_initialized" }).eq("id", true).select();
  check(Boolean(ins.error) && (upd.data?.length ?? 0) === 0, "8a common user cannot write a Master role");
  check(Boolean(rpc1.error) && Boolean(rpc2.error), "8b common user cannot call the provisioning operations");
  check(Boolean(read.error) || (read.data?.length ?? 0) === 0, "8c common user cannot read the platform state");
  check(Boolean(write.error) || (write.data?.length ?? 0) === 0, "8d common user cannot reset the platform state");
  const anonRpc = await anon().rpc("complete_initial_master", { p_user_id: otherId, p_authorized_email: other });
  check(Boolean(anonRpc.error), "8e visitors cannot call the provisioning operations");
  check((await masters()).length === 1 && (await user.rpc("is_master")).data === false, "8f Master unchanged after the attempts");

  // 10 — Workspace suspension/deletion leaves the Master untouched
  const ws = await supabaseAdmin.from("workspaces").insert({ name: "VEX teste", slug: `vex-test-${randomUUID().slice(0, 8)}` }).select("id").single();
  if (ws.error) throw ws.error;
  workspaces.push(ws.data.id);
  await supabaseAdmin.from("workspaces").update({ status: "suspended" }).eq("id", ws.data.id);
  const afterSuspend = (await login.rpc("is_master")).data === true;
  await supabaseAdmin.from("workspaces").delete().eq("id", ws.data.id);
  const afterDelete = (await login.rpc("is_master")).data === true;
  const final = await state();
  check(afterSuspend && afterDelete && final.status === "initialized" && final.master_user_id === ownerId, "10 suspending or deleting a Workspace does not change the Master");
}

try {
  await main();
} catch (error) {
  failures++;
  console.error("ERROR:", error instanceof Error ? error.message : error);
} finally {
  for (const id of workspaces) await supabaseAdmin.from("workspaces").delete().eq("id", id);
  for (const id of created) await supabaseAdmin.auth.admin.deleteUser(id);
  // Only the database owner can reopen initialization; nothing in the app or backend code can.
  const sql = testMaster
    ? `update public.platform_state set status='not_initialized', master_user_id=null, initialized_at=null, init_requested_at=null where master_user_id='${testMaster}';`
    : "update public.platform_state set init_requested_at=null where status='not_initialized';";
  console.log("OWNER CLEANUP SQL:", sql);
  const left = await state();
  console.log(`CLEANUP: status=${left.status}, masters=${(await masters()).length}`);
}
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
