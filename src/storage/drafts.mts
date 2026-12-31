import type { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";

/** Jeden snímek na pracovní relaci. Dvě okna téhož projektu se navzájem nepřepíší. */
export function createDraftTable(db: DatabaseSync): void {
  db.exec(`CREATE TABLE drafts(
    project TEXT NOT NULL REFERENCES projects(name),
    session TEXT NOT NULL CHECK(length(session)>0),
    base INTEGER NOT NULL CHECK(base>=1),
    sequence INTEGER NOT NULL CHECK(sequence>=1),
    archive BLOB NOT NULL CHECK(length(archive)>0),
    digest TEXT NOT NULL CHECK(length(digest)=64),
    PRIMARY KEY(project,session)
 ) STRICT`);
}

export interface Draft {
  project: string;
  session: string;
  base: number;
  sequence: number;
  archive: Uint8Array;
}

/** Uloží celý archiv jedním zápisem. Odmítá opožděné požadavky a změnu výchozí revize relace. */
export function saveDraft(db: DatabaseSync, draft: Draft): boolean {
  const { project, session, base, sequence, archive } = draft;
  if (
    !Number.isSafeInteger(base) ||
    base < 1 ||
    !Number.isSafeInteger(sequence) ||
    sequence < 1 ||
    !archive.byteLength ||
    !session.trim()
  )
    throw new RangeError("INVALID_DRAFT");
  const digest = createHash("sha256").update(archive).digest("hex");
  return (
    db
      .prepare(
        `INSERT INTO drafts(project,session,base,sequence,archive,digest)
 SELECT ?,?,?,?,?,? WHERE ?=1 OR EXISTS(SELECT 1 FROM revisions WHERE project=? AND revision=?)
 ON CONFLICT(project,session) DO UPDATE SET sequence=excluded.sequence,archive=excluded.archive,digest=excluded.digest
 WHERE drafts.base=excluded.base AND drafts.sequence<excluded.sequence`,
      )
      .run(
        project,
        session,
        base,
        sequence,
        archive,
        digest,
        base,
        project,
        base,
      ).changes === 1
  );
}

/** Vrací poslední potvrzený snímek. Při porušení integrity nepředá archiv editoru. */
export function readDraft(
  db: DatabaseSync,
  project: string,
  session: string,
): Draft | null {
  const row = db
    .prepare(
      "SELECT base, sequence, archive, digest FROM drafts WHERE project=? AND session=?",
    )
    .get(project, session);
  if (!row) return null;
  const { base, sequence, archive, digest } = row;
  if (
    typeof base !== "number" ||
    typeof sequence !== "number" ||
    !(archive instanceof Uint8Array) ||
    createHash("sha256").update(archive).digest("hex") !== digest
  )
    throw new Error("DAMAGED_DRAFT");
  return { project, session, base, sequence, archive };
}
