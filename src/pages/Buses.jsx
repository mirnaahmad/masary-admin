// src/pages/Buses.jsx
import { useEffect, useState, useMemo } from "react";
import { api } from "../api";
import {
  Badge,
  Btn,
  Chips,
  Empty,
  Table,
  Modal,
  Field,
  Page,
  Skel,
} from "../components/ui";

const Search = ({ v, set, ph }) => (
  <input
    className="inp max-w-sm bg-white"
    value={v}
    onChange={(e) => set(e.target.value)}
    placeholder={ph}
    aria-label={ph}
  />
);

function normalizeStatus(status) {
  if (["أونلاين", "online", "active", "running"].includes(status))
    return "أونلاين";
  if (["معطل", "broken", "offline", "inactive", "disabled"].includes(status))
    return "معطل";
  if (["احتياطي", "spare", "reserve"].includes(status)) return "احتياطي";
  return status || "احتياطي";
}

function normalizeBus(bus) {
  return {
    id: bus.id ?? bus.bus_id,
    plate: bus.plate ?? bus.plate_number ?? "",
    line: bus.line?.name ?? bus.line_name ?? bus.line?.toString?.() ?? "—",
    seats: bus.seats ?? bus.seat_count ?? 45,
    driver: bus.driver?.name ?? bus.driver_name ?? bus.driver ?? "—",
    status: normalizeStatus(bus.status),
  };
}

function ReassignModal({ bus, list, onClose, onDone }) {
  const availableBuses = list.filter(
    (x) => x.id !== bus.id && x.status === "احتياطي",
  );
  const [pickId, setPickId] = useState(availableBuses[0]?.id ?? null);
  const [transferDriver, setTransferDriver] = useState(true);

  return (
    <Modal
      title={`إعادة تعيين: الباص #${bus.id} معطل`}
      sub={`خط ${bus.line} · اختر حافلة احتياطية بديلة`}
      onClose={onClose}
      footer={
        <>
          <Btn
            variant="lime"
            disabled={!pickId}
            onClick={() => onDone(pickId, transferDriver)}
          >
            تأكيد إعادة التعيين
          </Btn>
          <Btn variant="ghost" onClick={onClose}>
            إلغاء
          </Btn>
        </>
      }
    >
      {bus.driver && bus.driver !== "—" && (
        <label className="mb-3 flex cursor-pointer items-center gap-2 rounded-lg bg-slate-50 p-2.5 text-sm">
          <input
            type="checkbox"
            checked={transferDriver}
            onChange={(e) => setTransferDriver(e.target.checked)}
            className="accent-navy"
          />
          نقل السائق <strong>{bus.driver}</strong>
        </label>
      )}
      {availableBuses.length ? (
        <div className="space-y-2">
          {availableBuses.map((spare) => (
            <label
              key={spare.id}
              className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 ${pickId === spare.id ? "border-navy bg-lime/30" : "border-line"}`}
            >
              <span>
                <b className="block text-sm">
                  باص #{spare.id} · لوحة {spare.plate}
                </b>
                <small className="text-slate-500">{spare.seats} مقعد</small>
              </span>
              <input
                type="radio"
                name="spare"
                checked={pickId === spare.id}
                onChange={() => setPickId(spare.id)}
              />
            </label>
          ))}
        </div>
      ) : (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
          لا توجد حافلات احتياطية متاحة حالياً.
        </p>
      )}
    </Modal>
  );
}

function BusForm({ bus, list, lines, onSave, onClose }) {
  const [b, setB] = useState({
    ...bus,
    driver: bus.driver || "—",
    line: bus.line || "—",
  });
  const set = (k) => (e) =>
    setB({ ...b, [k]: k === "seats" ? +e.target.value : e.target.value });

  const normalizedPlate = b.plate.trim().toLowerCase();
  const dup =
    Boolean(normalizedPlate) &&
    list.some(
      (x) =>
        String(x.plate ?? "")
          .trim()
          .toLowerCase() === normalizedPlate && x.id !== b.id,
    );
  const invalidSeats =
    !Number.isInteger(Number(b.seats)) || Number(b.seats) < 10;

  return (
    <Modal
      title={b.id ? `تعديل الحافلة #${b.id}` : "إضافة حافلة جديدة"}
      sub="بيانات الحافلة"
      onClose={onClose}
      footer={
        <>
          <Btn
            variant="lime"
            disabled={!b.plate.trim() || dup || invalidSeats}
            onClick={() => onSave(b)}
          >
            حفظ الحافلة
          </Btn>
          <Btn variant="ghost" onClick={onClose}>
            إلغاء
          </Btn>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="رقم اللوحة" error={dup && "رقم اللوحة موجود مسبقاً"}>
          <input
            className="inp"
            value={b.plate}
            onChange={set("plate")}
            placeholder="412538"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="عدد المقاعد"
            error={
              invalidSeats ? "عدد المقاعد يجب أن يكون 10 على الأقل" : undefined
            }
          >
            <input
              type="number"
              min="10"
              className="inp"
              value={b.seats}
              onChange={set("seats")}
            />
          </Field>
          <Field label="الحالة">
            <select className="inp" value={b.status} onChange={set("status")}>
              {["أونلاين", "معطل", "احتياطي", "قيد الصيانة"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="الخط">
          <select className="inp" value={b.line} onChange={set("line")}>
            <option value="—">— بدون خط محدد —</option>
            {lines.map((l) => (
              <option key={l.id} value={l.name}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="السائق الحالي">
          <input
            className="inp bg-slate-50 text-slate-500"
            value={b.driver || "—"}
            readOnly
            disabled
          />
          <small className="mt-1 block text-xs text-slate-400">
            ربط أو نقل السائق يتم من قسم السائقين أو إعادة التعيين.
          </small>
        </Field>
      </div>
    </Modal>
  );
}

export function Buses() {
  const [q, setQ] = useState("");
  const [f, setF] = useState("الكل");
  const [list, setList] = useState([]);
  const [lines, setLines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState(null);
  const [re, setRe] = useState(null);
  const [msg, setMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const reload = async () => {
    const [busBody, lineBody] = await Promise.all([
      api.getBuses(),
      api.getLines(),
    ]);
    const buses = Array.isArray(busBody)
      ? busBody
      : busBody?.results || busBody?.data || busBody?.buses || [];
    const lineList = Array.isArray(lineBody)
      ? lineBody
      : lineBody?.results || lineBody?.data || [];
    setList(buses.map(normalizeBus));
    setLines(lineList);
  };

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.all([reload(), new Promise((resolve) => setTimeout(resolve, 450))])
      .catch(
        (error) =>
          active && setErrorMsg(error.message || "تعذر تحميل الحافلات"),
      )
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, []);

  const rows = useMemo(
    () =>
      list.filter(
        (b) =>
          (String(b.id) + b.plate + b.line + b.driver)
            .toLowerCase()
            .includes(q.trim().toLowerCase()) &&
          (f === "الكل" || b.status === f),
      ),
    [list, q, f],
  );

  const save = async (b) => {
    const cleanBus = {
      ...b,
      plate: b.plate.trim(),
      line: b.line || "—",
    };
    const lineRecord = lines.find((line) => line.name === cleanBus.line);
    const payload = {
      plate: cleanBus.plate,
      seats: Number(cleanBus.seats),
      status: cleanBus.status,
      line_id: lineRecord?.id ?? null,
    };

    try {
      setErrorMsg("");
      if (cleanBus.id) await api.updateBus(cleanBus.id, payload);
      else await api.createBus(payload);
      await reload();
      setEdit(null);
      setMsg(
        cleanBus.id
          ? `تم حفظ تعديلات الحافلة #${cleanBus.id} بنجاح`
          : "تمت إضافة الحافلة الجديدة بنجاح",
      );
    } catch (error) {
      setErrorMsg(error.message || "تعذر حفظ الحافلة");
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete || deleting) return;
    setDeleting(true);
    setErrorMsg("");
    setMsg("");
    try {
      await api.deleteBus(confirmDelete.id);
      await reload();
      setMsg(`تم حذف الحافلة #${confirmDelete.id} بنجاح`);
      setConfirmDelete(null);
    } catch (error) {
      setErrorMsg(error.message || "تعذر حذف الحافلة");
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const isFiltering = q.trim() !== "" || f !== "الكل";

  return (
    <Page
      title="الحافلات"
      sub={
        loading
          ? "جارٍ تحميل الحافلات..."
          : `${list.length} حافلة · ${
              list.filter((b) => b.status === "أونلاين").length
            } أونلاين`
      }
      actions={
        <Btn
          onClick={() =>
            setEdit({
              plate: "",
              seats: 45,
              line: "—",
              driver: "—",
              status: "احتياطي",
            })
          }
        >
          + إضافة حافلة
        </Btn>
      }
    >
      {errorMsg && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {errorMsg}
        </div>
      )}
      {msg && (
        <div className="mb-4 flex items-center justify-between rounded-xl bg-lime px-4 py-3 text-sm font-bold text-navy">
          <span>{msg}</span>
          <button
            type="button"
            onClick={() => setMsg("")}
            className="text-navy/70"
          >
            ×
          </button>
        </div>
      )}
      {confirmDelete && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy/20 bg-navy px-4 py-3 text-white">
          <span className="text-sm">
            هل تريد حذف الحافلة{" "}
            <strong className="text-lime">#{confirmDelete.id}</strong>؟
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={executeDelete}
              className="rounded-lg bg-lime px-3.5 py-1.5 text-xs font-bold text-navy disabled:opacity-60"
            >
              {deleting ? "جارٍ الحذف..." : "تأكيد الحذف"}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmDelete(null)}
              className="rounded-lg border border-white/20 px-3.5 py-1.5 text-xs font-semibold"
            >
              تراجع
            </button>
          </div>
        </div>
      )}
      {!loading && list.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Search v={q} set={setQ} ph="ابحث برقم الباص أو اللوحة أو الخط..." />
          <Chips
            items={["الكل", "أونلاين", "معطل", "احتياطي", "قيد الصيانة"]}
            value={f}
            onChange={setF}
          />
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
          cols={["رقم", "اللوحة", "الخط", "المقاعد", "السائق", "الحالة", ""]}
          rows={rows}
          render={(b) => [
            b.id,
            `حمص ${b.plate}`,
            b.line,
            b.seats,
            b.driver,
            <Badge>{b.status}</Badge>,
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEdit(b)}
                className="rounded-lg border border-line bg-slate-50 px-3 py-1 text-xs font-semibold text-navy transition hover:border-navy hover:bg-navy hover:text-white"
              >
                تعديل
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(b)}
                className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
              >
                حذف
              </button>
              {b.status === "معطل" && b.line !== "—" && (
                <button
                  type="button"
                  onClick={() => setRe(b)}
                  className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-600 hover:text-white"
                >
                  إعادة تعيين
                </button>
              )}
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
              title="ما في حافلات مضافة لسا"
              text="ابدأ بإضافة أول حافلة للأسطول وتعيين خطها وسائقها."
              action={
                <Btn
                  onClick={() =>
                    setEdit({
                      plate: "",
                      seats: 45,
                      line: "—",
                      driver: "—",
                      status: "احتياطي",
                    })
                  }
                >
                  + إضافة أول حافلة
                </Btn>
              }
            />
          )}
        </div>
      )}

      {edit && (
        <BusForm
          bus={edit}
          list={list}
          lines={lines}
          onSave={save}
          onClose={() => setEdit(null)}
        />
      )}

      {re && (
        <ReassignModal
          bus={re}
          list={list}
          onClose={() => setRe(null)}
          onDone={async (spareBusId, transferDriver) => {
            try {
              await api.reassignBus(re.id, spareBusId, transferDriver);
              await reload();
              setRe(null);
              setMsg(
                `تم تحويل خط "${re.line}" إلى الحافلة #${spareBusId} بنجاح.`,
              );
            } catch (error) {
              setErrorMsg(error.message || "تعذر إعادة تعيين الحافلة");
            }
          }}
        />
      )}
    </Page>
  );
}
