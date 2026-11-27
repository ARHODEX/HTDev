import { describe, expect, it } from "vitest";
import { catalogQuery } from "./catalog-query";
describe("catalog URL validation", () => {
  it("normalizes repeated query keys instead of treating arrays as strings", () => {
    expect(catalogQuery({q:["first","second"],sort:["title","newest"]})).toMatchObject({invalid:true,q:"first",sort:"title"});
  });
  it.each(["-1","0","Infinity","1.5","100001","NaN"])("normalizes invalid page %s", page => { expect(catalogQuery({page})).toMatchObject({invalid:true,page:1}); });
  it("retains supported combinations and rejects unknown offer/sort", () => {
    expect(catalogQuery({q:"  test ",category:"backend",topic:"api",level:"advanced",sort:"price_desc",offer:"PAID",page:"2"})).toMatchObject({invalid:false,q:"test",page:2,sort:"price_desc",level:"advanced"});
    expect(catalogQuery({offer:"FAKE",sort:"FAKE"})).toMatchObject({invalid:true,offer:undefined,sort:"catalog"});
  });
});
