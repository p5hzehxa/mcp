import React, { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "./supabase";
import { extractDocumentText, validateDocumentSignature } from "./document-extract";
import { buildDailyOperationsReport } from "./daily-report.js";
import "./style.css";

type Organization = { id: string; name: string; slug: string; created_at: string };
type BusinessDocument = { id: string; filename: string; mime_type: string | null; storage_path: string | null; size_bytes: number | null; created_at: string };
type Task = {
  id: string;
  title: string;
  description: string | null;
  status: "todo" | "in_progress" | "blocked" | "done" | "cancelled";
  priority: "low" | "normal" | "high" | "urgent";
  due_at: string | null;
  created_at: string;
};

export default function BusinessAIApp() {
  const [session, setSession] = useState<Session | null>(null);
  const taskLoadSequence = useRef(0);
  const documentLoadSequence = useRef(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [orgId, setOrgId] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [documents, setDocuments] = useState<BusinessDocument[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extractingDocumentId, setExtractingDocumentId] = useState("");
  const [extractedDocument, setExtractedDocument] = useState<{ id: string; filename: string; text: string } | null>(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskDueAt, setTaskDueAt] = useState("");
  const [taskPriority, setTaskPriority] = useState<Task["priority"]>("normal");
  const [dailyReport, setDailyReport] = useState("");

  const loadOrganizations = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("organizations")
      .select("id,name,slug,created_at")
      .order("created_at", { ascending: true });
    if (error) throw error;
    const rows = (data ?? []) as Organization[];
    setOrganizations(rows);
    setOrgId((current) => rows.some((row) => row.id === current) ? current : rows[0]?.id ?? "");
  }, []);

  const loadTasks = useCallback(async (organizationId: string) => {
    const sequence = ++taskLoadSequence.current;
    if (!supabase || !organizationId) {
      setTasks([]);
      return;
    }
    const { data, error } = await supabase
      .from("tasks")
      .select("id,title,description,status,priority,due_at,created_at")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    if (sequence === taskLoadSequence.current) setTasks((data ?? []) as Task[]);
  }, []);

  const loadDocuments = useCallback(async (organizationId: string) => {
    const sequence = ++documentLoadSequence.current;
    if (!supabase || !organizationId) {
      setDocuments([]);
      return;
    }
    const { data, error } = await supabase
      .from("documents")
      .select("id,filename,mime_type,storage_path,size_bytes,created_at")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    if (sequence === documentLoadSequence.current) setDocuments((data ?? []) as BusinessDocument[]);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) {
        setSession(data.session);
        setLoading(false);
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !supabase) {
      void loadTasks("");
      void loadDocuments("");
      setOrganizations([]);
      setOrgId("");
      return;
    }
    setLoading(true);
    loadOrganizations()
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [session, loadOrganizations, loadTasks, loadDocuments]);

  useEffect(() => {
    setTasks([]);
    setDocuments([]);
    setExtractedDocument(null);
    if (orgId) {
      loadTasks(orgId).catch((err: Error) => setError(err.message));
      loadDocuments(orgId).catch((err: Error) => setError(err.message));
    } else {
      void loadTasks("");
      void loadDocuments("");
    }
  }, [orgId, loadTasks, loadDocuments]);

  async function handleAuth(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = mode === "signup"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (mode === "signup" && !result.data.session) {
        setNotice("تم إنشاء الطلب. تحقق من بريدك الإلكتروني لتأكيد الحساب، ثم سجّل الدخول.");
      } else {
        setNotice(mode === "signup" ? "تم إنشاء الحساب." : "تم تسجيل الدخول.");
      }
      setSession(result.data.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إكمال تسجيل الدخول.");
    } finally { setBusy(false); }
  }

  async function createOrganization(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !session?.user || !orgName.trim()) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { data: id, error: createError } = await supabase.rpc("create_organization", {
        p_name: orgName.trim()
      });
      if (createError) throw createError;
      if (typeof id !== "string") throw new Error("لم يُرجع الخادم معرّف مساحة الشركة.");
      setOrgName("");
      await loadOrganizations();
      setOrgId(id);
      setNotice("تم إنشاء مساحة الشركة بنجاح.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إنشاء مساحة الشركة.");
    } finally { setBusy(false); }
  }

  async function createTask(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !session?.user || !orgId || !taskTitle.trim()) return;
    setBusy(true); setError("");
    try {
      const { error } = await supabase.from("tasks").insert({
        organization_id: orgId, title: taskTitle.trim(),
        priority: taskPriority, description: taskDescription.trim() || null,
        due_at: taskDueAt ? new Date(taskDueAt + "T23:59:59.000Z").toISOString() : null,
        created_by: session.user.id
      });
      if (error) throw error;
      setTaskTitle("");
      setTaskDescription("");
      setTaskDueAt("");
      await loadTasks(orgId);
      setNotice("تمت إضافة المهمة.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حفظ المهمة.");
    } finally { setBusy(false); }
  }

  async function uploadDocument(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !session?.user || !orgId || !selectedFile) return;
    setBusy(true); setError(""); setNotice("");
    const file = selectedFile;
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const mimeByExtension: Record<string, string> = {
      pdf: "application/pdf",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      xls: "application/vnd.ms-excel",
      csv: "text/csv"
    };
    const contentType = mimeByExtension[extension];
    if (!contentType) {
      setError("نوع الملف غير مدعوم. اختر PDF أو Excel أو CSV.");
      setBusy(false);
      return;
    }
    if (file.size <= 0 || file.size > 20 * 1024 * 1024) {
      setError("حجم الملف يجب أن يكون أكبر من صفر ولا يتجاوز 20 ميغابايت.");
      setBusy(false);
      return;
    }
    const safeName = file.name.replace(/[\\/]/g, "_").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 180) || "document";
    const path = `${orgId}/${session.user.id}/${crypto.randomUUID()}-${safeName}`;
    try {
      const signatureSample = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
      validateDocumentSignature(file.name, signatureSample);
      const { error: uploadError } = await supabase.storage
        .from("business-documents")
        .upload(path, file, { contentType, upsert: false });
      if (uploadError) throw uploadError;
      const { error: metadataError } = await supabase.from("documents").insert({
        organization_id: orgId,
        filename: file.name.slice(0, 255),
        mime_type: contentType,
        storage_path: path,
        size_bytes: file.size,
        uploaded_by: session.user.id
      });
      if (metadataError) {
        const { error: cleanupError } = await supabase.storage.from("business-documents").remove([path]);
        if (cleanupError) {
          throw new Error("تعذر حفظ بيانات المستند، كما تعذر تنظيف الملف المرفوع (" + cleanupError.message + "). يرجى مراجعة التخزين.");
        }
        throw metadataError;
      }
      setSelectedFile(null);
      await loadDocuments(orgId);
      setNotice("تم رفع المستند وحفظ بياناته بأمان.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر رفع المستند.");
    } finally {
      setBusy(false);
    }
  }

  async function downloadDocument(document: BusinessDocument) {
    if (!supabase || !document.storage_path) return;
    setError("");
    const downloadWindow = window.open("about:blank", "_blank");
    if (!downloadWindow) {
      setError("يرجى السماح بفتح نافذة التنزيل لهذا الموقع ثم المحاولة مجدداً.");
      return;
    }
    downloadWindow.opener = null;
    try {
      const { data, error } = await supabase.storage
        .from("business-documents")
        .createSignedUrl(document.storage_path, 60);
      if (error) throw error;
      downloadWindow.location.href = data.signedUrl;
    } catch (err) {
      downloadWindow.close();
      setError(err instanceof Error ? err.message : "تعذر إنشاء رابط تنزيل آمن.");
    }
  }

  async function extractSavedDocument(document: BusinessDocument) {
    if (!supabase || !document.storage_path) return;
    setExtractingDocumentId(document.id);
    setExtractedDocument(null);
    setError("");
    setNotice("");
    try {
      const { data: signed, error: signedError } = await supabase.storage
        .from("business-documents")
        .createSignedUrl(document.storage_path, 60);
      if (signedError) throw signedError;
      const response = await fetch(signed.signedUrl);
      if (!response.ok) throw new Error("تعذر تنزيل الملف للمعالجة المحلية.");
      const buffer = await response.arrayBuffer();
      const text = await extractDocumentText(document.filename, buffer);
      setExtractedDocument({ id: document.id, filename: document.filename, text });
      setNotice("اكتمل استخراج النص داخل متصفحك. لم يُرسل النص إلى خدمة ذكاء اصطناعي أو يُحفظ في قاعدة البيانات.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر استخراج نص المستند.");
    } finally {
      setExtractingDocumentId("");
    }
  }

  function generateDailyReport() {
    setDailyReport(buildDailyOperationsReport(tasks));
  }

  async function updateTaskStatus(task: Task, status: Task["status"]) {
    if (!supabase || !orgId) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.from("tasks").update({ status }).eq("id", task.id).eq("organization_id", orgId);
      if (error) throw error;
      await loadTasks(orgId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث حالة المهمة.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setError(error.message);
    else setNotice("تم تسجيل الخروج.");
  }

  if (!supabaseConfigured) {
    return <main className="shell"><section className="panel">
      <p className="eyebrow">BUSINESS AI</p><h1>إعداد الاتصال مطلوب</h1>
      <p>أضف متغيري البيئة VITE_SUPABASE_URL وVITE_SUPABASE_PUBLISHABLE_KEY في إعدادات البناء. لا تضع مفتاح service_role هنا أبداً.</p>
    </section></main>;
  }
  if (loading) return <main className="shell"><section className="panel"><p>جارٍ تحميل مساحة العمل…</p></section></main>;

  if (!session) return <main className="shell auth-shell">
    <section className="brand"><p className="eyebrow">BUSINESS AI / WORKSPACE</p><h1>إدارة أعمالك<br/>بوضوح أكبر.</h1><p>مساحة موحدة للمهام والوثائق ومتابعة العمل، مع صلاحيات منفصلة لكل شركة.</p></section>
    <form className="panel auth-panel" onSubmit={handleAuth}>
      <h2>{mode === "login" ? "تسجيل الدخول" : "إنشاء حساب"}</h2>
      <label>البريد الإلكتروني<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
      <label>كلمة المرور<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} /></label>
      <button disabled={busy}>{busy ? "جارٍ التنفيذ…" : mode === "login" ? "دخول" : "إنشاء الحساب"}</button>
      <button type="button" className="link-button" onClick={()=>setMode(mode === "login" ? "signup" : "login")}>{mode === "login" ? "ليس لديك حساب؟ أنشئ حساباً" : "لديك حساب؟ سجّل الدخول"}</button>
      {notice && <p className="notice">{notice}</p>}{error && <p className="error">{error}</p>}
    </form>
  </main>;

  return <main className="app-shell">
    <header className="topbar"><div><p className="eyebrow">BUSINESS AI</p><strong>مساحة إدارة الأعمال</strong></div><button className="secondary" onClick={signOut}>تسجيل الخروج</button></header>
    <section className="welcome"><div><p className="eyebrow">لوحة العمليات</p><h1>مرحباً بعودتك</h1><p>تابع أعمال فريقك من مكان واحد.</p></div><span className="user-chip">{session.user.email}</span></section>
    {notice && <p className="notice">{notice}</p>}{error && <p className="error">{error}</p>}
    {organizations.length === 0 ? <section className="panel empty-state"><h2>ابدأ بمساحة شركتك</h2><p>أنشئ مساحة مستقلة للشركة لتجميع مهامها ووثائقها.</p><form onSubmit={createOrganization} className="inline-form"><input required minLength={2} placeholder="اسم الشركة" value={orgName} onChange={e=>setOrgName(e.target.value)} /><button disabled={busy}>إنشاء مساحة الشركة</button></form></section> : <>
      <section className="panel org-panel"><label>مساحة العمل<select value={orgId} onChange={e=>setOrgId(e.target.value)}>{organizations.map(org=><option key={org.id} value={org.id}>{org.name}</option>)}</select></label><form onSubmit={createOrganization} className="inline-form"><input required minLength={2} placeholder="إضافة شركة أخرى" value={orgName} onChange={e=>setOrgName(e.target.value)} /><button className="secondary" disabled={busy}>إضافة</button></form></section>
      <section className="stats"><article className="panel"><span>إجمالي المهام</span><strong>{tasks.length}</strong></article><article className="panel"><span>قيد التنفيذ</span><strong>{tasks.filter(t=>t.status==="in_progress").length}</strong></article><article className="panel"><span>مكتملة</span><strong>{tasks.filter(t=>t.status==="done").length}</strong></article><article className="panel"><span>تحتاج متابعة</span><strong>{tasks.filter(t=>t.status==="blocked").length}</strong></article></section>
      <section className="panel"><div className="section-heading"><div><h2>المهام</h2><p>سجل أعمال الشركة وحالة التنفيذ.</p></div><button type="button" className="secondary" onClick={generateDailyReport}>إنشاء تقرير اليوم</button></div><form className="task-form" onSubmit={createTask}><input required placeholder="عنوان المهمة" value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} /><textarea rows={2} placeholder="وصف مختصر (اختياري)" value={taskDescription} onChange={e=>setTaskDescription(e.target.value)} /><div className="task-form-meta"><label>تاريخ الاستحقاق<input type="date" value={taskDueAt} onChange={e=>setTaskDueAt(e.target.value)} /></label><label>الأولوية<select value={taskPriority} onChange={e=>setTaskPriority(e.target.value as Task["priority"])}><option value="low">منخفضة</option><option value="normal">عادية</option><option value="high">عالية</option><option value="urgent">عاجلة</option></select></label><button disabled={busy}>إضافة مهمة</button></div></form>
        {tasks.length === 0 ? <p className="muted">لا توجد مهام بعد. أضف أول مهمة للبدء.</p> : <div className="task-list">{tasks.map(task=><article className="task-row" key={task.id}><div><strong>{task.title}</strong>{task.description && <small>{task.description}</small>}<small>الأولوية: {task.priority === "urgent" ? "عاجلة" : task.priority === "high" ? "عالية" : task.priority === "low" ? "منخفضة" : "عادية"}{task.due_at ? " • الاستحقاق: " + new Date(task.due_at).toLocaleDateString("ar-JO") : ""}</small></div><select aria-label={"حالة "+task.title} value={task.status} onChange={e=>updateTaskStatus(task,e.target.value as Task["status"])}><option value="todo">جديدة</option><option value="in_progress">قيد التنفيذ</option><option value="blocked">متوقفة</option><option value="done">مكتملة</option><option value="cancelled">ملغاة</option></select></article>)}</div>}
        {dailyReport && <div className="extracted-preview"><div className="section-heading"><div><h3>تقرير العمليات اليومي</h3><p>ملخص محلي من بيانات المهام الحالية.</p></div><button type="button" className="secondary" onClick={()=>setDailyReport("")}>إغلاق</button></div><textarea readOnly rows={14} value={dailyReport} aria-label="تقرير العمليات اليومي" /></div>}
      </section>
      <section className="panel">
        <div className="section-heading"><div><h2>مستندات الشركة</h2><p>ملفات خاصة لا يستطيع الوصول إليها إلا أعضاء الشركة المصرّح لهم.</p></div></div>
        <form className="document-form" onSubmit={uploadDocument}>
          <label>اختر ملفاً (PDF أو Excel أو CSV، حتى 20 ميغابايت)
            <input type="file" accept=".pdf,.xlsx,.xls,.csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" onChange={e=>setSelectedFile(e.target.files?.[0] ?? null)} />
          </label>
          <button disabled={busy || !selectedFile}>{busy ? "جارٍ الرفع…" : "رفع المستند"}</button>
        </form>
        {documents.length === 0 ? <p className="muted">لا توجد مستندات في مساحة الشركة حالياً.</p> : <div className="document-list">{documents.map(document=><article className="document-row" key={document.id}><div><strong>{document.filename}</strong><small>{document.size_bytes ? (document.size_bytes / 1024 / 1024).toFixed(2) + " MB" : "الحجم غير متاح"} · {new Date(document.created_at).toLocaleDateString("ar-JO")}</small></div><div className="document-actions"><button type="button" className="secondary" onClick={()=>extractSavedDocument(document)} disabled={Boolean(extractingDocumentId)}>{extractingDocumentId === document.id ? "جارٍ استخراج النص…" : "استخراج النص"}</button><button type="button" className="secondary" onClick={()=>downloadDocument(document)}>تنزيل</button></div></article>)}</div>}
        {extractedDocument && <div className="extracted-preview"><div className="section-heading"><div><h3>معاينة النص المستخرج</h3><p>{extractedDocument.filename} — المعالجة محلية داخل المتصفح</p></div><button type="button" className="secondary" onClick={()=>setExtractedDocument(null)}>إغلاق</button></div><textarea readOnly rows={12} value={extractedDocument.text} aria-label="النص المستخرج من المستند" /></div>}
      </section>
    </>}
    <footer>نسخة أولية — لا توجد مدفوعات أو إجراءات خارجية مفعّلة.</footer>
  </main>;
}

