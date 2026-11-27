import { entitlementForPrisma } from "../entitlement/test-entitlement";
import { afterAll, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service';
import { AdminService } from './admin.service';
import { InstructorContentService } from '../instructor/instructor-content.service';
import { VodMigrationService } from '../vod/migration/vod-migration.service';
const db=new PrismaService();
const prefix=`routing_${Date.now()}`;
const admin=new AdminService(db,{record:vi.fn()} as never,{} as never,{} as never,entitlementForPrisma(db),{} as never);
const instructor=new InstructorContentService(db,{record:vi.fn()} as never);
afterAll(async()=>{await db.course.deleteMany({where:{slug:{startsWith:prefix}}});await db.user.deleteMany({where:{username:{startsWith:prefix}}});await db.$disconnect();});
it('new OWNER and instructor lessons obey the offer provider while legacy edits preserve routing',async()=>{
  const user=await db.user.create({data:{username:prefix,usernameNormalized:prefix,email:`${prefix}@example.test`,displayName:'Test',role:'INSTRUCTOR'}});
  const profile=await db.instructorProfile.create({data:{userId:user.id,publicName:'Test'}});
  for(const offerKind of ['FREE','PAID'] as const){
    const course=await db.course.create({data:{slug:`${prefix}_${offerKind}`,title:'Routing',offerKind}});
    await db.courseInstructor.create({data:{courseId:course.id,instructorProfileId:profile.id}});
    const expected=offerKind==='FREE'?'DX_VOD':'SPOTPLAYER';
    const ownerLesson=await admin.upsertLesson(user.id,course.id,{title:'Owner lesson'});
    expect((await db.lesson.findUniqueOrThrow({where:{id:ownerLesson.id}})).playbackProvider).toBe(expected);
    const draft=await instructor.createDraftLesson(profile.id,{courseId:course.id,title:'Instructor lesson'});
    expect(draft.playbackProvider).toBe(expected);
    await db.lesson.update({where:{id:ownerLesson.id},data:{playbackProvider:'SITE_PROGRESSIVE'}});
    await admin.upsertLesson(user.id,course.id,{title:'Edited legacy'},ownerLesson.id);
    expect((await db.lesson.findUniqueOrThrow({where:{id:ownerLesson.id}})).playbackProvider).toBe('SITE_PROGRESSIVE');
    const inventory=await new VodMigrationService(db,{record:vi.fn()} as never).inventory({courseId:course.id});
    expect(JSON.stringify(inventory)).toContain('"routingMismatch":true');
    expect(JSON.stringify(inventory)).toContain('blocked_missing_source');
  }
});

it('lost queue acknowledgement preserves a worker claim and API correlation',async()=>{
  const {SpotPlayerService}=await import('../spotplayer/spotplayer.service');
  const queue=await import('../spotplayer/provisioning-queue');
  const {claimLicenseProvisioning,withCorrelation,currentCorrelationId}=await import('@zharfa/database');
  const user=await db.user.findUniqueOrThrow({where:{usernameNormalized:prefix}});
  const course=await db.course.create({data:{slug:`${prefix}_queue`,title:'Queue race',offerKind:'PAID'}});
  await db.spotPlayerCourseMapping.create({data:{courseId:course.id,spotPlayerCourseId:'controlled',enabled:true}});
  const order=await db.order.create({data:{userId:user.id,courseId:course.id,status:'PAID',listPriceToman:100,amountToman:100}});
  const id='67e39b58-931e-439d-a0a0-3545e7a96538';
  const enqueue=vi.spyOn(queue,'enqueueAccessProvisioning').mockImplementation(async data=>{
    expect(currentCorrelationId()).toBe(id);
    expect(await claimLicenseProvisioning(db,data.licenseId)).toBe(true);
    throw new Error('lost queue acknowledgement');
  });
  try {
    await withCorrelation(id,()=>new SpotPlayerService(db,entitlementForPrisma(db)).queueAfterPaidOrder(order.id));
    expect((await db.spotPlayerLicense.findFirstOrThrow({where:{orderId:order.id}})).status).toBe('IN_PROGRESS');
    expect(await db.activityLog.count({where:{entityId:id,action:'application.error'}})).toBe(1);
  } finally {enqueue.mockRestore();await db.activityLog.deleteMany({where:{entityId:id}});}
});
