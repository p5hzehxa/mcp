export function buildDailyOperationsReport(tasks, now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA").format(now);
  const dueDate = (value) => value
    ? new Intl.DateTimeFormat("en-CA").format(new Date(value))
    : "";
  const overdue = tasks.filter((task) => task.due_at && dueDate(task.due_at) < today && !["done", "cancelled"].includes(task.status));
  const dueToday = tasks.filter((task) => task.due_at && dueDate(task.due_at) === today && !["done", "cancelled"].includes(task.status));
  const blocked = tasks.filter((task) => task.status === "blocked");
  const inProgress = tasks.filter((task) => task.status === "in_progress");
  const completed = tasks.filter((task) => task.status === "done");
  const section = (heading, items) => [
    heading,
    ...(items.length ? items.map((task) => `- ${task.title}${task.due_at ? " — الاستحقاق: " + new Date(task.due_at).toLocaleDateString("ar-JO") : ""}`) : ["- لا يوجد"])
  ];
  const lines = [
    "تقرير العمليات اليومي — Business AI",
    "التاريخ: " + now.toLocaleDateString("ar-JO"),
    "",
    `إجمالي المهام: ${tasks.length} | قيد التنفيذ: ${inProgress.length} | متوقفة: ${blocked.length} | مكتملة: ${completed.length}`,
    "",
    ...section("المهام المتأخرة", overdue),
    "",
    ...section("المهام المستحقة اليوم", dueToday),
    "",
    ...section("المهام المتوقفة وتحتاج إلى متابعة", blocked),
    "",
    ...section("المهام قيد التنفيذ", inProgress),
    "",
    ...section("المهام المكتملة", completed)
  ];
  return lines.join("\n");
}
