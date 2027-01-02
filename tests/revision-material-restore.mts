import { hasLibrary, initLibrary } from "../src/storage/library.mts";
import {
  initMaterialStore,
  verifyMaterialHistory,
} from "../src/storage/material.mts";
import { validateReference } from "../src/core/library.mts";
import { backup, DatabaseSync } from "node:sqlite";
import { existsSync, linkSync, mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { createProjectStore } from "../src/storage/projects.mts";
import { readDraft } from "../src/storage/drafts.mts";
import { decodeMaterialSnapshot } from "../src/core/material-snapshot.mts";
import { createTestBindings } from "./revision-material-store.mts";

function schema(db: DatabaseSync) {
  return JSON.stringify(
    db
      .prepare(
        "SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name",
      )
      .all(),
  );
}

/** Přijímá jen přesný testovací model s úplnou knihovnou nebo bez ní. Kontroluje i neaktivní revize. */
function inspect(path: string) {
  const db = new DatabaseSync(path, { readOnly: true });
  const model = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA trusted_schema=OFF");
    createProjectStore(model);
    const library = !!db
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE name='library_meta' AND type='table'",
      )
      .get();
    if (library) {
      initLibrary(model);
      initMaterialStore(model);
    }
    createTestBindings(model);
    if (
      db.prepare("PRAGMA user_version").get()?.user_version !== 4 ||
      schema(db) !== schema(model)
    )
      throw Error("UNKNOWN_SCHEMA");
    if (
      db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").get()
    )
      throw Error("DAMAGED_DATABASE");
    if (
      db
        .prepare(
          "SELECT project FROM revisions GROUP BY project HAVING max(revision)<>count(*)+1",
        )
        .get() ||
      db
        .prepare(
          `SELECT 1 FROM (SELECT project,base FROM drafts UNION ALL SELECT project,base FROM conflicts) item
 WHERE base>1 AND NOT EXISTS(SELECT 1 FROM revisions WHERE project=item.project AND revision=item.base)`,
        )
        .get()
    )
      throw Error("PROJECT_HISTORY");
    if (
      db
        .prepare(
          `SELECT 1 FROM revisions LEFT JOIN revision_material USING(project,revision) WHERE state IS NULL
 UNION ALL SELECT 1 FROM projects p LEFT JOIN project_material m ON p.name=m.project WHERE m.state IS NULL
 UNION ALL SELECT 1 FROM conflicts LEFT JOIN conflict_material USING(id) WHERE state IS NULL
 UNION ALL SELECT 1 FROM drafts d LEFT JOIN draft_material m USING(project,session) WHERE m.state IS NULL OR d.sequence<>m.sequence LIMIT 1`,
        )
        .get()
    )
      throw Error("MATERIAL_BINDING_MISSING");
    if (library) {
      if (!hasLibrary(db)) throw Error("LIBRARY_SCHEMA");
      let last: unknown,
        expected = 0;
      for (const row of db
        .prepare(
          "SELECT id,revision,data FROM library_sources ORDER BY id,revision",
        )
        .iterate()) {
        if (last !== row.id) {
          last = row.id;
          expected = 0;
        }
        if (row.revision !== ++expected) throw Error("REFERENCE_HISTORY");
        validateReference(JSON.parse(String(row.data)));
      }
      verifyMaterialHistory(db);
    }
    for (const row of db
      .prepare("SELECT project,session FROM drafts")
      .iterate())
      readDraft(db, String(row.project), String(row.session));
    for (const row of db
      .prepare(
        `SELECT CAST(snapshot AS BLOB) AS bytes FROM (
 SELECT snapshot FROM revision_material UNION ALL SELECT snapshot FROM project_material
 UNION ALL SELECT snapshot FROM conflict_material UNION ALL SELECT snapshot FROM draft_material
 ) WHERE snapshot IS NOT NULL`,
      )
      .iterate()) {
      try {
        const json = new TextDecoder("utf-8", {
          fatal: true,
          ignoreBOM: true,
        }).decode(row.bytes as Uint8Array);
        decodeMaterialSnapshot(json);
      } catch (cause) {
        throw Error("DAMAGED_MATERIAL_SNAPSHOT", { cause });
      }
    }
  } finally {
    model.close();
    db.close();
  }
}

/** Zveřejní teprve prověřený obraz SQLite, bez přepsání existujícího cíle. Pouze pro testy. */
export async function restoreTestImage(source: string, target: string) {
  const dir = mkdtempSync(join(dirname(target), ".restore-test-"));
  const image = join(dir, "candidate.sqlite");
  try {
    const reader = new DatabaseSync(source, { readOnly: true });
    try {
      await backup(reader, image);
    } finally {
      reader.close();
    }
    inspect(image);
    if (["-wal", "-shm", "-journal"].some((s) => existsSync(target + s)))
      throw Error("DATABASE_SIDECAR");
    linkSync(image, target);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
