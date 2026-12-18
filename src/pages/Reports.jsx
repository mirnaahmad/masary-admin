// src/pages/Reports.jsx
import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Btn,
  Card,
  Chips,
  Empty,
  Table,
  Page,
  Skel,
} from "../components/ui";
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

export function Reports() {
  const [period, setPeriod] = useState("شهري");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [lineFilter, setLineFilter] = useState("الكل");
  const [statusFilter, setStatusFilter] = useState("الكل");

  // تواريخ الفترة المخصصة (Custom Date Range)
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [list, setList] = useState([]);
  const [lines, setLines] = useState([]);
  const [summary, setSummary] = useState(null);
  const [revenueByLine, setRevenueByLine] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput), 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const periodCode =
    period === "يومي"
      ? "daily"
      : period === "أسبوعي"
        ? "weekly"
        : period === "مخصص"
          ? "custom"
          : "monthly";

  const invalidDateRange =
    periodCode === "custom" &&
    Boolean(startDate && endDate && startDate > endDate);

  // جلب البيانات من الـ API عند تحميل الصفحة أو تغيير الفلاتر
  useEffect(() => {
    let active = true;
    if (periodCode === "custom" && (!startDate || !endDate)) {
      setList([]);
      setSummary(null);
      setRevenueByLine([]);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    if (invalidDateRange) {
      setLoading(false);
      setErrorMsg(
        "تاريخ البداية يجب أن يكون أقدم من أو مساوياً لتاريخ النهاية.",
      );
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setErrorMsg("");

    Promise.all([
      api.getLines(),
      api.getReportsSummary(periodCode, startDate, endDate),
      api.getRevenueByLine(periodCode, startDate, endDate),
      api.getReportTransactions({
        period: periodCode,
        startDate,
        endDate,
        search: searchQuery,
        lineId: lineFilter === "الكل" ? null : lineFilter,
        status: statusFilter === "الكل" ? null : statusFilter,
      }),
      new Promise((resolve) => setTimeout(resolve, 450)),
    ])
      .then(([lineBody, summaryBody, revenueBody, transactionBody]) => {
        if (!active) return;
        const lineList = Array.isArray(lineBody)
          ? lineBody
          : lineBody?.results || lineBody?.data || [];
        setLines(lineList);
        setSummary(summaryBody?.data || summaryBody || null);
        setRevenueByLine(Array.isArray(revenueBody) ? revenueBody : []);
        setList(Array.isArray(transactionBody) ? transactionBody : []);
      })
      .catch((error) => {
        if (active) setErrorMsg(error.message || "تعذر تحميل التقارير المالية");
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [
    periodCode,
    startDate,
    endDate,
    invalidDateRange,
    searchQuery,
    lineFilter,
    statusFilter,
  ]);

  const filteredTx = useMemo(() => list, [list]);

  const fmt = (value) => Number(value || 0).toLocaleString("en-US");

  const cards = [
    ["صافي الإيرادات", fmt(summary?.net_revenue), "ل.س", true],
    ["العمولات", fmt(summary?.commissions), "ل.س", false],
    ["الرحلات", fmt(summary?.trips_count), "رحلة", false],
    ["إجمالي الإيرادات", fmt(summary?.total), "ل.س", false],
  ];

  const getStatusTone = (status) => {
    switch (status) {
      case "ناجحة":
        return "green";
      case "معلقة":
        return "amber";
      case "مرفوضة":
        return "red";
      case "مسترجعة":
        return "navy";
      default:
        return "gray";
    }
  };

  const handleExport = async () => {
    if (invalidDateRange) {
      setErrorMsg("يرجى تصحيح فترة التاريخ قبل تصدير التقرير.");
      return;
    }
    try {
      setExporting(true);
      setErrorMsg("");
      await api.exportReports(periodCode, startDate, endDate);
    } catch (error) {
      setErrorMsg(error.message || "تعذر تصدير التقرير");
    } finally {
      setExporting(false);
    }
  };

  return (
    <Page
      title="التقارير المالية والأرباح"
      sub={
        loading
          ? "جارٍ تحميل التقارير المالية..."
          : "تحليل حركة الإيرادات والمعاملات"
      }
      actions={
        <>
          <Chips
            items={["يومي", "أسبوعي", "شهري", "مخصص"]}
            value={period}
            onChange={setPeriod}
          />
          <Btn variant="ghost" disabled={exporting} onClick={handleExport}>
            {exporting ? "جارٍ التصدير..." : "تصدير Excel"}
          </Btn>
        </>
      }
    >
      {errorMsg && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {period === "مخصص" && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-navy/20 bg-navy/5 p-4">
          <span className="text-xs font-bold text-navy">
            تحديد الفترة المخصصة:
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">من:</span>
            <input
              type="date"
              className="inp bg-white py-1 text-xs"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">إلى:</span>
            <input
              type="date"
              className="inp bg-white py-1 text-xs"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate("");
                setEndDate("");
              }}
              className="text-xs font-semibold text-red-600 hover:underline"
            >
              إلغاء التواريخ
            </button>
          )}
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(([l, v, unit, d]) => (
          <div
            key={l}
            className={`rounded-xl border p-5 ${
              d ? "border-navy bg-navy text-white" : "border-line bg-white"
            }`}
          >
            <div
              className={`text-xs ${d ? "text-slate-300" : "text-slate-400"}`}
            >
              {l}
            </div>
            <div className="mt-1 text-2xl font-extrabold">{v}</div>
            <small className="text-slate-400">{unit}</small>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card
          title="سجل المعاملات المالية"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Search
                v={searchInput}
                set={setSearchInput}
                ph="ابحث برقم المعاملة أو الراكب..."
              />
              <select
                className="inp !w-auto bg-white py-1.5 text-xs"
                value={lineFilter}
                onChange={(e) => setLineFilter(e.target.value)}
              >
                <option value="الكل">— كل الخطوط —</option>
                {lines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <select
                className="inp !w-auto bg-white py-1.5 text-xs"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="الكل">— كل الحالات —</option>
                <option value="ناجحة">ناجحة</option>
                <option value="معلقة">معلقة</option>
                <option value="مرفوضة">مرفوضة</option>
                <option value="مسترجعة">مسترجعة</option>
              </select>
            </div>
          }
        >
          {loading ? (
            <div className="py-4 text-center">
              <Skel className="mx-auto h-4 w-1/2 rounded-full" />
            </div>
          ) : filteredTx.length === 0 ? (
            <Empty
              title="لا توجد معاملات"
              text="لا توجد معاملات مالية مطابقة للفلاتر أو الفترة المحددة."
            />
          ) : (
            <Table
              cols={["المعاملة", "الراكب", "الخط", "المبلغ", "الوقت", "الحالة"]}
              rows={filteredTx}
              render={(t) => [
                <span className="font-mono text-xs font-bold text-navy">
                  {t.id}
                </span>,
                <b>{t.who}</b>,
                t.line,
                <span className="font-bold text-navy">
                  {fmt(t.amount)} ل.س
                </span>,
                t.time,
                <Badge tone={getStatusTone(t.status || "ناجحة")}>
                  {t.status || "ناجحة"}
                </Badge>,
              ]}
            />
          )}
        </Card>

        <Card title="توزيع الإيرادات حسب الخطوط">
          <ul className="space-y-4">
            {revenueByLine.map((item) => (
              <li key={item.line_id ?? item.line}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-semibold">{item.line}</span>
                  <span className="text-slate-400">{item.percent ?? 0}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-navy"
                    style={{ width: `${item.percent ?? 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
  );
}
