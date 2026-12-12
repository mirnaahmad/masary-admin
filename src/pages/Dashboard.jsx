// src/pages/Dashboard.jsx
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge, Btn, Card, Empty, Modal, Page, Skel } from "../components/ui";
import { MapView } from "../components/MapView";
import { api, useLoad } from "../api";

function ReassignModal({ bus, spareBuses, availableDrivers, onClose, onDone }) {
  const [pick, setPick] = useState(0);
  const [un, setUn] = useState(true);
  const [selectedAlternativeDriverId, setSelectedAlternativeDriverId] =
    useState(null);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!spareBuses[pick]) return;
    setBusy(true);
    try {
      const selected = spareBuses[pick];
      const shouldTransferCurrentDriver =
        Boolean(un) && !selectedAlternativeDriverId;

      await api.reassignBus(bus.id, selected.id, shouldTransferCurrentDriver);

      if (selectedAlternativeDriverId) {
        await api.transferDriver(selectedAlternativeDriverId, {
          bus_id: selected.id,
          line_id: bus.lineId ?? null,
        });
      }

      onDone({
        ok: true,
        message: `تمت إعادة تعيين باص ${bus.id} إلى الحافلة البديلة #${selected.id}`,
        resolvedBusId: bus.id,
      });
    } catch (error) {
      onDone({
        ok: false,
        message: error.message || "تعذرت إعادة تعيين الحافلة",
        resolvedBusId: null,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`إعادة تعيين: الباص ${bus.id} معطل`}
      sub={`خط ${bus.line || "غير محدد"} · ركاب على الخط بانتظار بديل`}
      onClose={onClose}
      footer={
        <>
          <Btn disabled={busy || !spareBuses.length} onClick={confirm}>
            {busy ? "جارٍ التأكيد..." : "تأكيد إعادة التعيين"}
          </Btn>
          <Btn variant="ghost" onClick={onClose}>
            إلغاء
          </Btn>
        </>
      }
    >
      {bus.driver && bus.driver !== "—" && (
        <label className="mb-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={un}
            onChange={(e) => {
              setUn(e.target.checked);
              if (e.target.checked) setSelectedAlternativeDriverId(null);
            }}
            className="accent-navy"
          />
          نقل السائق {bus.driver} إلى الحافلة البديلة
        </label>
      )}

      {spareBuses.length ? (
        <div className="space-y-2">
          {spareBuses.map((spare, i) => (
            <label
              key={spare.id}
              className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 ${
                pick === i ? "border-navy bg-lime/30" : "border-line"
              }`}
            >
              <span>
                <b className="block text-sm">
                  باص #{spare.id} · لوحة {spare.plate || "غير محدد"}
                </b>
                <small className="text-slate-500">حافلة احتياطية متاحة</small>
              </span>
              <input
                type="radio"
                name="bus"
                checked={pick === i}
                onChange={() => setPick(i)}
                className="accent-navy"
              />
            </label>
          ))}
        </div>
      ) : (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
          لا توجد حافلات احتياطية متاحة حالياً.
        </p>
      )}

      {availableDrivers.length > 0 && (
        <div className="mb-3 mt-4">
          <p className="mb-2 text-xs font-bold text-slate-600">
            سائق بديل للحافلة
          </p>
          <div className="space-y-2">
            {availableDrivers.map((driver) => (
              <label
                key={driver.id}
                className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 ${selectedAlternativeDriverId === driver.id ? "border-navy bg-lime/30" : "border-line"}`}
              >
                <span>
                  <b className="block text-sm">{driver.name}</b>
                  {driver.phone && (
                    <small className="text-slate-500">{driver.phone}</small>
                  )}
                </span>
                <input
                  type="radio"
                  name="reassign-driver"
                  checked={selectedAlternativeDriverId === driver.id}
                  onChange={() => {
                    setSelectedAlternativeDriverId(driver.id);
                    setUn(false);
                  }}
                  className="accent-navy"
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

export function Dashboard() {
  const go = useNavigate();
  const { data, loading, error } = useLoad(api.dashboard);
  const [open, setOpen] = useState(false),
    [pick, setPick] = useState(0),
    [msg, setMsg] = useState(""),
    [errorMsg, setErrorMsg] = useState(""),
    [re, setRe] = useState(false),
    [busy, setBusy] = useState(false),
    [selectedDriverId, setSelectedDriverId] = useState(null);

  const [alerts, setAlerts] = useState({
    lineCongestion: true,
    busBroken: true,
    complaint: true,
  });

  const stats = Array.isArray(data?.stats) ? data.stats : [];
  const liveBuses = Array.isArray(data?.buses) ? data.buses : [];
  const dashboardAlerts = data?.alerts || {};
  const lineCongestion =
    alerts.lineCongestion &&
    (dashboardAlerts.lineCongestion || dashboardAlerts.congestionLine);
  const brokenBus = alerts.busBroken && dashboardAlerts.brokenBus;
  const complaint = alerts.complaint && dashboardAlerts.complaint;

  const congestionName =
    typeof dashboardAlerts.congestionLine === "object"
      ? dashboardAlerts.congestionLine?.name
      : dashboardAlerts.congestionLine;

  const spareBuses = Array.isArray(data?.spareBuses) ? data.spareBuses : [];
  const availableDrivers = Array.isArray(data?.availableDrivers)
    ? data.availableDrivers
    : [];

  if (loading)
    return (
      <Page title="الرئيسية" sub="جارٍ التحميل ...">
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skel key={i} className="h-24" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <Skel className="h-96" />
          <Skel className="h-96" />
        </div>
      </Page>
    );

  if (error)
    return (
      <Page title="الرئيسية">
        <Empty
          title="تعذر تحميل البيانات"
          text="تحقق من الاتصال بالخادم ثم أعد المحاولة."
          action={<Btn onClick={() => location.reload()}>إعادة المحاولة</Btn>}
        />
      </Page>
    );

  const send = async () => {
    setBusy(true);
    setErrorMsg("");
    try {
      const congestionId =
        typeof dashboardAlerts.congestionLine === "object"
          ? dashboardAlerts.congestionLine?.id
          : null;
      const selectedBus = spareBuses[pick];
      if (!selectedBus) throw new Error("لا توجد حافلة احتياطية متاحة للإرسال");
      if (availableDrivers.length && !selectedDriverId) {
        throw new Error("يرجى اختيار سائق للحافلة الإضافية");
      }
      await api.sendExtraBus(congestionId, selectedBus.id, selectedDriverId);
      setOpen(false);
      setMsg("تم إرسال الباص الإضافي إلى الخط المتعطل بالازدحام");
      setAlerts((prev) => ({ ...prev, lineCongestion: false }));
    } catch (err) {
      setErrorMsg(err?.message || "تعذر إرسال الباص الإضافي");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      title="الرئيسية"
      sub="تحديث مباشر"
      actions={
        <Link to="/lines">
          <Btn variant="ghost">عرض كل الخطوط</Btn>
        </Link>
      }
    >
      {errorMsg && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
          <span>{errorMsg}</span>
          <button
            onClick={() => setErrorMsg("")}
            aria-label="إغلاق"
            className="text-lg font-extrabold hover:opacity-70"
          >
            ✕
          </button>
        </div>
      )}

      {msg && (
        <div
          role="status"
          className="mb-4 flex items-center justify-between rounded-lg bg-lime px-4 py-3 text-sm font-bold text-navy shadow-sm"
        >
          <span>{msg}</span>
          <button
            onClick={() => setMsg("")}
            aria-label="إغلاق"
            className="text-lg font-extrabold hover:opacity-70"
          >
            ✕
          </button>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => {
          const handleCardClick = stat?.to ? () => go(stat.to) : undefined;
          return (
            <div
              key={stat.key || stat.label}
              onClick={handleCardClick}
              className={`${handleCardClick ? "cursor-pointer" : "cursor-default"} rounded-xl border border-lime/50 bg-white p-5 shadow-[0_4px_12px_-2px_rgba(0,0,0,0.06)] ring-1 ring-lime/20 transition-all duration-200 ${handleCardClick ? "hover:scale-[1.02] hover:bg-navy hover:text-white hover:shadow-lg" : ""} group`}
            >
              <div className="text-xs font-medium text-slate-500 group-hover:text-slate-300">
                {stat.label}
              </div>
              <div className="mt-1 text-3xl font-extrabold text-navy group-hover:text-white">
                {stat.value}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card title="الخريطة الحية">
          <MapView className="h-80" buses={liveBuses} />
        </Card>

        <Card title="التنبيهات">
          <ul className="space-y-3 text-sm">
            {lineCongestion && (
              <li className="rounded-lg border border-line p-3">
                <Badge tone="red">ازدحام</Badge>
                <p className="mt-2 font-semibold">
                  خط {congestionName || "غير محدد"} مغلق بالكامل
                </p>
                <Btn
                  variant="lime"
                  className="mt-2 w-full"
                  onClick={() => {
                    setPick(0);
                    setSelectedDriverId(null);
                    setOpen(true);
                  }}
                >
                  إرسال باص إضافي
                </Btn>
              </li>
            )}

            {brokenBus && (
              <li className="rounded-lg border border-line p-3">
                <Badge tone="red">معطل</Badge>
                <p className="mt-2">
                  باص {brokenBus.plate || brokenBus.id} معطل · الركاب يحتاجون
                  بديلاً
                </p>
                <Btn className="mt-2 w-full" onClick={() => setRe(true)}>
                  إعادة تعيين باص
                </Btn>
              </li>
            )}

            {complaint && (
              <li
                onClick={() => go(`/complaints/${complaint.id}`)}
                className="cursor-pointer rounded-lg border border-line p-3 transition hover:bg-slate-50"
              >
                <Badge tone="navy">شكوى</Badge>
                <p className="mt-2 font-semibold text-navy">
                  {complaint.type} من: {complaint.from || "راكب غير محدد"} (انقر
                  للمراجعة)
                </p>
              </li>
            )}

            {!lineCongestion && !brokenBus && !complaint && (
              <p className="py-6 text-center text-xs text-slate-400">
                لا توجد تنبيهات معلقة حالياً 🎉
              </p>
            )}
          </ul>
        </Card>
      </div>

      {open && (
        <Modal
          title="إرسال باص إضافي"
          sub={`إرسال حافلة بديلة إلى ${congestionName || "الخط المحدد"}`}
          onClose={() => setOpen(false)}
          footer={
            <>
              <Btn
                disabled={
                  busy ||
                  !spareBuses[pick] ||
                  (availableDrivers.length > 0 && !selectedDriverId)
                }
                onClick={send}
              >
                {busy ? "جارٍ الإرسال..." : "إرسال الباص"}
              </Btn>
              <Btn variant="ghost" onClick={() => setOpen(false)}>
                إلغاء
              </Btn>
            </>
          }
        >
          <div className="space-y-2">
            {spareBuses.length ? (
              spareBuses.map((bus, i) => (
                <label
                  key={bus.id}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 ${
                    pick === i ? "border-navy bg-lime/30" : "border-line"
                  }`}
                >
                  <span>
                    <b className="block text-sm">
                      باص #{bus.id} · لوحة {bus.plate || "غير محدد"}
                    </b>
                    <small className="text-slate-500">
                      حافلة احتياطية متاحة
                    </small>
                  </span>
                  <input
                    type="radio"
                    name="bus"
                    checked={pick === i}
                    onChange={() => setPick(i)}
                    className="accent-navy"
                  />
                </label>
              ))
            ) : (
              <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
                لا توجد حافلات احتياطية متاحة حالياً.
              </p>
            )}
          </div>

          <div className="mt-4 border-t border-line pt-4">
            <p className="mb-2 text-xs font-bold text-slate-600">
              السائق للحافلة الإضافية
            </p>
            {availableDrivers.length ? (
              <div className="space-y-2">
                {availableDrivers.map((driver) => (
                  <label
                    key={driver.id}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 ${selectedDriverId === driver.id ? "border-navy bg-lime/30" : "border-line"}`}
                  >
                    <span>
                      <b className="block text-sm">{driver.name}</b>
                      {driver.phone && (
                        <small className="text-slate-500">{driver.phone}</small>
                      )}
                    </span>
                    <input
                      type="radio"
                      name="extra-driver"
                      checked={selectedDriverId === driver.id}
                      onChange={() => setSelectedDriverId(driver.id)}
                      className="accent-navy"
                    />
                  </label>
                ))}
              </div>
            ) : (
              <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                لا يوجد سائقون متاحون حالياً.
              </p>
            )}
          </div>
        </Modal>
      )}

      {re && brokenBus && (
        <ReassignModal
          bus={{
            id: brokenBus.id,
            line: brokenBus.line,
            driver: brokenBus.driver,
          }}
          spareBuses={spareBuses}
          availableDrivers={availableDrivers}
          onClose={() => setRe(false)}
          onDone={(result) => {
            setRe(false);
            if (!result?.ok) {
              setErrorMsg(result?.message || "تعذرت إعادة تعيين الحافلة");
              return;
            }
            setMsg(result.message);
            if (result.resolvedBusId) {
              try {
                const key = "dashboardDismissedBrokenBusIds";
                const saved = JSON.parse(localStorage.getItem(key) || "[]");
                const next = [
                  ...new Set([
                    ...saved.map(String),
                    String(result.resolvedBusId),
                  ]),
                ];
                localStorage.setItem(key, JSON.stringify(next));
              } catch {
                localStorage.setItem(
                  "dashboardDismissedBrokenBusIds",
                  JSON.stringify([String(result.resolvedBusId)]),
                );
              }
              setAlerts((prev) => ({ ...prev, busBroken: false }));
            }
          }}
        />
      )}
    </Page>
  );
}
