import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  backupMaterialDatabase,
  restoreDatabase,
  restoreProfileDatabase,
} from "../src/storage/database-backup.mts";

/** Přečte všechny řádky z vlastního testovacího schématu včetně archivů a zdrojů. */
function contents(db: DatabaseSync) {
  return db
    .prepare("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name")
    .all()
    .map(({ name }) => [
      name,
      db
        .prepare('SELECT * FROM "' + String(name).replaceAll('"', '""') + '"')
        .all(),
    ]);
}

/** Ověří přenos celé pracovní databáze s nevyřešenými konflikty.
 * @param db - Zkušební databáze s knihovnou, koncepty a historií.
 * @param folder - Dočasný adresář oddělený od skutečných profilů.
 * @returns Cesta k obnovené databázi, ve které bude test řešit konflikty.
 */
export async function verifyMaterialBackup(db: DatabaseSync, folder: string) {
  const profile = join(folder, "Obnovený profil");
  mkdirSync(profile);
  const archive = join(folder, "Projekty.techbackup"),
    target = join(profile, "projects.sqlite"),
    bad = join(folder, "bad.techbackup");
  const before = contents(db);
  const summary = await backupMaterialDatabase(db, archive);
  assert.deepEqual(summary, { library: true, projects: 1 });
  const original = readFileSync(archive);
  const header = Buffer.from("TECHNOLOG-DATABASE/2\n");
  assert.deepEqual(original.subarray(0, header.length), header);
  assert.deepEqual(
    original.subarray(-32),
    createHash("sha256").update(original.subarray(0, -32)).digest(),
  );
  await assert.rejects(backupMaterialDatabase(db, archive), { code: "EEXIST" });
  await assert.rejects(restoreDatabase(archive, target), /BACKUP_FORMAT/);
  const corrupted = Buffer.from(original);
  corrupted[header.length + 12] = corrupted[header.length + 12]! ^ 1;
  const unknown = Buffer.from(original);
  unknown.write("TECHNOLOG-DATABASE/3\n");
  const checksum = Buffer.from(original);
  checksum[checksum.length - 1] = checksum.at(-1)! ^ 1;
  for (const [bytes, reason] of [
    [unknown, /BACKUP_FORMAT/],
    [corrupted, /BACKUP_CHECKSUM/],
    [checksum, /BACKUP_CHECKSUM/],
    [header, /TRUNCATED_DATABASE/],
  ] as const) {
    writeFileSync(bad, bytes);
    await assert.rejects(restoreProfileDatabase(bad, target), reason);
    assert.deepEqual(readdirSync(profile), []);
  }
  for (const [index, [sql, reason]] of (
    [
      ["DELETE FROM conflict_material", /MATERIAL_BINDING_MISSING/],
      ["CREATE VIEW unexpected AS SELECT * FROM revisions", /UNKNOWN_SCHEMA/],
      ["PRAGMA user_version=9", /UNKNOWN_SCHEMA/],
      [
        "UPDATE draft_material SET snapshot='{}' WHERE state='selected'",
        /DAMAGED_MATERIAL_SNAPSHOT/,
      ],
    ] as const
  ).entries()) {
    const file = join(folder, "invalid-profile-" + index + ".sqlite");
    writeFileSync(file, original.subarray(header.length, -32));
    const copy = new DatabaseSync(file);
    try {
      copy.exec("PRAGMA journal_mode=DELETE; " + sql);
      await assert.rejects(
        backupMaterialDatabase(copy, join(profile, "bad.techbackup")),
        reason,
      );
    } finally {
      copy.close();
    }
    const body = Buffer.concat([header, readFileSync(file)]);
    writeFileSync(
      bad,
      Buffer.concat([body, createHash("sha256").update(body).digest()]),
    );
    await assert.rejects(restoreProfileDatabase(bad, target), reason);
    assert.deepEqual(readdirSync(profile), []);
  }
  const abort = AbortSignal.abort();
  await assert.rejects(restoreProfileDatabase(archive, target, abort), {
    name: "AbortError",
  });
  assert.equal(existsSync(target), false);
  assert.deepEqual(await restoreProfileDatabase(archive, target), summary);
  const bytes = readFileSync(target);
  await assert.rejects(restoreProfileDatabase(archive, target), {
    code: "EEXIST",
  });
  assert.deepEqual(readFileSync(target), bytes);
  const restored = new DatabaseSync(target, { readOnly: true });
  try {
    assert.deepEqual(contents(restored), before);
  } finally {
    restored.close();
  }
  assert.deepEqual(contents(db), before);
  assert.deepEqual(readFileSync(archive), original);
  console.log(
    "MATERIAL BACKUP V2 OK · full profile, checksum, versions, schema, no overwrite",
  );
  return target;
}
