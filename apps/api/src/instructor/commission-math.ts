import { Prisma } from "@zharfa/database";
import { tomanIntegerForOrder, toDecimal } from "../catalog/pricing";

const BPS_DENOMINATOR = 10_000;

export type CommissionSplit = {
  orderAmountToman: Prisma.Decimal;
  orderAmountInt: number;
  instructorCommissionBps: number;
  platformCommissionBps: number;
  instructorShareToman: Prisma.Decimal;
  platformShareToman: Prisma.Decimal;
};

/**
 * Split payable order amount (Toman) using instructor basis points.
 * Instructor share = floor(amount * bps / 10000); remainder → platform.
 * Guarantees instructorShare + platformShare === orderAmountInt.
 */
export function splitOrderCommission(input: {
  orderAmountToman: Prisma.Decimal | string | number;
  instructorCommissionBps: number;
}): CommissionSplit {
  const bps = Math.trunc(input.instructorCommissionBps);
  if (!Number.isFinite(bps) || bps < 0 || bps > BPS_DENOMINATOR) {
    throw new Error("instructorCommissionBps must be an integer in 0…10000");
  }
  const orderAmountInt = tomanIntegerForOrder(input.orderAmountToman);
  const instructorShareInt = Math.floor(
    (orderAmountInt * bps) / BPS_DENOMINATOR,
  );
  const platformShareInt = orderAmountInt - instructorShareInt;
  return {
    orderAmountToman: toDecimal(orderAmountInt),
    orderAmountInt,
    instructorCommissionBps: bps,
    platformCommissionBps: BPS_DENOMINATOR - bps,
    instructorShareToman: toDecimal(instructorShareInt),
    platformShareToman: toDecimal(platformShareInt),
  };
}
