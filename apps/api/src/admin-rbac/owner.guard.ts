import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { UserRole } from "@zharfa/database";
import { AuthGuard, type AuthedRequest } from "../identity/auth.guard";
import {
  ADMIN_ANY_MEMBER_KEY,
  ADMIN_OWNER_ONLY_KEY,
  REQUIRE_ADMIN_PERMISSIONS_KEY,
} from "./admin-permissions.decorator";
import { AdminAuthorizationService } from "./admin-authorization.service";
import { isAdminRbacV1Enabled, isKnownAdminPermission } from "./permission-catalog";

/**
 * Admin surface guard.
 * - Flag off: identical to legacy OWNER-only (404 for everyone else).
 * - Flag on: OWNER bypass; active STAFF membership + required permissions;
 *   unclassified endpoints DENY; strangers still 404.
 */
@Injectable()
export class OwnerGuard implements CanActivate {
  constructor(
    private readonly auth: AuthGuard,
    private readonly authz: AdminAuthorizationService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      await this.auth.canActivate(context);
    } catch (error) {
      if (error instanceof UnauthorizedException) throw new NotFoundException();
      throw error;
    }

    const req = context.switchToHttp().getRequest<AuthedRequest>();
    if (!req.user) throw new NotFoundException();

    const ownerOnly = this.reflector.getAllAndOverride<boolean>(ADMIN_OWNER_ONLY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const anyMember = this.reflector.getAllAndOverride<boolean>(ADMIN_ANY_MEMBER_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const required = this.reflector.getAllAndOverride<string[]>(
      REQUIRE_ADMIN_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!isAdminRbacV1Enabled()) {
      if (req.user.role !== UserRole.OWNER) throw new NotFoundException();
      return true;
    }

    // RBAC v1 enabled
    if (req.user.role === UserRole.OWNER) {
      if (ownerOnly) return true;
      return true;
    }

    const snap = await this.authz.resolveSnapshot(req.user);
    if (!snap.isStaff) throw new NotFoundException();

    if (ownerOnly) {
      throw new ForbiddenException({
        code: "OWNER_ONLY",
        message: "This operation is restricted to OWNER",
      });
    }

    // Snapshot is request-local; a subsequent request always reads membership again.
    (req as AuthedRequest & { adminAuthz?: typeof snap }).adminAuthz = snap;
    if (anyMember) return true;

    if (!required || required.length === 0) {
      throw new ForbiddenException({
        code: "ADMIN_ENDPOINT_UNCLASSIFIED",
        message: "Admin endpoint has no permission classification",
      });
    }

    const ok = required.some((k) => isKnownAdminPermission(k) && snap.permissions.includes(k));
    if (!ok) {
      throw new ForbiddenException({
        code: "ADMIN_PERMISSION_DENIED",
        message: "Missing admin permission",
        permissions: required,
      });
    }

    // Attach snapshot for handlers / field filters
    (req as AuthedRequest & { adminAuthz?: typeof snap }).adminAuthz = snap;
    return true;
  }
}
