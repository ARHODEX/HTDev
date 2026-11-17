/**
 * Wallet settlement policy (pre–Video Infrastructure).
 *
 * Current ledger credits either `availableToman` or `pendingToman` as a lump
 * sum without per-earning `availableAt`. Therefore `settlementDays > 0` cannot
 * be settled correctly without a schema+job upgrade.
 *
 * Policy until that ships: only `settlementDays === 0` (immediate available).
 */

export function assertImmediateSettlementOnly(settlementDays: number): void {
  if (!Number.isInteger(settlementDays) || settlementDays !== 0) {
    throw new Error(
      "SETTLEMENT_DAYS_UNSUPPORTED: only settlementDays=0 is supported until pending→available job exists",
    );
  }
}

export function isImmediateSettlement(settlementDays: number): boolean {
  return Number.isInteger(settlementDays) && settlementDays === 0;
}
