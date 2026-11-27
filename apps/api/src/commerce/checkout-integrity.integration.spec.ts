import { entitlementForPrisma } from "../entitlement/test-entitlement";
import { afterAll, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service';
import { CommerceService } from './commerce.service';

const prisma = new PrismaService();
const prefix = `checkout_${Date.now()}`;
const ids: string[] = [];
async function fixture() {
  const suffix = `${prefix}_${ids.length}`;
  const user = await prisma.user.create({data:{username:suffix,usernameNormalized:suffix,email:`${suffix}@example.test`,displayName:'Test'}});
  ids.push(user.id);
  const course = await prisma.course.create({data:{slug:suffix,title:'Test',offerKind:'PAID',publicationStatus:'PUBLISHED',priceToman:50000}});
  const adapter = {
    createPayment: vi.fn(async () => ({ok:true,authority:`authority_${suffix}`,redirectUrl:'https://payment.zarinpal.com/test',raw:{}})),
    verifyPayment: vi.fn(async () => ({ok:true,refId:`ref_${suffix}`,alreadyVerified:false,raw:{}})),
  };
  const gateways = {resolveCheckoutProvider:async()=>({provider:'ZARINPAL',sandboxMode:true}),getAdapter:()=>adapter};
  const service = new CommerceService(prisma,gateways as never,entitlementForPrisma(prisma),{queueAfterPaidOrder:vi.fn().mockRejectedValue(new Error('queue unavailable'))} as never);
  return {service,adapter,user,course};
}
afterAll(async()=>{
  await prisma.user.deleteMany({where:{id:{in:ids}}});
  await prisma.course.deleteMany({where:{slug:{startsWith:prefix}}});
  await prisma.coupon.deleteMany({where:{code:{startsWith:prefix}}});
  await prisma.$disconnect();
});
describe('checkout financial integrity with real database',()=>{
  it('reserves the last coupon slot across concurrent users and retains unknown reservations',async()=>{
    const a=await fixture(), b=await fixture();
    const code=prefix+'_limited';
    await prisma.coupon.create({data:{code,codeNormalized:code.toUpperCase(),discountType:'FIXED_TOMAN',amountOffToman:1000,maxRedemptions:1}});
    const results=await Promise.allSettled([a,b].map(f=>f.service.startCheckout(f.user.id,{courseSlug:f.course.slug,couponCode:code})));
    expect(results.filter(result=>result.status==='fulfilled')).toHaveLength(1);
    expect(a.adapter.createPayment.mock.calls.length+b.adapter.createPayment.mock.calls.length).toBe(1);
    const loser=results[0]!.status==='rejected'?a:b;
    await expect(loser.service.startCheckout(loser.user.id,{courseSlug:loser.course.slug,couponCode:code})).rejects.toMatchObject({response:{code:'COUPON_UNAVAILABLE'}});
    const winner=results[0]!.status==='fulfilled'?a:b;
    const order=await prisma.order.findFirstOrThrow({where:{userId:winner.user.id}});
    await winner.service.recheckOrder(winner.user.id,order.id);
    await winner.service.recheckOrder(winner.user.id,order.id);
    expect((await prisma.coupon.findUniqueOrThrow({where:{codeNormalized:code.toUpperCase()}})).redemptionCount).toBe(1);
    await prisma.order.update({where:{id:order.id},data:{status:'REFUNDED'}});
    await expect(loser.service.startCheckout(loser.user.id,{courseSlug:loser.course.slug,couponCode:code})).rejects.toMatchObject({status:400});
  });
  it('releases coupon capacity only after a definitive initiation rejection',async()=>{
    const a=await fixture(), b=await fixture();
    const code=prefix+'_release';
    await prisma.coupon.create({data:{code,codeNormalized:code.toUpperCase(),discountType:'FIXED_TOMAN',amountOffToman:1000,maxRedemptions:1}});
    a.adapter.createPayment.mockResolvedValue({ok:false,reason:'controlled definitive rejection',integrationStatus:'IMPLEMENTED'} as never);
    await expect(a.service.startCheckout(a.user.id,{courseSlug:a.course.slug,couponCode:code})).rejects.toBeTruthy();
    expect((await prisma.order.findFirstOrThrow({where:{userId:a.user.id}})).status).toBe('FAILED');
    await expect(b.service.startCheckout(b.user.id,{courseSlug:b.course.slug,couponCode:code})).resolves.toMatchObject({status:'AWAITING_GATEWAY'});
  });
  it('rejects free, coming-soon, and unpublished courses server-side',async()=>{
    const f=await fixture();
    for (const offerKind of ['FREE','COMING_SOON'] as const) {
      await prisma.course.update({where:{id:f.course.id},data:{offerKind}});
      await expect(f.service.startCheckout(f.user.id,{courseSlug:f.course.slug})).rejects.toMatchObject({status:400});
    }
    await prisma.course.update({where:{id:f.course.id},data:{offerKind:'PAID',publicationStatus:'DRAFT'}});
    await expect(f.service.startCheckout(f.user.id,{courseSlug:f.course.slug})).rejects.toMatchObject({status:404});
    expect(f.adapter.createPayment).not.toHaveBeenCalled();
    expect(await prisma.order.count({where:{userId:f.user.id}})).toBe(0);
  });
  it('reserves one order under concurrent checkout and keeps confirmed payment after provisioning failure',async()=>{
    const f=await fixture();
    const results=await Promise.allSettled([f.service.startCheckout(f.user.id,{courseSlug:f.course.slug}),f.service.startCheckout(f.user.id,{courseSlug:f.course.slug})]);
    expect(results.filter(x=>x.status==='fulfilled')).toHaveLength(1);
    expect(f.adapter.createPayment).toHaveBeenCalledTimes(1);
    expect(await prisma.order.count({where:{userId:f.user.id}})).toBe(1);
    const order=await prisma.order.findFirstOrThrow({where:{userId:f.user.id}});
    expect(Number(order.amountToman)).toBe(50000);
    const callback={Authority:`authority_${f.course.slug}`,Status:'OK'};
    await Promise.all([f.service.handleCallback('ZARINPAL',callback),f.service.handleCallback('ZARINPAL',callback)]);
    expect(f.adapter.verifyPayment).toHaveBeenCalledTimes(1);
    expect((await prisma.order.findUniqueOrThrow({where:{id:order.id}})).status).toBe('PAID');
    expect(await prisma.enrollment.count({where:{userId:f.user.id}})).toBe(1);
    await expect(f.service.handleCallback('ZARINPAL',callback)).resolves.toMatchObject({outcome:'already_paid'});
    await expect(f.service.getOrderForUser('another-user',order.id)).rejects.toMatchObject({status:404});
  });
  it('keeps an uncertain initiation pending and blocks another payment',async()=>{
    const f=await fixture();
    f.adapter.createPayment.mockResolvedValue({ok:false,outcomeUnknown:true,integrationStatus:'IMPLEMENTED',reason:'timeout'} as never);
    await expect(f.service.startCheckout(f.user.id,{courseSlug:f.course.slug})).rejects.toMatchObject({response:{code:'PAYMENT_UNRESOLVED'}});
    await expect(f.service.startCheckout(f.user.id,{courseSlug:f.course.slug})).rejects.toMatchObject({response:{code:'PAYMENT_UNRESOLVED'}});
    expect(f.adapter.createPayment).toHaveBeenCalledTimes(1);
    expect((await prisma.order.findFirstOrThrow({where:{userId:f.user.id}})).status).toBe('PENDING');
  });
  it('does not label an unknown verification result failed or allow repurchase',async()=>{
    const f=await fixture();
    const started=await f.service.startCheckout(f.user.id,{courseSlug:f.course.slug});
    f.adapter.verifyPayment.mockResolvedValue({ok:false,outcomeUnknown:true,reason:'timeout'} as never);
    await expect(f.service.handleCallback('ZARINPAL',{Authority:`authority_${f.course.slug}`,Status:'OK'})).resolves.toMatchObject({outcome:'pending'});
    expect((await prisma.order.findUniqueOrThrow({where:{id:started.orderId}})).status).toBe('AWAITING_GATEWAY');
    await expect(f.service.startCheckout(f.user.id,{courseSlug:f.course.slug})).rejects.toMatchObject({response:{code:'PAYMENT_UNRESOLVED'}});
  });
  it('rejects changed prices before reserving an order and rechecks only the owner transaction',async()=>{
    const f=await fixture();
    await expect(f.service.startCheckout(f.user.id,{courseSlug:f.course.slug,expectedAmountToman:40000})).rejects.toMatchObject({response:{code:'PRICE_CHANGED'}});
    expect(await prisma.order.count({where:{userId:f.user.id}})).toBe(0);
    const started=await f.service.startCheckout(f.user.id,{courseSlug:f.course.slug,expectedAmountToman:50000});
    await expect(f.service.recheckOrder('another-user',started.orderId)).rejects.toMatchObject({status:404});
    await expect(f.service.recheckOrder(f.user.id,started.orderId)).resolves.toMatchObject({outcome:'paid'});
    expect(f.adapter.verifyPayment).toHaveBeenCalledTimes(1);
    await expect(f.service.recheckOrder(f.user.id,started.orderId)).resolves.toMatchObject({outcome:'already_paid'});
    expect(f.adapter.verifyPayment).toHaveBeenCalledTimes(1);
  });
  it('does not release a payment for repurchase after an early negative manual recheck',async()=>{
    const f=await fixture();
    const started=await f.service.startCheckout(f.user.id,{courseSlug:f.course.slug});
    f.adapter.verifyPayment.mockResolvedValue({ok:false,reason:'not paid yet'} as never);
    await expect(f.service.recheckOrder(f.user.id,started.orderId)).resolves.toMatchObject({outcome:'pending'});
    expect((await prisma.order.findUniqueOrThrow({where:{id:started.orderId}})).status).toBe('AWAITING_GATEWAY');
    await expect(f.service.startCheckout(f.user.id,{courseSlug:f.course.slug})).rejects.toMatchObject({response:{code:'PAYMENT_UNRESOLVED'}});
  });
});
