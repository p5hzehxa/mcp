import test from "node:test";
import assert from "node:assert/strict";
import { buildDailyOperationsReport } from "../src/business-ai/daily-report.js";

const now = new Date("2026-11-17T12:00:00.000Z");
const task = (title, status, due_at = null) => ({ title, status, due_at });

test("groups overdue, due-today, blocked, in-progress and completed tasks", () => {
  const report = buildDailyOperationsReport([
    task("Late task", "todo", "2026-11-16T10:00:00.000Z"),
    task("Due today", "todo", "2026-11-17T10:00:00.000Z"),
    task("Blocked task", "blocked"),
    task("Working task", "in_progress"),
    task("Finished task", "done"),
  ], now);

  assert.match(report, /المهام المتأخرة[\s\S]*Late task/);
  assert.match(report, /المهام المستحقة اليوم[\s\S]*Due today/);
  assert.match(report, /المهام المتوقفة وتحتاج إلى متابعة[\s\S]*Blocked task/);
  assert.match(report, /المهام قيد التنفيذ[\s\S]*Working task/);
  assert.match(report, /المهام المكتملة[\s\S]*Finished task/);
  assert.match(report, /إجمالي المهام: 5/);
});

test("does not classify completed or cancelled tasks as overdue or due today", () => {
  const report = buildDailyOperationsReport([
    task("Done yesterday", "done", "2026-11-16T10:00:00.000Z"),
    task("Cancelled today", "cancelled", "2026-11-17T10:00:00.000Z"),
  ], now);

  const overdue = report.split("المهام المتأخرة")[1].split("المهام المستحقة اليوم")[0];
  const dueToday = report.split("المهام المستحقة اليوم")[1].split("المهام المتوقفة")[0];
  assert.doesNotMatch(overdue, /Done yesterday|Cancelled today/);
  assert.doesNotMatch(dueToday, /Done yesterday|Cancelled today/);
});

test("returns a readable report with empty-state labels when there are no tasks", () => {
  const report = buildDailyOperationsReport([], now);
  assert.match(report, /إجمالي المهام: 0/);
  assert.equal((report.match(/- لا يوجد/g) ?? []).length, 5);
  assert.ok(report.includes("\n"));
});
