import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import {
  InstructorProfileStatus,
  UserRole,
} from "@zharfa/database";
import { AuthGuard, type AuthedRequest } from "../identity/auth.guard";
import { PrismaService } from "../prisma/prisma.service";

export type InstructorAuthedRequest = AuthedRequest & {
  instructorProfileId?: string;
};

/** Active INSTRUCTOR only. Wrong role / suspended → 404 (same obfuscation as OwnerGuard). */
@Injectable()
export class InstructorGuard implements CanActivate {
  constructor(
    private readonly auth: AuthGuard,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      await this.auth.canActivate(context);
    } catch (error) {
      if (error instanceof UnauthorizedException) throw new NotFoundException();
      throw error;
    }
    const req = context.switchToHttp().getRequest<InstructorAuthedRequest>();
    if (!req.user || req.user.role !== UserRole.INSTRUCTOR) {
      throw new NotFoundException();
    }
    const profile = await this.prisma.instructorProfile.findUnique({
      where: { userId: req.user.id },
      select: { id: true, status: true },
    });
    if (!profile || profile.status !== InstructorProfileStatus.ACTIVE) {
      throw new NotFoundException();
    }
    req.instructorProfileId = profile.id;
    return true;
  }
}
