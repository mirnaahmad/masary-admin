// src/pages/Lines.jsx
import { useEffect, useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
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

export function Lines() {
  const go = useNavigate();
  const [q, setQ] = useState("");
  const [f, setF] = useState("الكل");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [allLines, setAllLines] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoadError("");
    Promise.all([
      api.getLines().then((data) => {
        const normalized = (Array.isArray(data) ? data : []).map((line) => ({
          ...line,
          stops: line.stopsCount ?? line.stops ?? 0,
          buses: line.busesCount ?? line.buses ?? 0,
        }));
        setAllLines(normalized);
      }),
      new Promise((resolve) => setTimeout(resolve, 450)),
    ])
      .catch((err) => {
        setAllLines([]);
        setLoadError(err?.message || "تعذر تحميل الخطوط من الخادم.");
      })
      .finally(() => setLoading(false));
  }, []);

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setDeleteError("");
    try {
      await api.deleteLine(confirmDelete.id);
      setAllLines((prev) => prev.filter((l) => l.id !== confirmDelete.id));
      setConfirmDelete(null);
    } catch (error) {
      setConfirmDelete(null);
      setDeleteError(error?.message || "تعذر حذف الخط. حاولي مرة أخرى.");
    }
  };

  const rows = useMemo(
    () =>
      allLines.filter(
        (l) =>
          l.name.toLowerCase().includes(q.trim().toLowerCase()) &&
          (f === "الكل" || l.status === f),
      ),
    [allLines, q, f],
  );

  return (
    <Page
      title="الخطوط والمحطات"
      sub={loading ? "جارٍ تحميل الخطوط..." : `${allLines.length} خطوط`}
      actions={<Btn onClick={() => go("/lines/new")}>+ خط جديد</Btn>}
    >
      {deleteError && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <span>{deleteError}</span>
          <button
            type="button"
            onClick={() => setDeleteError("")}
            className="text-xs font-bold text-amber-700 hover:underline"
          >
            إغلاق
          </button>
        </div>
      )}
      {loadError && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {loadError}
        </div>
      )}
      {confirmDelete && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy/20 bg-navy px-4 py-3 text-white shadow-sm">
          <div className="flex items-center gap-2.5 text-sm">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-lime/20 text-xs font-bold text-lime">
              !
            </span>
            <span>
              هل تريدين حذف خط{" "}
              <strong className="text-lime">«{confirmDelete.name}»</strong>؟ لا
              يمكن التراجع عن هذا الإجراء.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={executeDelete}
              className="rounded-lg bg-lime px-3.5 py-1.5 text-xs font-bold text-navy transition hover:opacity-90"
            >
              تأكيد الحذف
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="rounded-lg border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              تراجع
            </button>
          </div>
        </div>
      )}

      {!loading && allLines.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Search v={q} set={setQ} ph="ابحث باسم الخط..." />
          <Chips items={["الكل", "منشور", "مسودة"]} value={f} onChange={setF} />
        </div>
      )}

      {loading ? (
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <div className="h-11 border-b border-line bg-slate-50" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="border-b border-line p-3 last:border-0">
              <Skel className="h-6 w-full" />
            </div>
          ))}
        </div>
      ) : rows.length > 0 ? (
        <Table
          cols={["رقم", "الخط", "التعرفة", "المحطات", "الباصات", "الحالة", ""]}
          rows={rows}
          render={(l) => [
            l.id,
            l.name,
            `${Number(l.fare || 1500).toLocaleString()} ل.س`,
            l.stops,
            l.buses,
            <Badge>{l.status}</Badge>,
            <div className="flex items-center justify-end gap-2">
              <Link2 to={`/lines/${l.id}`}>
                {l.status === "مسودة" ? "تكملة" : "تعديل"}
              </Link2>
              <button
                type="button"
                onClick={() => {
                  setDeleteError("");
                  setConfirmDelete(l);
                }}
                title="حذف الخط"
                className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
              >
                حذف
              </button>
            </div>,
          ]}
        />
      ) : (
        <div className="rounded-xl border border-line bg-white">
          {loadError ? null : allLines.length === 0 ? (
            <Empty
              title={
                f === "الكل"
                  ? "ما في خطوط لسا"
                  : `ما في خطوط ${f === "منشور" ? "منشورة" : "مسودة"} لسا`
              }
              text={
                f === "الكل"
                  ? "ابدأ بإضافة أول خط وحدد محطاته ومعلوماته."
                  : `لا توجد حاليًا أي خطوط بحالة «${f}». يمكنك إضافة خط جديد أو تغيير حالة خط موجود.`
              }
              action={
                <Btn onClick={() => go("/lines/new")}>+ إضافة خط جديد</Btn>
              }
            />
          ) : rows.length === 0 ? (
            <Empty
              title={
                q.trim()
                  ? "ما لقينا خط بهذا الاسم"
                  : `ما في خطوط ${f === "منشور" ? "منشورة" : "مسودة"}`
              }
              text={
                q.trim()
                  ? `لا توجد نتائج مطابقة للاسم «${q.trim()}»${f !== "الكل" ? ` ضمن فلتر «${f}»` : ""}.`
                  : `لا توجد حاليًا خطوط بحالة «${f}». جرّب فلترًا آخر أو أضف خطًا جديدًا.`
              }
              action={
                <Btn
                  variant="ghost"
                  onClick={() => {
                    setQ("");
                    setF("الكل");
                  }}
                >
                  مسح الفلتر والبحث
                </Btn>
              }
            />
          ) : null}
        </div>
      )}
    </Page>
  );
}
