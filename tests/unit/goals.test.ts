import { describe, expect, it } from "vitest";
import { goalMetrics, projectWealth } from "@/modules/goals/math";
import type { ProjectionInput } from "@/modules/goals/contracts";

const assumptions: ProjectionInput = {
  mode:"expected",salaryIdr:"6500000",livingIdr:"2300000",extraExpensesIdr:"0",extraIncomeIdr:"0",
  bonusIdr:"2200000",bonusFrequency:3,bonusMonths:[],
};

describe("goal coverage and projections",()=>{
  it("computes emergency coverage and checks zero essentials",()=>{
    const input={progressIdr:"4000000",targetIdr:"13800000",essentialIdr:"2300000"};
    expect(goalMetrics(input)).toEqual({remainingIdr:"9800000",percent:"28.99",coverage:"1.74",reached:false});
    expect(goalMetrics({...input,essentialIdr:"0"}).coverage).toBeNull();
  });
  it("uses exact regular savings and three annual bonuses",()=>{
    const result=projectWealth("2026-12-12","4000000","100000000",null,assumptions);
    expect(result.regularIdr).toBe("4200000");
    expect(result.annualBonusIdr).toBe("6600000");
    expect(result.annualIdr).toBe("57000000");
    expect(result.averageIdr).toBe("4750000");
    expect(result.rows.filter(row=>row.incomeIdr==="8700000").map(row=>row.contributionIdr)).toEqual(["6400000","6400000","6400000"]);
  });
  it("counts next month-end as the first installment, rounds required contributions up",()=>{
    const result=projectWealth("2026-12-12","4000000","100000000","2028-10-31",{...assumptions,mode:"conservative"});
    expect(result.contributions).toBe(23);
    expect(result.completion).toBe("2028-11-30");
    expect(result.shortfallIdr).toBe("3600000");
    expect(result.requiredMonthlyIdr).toBe("4363637");
    expect(result.rows[1].day).toBe("2027-02-28");
  });
  it("lets explicit bonus months override frequency, including leap years",()=>{
    const result=projectWealth("2027-12-31","0","99999999",null,{...assumptions,bonusMonths:[2,2]});
    expect(result.rows.find(row=>row.day==="2028-02-29")?.contributionIdr).toBe("6400000");
    expect(result.annualBonusIdr).toBe("2200000");
  });
  it("handles zero, negative and exact large amounts",()=>{
    const input={...assumptions,mode:"conservative" as const,salaryIdr:"0"};
    expect(projectWealth("2026-12-12","0","10",null,input).completion).toBeNull();
    expect(projectWealth("2026-12-12","0","10",null,{...input,plannedIdr:"0"}).completion).toBeNull();
    expect(projectWealth("2026-12-12","9007199254740993","9007199254740994",null,{...input,plannedIdr:"1"}).contributions).toBe(1);
    expect(projectWealth("2026-12-12","10","10",null,input).contributions).toBe(0);
  });
});
