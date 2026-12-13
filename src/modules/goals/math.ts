import type { Goal, ProjectionInput } from "./contracts";

const positive = (value: bigint) => value > 0n ? value : 0n;
const ceil = (value: bigint, divisor: bigint) => (value + divisor - 1n) / divisor;
function scaled(value: bigint, total: bigint, multiplier: bigint) {
  if (total <= 0n) return null;
  const hundredths = (positive(value) * multiplier * 100n + total / 2n) / total;
  return `${hundredths / 100n}.${String(hundredths % 100n).padStart(2,"0")}`;
}
export function goalMetrics(goal: Pick<Goal,"progressIdr"|"targetIdr"|"essentialIdr">) {
  const current = BigInt(goal.progressIdr), target = BigInt(goal.targetIdr);
  return {
    remainingIdr: positive(target-current).toString(),
    percent: scaled(current,target,100n),
    coverage: scaled(current,BigInt(goal.essentialIdr ?? "0"),1n),
    reached: current>=target,
  };
}

function period(on: string, offset: number) {
  const [year, month] = on.split("-").map(Number);
  return new Date(Date.UTC(year,month+offset,0)).toISOString().slice(0,10);
}

export function projectWealth(on: string, currentIdr: string, targetIdr: string, deadline: string | null, assumptions: ProjectionInput) {
  const current = BigInt(currentIdr), target = BigInt(targetIdr), gap = positive(target-current);
  const regularIncome = BigInt(assumptions.salaryIdr)+BigInt(assumptions.extraIncomeIdr);
  const expenses = BigInt(assumptions.livingIdr)+BigInt(assumptions.extraExpensesIdr);
  const regular = assumptions.plannedIdr === undefined ? regularIncome-expenses : BigInt(assumptions.plannedIdr);
  const frequency = assumptions.bonusFrequency;
  const months = new Set(assumptions.bonusMonths.length ? assumptions.bonusMonths
    : Array.from({length:12},(_,i)=>i+1).filter(month=>Math.floor(month*frequency/12)>Math.floor((month-1)*frequency/12)));
  const bonus = (month: number) => assumptions.mode!=="conservative" && months.has(month) ? BigInt(assumptions.bonusIdr) : 0n;
  let wealth = current, completion = gap===0n ? on : null, contributions = gap===0n ? 0 : null;
  let targetMonths = 0, deadlinePlanned = 0n, deadlineBonuses = 0n, yearEnd = current;
  let annualBonus = 0n;
  const rows: { day: string; projectedIdr: string; incomeIdr: string; contributionIdr: string }[] = [];
  for (let offset=1;offset<=600;offset++) {
    const day = period(on,offset);
    const extra = bonus(Number(day.slice(5,7)));
    wealth += regular+extra;
    if (day.slice(0,4)===on.slice(0,4)) yearEnd=wealth;
    if (deadline && day<=deadline) {
      targetMonths++;
      deadlinePlanned+=regular+extra;
      deadlineBonuses+=extra;
    }
    if (offset<=12) {
      annualBonus+=extra;
      rows.push({day,projectedIdr:wealth.toString(),incomeIdr:(regularIncome+extra).toString(),contributionIdr:(regular+extra).toString()});
    }
    if (completion===null && wealth>=target) { completion=day; contributions=offset; }
  }
  const annual = regular*12n+annualBonus;
  const validDeadline = deadline && deadline<=period(on,600);
  const shortfall = validDeadline ? positive(gap-deadlinePlanned) : null;
  return {rows, completion, contributions, regularIdr:regular.toString(), annualIdr:annual.toString(),
    annualBonusIdr:annualBonus.toString(), averageIdr:(annual/12n).toString(), yearEndIdr:yearEnd.toString(),
    requiredMonthlyIdr:validDeadline && targetMonths ? ceil(positive(gap-deadlineBonuses),BigInt(targetMonths)).toString() : null,
    shortfallIdr:shortfall?.toString() ?? null};
}
