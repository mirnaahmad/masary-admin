// src/pages/Complaints.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Btn, Chips, Empty, Table, Page, Skel } from "../components/ui";
import { api } from "../api";

const Search = ({ v, set, ph }) => (
  <input
    className="inp max-w-sm bg-white"
    value={v}
    onChange={(e) => set(e.target.value)}
    placeholder={ph}
    aria-label={ph}
  />
);

const Link2 = ({ to, children }) => (
  <Link
    to={to}
    className="rounded-lg border border-line bg-slate-50 px-3 py-1 text-xs font-semibold text-navy transition hover:border-navy hover:bg-navy hover:text-white"
  >
    {children}
  </Link>
);

export function Complaints() {
  const [q, setQ] = useState("");
  const [f, setF] = useState("قيد الانتظار");
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.getComplaints(),
      new Promise((resolve) => setTimeout(resolve, 450)),
    ])
      .then(([body]) => {
        if (!active) return;
        const complaints = Array.isArray(body)
          ? body
          : body?.results || body?.data || body?.complaints || [];
        setList(
          complaints.map((c) => ({
            id: c.id ?? c.complaint_id,
            from:
              c.from ??
              c.passenger_name ??
              c.user_name ??
              c.user ??
              "راكب غير محدد",
            cat: c.cat ?? c.category ?? "عامة",
            type: c.type ?? c.category ?? "شكوى",
            ref: c.ref ?? c.reference ?? c.tx ?? c.transaction_id ?? "—",
            date: c.date ?? c.created_at ?? c.time ?? "—",
            status: c.status ?? c.state ?? "قيد الانتظار",
            description: c.description ?? "",
          })),
        );
        setErrorMsg("");
      })
      .catch(
        (error) => active && setErrorMsg(error.message || "تعذر تحميل الشكاوى"),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const pendingCount = useMemo(
    () => list.filter((c) => c.status === "قيد الانتظار").length,
    [list],
  );

  const rows = useMemo(
    () =>
      list.filter(
        (c) =>
          (String(c.id) + c.from + c.type + (c.ref || ""))
            .toLowerCase()
            .includes(q.trim().toLowerCase()) &&
          (f === "الكل" || c.status === f || c.cat === f),
      ),
    [list, q, f],
  );

  const isFiltering = q.trim() !== "" || f !== "الكل";

  return (
    <Page
      title="الشكاوى"
      sub={
        loading
          ? "جارٍ تحميل الشكاوى..."
          : `${pendingCount} قيد الانتظار · ${list.length} إجمالي`
      }
    >
      {errorMsg && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {!loading && list.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Search
            v={q}
            set={setQ}
            ph="ابحث برقم الشكوى أو اسم الراكب أو النوع..."
          />
          <Chips
            items={["الكل", "قيد الانتظار", "مالية", "عامة", "مغلقة"]}
            value={f}
            onChange={setF}
          />
        </div>
      )}

      {loading ? (
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <div className="h-11 border-b border-line bg-slate-50 px-4 text-sm font-semibold text-slate-500 flex items-center">
            جاري تحميل الشكاوى...
          </div>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="border-b border-line p-3 last:border-0">
              <Skel className="h-6 w-full" />
            </div>
          ))}
        </div>
      ) : rows.length > 0 ? (
        <Table
          cols={[
            "الرقم",
            "المرسل",
            "التصنيف",
            "النوع",
            "المرجع",
            "التاريخ",
            "الحالة",
            "",
          ]}
          rows={rows}
          render={(c) => [
            <span className="font-mono font-semibold text-navy">{c.id}</span>,
            <b>{c.from}</b>,
            c.cat,
            c.type,
            c.ref || "—",
            c.date,
            <Badge>{c.status}</Badge>,
            <div className="flex justify-end">
              <Link2 to={`/complaints/${c.id}`}>
                {c.status === "مغلقة" ? "التفاصيل" : "مراجعة"}
              </Link2>
            </div>,
          ]}
        />
      ) : (
        <div className="rounded-xl border border-line bg-white">
          <Empty
            title={
              f === "قيد الانتظار" && !q.trim()
                ? "لا يوجد شكاوى قيد الانتظار"
                : "لا توجد شكاوى مطابقة"
            }
            text={
              f === "قيد الانتظار" && !q.trim()
                ? "تمت معالجة جميع الشكاوى الواردة! عندما يرسل الراكب شكوى جديدة ستظهر هنا مباشرة."
                : "جرّب تغيير كلمة البحث أو اختيار فلتر آخر."
            }
            action={
              isFiltering && (
                <Btn
                  variant="ghost"
                  onClick={() => {
                    setQ("");
                    setF("الكل");
                  }}
                >
                  عرض كل الشكاوى
                </Btn>
              )
            }
          />
        </div>
      )}
    </Page>
  );
}
