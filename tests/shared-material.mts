import { setupMaterialBindings } from "../src/storage/library-setup.mts";
import { verifyWorkingMaterials } from "./working-material-check.mts";
import assert from "node:assert/strict";
import { backup, DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sheetResults, positiveResult } from "../src/core/partial-results.mts";
import { decodeMaterialSnapshot } from "../src/core/material-snapshot.mts";
import { readReference, saveReference } from "../src/storage/library.mts";
import { readMaterial, saveMaterial } from "../src/storage/material.mts";
import { executeProject } from "../src/storage/project-commands.mts";
import {
  saveTestRevision,
  readTestRevision,
} from "./revision-material-store.mts";
import { restoreTestImage } from "./revision-material-restore.mts";

/** Izolovaná databáze s umělými údaji. Čísla nejsou technologická doporučení.
 * @param folder - Dočasný adresář spravovaný nadřazeným testem.
 * @param source - Zkušební databáze se dvěma revizemi citace, přístup jen pro zálohu.
 * @throws Při neshodě výsledků nebo selhání SQLite.
 */
export async function verifySharedMaterial(
  folder: string,
  source: DatabaseSync,
) {
  const path = join(folder, "shared.sqlite"),
    image = join(folder, "combined.sqlite"),
    target = join(folder, "result.sqlite");
  await backup(source, path);
  const id = "personal:mass",
    ref = "personal:table";
  const archive = readFileSync("fixtures/v32-46.tech");
  const db = new DatabaseSync(path);
  const geometry = { areaMm2: 10000, thicknessMm: 2 };
  /** Načte zadanou revizi karty pro plech 2 mm jako samostatný JSON. */
  const capture = (revision: number) => {
    const result = executeProject(path, {
      kind: "materialSnapshot",
      selection: {
        id,
        revision,
        properties: ["density"],
        query: { size: { kind: "thickness", mm: 2 } },
      },
    });
    if (typeof result !== "string") throw Error("NO_SNAPSHOT");
    return result;
  };
  try {
    db.exec("PRAGMA journal_mode=WAL");
    await setupMaterialBindings(db, join(folder, "shared-before.techbackup"));
    /** Přidá k revizi base umělou hustotu amount v kg/m³. */
    const save = (base: number, amount: number) =>
      saveMaterial(db, id, base, {
        name: "TEST",
        designations: [],
        records: [
          {
            property: "density",
            unit: "kg/m³",
            value: { kind: "experimental", amount },
            scope: {},
            source: { id: ref, revision: base + 2, location: "TEST" },
          },
        ],
      });
    save(0, 1000);
    const old = capture(1);
    saveTestRevision(db, "TEST", 1, archive, old);
    const previous = readReference(db, ref, 2)!.data;
    saveReference(db, ref, 2, { ...previous, title: "TEST C", edition: "C" });
    save(1, 2000);
    const current = capture(2);
    assert.equal(capture(1), old);
    db.exec(
      "CREATE TEMP TRIGGER fail_binding BEFORE INSERT ON revision_material BEGIN SELECT RAISE(ABORT,'TEST_WRITE'); END",
    );
    assert.throws(
      () => saveTestRevision(db, "TEST", 2, archive, current),
      /TEST_WRITE/,
    );
    assert.throws(() => readTestRevision(db, "TEST", 3), /REVISION_MISSING/);
    db.exec("DROP TRIGGER fail_binding");
    assert.equal(capture(2), current);
    saveTestRevision(db, "TEST", 2, archive, current);
    saveTestRevision(db, "TEST", 3, archive, null);
    await verifyWorkingMaterials(folder, db, old, current);
    await backup(db, image);
    db.exec(
      "DELETE FROM library_materials_v1 WHERE id='personal:mass' AND revision=1",
    );
    const bad = join(folder, "broken-library.sqlite");
    await backup(db, bad);
    await assert.rejects(restoreTestImage(bad, target), /MATERIAL_HISTORY/);
    assert.equal(existsSync(target), false);
  } finally {
    db.close();
  }
  await restoreTestImage(image, target);
  const restored = new DatabaseSync(target, { readOnly: true });
  try {
    const first = readTestRevision(restored, "TEST", 2).material!;
    const second = readTestRevision(restored, "TEST", 3).material!;
    assert.deepEqual(first.card, readMaterial(restored, id, 1));
    assert.deepEqual(second.card, readMaterial(restored, id, 2));
    assert.equal(first.citations[0]?.edition, "B");
    assert.equal(second.citations[0]?.edition, "C");
    const otherRoles = {
      tool: second,
      insert: {
        material: second,
        grade: "TEST",
        coating: null,
        edgeGeometry: "TEST",
      },
    };
    /** Vrátí objem a hmotnost pro konkrétní revizi obnoveného projektu. */
    const calculate = (revision: number) =>
      sheetResults(geometry, {
        ...otherRoles,
        workpiece: readTestRevision(restored, "TEST", revision).material,
      });
    assert.deepEqual(calculate(2).massKg, {
      status: "calculated",
      value: 0.02,
    });
    assert.deepEqual(calculate(3).massKg, {
      status: "calculated",
      value: 0.04,
    });
    for (const rev of [4, 1]) {
      const result = calculate(rev);
      assert.deepEqual(result.volumeMm3, {
        status: "calculated",
        value: 20000,
      });
      assert.deepEqual(result.massKg, {
        status: "unavailable",
        missing: ["densityKgM3"],
        invalid: [],
      });
    }
    assert.deepEqual(
      calculate(2),
      sheetResults(geometry, { workpiece: first }),
    );
    assert.equal(
      sheetResults({ ...geometry, thicknessMm: 3 }, { workpiece: first }).massKg
        .status,
      "unavailable",
    );
    assert.deepEqual(sheetResults({ areaMm2: 0 }, {}).massKg, {
      status: "unavailable",
      missing: ["thicknessMm", "densityKgM3"],
      invalid: ["areaMm2"],
    });
    const range = structuredClone(first);
    range.card.records[0]!.value = { kind: "guaranteed", min: 1, max: 2 };
    assert.equal(
      sheetResults(geometry, {
        workpiece: decodeMaterialSnapshot(JSON.stringify(range)),
      }).massKg.status,
      "unavailable",
    );
    assert.equal(
      positiveResult({ x: Infinity }, () => assert.fail()).status,
      "unavailable",
    );
    assert.equal(positiveResult({ x: 1 }, () => Infinity).status, "outOfRange");
  } finally {
    restored.close();
  }
  console.log("SHARED MATERIAL OK · restore, rollback, roles, partial results");
}
