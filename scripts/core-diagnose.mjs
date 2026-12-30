import { cases, experiment } from "../apps/playground/src/core-lab/scenarios.ts";

const key = process.argv[2];
const list = cases.filter(([id]) => !key || id === key);
if (!list.length) throw new Error("请选择 C01 至 C05");
let failures = 0;
for (const item of list) {
  console.log("\n", item[0], item[1], item[2]);
  for (const control of [false, true]) {
    const run = experiment(item, control);
    try {
      let final;
      for await (const step of run.iterator) {
        final = step;
        if (key) console.log(step.label, JSON.stringify(step.state));
      }
      if (final?.pass === undefined) throw new Error("没有判定结果");
      console.log(
        control ? `对照 · ${item[4]}` : "复现",
        final.pass ? "PASS" : "FAIL",
        JSON.stringify(final.state)
      );
      if (!final.pass) failures++;
    } catch (error) {
      console.error("ERROR", error);
      process.exitCode = 2;
    } finally {
      await run.close();
    }
  }
}
console.log("\n共", list.length * 2, "组，未通过", failures, "组");
if (failures && !process.exitCode) process.exitCode = 1;
