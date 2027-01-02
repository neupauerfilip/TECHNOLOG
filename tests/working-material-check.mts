import {
  backupMaterialDatabase,
  restoreProfileDatabase,
} from "../src/storage/database-backup.mts";
import { verifyMaterialBackup } from "./material-backup.mts";
import assert from "node:assert/strict";
import { DatabaseSync, backup } from "node:sqlite";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  pendingConflicts,
  stageRevisionOrConflict,
  stageConflictCopy,
} from "../src/storage/conflicts.mts";
import { readDraft } from "../src/storage/drafts.mts";
import { decodeMaterialSnapshot } from "../src/core/material-snapshot.mts";
import { readTestRevision } from "./revision-material-store.mts";
import { restoreTestImage } from "./revision-material-restore.mts";
import {
  saveWorkingDraft,
  saveWorkingVersion,
  copyWorkingConflict,
} from "./working-material.mts";

/** Dvě připojení ke kopii společné knihovny, záloha a vyřešení konfliktů po restartu.
 * @param folder - Dočasný adresář testu.
 * @param source - Společná databáze se čtyřmi revizemi.
 * @param old - Starší výběr materiálu jako JSON.
 * @param current - Novější výběr materiálu jako JSON.
 * @throws Při porušení shody archivu a výběru či selhání SQLite.
 */
export async function verifyWorkingMaterials(
  folder: string,
  source: DatabaseSync,
  old: string,
  current: string,
) {
  const path = join(folder, "working.sqlite"),
    target = join(folder, "working-restored.sqlite");
  await backup(source, path);
  const a = {
    project: "TEST",
    session: "A",
    base: 4,
    sequence: 1,
    archive: readFileSync("fixtures/v32-45.tech"),
  };
  const b = {
    ...a,
    session: "B",
    archive: readFileSync("fixtures/v32-46.tech"),
  };
  const db = new DatabaseSync(path),
    other = new DatabaseSync(path);
  let profile: string;
  let selected: string, empty: string;
  try {
    assert.throws(
      () => stageRevisionOrConflict(db, a.project, 4, a.archive),
      /TRANSACTION_REQUIRED/,
    );
    assert.throws(
      () => stageConflictCopy(db, "x", "x"),
      /TRANSACTION_REQUIRED/,
    );
    assert.ok(saveWorkingDraft(db, a, null));
    assert.ok(saveWorkingDraft(other, b, current));
    assert.ok(saveWorkingDraft(db, { ...a, sequence: 2 }, old));
    assert.ok(saveWorkingDraft(other, { ...b, sequence: 2 }, null));
    assert.equal(
      saveWorkingDraft(other, { ...a, archive: b.archive }, current),
      false,
    );
    assert.equal(
      saveWorkingDraft(db, { ...b, sequence: 3, base: 3 }, old),
      false,
    );
    assert.throws(
      () =>
        saveWorkingDraft(db, { ...a, sequence: 3, archive: b.archive }, "{}"),
      /SNAPSHOT_FORMAT/,
    );
    assert.deepEqual(saveWorkingVersion(db, a, current), {
      kind: "revision",
      revision: 5,
    });
    assert.throws(() => saveWorkingVersion(other, b, "{}"), /SNAPSHOT_FORMAT/);
    assert.deepEqual(pendingConflicts(db, "TEST"), []);
    const left = saveWorkingVersion(other, b, old),
      right = saveWorkingVersion(db, a, null);
    if (left.kind !== "conflict" || right.kind !== "conflict") assert.fail();
    selected = left.id;
    empty = right.id;
    profile = await verifyMaterialBackup(db, folder);
    const errors = [
      ["DELETE FROM project_material", /MATERIAL_BINDING_MISSING/],
      ["DELETE FROM conflict_material", /MATERIAL_BINDING_MISSING/],
      ["DELETE FROM draft_material", /MATERIAL_BINDING_MISSING/],
      ["UPDATE draft_material SET sequence=99", /MATERIAL_BINDING_MISSING/],
      [
        "UPDATE draft_material SET snapshot='{}' WHERE state='selected'",
        /DAMAGED_MATERIAL_SNAPSHOT/,
      ],
      [
        "UPDATE conflict_material SET snapshot='{}' WHERE state='selected'",
        /DAMAGED_MATERIAL_SNAPSHOT/,
      ],
    ] as const;
    for (const [i, [sql, error]] of errors.entries()) {
      const bad = join(folder, "working-bad" + i + ".sqlite");
      await backup(db, bad);
      const writer = new DatabaseSync(bad);
      try {
        writer.exec(sql);
      } finally {
        writer.close();
      }
      await assert.rejects(restoreTestImage(bad, target), error);
      assert.equal(existsSync(target), false);
    }
  } finally {
    other.close();
    db.close();
  }
  const restored = new DatabaseSync(profile);
  const final = join(folder, "resolved.techbackup");
  try {
    for (const [draft, json] of [
      [a, old],
      [b, null],
    ] as const) {
      const data = readDraft(restored, "TEST", draft.session)!;
      assert.equal(data.sequence, 2);
      assert.deepEqual(Buffer.from(data.archive), draft.archive);
      const row = restored
        .prepare("SELECT * FROM draft_material WHERE project=? AND session=?")
        .get("TEST", draft.session)!;
      assert.equal(row.snapshot, json);
      assert.equal(row.state, json ? "selected" : "none");
    }
    assert.throws(
      () => copyWorkingConflict(restored, selected, "TEST"),
      /UNIQUE/,
    );
    restored.exec(
      "CREATE TEMP TRIGGER fail_copy BEFORE INSERT ON project_material BEGIN SELECT RAISE(ABORT,'COPY_WRITE'); END",
    );
    assert.throws(
      () => copyWorkingConflict(restored, selected, "Kopie"),
      /COPY_WRITE/,
    );
    restored.exec("DROP TRIGGER fail_copy");
    assert.equal(pendingConflicts(restored, "TEST").length, 2);
    copyWorkingConflict(restored, selected, " Kopie ");
    copyWorkingConflict(restored, empty, "Další");
    assert.deepEqual(pendingConflicts(restored, "TEST"), []);
    await backupMaterialDatabase(restored, final);
  } finally {
    restored.close();
  }
  const reopened = join(folder, "resolved-read.sqlite");
  assert.deepEqual(await restoreProfileDatabase(final, reopened), {
    library: true,
    projects: 3,
  });
  const reader = new DatabaseSync(reopened, { readOnly: true });
  try {
    assert.deepEqual(readTestRevision(reader, "Kopie", 1), {
      archive: b.archive,
      state: "selected",
      material: decodeMaterialSnapshot(old),
    });
    assert.deepEqual(readTestRevision(reader, "Další", 1), {
      archive: a.archive,
      state: "none",
      material: null,
    });
    assert.deepEqual(readTestRevision(reader, "TEST", 5), {
      archive: a.archive,
      state: "selected",
      material: decodeMaterialSnapshot(current),
    });
  } finally {
    reader.close();
  }
  console.log(
    "WORKING MATERIAL OK · two connections, drafts, conflict copies, rollback, restore, 6 damaged images",
  );
}
