import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  renameSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { inventory, selectBuild } from "../tools/integrity.mts";
const root = mkdtempSync(join(tmpdir(), "technolog integrity "));
try {
  const make = async (version: string) => {
    const folder = join(root, version);
    mkdirSync(join(folder, "resources/app"), { recursive: true });
    writeFileSync(
      join(folder, "resources/app/package.json"),
      JSON.stringify({ version }),
    );
    writeFileSync(join(folder, "TECHNOLOG.exe"), "mock");
    return { folder, reference: await inventory(folder) };
  };
  const a = await make("old"),
    b = await make("new");
  const builds = [b, a];
  assert.equal(await selectBuild(builds), b.folder);
  const exe = join(b.folder, "TECHNOLOG.exe");
  writeFileSync(exe, "Mock");
  assert.equal(await selectBuild(builds), a.folder);
  writeFileSync(exe, "mock");
  writeFileSync(join(b.folder, "extra"), "");
  assert.equal(await selectBuild(builds), a.folder);
  renameSync(join(b.folder, "extra"), join(root, "extra"));
  assert.equal(await selectBuild(builds), b.folder);
  renameSync(exe, join(root, "missing"));
  assert.equal(await selectBuild(builds), a.folder);
  writeFileSync(join(a.folder, "resources/app/package.json"), "{}");
  await assert.rejects(selectBuild(builds), /No verified installation/);
  console.log("INTEGRITY OK");
} finally {
  rmSync(root, { recursive: true, force: true });
}
