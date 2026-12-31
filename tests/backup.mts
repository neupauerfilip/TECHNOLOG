import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProjectStore } from "../src/storage/projects.mts";
import {
  saveRevisionOrConflict,
  pendingConflicts,
} from "../src/storage/conflicts.mts";
import { saveDraft, readDraft } from "../src/storage/drafts.mts";
import {
  exportProjects,
  previewProjects,
  restoreProjects,
} from "../src/storage/backup.mts";
const dir = mkdtempSync(join(tmpdir(), "TECH přenos-"));
const source = new DatabaseSync(join(dir, "source.sqlite"));
const target = new DatabaseSync(join(dir, "target.sqlite"));
const all = join(dir, "full.techbackup");
const part = join(dir, "select.techbackup");
const safety = join(dir, "before.techbackup");
const a = readFileSync("fixtures/v32-45.tech"),
  b = readFileSync("fixtures/v32-46.tech");
const pick = { source: "Páka", target: "Páka" };
try {
  for (const db of [source, target]) createProjectStore(db);
  assert.throws(() => createProjectStore(source), /NOT_EMPTY/);
  const insert = source.prepare("INSERT INTO projects VALUES(?,?)");
  insert.run("Páka", a);
  insert.run("Díl", b);
  assert.equal(saveRevisionOrConflict(source, "Páka", 1, b).kind, "revision");
  assert.equal(saveRevisionOrConflict(source, "Páka", 1, a).kind, "conflict");
  assert.ok(
    saveDraft(source, {
      project: "Páka",
      session: "s",
      base: 2,
      sequence: 7,
      archive: a,
    }),
  );
  exportProjects(source, all);
  exportProjects(source, part, ["Páka"]);
  assert.throws(() => exportProjects(source, all), { code: "EEXIST" });
  const full = previewProjects(target, all);
  assert.equal(full.projects.length, 2);
  const preview = previewProjects(target, part);
  assert.deepEqual(preview.projects, [
    { name: "Páka", versions: 2, drafts: 1, conflicts: 1, exists: false },
  ]);
  assert.throws(
    () => restoreProjects(target, all, preview.hash, [pick]),
    /PREVIEW_REQUIRED/,
  );
  restoreProjects(
    target,
    all,
    full.hash,
    full.projects.map(({ name }) => ({ source: name, target: name })),
  );
  assert.deepEqual(Buffer.from(readDraft(target, "Páka", "s")!.archive), a);
  assert.equal(pendingConflicts(target, "Páka").length, 1);
  const check = join(dir, "again.techbackup");
  exportProjects(target, check);
  assert.deepEqual(readFileSync(check), readFileSync(all));
  assert.ok(previewProjects(target, part).projects[0]?.exists);
  assert.throws(
    () => restoreProjects(target, part, preview.hash, [pick]),
    /PROJECT_EXISTS/,
  );
  restoreProjects(target, part, preview.hash, [{ ...pick, target: "Kopie" }]);
  const replace = { source: "Díl", target: "Páka", replace: true };
  assert.throws(
    () => restoreProjects(target, all, full.hash, [replace]),
    /PROJECT_EXISTS/,
  );
  assert.throws(
    () => restoreProjects(target, all, full.hash, [replace], part),
    { code: "EEXIST" },
  );
  assert.throws(
    () =>
      restoreProjects(
        target,
        all,
        full.hash,
        [replace, { source: "missing", target: "failed" }],
        join(dir, "rollback.techbackup"),
      ),
    /UNKNOWN_PROJECT/,
  );
  assert.equal(readDraft(target, "Páka", "s")?.sequence, 7);
  restoreProjects(target, all, full.hash, [replace], safety);
  assert.equal(readDraft(target, "Páka", "s"), null);
  assert.deepEqual(readFileSync(safety), readFileSync(part));
  restoreProjects(target, safety, preview.hash, [
    { ...pick, target: "Obnoveno" },
  ]);
  assert.equal(readDraft(target, "Obnoveno", "s")?.sequence, 7);
  for (const invalid of [
    readFileSync(all).subarray(0, -1),
    readFileSync(all, "utf8").replace("PROJECTS/1", "PROJECTS/2"),
  ]) {
    const path = join(dir, "broken.techbackup");
    writeFileSync(path, invalid);
    assert.throws(() => previewProjects(target, path), /INVALID_BACKUP/);
  }
  console.log("PROJECT BACKUP TRANSFER ROLLBACK OK");
} finally {
  source.close();
  target.close();
  rmSync(dir, { recursive: true, force: true });
}
