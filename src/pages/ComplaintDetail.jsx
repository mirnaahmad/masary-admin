// src/pages/ComplaintDetail.jsx
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Badge, Btn, Card, Field, Table, Page, Skel } from "../components/ui";
import { api } from "../api";

export function ComplaintDetail() {
  const { id } = useParams();
  const go = useNavigate();

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getComplaint(id),
      new Promise((resolve) => setTimeout(resolve, 450)),
    ])
      .then(([body]) => {
        if (!active) return;
        const data = body?.data || body;
        const normalized = {
          id: data?.id ?? data?.complaint_id ?? id,
          cat: data?.cat ?? data?.category ?? "عامة",
          type: data?.type ?? data?.category ?? "شكوى",
          date: data?.date ?? data?.created_at ?? data?.time ?? "—",
          status: data?.status ?? data?.state ?? "قيد الانتظار",
          description: data?.description ?? "",
          from:
            data?.from ??
            data?.passenger_name ??
            data?.user_name ??
            data?.user ??
            "راكب غير محدد",
          line: data?.line ?? data?.line_name ?? "—",
          bus: data?.bus ?? data?.bus_plate ?? "—",
          driver: data?.driver ?? data?.driver_name ?? "—",
          ref: data?.ref ?? data?.reference ?? data?.tx ?? "—",
          decision: data?.decision ?? "",
          resolutionNote: data?.resolutionNote ?? data?.note ?? "",
          transactions: Array.isArray(data?.transactions)
            ? data.transactions
            : [],
        };
        setComplaint(normalized);
        setNote(normalized.resolutionNote);
      })
      .catch(
        (error) =>
          active && setErrorMsg(error.message || "تعذر تحميل تفاصيل الشكوى"),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  const isFinancial = complaint?.cat === "مالية";
  const isClosed = complaint?.status === "مغلقة";
  const hasTx =
    Boolean(
      complaint?.ref &&
      String(complaint.ref).trim() !== "" &&
      complaint.ref !== "—",
    ) ||
    (Array.isArray(complaint?.transactions) &&
      complaint.transactions.length > 0);

  const handleDecision = async (decisionType) => {
    if (decisionType === "مرفوضة" && !note.trim()) {
      setErrorMsg("يرجى كتابة سبب الرفض في خانة الملاحظة للراكب قبل التأكيد.");
      return;
    }

    const shouldRefund = isFinancial && decisionType === "مقبولة" && hasTx;

    const defaultNote =
      decisionType === "مقبولة"
        ? shouldRefund
          ? "تم التحقق من المعاملة ورد المبلغ المخصوم إلى محفظتك."
          : "تمت مراجعة الشكوى واتخاذ الإجراء اللازم."
        : note.trim();

    const finalNote = note.trim() || defaultNote;

    try {
      setSaving(true);
      setErrorMsg("");
      await api.resolveComplaint(id, decisionType, finalNote, shouldRefund);
      go("/complaints");
    } catch (error) {
      setErrorMsg(error.message || "تعذر إتمام قرار الشكوى");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Page title="تفاصيل الشكوى" sub="جارٍ تحميل تفاصيل الشكوى...">
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <Skel className="h-32" />
            <Skel className="h-44" />
            <Skel className="h-32" />
          </div>
          <Skel className="h-64" />
        </div>
      </Page>
    );
  }

  if (!complaint) {
    return (
      <Page title="تفاصيل الشكوى">
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
          {errorMsg || "تعذر تحميل تفاصيل الشكوى"}
        </div>
      </Page>
    );
  }

  return (
    <Page
      title={`شكوى ${complaint.id} · ${complaint.type}`}
      sub={`${complaint.cat} · ${complaint.date}`}
      actions={
        isClosed ? (
          <Btn variant="ghost" onClick={() => go("/complaints")}>
            ← العودة للشكاوى
          </Btn>
        ) : (
          <>
            <Btn
              variant="lime"
              disabled={saving}
              onClick={() => handleDecision("مقبولة")}
            >
              {isFinancial && hasTx
                ? "قبول وإرجاع المبلغ"
                : "قبول ومعالجة الشكوى"}
            </Btn>
            <Btn
              disabled={saving}
              variant="ghost"
              className="text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
              onClick={() => handleDecision("مرفوضة")}
            >
              رفض مع ملاحظة
            </Btn>
            <Btn variant="ghost" onClick={() => go("/complaints")}>
              رجوع
            </Btn>
          </>
        )
      }
    >
      {errorMsg && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg("")}
            className="text-xs font-bold text-amber-700 hover:underline"
          >
            إغلاق
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card title="نص الشكوى المرسلة">
            <p className="text-sm leading-relaxed text-slate-700">
              {complaint.description}
            </p>
          </Card>

          {isFinancial && (
            <Card title="المعاملات المالية المرتبطة بالرحلة">
              {complaint.transactions.length ? (
                <Table
                  cols={["المعاملة", "الوقت", "الخط", "المبلغ"]}
                  rows={complaint.transactions}
                  render={(t) => [
                    <span className="font-mono text-xs">
                      {t.id ?? t.code ?? "—"}
                    </span>,
                    t.time ?? t.created_at ?? "—",
                    t.line ?? t.line_name ?? "—",
                    <b>{Number(t.amount ?? 0).toLocaleString("en-US")} ل.س</b>,
                  ]}
                />
              ) : (
                <p className="py-3 text-center text-xs text-slate-400">
                  لا توجد معاملات مرتبطة بهذه الشكوى.
                </p>
              )}
            </Card>
          )}

          <Card
            title={isClosed ? "القرار المتخذ" : "اتخاذ القرار والرد على الراكب"}
          >
            {isClosed ? (
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">نتيجة المراجعة:</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      complaint.decision === "مرفوضة"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {complaint.decision || "تمت المعالجة"}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 text-slate-700">
                  <span className="mb-1 block text-xs font-semibold text-slate-400">
                    الرد المرسل للراكب:
                  </span>
                  {complaint.resolutionNote || "تم إغلاق الشكوى."}
                </div>
              </div>
            ) : (
              <Field label="ملاحظة / رد للراكب (إجبارية في حال الرفض)">
                <textarea
                  className="inp h-24"
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    if (errorMsg) setErrorMsg("");
                  }}
                  placeholder={
                    isFinancial
                      ? "مثال: تم التحقق ورد المبلغ المخصوم مرتين إلى محفظتك."
                      : "مثال: تم تنبيه السائق ومتابعة التزام الحافلات بمواعيد الانطلاق."
                  }
                />
              </Field>
            )}
          </Card>
        </div>

        <Card title="تفاصيل الشكوى">
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-xs text-slate-400">الحالة</dt>
              <dd>
                <Badge>{complaint.status}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">الراكب</dt>
              <dd className="font-bold text-navy">{complaint.from}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">الرحلة والحافلة</dt>
              <dd>
                {complaint.line} · {complaint.bus} · {complaint.date}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">السائق المعني</dt>
              <dd>{complaint.driver}</dd>
            </div>
            {complaint.ref && (
              <div>
                <dt className="text-xs text-slate-400">
                  رقم المرجع / المعاملة
                </dt>
                <dd className="font-mono text-xs">{complaint.ref}</dd>
              </div>
            )}
          </dl>
        </Card>
      </div>
    </Page>
  );
}
