import { PrismaService } from "./prisma/prisma.service";
import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";

@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("ready")
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { service: "api", ready: true };
    } catch {
      throw new ServiceUnavailableException("پایگاه داده در دسترس نیست.");
    }
  }

  @Get()
  check() {
    return {
      service: "api",
      status: "ok",
      timestamp: new Date().toISOString(),
      note: "Payment and SpotPlayer adapters are not stubbed as success.",
    };
  }
}
