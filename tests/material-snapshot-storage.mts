import { verifySharedMaterial } from "./shared-material.mts";
import { verifyRevisionMaterial } from "./revision-material.mts";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProjectStore } from "../src/storage/projects.mts";
import { initLibrary, saveReference } from "../src/storage/library.mts";
import { initMaterialStore, saveMaterial } from "../src/storage/material.mts";
import { executeProject } from "../src/storage/project-commands.mts";
import { personalCitation } from "../src/core/library.mts";
import { decodeMaterialSnapshot } from "../src/core/material-snapshot.mts";
import type { MaterialCard } from "../src/core/material.mts";

const folder = mkdtempSync(join(tmpdir(), "TECH snímek-"));
const path = join(folder, "test.sqlite"),
  copy = join(folder, "výběr.json");
const id = "personal:sheet",
  sourceId = "personal:table";
function capture(revision: number) {
  const result = executeProject(path, {
    kind: "materialSnapshot",
    selection: {
      id,
      revision,
      properties: ["Rm", "Z"],
      query: { state: "X", size: { kind: "thickness", mm: 2 } },
    },
  });
  if (typeof result !== "string") throw Error("NO_SNAPSHOT");
  return result;
}
const ref = personalCitation({
  code: "TEST",
  title: "Původní",
  publisher: "Škola",
  year: "2020",
  edition: "A",
  area: "01",
  url: "",
});
function card(revision: number): MaterialCard {
  return {
    name: "TEST " + revision,
    designations: [],
    records: [
      {
        property: "Rm",
        unit: "MPa",
        value: { kind: "experimental", amount: revision },
        scope: { state: "X" },
        source: { id: sourceId, revision, location: "TEST 1" },
      },
      {
        property: "Z",
        unit: "%",
        value: { kind: "typical", amount: 0 },
        scope: {},
        source: { id: sourceId, revision: 1, location: "TEST 2" },
      },
    ],
  };
}
try {
  const db = new DatabaseSync(path);
  try {
    createProjectStore(db);
    const project = readFileSync("fixtures/v32-45.tech");
    db.prepare("INSERT INTO projects VALUES(?,?)").run("TEST", project);
    const before = readFileSync(path);
    assert.throws(() => capture(1), /LIBRARY_REQUIRED/);
    assert.deepEqual(readFileSync(path), before);
    initLibrary(db);
    assert.throws(() => capture(1), /MATERIAL_MISSING/);
    initMaterialStore(db);
    db.exec("PRAGMA journal_mode=WAL");
    saveReference(db, sourceId, 0, ref);
    saveMaterial(db, id, 0, card(1));
    const original = capture(1);
    writeFileSync(copy, original, { flag: "wx" });
    db.exec("BEGIN IMMEDIATE");
    saveReference(db, sourceId, 1, {
      ...ref,
      title: "Nové vydání",
      edition: "B",
    });
    assert.equal(capture(1), original);
    db.exec("COMMIT");
    saveMaterial(db, id, 1, card(2));
    assert.equal(capture(1), original);
    const updated = decodeMaterialSnapshot(capture(2));
    await verifyRevisionMaterial(folder, original, capture(2));
    await verifySharedMaterial(folder, db);
    assert.deepEqual(updated.card, card(2));
    assert.deepEqual(
      updated.citations.map((c) => [c.revision, c.title]),
      [
        [2, "Nové vydání"],
        [1, "Původní"],
      ],
    );
    assert.throws(() => capture(3), /MATERIAL_MISSING/);
    db.exec("DELETE FROM library_sources WHERE revision=1");
    assert.throws(() => capture(2), /MATERIAL_SOURCE_MISSING/);
    assert.deepEqual(
      Buffer.from(
        db.prepare("SELECT * FROM projects").get()!.archive as Uint8Array,
      ),
      project,
    );
  } finally {
    db.close();
  }
  const offline = decodeMaterialSnapshot(readFileSync(copy, "utf8"));
  assert.deepEqual(offline.card, card(1));
  assert.equal(offline.citations.length, 1);
  assert.equal(offline.citations[0]?.title, "Původní");
  assert.equal(offline.revision, 1);
  console.log(
    "MATERIAL SNAPSHOT STORAGE OK · older profile, WAL, independent revisions, offline, unchanged project",
  );
} finally {
  rmSync(folder, { recursive: true, force: true });
}
