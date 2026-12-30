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
import { inventory, selectBuild, startVerified } from "../tools/integrity.mts";
import {
  bounded,
  StartupTimeout,
  stopBeforeRetry,
  UnconfirmedExit,
} from "../tools/startup.mts";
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
  const attempted: string[] = [];
  const stalled = new Promise<void>(() => {});
  await assert.rejects(bounded(stalled, 10), StartupTimeout);
  let forced = false;
  await stopBeforeRetry({
    close: async () => {},
    exited: Promise.resolve(),
    force: () => {
      forced = true;
    },
  });
  assert.equal(forced, false);
  let confirmExit!: () => void;
  const exited = new Promise<void>((resolve) => {
    confirmExit = resolve;
  });
  await stopBeforeRetry(
    {
      close: () => stalled,
      exited: exited,
      force: () => {
        forced = true;
        confirmExit();
      },
    },
    10,
    100,
  );
  assert.equal(forced, true);
  await assert.rejects(
    startVerified(builds, async (folder) => {
      attempted.push(folder);
      await stopBeforeRetry(
        { close: async () => {}, exited: stalled, force: () => {} },
        10,
        10,
      );
    }),
    UnconfirmedExit,
  );
  assert.deepEqual(attempted, [b.folder]);
  attempted.length = 0;
  const fail = async (folder: string) => {
    attempted.push(folder);
    throw new Error("START_FAILED");
  };
  assert.equal(
    await startVerified(builds, async (folder) =>
      folder === b.folder ? fail(folder) : folder,
    ),
    a.folder,
  );
  assert.deepEqual(attempted, [b.folder]);
  attempted.length = 0;
  await assert.rejects(startVerified([...builds, b], fail), AggregateError);
  assert.deepEqual(attempted, [b.folder, a.folder]);
  attempted.length = 0;
  await assert.rejects(startVerified([a, a], fail), AggregateError);
  assert.deepEqual(attempted, [a.folder]);
  attempted.length = 0;
  assert.equal(
    await startVerified(builds, async (folder) => {
      attempted.push(folder);
      return folder;
    }),
    b.folder,
  );
  assert.deepEqual(attempted, [b.folder]);
  attempted.length = 0;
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
  await assert.rejects(startVerified(builds, fail), AggregateError);
  assert.deepEqual(attempted, []);
  console.log("INTEGRITY OK");
} finally {
  rmSync(root, { recursive: true, force: true });
}
