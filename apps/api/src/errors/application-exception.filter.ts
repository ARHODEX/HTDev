import { PrismaService } from "../prisma/prisma.service";
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Optional } from "@nestjs/common";
import { currentCorrelationId, recordOperationalIncident } from "@zharfa/database";
import type { Request, Response } from "express";

@Catch()
export class ApplicationExceptionFilter implements ExceptionFilter {
  constructor(@Optional() private readonly prisma?: PrismaService) {}
  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();
    const requestId = currentCorrelationId();
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const raw = exception instanceof HttpException ? exception.getResponse() : null;
    const body = typeof raw === "string" ? { message: raw } : raw as Record<string, unknown> | null;
    // Explicitly allow safe public fields only; never serialize the exception or request body.
    const code = typeof body?.code === "string" && /^[A-Z0-9_]{1,80}$/.test(body.code) ? body.code : status >= 500 ? "SERVICE_UNAVAILABLE" : `HTTP_${status}`;
    const message = code === "OTP_ACCOUNT_UNAVAILABLE" ? "بررسی حساب کامل نشد. برای تلاش مجدد کد جدید بگیرید." : code === "OTP_SESSION_FAILED" ? "نشست ورود ایجاد نشد. برای تلاش مجدد کد جدید دریافت کنید." : status >= 500
      ? "انجام درخواست موقتاً امکان‌پذیر نیست. دوباره تلاش کنید."
      : body?.message ?? "درخواست معتبر نیست.";
    const operation = `${request.method} ${request.route?.path ?? "unknown"}`;
    if (status >= 500) {
      if (this.prisma) void recordOperationalIncident(this.prisma, { requestId, code, status, operation, service: "api" });
      else console.error(JSON.stringify({ requestId, code, status, operation, service: "api", telemetry: "unavailable" }));
    }
    response.setHeader("X-Request-ID", requestId);
    response.setHeader("Cache-Control", "no-store");
    if (typeof body?.retryAfter === "number") response.setHeader("Retry-After", String(body.retryAfter));
    response.status(status).json({
      code, message, statusCode: status, requestId, retryable: status === 429 || status === 503,
      ...(code === "VALIDATION_FAILED" && Array.isArray(body?.fieldErrors) ? { fieldErrors: body.fieldErrors } : {}),
      ...(typeof body?.orderId === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(body.orderId) ? { orderId: body.orderId } : {}),
      ...(body?.serverTime ? { serverTime: body.serverTime } : {}),
      ...(body?.resendAvailableAt ? { resendAvailableAt: body.resendAvailableAt } : {}),
      ...(typeof body?.retryAfter === "number" ? { retryAfter: body.retryAfter } : {}),
    });
  }
}
