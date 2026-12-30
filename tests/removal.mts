import assert from "node:assert/strict";
import { removalScript } from "../tools/removal.mts";
for (const path of [
  "../file",
  "C:/temp",
  "/absolute",
  "a/../x",
  "a//x",
  "a/*.tech",
  "x$0",
  'a"b',
  "a\\b",
  "a/.. /b",
  "a\nb",
])
  assert.throws(() => removalScript([path]));
assert.throws(() => removalScript([]));
assert.deepEqual(
  removalScript(["TECHNOLOG.exe", "dir/sub/file.txt", "dir/other.txt"])
    .trim()
    .split("\r\n"),
  [
    'Delete "$INSTDIR\\app\\TECHNOLOG.exe"',
    'Delete "$INSTDIR\\app\\dir\\sub\\file.txt"',
    'Delete "$INSTDIR\\app\\dir\\other.txt"',
    'RMDir "$INSTDIR\\app\\dir\\sub"',
    'RMDir "$INSTDIR\\app\\dir"',
  ],
);
console.log("REMOVAL OK");
