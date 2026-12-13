import assert from "node:assert/strict";
import { test } from "node:test";
import { localSupabase } from "../fixtures/supabase";

test("Supabase M0 enforces signup, grants, exact settings and active-owner access", async (t) => {
  const { anonymous, provision, sql } = localSupabase();
  const guest = anonymous();

  await t.test("public signup and anonymous Data API are denied", async () => {
    const signup = await guest.auth.signUp({ email: "signup-forbidden@example.com", password: "OnlyARejectedTestPassword1!" });
    assert.equal(signup.error?.code, "signup_disabled");
    assert.ok((await guest.from("profiles").select()).error);
    assert.ok((await guest.rpc("get_my_account")).error);
  });

  const owner = await provision("Pemilik Uji");
  t.after(owner.remove);
  const other = await provision();
  t.after(other.remove);
  const ownerClient = anonymous();
  const otherClient = anonymous();
  const ownerLogin = await ownerClient.auth.signInWithPassword({ email: owner.email, password: owner.password });
  assert.equal(ownerLogin.error, null);
  const jwt = ownerLogin.data.session!.access_token;
  assert.equal((await otherClient.auth.signInWithPassword({ email: other.email, password: other.password })).error, null);

  await t.test("authenticated callers can only read the active owner's allowed fields", async () => {
    assert.deepEqual((await ownerClient.from("profiles").select("user_id")).data, [{ user_id: owner.id }]);
    assert.deepEqual((await otherClient.from("profiles").select("user_id")).data, []);
    assert.deepEqual((await otherClient.from("financial_settings").select("user_id")).data, []);
    assert.equal((await otherClient.rpc("get_my_account")).data, null);
    assert.ok((await otherClient.rpc("save_my_settings", { changes: { payday: 30 } })).error);
    assert.ok((await ownerClient.from("profiles").update({ state: "disabled" }).eq("user_id", owner.id)).error);
    assert.ok((await ownerClient.from("financial_settings").select("salary_idr")).error);
    assert.ok((await ownerClient.from("audit_logs").select()).error);
    assert.throws(() => sql(`insert into public.profiles (user_id, display_name) values ('${other.id}', 'Akun Kedua')`), /profiles_single_owner/);
  });

  await t.test("RPCs retain exact IDR strings and enforce draft progression", async () => {
    const defaults = await ownerClient.rpc("get_my_account");
    assert.equal(defaults.data.settings.openingMoneyIdr, "6000000");
    assert.equal(defaults.data.settings.payday, null);
    const update = await ownerClient.rpc("save_my_settings", { changes: { salaryIdr: "9007199254740993", payday: 31 } });
    assert.equal(update.error, null);
    assert.equal(update.data.settings.salaryIdr, "9007199254740993");
    assert.equal(update.data.settings.maximumMonthlyIncomeIdr, "9007199256940993");
    assert.ok((await ownerClient.rpc("save_my_settings", { changes: { salaryIdr: 123 } })).error);
    const advanced = await ownerClient.rpc("save_my_onboarding", { changes: {}, next_step: 1 });
    assert.equal(advanced.error, null);
    assert.equal(advanced.data.onboarding.step, 1);
    assert.ok((await ownerClient.rpc("save_my_onboarding", { changes: {}, next_step: 5, complete: true })).error);
    assert.equal(sql("select count(*) from public.ledger_entries"), "0");
    assert.equal(sql("select count(*) from public.audit_logs where action = 'settings.updated'"), "1");
  });

  await t.test("disabled and deleting states fence an unexpired JWT", async () => {
    for (const state of ["disabled", "deleting"]) {
      sql(`update public.profiles set state = '${state}' where user_id = '${owner.id}'`);
      assert.equal((await ownerClient.auth.getUser(jwt)).error, null);
      assert.deepEqual((await ownerClient.from("profiles").select("user_id")).data, []);
      assert.deepEqual((await ownerClient.from("financial_settings").select("user_id")).data, []);
      assert.equal((await ownerClient.rpc("get_my_account")).data, null);
      assert.ok((await ownerClient.rpc("save_my_settings", { changes: { payday: 30 } })).error);
      assert.ok((await ownerClient.rpc("record_my_auth_event", { event: "auth.login" })).error);
    }
  });
});
