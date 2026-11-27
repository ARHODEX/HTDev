import { describe, expect, it, vi } from "vitest";
import { HttpException, type ArgumentsHost } from "@nestjs/common";
import { ApplicationExceptionFilter } from "./application-exception.filter";

function harness() {
  const create = vi.fn().mockResolvedValue({});
  const response = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
  const host = { switchToHttp: () => ({ getResponse: () => response, getRequest: () => ({ method: "POST", route: { path: "/checkout/start" }, body: { token: "secret-body" } }) }) } as ArgumentsHost;
  return { create, response, host, filter: new ApplicationExceptionFilter({ activityLog: { create } } as never) };
}
describe("global error contract", () => {
  it("records the public request ID without exception secrets in diagnostics or response", () => {
    const h = harness();
    h.filter.catch(new Error("SQL password=secret-database"), h.host);
    const body = h.response.json.mock.calls[0]![0];
    expect(body).toMatchObject({ statusCode: 500, code: "SERVICE_UNAVAILABLE", requestId: expect.any(String), retryable: false });
    expect(h.create).toHaveBeenCalledWith({ data: expect.objectContaining({ entityId: body.requestId, action: "application.error" }) });
    expect(JSON.stringify([body, h.create.mock.calls])).not.toMatch(/secret|password|SQL/);
  });
  it("preserves unresolved order identity and authoritative retry timing", () => {
    const h = harness();
    h.filter.catch(new HttpException({ code: "PAYMENT_UNRESOLVED", orderId: "order_1", retryAfter: 30, raw: "secret-provider" }, 503), h.host);
    expect(h.response.json).toHaveBeenCalledWith(expect.objectContaining({ code: "PAYMENT_UNRESOLVED", orderId: "order_1", retryAfter: 30, retryable: true }));
    expect(h.response.setHeader).toHaveBeenCalledWith("Retry-After", "30");
    expect(JSON.stringify(h.response.json.mock.calls)).not.toContain("secret-provider");
  });
});

describe('operational telemetry and safe correlation',()=>{
  it('preserves a signed BFF identifier through async work and rejects spoofed signatures',async()=>{
    const {correlationHeaders,trustedCorrelation}=await import('@zharfa/config/client-ip');
    const {withCorrelation,currentCorrelationId}=await import('@zharfa/database');
    vi.stubEnv('INTERNAL_PROXY_SECRET','isolated-test-secret-at-least-32-characters');
    try {
      const id='c8065701-a1af-4b5a-889d-86f7b085406b';
      expect(trustedCorrelation(correlationHeaders(id))).toBe(id);
      expect(trustedCorrelation({'x-dx-correlation':id,'x-dx-correlation-signature':'a'.repeat(64)})).toBeUndefined();
      await withCorrelation(id,async()=>{await Promise.resolve();expect(currentCorrelationId()).toBe(id);});
    } finally {vi.unstubAllEnvs();}
  });
  it('makes database telemetry loss visible without logging the database error',async()=>{
    const {recordOperationalIncident,operationalTelemetry}=await import('@zharfa/database');
    const log=vi.spyOn(console,'error').mockImplementation(()=>{});
    const before=operationalTelemetry().persistenceFailures;
    try {
      await recordOperationalIncident({activityLog:{create:vi.fn().mockRejectedValue(new Error('password=secret')),findMany:vi.fn().mockResolvedValue([])}} as never,{service:'worker',operation:'access.provision',code:'PROVISIONING_OUTCOME_UNKNOWN'});
      expect(operationalTelemetry().persistenceFailures).toBe(before+1);
      expect(JSON.stringify(log.mock.calls)).toContain('TELEMETRY_PERSISTENCE_FAILED');
      expect(JSON.stringify(log.mock.calls)).not.toMatch(/password|secret/);
    } finally {log.mockRestore();}
  });
  it('returns field names but no submitted values or validator internals',async()=>{
    const {validationException}=await import('./validation-error');
    const result=validationException([{property:'phone',value:'secret-phone',constraints:{invalid:'secret-phone invalid'}}]);
    expect(result.getResponse()).toMatchObject({code:'VALIDATION_FAILED',fieldErrors:[{field:'phone',message:expect.any(String)}]});
    expect(JSON.stringify(result.getResponse())).not.toContain('secret-phone');
  });
});

it('bounds operational retention and never selects financial audit records',async()=>{
  const {recordOperationalIncident}=await import('@zharfa/database');
  const clock=vi.spyOn(Date,'now').mockReturnValue(Date.now()+7_200_000);
  const log=vi.spyOn(console,'error').mockImplementation(()=>{});
  const findMany=vi.fn().mockResolvedValue([{id:'expired-operational'}]);
  const deleteMany=vi.fn().mockResolvedValue({count:1});
  try {
    await recordOperationalIncident({activityLog:{create:vi.fn().mockResolvedValue({}),findMany,deleteMany}} as never,{service:'api',operation:'test',code:'CONTROLLED_FAILURE'});
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({where:{action:'application.error',createdAt:{lt:expect.any(Date)}},take:500}));
    expect(deleteMany).toHaveBeenCalledWith({where:{id:{in:['expired-operational']},action:'application.error'}});
  } finally {clock.mockRestore();log.mockRestore();}
});
