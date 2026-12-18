// src/pages/LineEdit.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Btn, Card, Field, Page, Skel } from "../components/ui";
import { MapView } from "../components/MapView";
import { api } from "../api";

const isNum = (v) =>
  v !== null && v !== "" && v !== undefined && Number.isFinite(Number(v));
const coordsKey = (list = []) =>
  JSON.stringify(list.map((s) => [s.lat, s.lng]));

export function LineEdit() {
  const { id } = useParams();
  const go = useNavigate();
  const isNew = id === "new";

  const [lineData, setLineData] = useState({
    id: null,
    name: "",
    fare: 1500,
    stopsList: [],
    buses: 0,
    path: [],
  });
  const [loading, setLoading] = useState(!isNew);
  const [error, setError] = useState(null);
  const [name, setName] = useState("");
  const [fare, setFare] = useState(1500);
  const [st, setSt] = useState([]);
  const [addingStop, setAddingStop] = useState(false);
  const [newStopName, setNewStopName] = useState("");
  const [newStopPos, setNewStopPos] = useState(null);
  const [showDeleteBanner, setShowDeleteBanner] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [liveBuses, setLiveBuses] = useState([]);

  useEffect(() => {
    if (isNew) {
      setLoading(false);
      return;
    }

    setLoading(true);
    Promise.all([
      api.getLine(id),
      api.getLiveTracking(),
      new Promise((resolve) => setTimeout(resolve, 450)),
    ])
      .then(([data, trackingBody]) => {
        if (!data) throw new Error("خط غير موجود");
        const stopObjs = Array.isArray(data.stops)
          ? data.stops.map((stop) => ({
              name: stop?.name || String(stop),
              lat: isNum(stop?.lat) ? Number(stop.lat) : null,
              lng: isNum(stop?.lng) ? Number(stop.lng) : null,
            }))
          : [];

        setLineData({
          ...data,
          stopsList: stopObjs,
          buses: data.busesCount ?? data.buses ?? 0,
        });
        setName(data.name || "");
        setFare(data.fare ?? 1500);
        setSt(stopObjs);

        const tracking = Array.isArray(trackingBody)
          ? trackingBody
          : trackingBody?.active_buses ||
            trackingBody?.buses ||
            trackingBody?.data ||
            [];
        setLiveBuses(
          tracking
            .filter((bus) => !data.name || bus.line === data.name)
            .map((bus) => ({
              id: bus.bus_id ?? bus.id,
              pos: [bus.lat, bus.lng],
              on: true,
              plate: bus.plate,
            }))
            .filter((bus) => isNum(bus.pos[0]) && isNum(bus.pos[1])),
        );
        setError(null);
      })
      .catch((fetchError) =>
        setError(fetchError.message || "فشل في تحميل بيانات الخط."),
      )
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const lineId = lineData?.id;

  const move = (i, d) =>
    setSt((s) => {
      const n = [...s];
      const j = i + d;
      if (j < 0 || j >= n.length) return s;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  const removeStop = (index) =>
    setSt((s) => s.filter((_, idx) => idx !== index));

  const handleAddStop = () => {
    const trimmed = newStopName.trim();
    if (!trimmed) return;
    if (st.some((x) => x.name === trimmed)) {
      setErrorMsg("هذه المحطة مضافة مسبقاً في هذا الخط!");
      return;
    }
    if (!newStopPos) {
      setErrorMsg("انقري على الخريطة لتحديد موقع المحطة.");
      return;
    }
    setErrorMsg("");
    const [lat, lng] = newStopPos;
    setSt((prev) => [...prev, { name: trimmed, lat, lng }]);
    setNewStopName("");
    setNewStopPos(null);
    setAddingStop(false);
  };

  const executeDelete = async () => {
    try {
      await api.deleteLine(lineId);
      go("/lines");
    } catch (deleteError) {
      setShowDeleteBanner(false);
      setErrorMsg(deleteError.message || "فشل في حذف الخط.");
    }
  };

  const handleSave = async (targetStatus) => {
    if (!name.trim()) {
      setErrorMsg("يرجى إدخال اسم الخط أولاً قبل الحفظ.");
      return;
    }
    if (!Number.isInteger(Number(fare)) || Number(fare) <= 0) {
      setErrorMsg("يرجى إدخال سعر تعرفة صحيح.");
      return;
    }

    setErrorMsg("");
    const bad = st.findIndex((s) => !isNum(s.lat) || !isNum(s.lng));
    if (bad !== -1) {
      setErrorMsg(
        `المحطة «${st[bad].name}» ليس لها إحداثيات، احذفيها وأضيفيها من الخريطة.`,
      );
      return;
    }
    if (targetStatus === "منشور" && st.length < 2) {
      setErrorMsg("لنشر الخط أضيفي محطتين على الأقل.");
      return;
    }
    const stops = st.map((stop, index) => ({
      name: stop.name,
      lat: Number(stop.lat),
      lng: Number(stop.lng),
      order: index + 1,
    }));

    const stopsChanged = coordsKey(st) !== coordsKey(lineData.stopsList);
    const keepPath = !stopsChanged && lineData.path?.length > 0;

    const payload = {
      name: name.trim(),
      fare: Number(fare),
      status: targetStatus,
      path: keepPath ? lineData.path : stops.map((s) => [s.lat, s.lng]),
      stops,
    };

    try {
      if (isNew) await api.createLine(payload);
      else await api.updateLine(lineId, payload);
      go("/lines");
    } catch (saveError) {
      setErrorMsg(saveError.message || "فشل في حفظ بيانات الخط.");
    }
  };

  const mapRoute = useMemo(() => {
    const unchanged = coordsKey(st) === coordsKey(lineData.stopsList);
    if (unchanged && lineData.path?.length > 0) return lineData.path;
    return st
      .filter((stop) => isNum(stop.lat) && isNum(stop.lng))
      .map((stop) => [Number(stop.lat), Number(stop.lng)]);
  }, [lineData, st]);

  if (loading) {
    return (
      <Page
        title={isNew ? "إضافة خط جديد" : "تعديل الخط"}
        sub="جارٍ تحميل بيانات الخط..."
      >
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <Skel className="h-96" />
          <div className="space-y-4">
            <Skel className="h-32" />
            <Skel className="h-44" />
          </div>
        </div>
      </Page>
    );
  }

  if (error) {
    return (
      <div className="my-4 max-w-2xl rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">
        {error}
      </div>
    );
  }

  return (
    <Page
      title={isNew ? "إضافة خط جديد" : `تعديل خط: ${name || lineData.name}`}
      sub={
        isNew
          ? `${st.length} محطات`
          : `رقم الخط #${lineId} · ${st.length} محطات`
      }
      actions={
        <>
          <Btn variant="lime" onClick={() => handleSave("منشور")}>
            نشر الخط
          </Btn>
          <Btn variant="ghost" onClick={() => handleSave("مسودة")}>
            حفظ كمسودة
          </Btn>
          {!isNew && (
            <Btn
              variant="ghost"
              className="text-slate-500 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
              onClick={() => setShowDeleteBanner(true)}
            >
              حذف الخط
            </Btn>
          )}
          <Btn variant="ghost" onClick={() => go("/lines")}>
            إلغاء
          </Btn>
        </>
      }
    >
      {showDeleteBanner && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy/20 bg-navy px-4 py-3 text-white shadow-sm">
          <div className="flex items-center gap-2.5 text-sm">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-lime/20 text-xs font-bold text-lime">
              !
            </span>
            <span>
              هل تريدين حذف خط{" "}
              <strong className="text-lime">«{name || lineData?.name}»</strong>{" "}
              نهائياً؟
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
              onClick={() => setShowDeleteBanner(false)}
              className="rounded-lg border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              تراجع
            </button>
          </div>
        </div>
      )}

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

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card title="مسار الخط">
          <MapView
            className="h-96"
            route={mapRoute}
            buses={
              newStopPos
                ? [
                    ...liveBuses,
                    {
                      id: "new",
                      pos: newStopPos,
                      on: true,
                      plate: "محطة جديدة",
                    },
                  ]
                : liveBuses
            }
            onMapClick={addingStop ? setNewStopPos : undefined}
          />
        </Card>

        <div className="space-y-4">
          <Card title="بيانات الخط ">
            <div className="space-y-3">
              <Field label="اسم الخط">
                <input
                  className="inp"
                  placeholder="مثال: كراجات - جامعة حمص"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field label="سعر التعرفة (ل.س)">
                <input
                  type="number"
                  min="0"
                  step="100"
                  className="inp"
                  placeholder="1500"
                  value={fare}
                  onChange={(e) => setFare(e.target.value)}
                />
              </Field>
            </div>
          </Card>

          <Card title={`المحطات بالترتيب · ${st.length}`}>
            {st.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-400">
                لا توجد محطات مضافة لهذا الخط بعد.
              </p>
            ) : (
              <ol className="space-y-2 text-sm">
                {st.map((s, i) => (
                  <li
                    key={`${s.name}-${i}`}
                    className="flex items-center justify-between rounded-lg border border-line px-3 py-2"
                  >
                    <span>
                      {i + 1}. {s.name}
                    </span>
                    <span className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="أعلى"
                        onClick={() => move(i, -1)}
                        className="px-1 text-slate-400 hover:text-navy"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label="أسفل"
                        onClick={() => move(i, 1)}
                        className="px-1 text-slate-400 hover:text-navy"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        aria-label="حذف"
                        onClick={() => removeStop(i)}
                        className="mr-1 px-1 text-slate-400 hover:text-amber-700"
                        title="حذف المحطة"
                      >
                        ×
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
            )}

            {addingStop ? (
              <div className="mt-3 space-y-2 rounded-lg border border-line bg-slate-50 p-2.5">
                <input
                  className="inp bg-white text-sm"
                  placeholder="اكتب اسم المحطة..."
                  value={newStopName}
                  onChange={(e) => setNewStopName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddStop()}
                  autoFocus
                />
                <p className="text-xs text-slate-500">
                  {newStopPos
                    ? "✓ تم تحديد الموقع"
                    : "انقري على الخريطة لتحديد موقع المحطة"}
                </p>
                <div className="flex gap-2">
                  <Btn
                    variant="lime"
                    className="flex-1 py-1.5 text-xs"
                    onClick={handleAddStop}
                  >
                    إضافة
                  </Btn>
                  <Btn
                    variant="ghost"
                    className="py-1.5 text-xs"
                    onClick={() => {
                      setAddingStop(false);
                      setNewStopName("");
                      setNewStopPos(null);
                    }}
                  >
                    إلغاء
                  </Btn>
                </div>
              </div>
            ) : (
              <Btn
                variant="ghost"
                className="mt-3 w-full"
                onClick={() => setAddingStop(true)}
              >
                + إضافة محطة
              </Btn>
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
}
