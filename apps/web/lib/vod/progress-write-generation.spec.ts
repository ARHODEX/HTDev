import { describe, expect, it } from "vitest";
import {
  isCurrentWriteGeneration,
  PROGRESS_PERSIST_STATUS_LABEL,
  shouldApplyWriteOutcome,
  statusAfterLoadOutcome,
  statusAfterWriteOutcome,
} from "./progress-write-generation";

describe("M-85-R3 write generation gate", () => {
  it("only current generation applies", () => {
    expect(isCurrentWriteGeneration(1, 1)).toBe(true);
    expect(isCurrentWriteGeneration(1, 2)).toBe(false);
    expect(isCurrentWriteGeneration(0, 0)).toBe(false);
    expect(shouldApplyWriteOutcome({ writeGen: 3, currentGen: 3 })).toBe(true);
    expect(shouldApplyWriteOutcome({ writeGen: 2, currentGen: 3 })).toBe(false);
  });

  it("older periodic success after newer finalize must not apply", () => {
    let progressGen = 0;
    let revision = 5;
    let lastSaved = 10;
    let status: string = "idle";

    const apply = (
      writeGen: number,
      outcome: { ok: boolean; revision: number; position: number },
    ) => {
      if (!shouldApplyWriteOutcome({ writeGen, currentGen: progressGen })) {
        return false;
      }
      if (outcome.ok) {
        revision = outcome.revision;
        lastSaved = outcome.position;
        status = statusAfterWriteOutcome({ ok: true });
      } else {
        status = statusAfterWriteOutcome({ ok: false });
      }
      return true;
    };

    const periodicGen = ++progressGen; // 1
    const finalizeGen = ++progressGen; // 2

    // Finalize completes first
    expect(
      apply(finalizeGen, { ok: true, revision: 7, position: 45 }),
    ).toBe(true);
    expect({ revision, lastSaved, status }).toEqual({
      revision: 7,
      lastSaved: 45,
      status: "saved",
    });

    // Late periodic success must not regress
    expect(
      apply(periodicGen, { ok: true, revision: 6, position: 30 }),
    ).toBe(false);
    expect({ revision, lastSaved, status }).toEqual({
      revision: 7,
      lastSaved: 45,
      status: "saved",
    });
  });

  it("older 409/failure after finalize success does not clear saved", () => {
    let progressGen = 0;
    let status = "idle";
    let revision = 5;

    const apply = (
      writeGen: number,
      outcome: { ok: boolean; unresolved?: string; revision?: number },
    ) => {
      if (!shouldApplyWriteOutcome({ writeGen, currentGen: progressGen })) {
        return false;
      }
      if (outcome.revision != null) revision = outcome.revision;
      status = statusAfterWriteOutcome(outcome);
      return true;
    };

    const older = ++progressGen;
    const newer = ++progressGen;
    apply(newer, { ok: true, revision: 8 });
    expect(status).toBe("saved");
    expect(apply(older, { ok: false, unresolved: "error", revision: 6 })).toBe(
      false,
    );
    expect(status).toBe("saved");
    expect(revision).toBe(8);
  });

  it("newer failure is not overwritten by older success", () => {
    let progressGen = 0;
    let status = "idle";
    let revision = 1;

    const apply = (
      writeGen: number,
      outcome: { ok: boolean; revision?: number },
    ) => {
      if (!shouldApplyWriteOutcome({ writeGen, currentGen: progressGen })) {
        return false;
      }
      if (outcome.ok && outcome.revision != null) revision = outcome.revision;
      status = statusAfterWriteOutcome(outcome);
      return true;
    };

    const older = ++progressGen;
    const newer = ++progressGen;
    apply(newer, { ok: false });
    expect(status).toBe("error");
    expect(apply(older, { ok: true, revision: 9 })).toBe(false);
    expect(status).toBe("error");
    expect(revision).toBe(1);
  });

  it("two overlapping writes — later generation wins", () => {
    let progressGen = 0;
    let revision = 1;
    const a = ++progressGen;
    const b = ++progressGen;
    // b completes first
    if (shouldApplyWriteOutcome({ writeGen: b, currentGen: progressGen })) {
      revision = 3;
    }
    // a completes later
    if (shouldApplyWriteOutcome({ writeGen: a, currentGen: progressGen })) {
      revision = 2;
    }
    expect(revision).toBe(3);
  });
});

describe("M-85-R5 persist status mapping", () => {
  it("maps load/write outcomes honestly", () => {
    expect(statusAfterLoadOutcome({ ok: true })).toBe("idle");
    expect(statusAfterLoadOutcome({ ok: false, reason: "timeout" })).toBe(
      "unavailable",
    );
    expect(statusAfterLoadOutcome({ ok: false, reason: "http" })).toBe(
      "unavailable",
    );
    expect(statusAfterWriteOutcome({ ok: true })).toBe("saved");
    expect(
      statusAfterWriteOutcome({ ok: false, unresolved: "conflict_exhausted" }),
    ).toBe("error");
    expect(
      statusAfterWriteOutcome({ ok: false, unresolved: "conflict_preserved" }),
    ).toBe("error");
  });

  it("Persian labels exist for user-visible states", () => {
    expect(PROGRESS_PERSIST_STATUS_LABEL.loading.length).toBeGreaterThan(0);
    expect(PROGRESS_PERSIST_STATUS_LABEL.unavailable.length).toBeGreaterThan(0);
    expect(PROGRESS_PERSIST_STATUS_LABEL.saving.length).toBeGreaterThan(0);
    expect(PROGRESS_PERSIST_STATUS_LABEL.saved.length).toBeGreaterThan(0);
    expect(PROGRESS_PERSIST_STATUS_LABEL.error.length).toBeGreaterThan(0);
    expect(PROGRESS_PERSIST_STATUS_LABEL.idle).toBe("");
  });

  it("never maps dispatch-only to saved", () => {
    // saving is set by caller before await; settlement only returns saved on ok
    expect(statusAfterWriteOutcome({ ok: false })).toBe("error");
  });
});
