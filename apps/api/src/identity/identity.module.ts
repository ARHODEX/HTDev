import { Module, forwardRef } from "@nestjs/common";
import { AdminAuthorizationModule } from "../admin-rbac/admin-authorization.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { SecurityModule } from "../security/security.module";
import { IdentityController } from "./identity.controller";
import { IdentityService } from "./identity.service";
import { SessionService } from "./session.service";
import { OtpService } from "./otp.service";
import { AuthGuard } from "./auth.guard";
import { RateLimitStubGuard } from "./rate-limit.stub";
import { SmsIrMessagingProvider } from "./messaging/sms-ir-messaging.provider";
import { MESSAGING_PROVIDER } from "./messaging/messaging.types";

@Module({
  imports: [
    AdminAuthorizationModule,
    forwardRef(() => NotificationsModule),
    forwardRef(() => SecurityModule),
  ],
  controllers: [IdentityController],
  providers: [
    IdentityService,
    SessionService,
    OtpService,
    AuthGuard,
    RateLimitStubGuard,
    SmsIrMessagingProvider,
    {
      provide: MESSAGING_PROVIDER,
      useExisting: SmsIrMessagingProvider,
    },
  ],
  exports: [
    IdentityService,
    SessionService,
    AuthGuard,
    RateLimitStubGuard,
    MESSAGING_PROVIDER,
  ],
})
export class IdentityModule {}
