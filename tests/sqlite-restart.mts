import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const binary: unknown = createRequire(import.meta.url)("electron");
const profile = mkdtempSync(join(tmpdir(), "TECHNOLOG restart-"));
/** Spustí celý Electron s vlastním profilem a počká na ukončení hlavního procesu. */
function launch(mode: "write" | "recover" | "read") {
  assert.ok(typeof binary === "string");
  const result = spawnSync(
    binary,
    ["--user-data-dir=" + profile, resolve("dist/tests/sqlite-app.mjs")],
    {
      env: {
        ...process.env,
        TECHNOLOG_RESTART_PROFILE: profile,
        TECHNOLOG_RESTART_MODE: mode,
      },
      stdio: "inherit",
      timeout: 90000,
    },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0);
  assert.equal(
    readFileSync(join(profile, mode + ".ok"), "utf8"),
    String(result.pid),
  );
  console.log("SQLITE APP EXIT", mode, result.pid);
}
try {
  const projects = ["v32-45.tech", "v32-46.tech"].map((name) => ({
    name,
    bytes: readFileSync(join("fixtures", name)),
  }));
  for (const { name, bytes } of projects)
    writeFileSync(join(profile, name), bytes, { flag: "wx" });
  launch("write");
  for (const { name } of projects) unlinkSync(join(profile, name));
  const revisions = [
    "revision-B.tech",
    "revision-C.tech",
    "revision-X.tech",
  ].map((name) => {
    const bytes = readFileSync(join(profile, name));
    unlinkSync(join(profile, name));
    return { name, bytes };
  });
  launch("recover");
  launch("read");
  for (const { name, bytes } of revisions)
    assert.deepEqual(readFileSync(join(profile, "restored-" + name)), bytes);
  console.log("SQLITE REVISION RESTORE OK");
  for (const { name, bytes } of projects) {
    assert.deepEqual(readFileSync(join(profile, "restored-" + name)), bytes);
    assert.deepEqual(readFileSync(join("fixtures", name)), bytes);
  }
  console.log("SQLITE FULL APP RESTART OK");
} finally {
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
