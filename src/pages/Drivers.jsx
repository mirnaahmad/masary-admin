// src/pages/Drivers.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Btn,
  Chips,
  Empty,
  Table,
  Modal,
  Field,
  Page,
  Skel,
} from "../components/ui";
import { api } from "../api";

function normalizeDriver(driver) {
  return {
    id: driver.id ?? driver.driver_id,
    name: driver.name ?? driver.full_name ?? driver.username ?? "—",
    phone: driver.phone ?? driver.phone_number ?? "—",
    user:
      driver.user ??
      driver.username ??
      driver.user_name ??
      driver.account?.username ??
      "—",
    line:
      driver.line?.name ??
      driver.line_name ??
      (typeof driver.line === "string" ? driver.line : "—"),
    bus: driver.bus?.plate
      ? `باص ${driver.bus.id ?? ""} · ${driver.bus.plate}`
      : (driver.bus_name ??
        driver.bus_plate ??
        (typeof driver.bus === "string" ? driver.bus : "—")),
    status: ["أونلاين", "online", "active", "running"].includes(
      String(driver.status ?? driver.state ?? "").toLowerCase(),
    )
      ? "أونلاين"
      : "أوفلاين",
  };
}

const Search = ({ v, set, ph }) => (
  <input
    className="inp max-w-sm bg-white"
    value={v}
    onChange={(e) => set(e.target.value)}
    placeholder={ph}
    aria-label={ph}
  />
);

// نافذة نقل السائق من خط لخط أو حافلة لحافلة
function TransferDriverModal({ driver, lines, buses, onClose, onSave }) {
  const currentBusObj = buses.find((b) => b.plate === driver.bus);

  const [selectedLine, setSelectedLine] = useState(driver.line || "—");
  const [selectedBusId, setSelectedBusId] = useState(
    currentBusObj ? String(currentBusObj.id) : "",
  );

  const busesOptions = buses.filter(
    (b) =>
      (b.plate === driver.bus ||
        (b.driver === "—" && !["معطل", "قيد الصيانة"].includes(b.status))) &&
      (selectedLine === "—" || b.line === selectedLine || b.line === "—"),
    // (String(b.id) === String(selectedBusId) ||
    //   b.driver === "—" ||
    //   !b.driver) &&
    // (selectedLine === "—" || b.line === selectedLine || b.line === "—"),
  );

  const handleConfirm = () => {
    onSave(driver, selectedLine, selectedBusId);
  };

  return (
    <Modal
      title={`نقل / تعيين السائق: ${driver.name}`}
      sub={`الموقع الحالي: ${driver.line} (${driver.bus})`}
      onClose={onClose}
      footer={
        <>
          <Btn
            variant="lime"
            disabled={selectedLine !== "—" && !selectedBusId}
            onClick={handleConfirm}
          >
            تأكيد النقل
          </Btn>
          <Btn variant="ghost" onClick={onClose}>
            إلغاء
          </Btn>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="الخط الجديد">
          <select
            className="inp"
            value={selectedLine}
            onChange={(e) => {
              setSelectedLine(e.target.value);
              setSelectedBusId("");
            }}
          >
            <option value="—">— بدون خط (فك الارتباط) —</option>
            {lines.map((l) => (
              <option key={l.id} value={l.name}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="الحافلة الجديدة">
          <select
            className="inp"
            value={selectedBusId}
            onChange={(e) => setSelectedBusId(e.target.value)}
          >
            <option value="">— بدون حافلة —</option>
            {busesOptions.map((b) => (
              <option key={b.id} value={b.id}>
                باص #{b.id} · حمص {b.plate} ({b.status}
                {b.driver && b.driver !== "—" && b.driver !== driver.name
                  ? ` · يقوده حالياً ${b.driver}`
                  : ""}
                )
              </option>
            ))}
          </select>
        </Field>

        <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-500">
          ملاحظة: نقل السائق سيحدّث ارتباطه في جدول الحافلات تلقائياً، وتبقى
          حالته «أونلاين» أو «أوفلاين» بناءً على تفعيل مشاركة موقعه من تطبيقه.
        </p>
      </div>
    </Modal>
  );
}

export function Drivers() {
  const [q, setQ] = useState("");
  const [f, setF] = useState("الكل");
  const [list, setList] = useState([]);
  const [lines, setLines] = useState([]);
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [transferTarget, setTransferTarget] = useState(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState(null);
  const [msg, setMsg] = useState("");

  const reload = async () => {
    const [driverBody, lineBody, busBody] = await Promise.all([
      api.getDrivers(),
      api.getLines(),
      api.getBuses(),
    ]);

    const drivers = Array.isArray(driverBody)
      ? driverBody
      : driverBody?.results || driverBody?.data || driverBody?.drivers || [];
    const lineList = Array.isArray(lineBody)
      ? lineBody
      : lineBody?.results || lineBody?.data || [];
    const busList = Array.isArray(busBody)
      ? busBody
      : busBody?.results || busBody?.data || busBody?.buses || [];

    setList(drivers.map(normalizeDriver));
    setLines(lineList);
    setBuses(
      busList.map((bus) => ({
        id: bus.id ?? bus.bus_id,
        plate: bus.plate ?? bus.plate_number ?? "",
        line: bus.line?.name ?? bus.line_name ?? bus.line ?? "—",
        driver: bus.driver?.name ?? bus.driver_name ?? bus.driver ?? "—",
        status: bus.status ?? "",
      })),
    );
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([reload(), new Promise((resolve) => setTimeout(resolve, 450))])
      .catch(
        (error) =>
          active && setErrorMsg(error.message || "تعذر تحميل السائقين"),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const rows = useMemo(
    () =>
      list.filter(
        (d) =>
          (d.name + d.phone + d.user + d.line)
            .toLowerCase()
            .includes(q.trim().toLowerCase()) &&
          (f === "الكل" || d.status === f),
      ),
    [list, q, f],
  );

  // تنفيذ نقل السائق إلى خط / حافلة جديدة
  const handleTransferSave = async (driver, newLine, newBusId) => {
    const targetBus = buses.find((b) => String(b.id) === String(newBusId));
    const lineRecord = lines.find((line) => line.name === newLine);
    try {
      setErrorMsg("");
      await api.transferDriver(driver.id, {
        line_id: lineRecord?.id ?? null,
        bus_id: targetBus?.id ?? null,
      });
      await reload();
      setTransferTarget(null);
      setMsg(
        `تم نقل السائق «${driver.name}» وتحديث بيانات الحافلة والخط بنجاح.`,
      );
    } catch (error) {
      setErrorMsg(error.message || "تعذر نقل السائق");
    }
  };

  // حذف حساب السائق
  const executeDeactivate = async () => {
    if (!confirmDeactivate) return;
    try {
      setErrorMsg("");
      await api.deleteDriver(confirmDeactivate.id);
      await reload();
      setConfirmDeactivate(null);
      setMsg(`تم حذف حساب السائق «${confirmDeactivate.name}» بنجاح.`);
    } catch (error) {
      setErrorMsg(error.message || "تعذر حذف حساب السائق");
    }
  };

  const isFiltering = q.trim() !== "" || f !== "الكل";

  return (
    <Page
      title="السائقون"
      sub={
        loading
          ? "جارٍ تحميل السائقين..."
          : `${list.length} سائق · ${
              list.filter((d) => d.status === "أونلاين").length
            } يشارك موقعه الآن`
      }
      actions={
        <Link to="/drivers/new">
          <Btn>+ إضافة سائق</Btn>
        </Link>
      }
    >
      {errorMsg && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {errorMsg}
        </div>
      )}
      {msg && (
        <div
          role="status"
          className="mb-4 flex items-center justify-between rounded-xl bg-lime px-4 py-3 text-sm font-bold text-navy shadow-sm"
        >
          <span>{msg}</span>
          <button
            type="button"
            onClick={() => setMsg("")}
            className="rounded-lg px-2 py-0.5 text-base font-extrabold text-navy/70 hover:bg-navy/10 hover:text-navy"
          >
            ×
          </button>
        </div>
      )}

      {/* شريط تأكيد الحذف */}
      {confirmDeactivate && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy/20 bg-navy px-4 py-3 text-white shadow-sm">
          <div className="flex items-center gap-2.5 text-sm">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-lime/20 text-xs font-bold text-lime">
              !
            </span>
            <span>
              هل تريدين حذف حساب السائق{" "}
              <strong className="text-lime">«{confirmDeactivate.name}»</strong>{" "}
              نهائياً؟
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={executeDeactivate}
              className="rounded-lg bg-lime px-3.5 py-1.5 text-xs font-bold text-navy transition hover:opacity-90"
            >
              تأكيد الحذف
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeactivate(null)}
              className="rounded-lg border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              تراجع
            </button>
          </div>
        </div>
      )}

      {!loading && list.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Search v={q} set={setQ} ph="ابحث باسم السائق أو الهاتف أو الخط..." />
          <Chips
            items={["الكل", "أونلاين", "أوفلاين"]}
            value={f}
            onChange={setF}
          />
        </div>
      )}

      {loading ? (
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <div className="flex h-11 items-center border-b border-line bg-slate-50 px-4 text-sm font-semibold text-slate-500">
            جاري تحميل السائقين...
          </div>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="border-b border-line p-3 last:border-0">
              <Skel className="h-6 w-full" />
            </div>
          ))}
        </div>
      ) : rows.length > 0 ? (
        <Table
          cols={[
            "#",
            "السائق",
            "الهاتف",
            "اسم المستخدم",
            "الخط",
            "الباص",
            "البث المباشر",
            "",
          ]}
          rows={rows}
          render={(d) => [
            d.id,
            <b>{d.name}</b>,
            d.phone,
            <span className="font-mono text-xs text-slate-600">{d.user}</span>,
            d.line,
            d.bus,
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                d.status === "أونلاين"
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                  : "bg-slate-100 text-slate-500 ring-1 ring-slate-200"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  d.status === "أونلاين"
                    ? "animate-pulse bg-emerald-500"
                    : "bg-slate-400"
                }`}
              />
              {d.status}
            </span>,
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferTarget(d)}
                className="rounded-lg border border-line bg-slate-50 px-3 py-1 text-xs font-semibold text-navy transition hover:border-navy hover:bg-navy hover:text-white"
              >
                نقل
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeactivate(d)}
                className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
              >
                حذف
              </button>
            </div>,
          ]}
        />
      ) : (
        <div className="rounded-xl border border-line bg-white">
          {isFiltering ? (
            <Empty
              title="لا نتائج مطابقة"
              text="جرّب تغيير كلمة البحث أو الفلتر المحدد."
              action={
                <Btn
                  variant="ghost"
                  onClick={() => {
                    setQ("");
                    setF("الكل");
                  }}
                >
                  مسح البحث
                </Btn>
              }
            />
          ) : (
            <Empty
              title="لا يوجد سائقون مسجلون"
              text="ابدأ بإضافة أول سائق وتوليد بيانات الدخول الخاصة به."
              action={
                <Link to="/drivers/new">
                  <Btn>+ إضافة أول سائق</Btn>
                </Link>
              }
            />
          )}
        </div>
      )}

      {transferTarget && (
        <TransferDriverModal
          driver={transferTarget}
          lines={lines}
          buses={buses}
          onClose={() => setTransferTarget(null)}
          onSave={handleTransferSave}
        />
      )}
    </Page>
  );
}
