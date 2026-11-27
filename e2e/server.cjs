// Test process only: never imported by production entrypoints or web routes.
const {createRequire}=require('node:module');
const path=require('node:path');
const req=createRequire(path.resolve('apps/api/package.json'));
req('reflect-metadata');
const {Test}=req('@nestjs/testing');
const {ValidationPipe}=req('@nestjs/common');
const root=path.resolve('apps/api/dist');
const {AppModule}=require(root+'/app.module');
const {PrismaService}=require(root+'/prisma/prisma.service');
const {OtpService}=require(root+'/identity/otp.service');
const {MESSAGING_PROVIDER}=require(root+'/identity/messaging/messaging.types');
const {GatewayRegistryService}=require(root+'/commerce/gateways/gateway-registry.service');
const {SpotPlayerService}=require(root+'/spotplayer/spotplayer.service');
(async()=>{
  if(process.env.NODE_ENV!=='test'||process.env.E2E_FIXTURE!=='1'||!new URL(process.env.DATABASE_URL).pathname.includes('_test')) throw new Error('Isolated test environment required');
  // No provider traffic is permitted by this fixture, regardless of inherited credentials.
  global.fetch=async()=>{throw new Error('External network disabled in E2E API fixture');};
  const prisma=new PrismaService();
  let failurePrefix = "";
  const otp=new OtpService(prisma); otp.generateCode=()=> {
    if (failurePrefix === 'otp_generate') throw new Error('controlled OTP generation failure');
    return '123456';
  };
  const gateway={
    ensureDefaults:async()=>{},
    listGatewayViews:async()=>[{provider:'ZARINPAL',usableAtCheckout:true,technicalEnabled:true,checkoutVisible:true,isDefault:true,sandboxMode:true,integrationStatus:'IMPLEMENTED',credentialsStatus:'PRESENT'}],
    resolveCheckoutProvider:async()=>({provider:'ZARINPAL',sandboxMode:true}),
    getAdapter:()=>({createPayment:async(input)=>({ok:true,authority:`E2E-${input.orderId}`,redirectUrl:`https://payment.zarinpal.com/e2e/${input.orderId}`,raw:{test:true}}),verifyPayment:async()=>({ok:true,refId:'controlled-reference',alreadyVerified:false,raw:{test:true}})}),
  };
  const module=await Test.createTestingModule({imports:[AppModule]})
    .overrideProvider(MESSAGING_PROVIDER).useValue({sendVerificationCode:async()=>{},sendEmail:async()=>{},sendSms:async()=>{}})
    .overrideProvider(OtpService).useValue(otp)
    .overrideProvider(GatewayRegistryService).useValue(gateway).compile();
  const app=module.createNestApplication();
  app.use((request, response, next) => {
    if (request.path === "/__e2e__/fault") {
      failurePrefix = typeof request.query.path === "string" ? request.query.path : "";
      return response.json({ok:true});
    }
    if (failurePrefix && request.path.startsWith(failurePrefix)) return response.status(503).json({code:"CONTROLLED_OUTAGE",message:"سرویس موقتاً در دسترس نیست."});
    next();
  });
  app.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true,exceptionFactory:require(root+'/errors/validation-error').validationException}));
  // Never enqueue external license provisioning from E2E.
  app.get(SpotPlayerService).queueAfterPaidOrder=async()=>{};
  await app.listen(4012,'127.0.0.1');
  const close=async()=>{await app.close();await prisma.$disconnect();process.exit(0);};
  process.on('SIGTERM',close);process.on('SIGINT',close);
})().catch(error=>{console.error(error.message);process.exit(1);});
