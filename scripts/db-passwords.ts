import { hashPassword } from "../src/lib/password";
import { accounts, seedPassword } from "../src/lib/seed";
import { connect } from "./db";

/** Sets the passwords in .env.seed on the initial accounts and signs them out everywhere. Nothing else changes. */
async function main() {
  const hashes = await Promise.all(accounts.map((account) => hashPassword(seedPassword(account.role))));
  const client = await connect();
  try {
    await client.query("begin");
    let updated = 0;
    for (const [index, account] of accounts.entries()) {
      updated += (await client.query("update users set password_hash = $1 where id = $2 and email = $3", [hashes[index], account.id, account.email])).rowCount ?? 0;
    }
    const sessions = await client.query("delete from sessions where user_id = any($1)", [accounts.map((account) => account.id)]);
    await client.query("commit");
    console.log(`Contraseñas cambiadas: ${updated} cuentas. Sesiones cerradas: ${sessions.rowCount}.`);
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => { console.error(error); process.exit(1); });
