import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";
import { SessionService, SESSION_COOKIE_NAME } from "./session.service";
import { toPublicUser, type PublicUser } from "./public-user";

export type AuthedRequest = Request & {
  user?: PublicUser;
  sessionToken?: string;
};

export function extractSessionToken(req: Request): string | null {
  const valid = (value: unknown): value is string =>
    typeof value === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(value);

  const cookie: unknown =
    req.cookies?.[SESSION_COOKIE_NAME];

  if (cookie !== undefined && cookie !== null) {
    return valid(cookie) ? cookie : null;
  }

  const authorization = req.headers.authorization;

  if (authorization !== undefined) {
    if (
      typeof authorization !== "string" ||
      !authorization.startsWith("Bearer ")
    ) {
      return null;
    }

    const token = authorization.slice(7).trim();

    return valid(token) ? token : null;
  }

  const forwarded = req.headers["x-session-token"];

  return valid(forwarded) ? forwarded : null;
}


@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const token = extractSessionToken(req);
    if (!token) {
      throw new UnauthorizedException("ورود لازم است.");
    }
    const session = await this.sessions.findValidSession(token);
    if (!session) {
      throw new UnauthorizedException("نشست نامعتبر یا منقضی است.");
    }
    req.user = toPublicUser(session.user);
    req.sessionToken = token;
    return true;
  }
}
