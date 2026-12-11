export type DailyReportTask = {
  title: string;
  status: "todo" | "in_progress" | "blocked" | "done" | "cancelled";
  due_at: string | null;
};

export function buildDailyOperationsReport(
  tasks: DailyReportTask[],
  now?: Date
): string;
