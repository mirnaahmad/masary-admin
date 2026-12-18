// src/pages/DriverNew.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Btn, Card, Field, Page } from "../components/ui";
import { api } from "../api";

export function DriverNew() {
  const go = useNavigate();

  const [form, setForm] = useState({
    name: "",
    phone: "",
    licenseNumber: "",
    licenseExpiry: "",
    line: "—",
    busId: "",
  });

  const [errors, setErrors] = useState({});
  const [createdLocked, setCreatedLocked] = useState(false);
  const [credentials, setCredentials] = useState(null);
  const [copied, setCopied] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [lines, setLines] = useState([]);
  const [buses, setBuses] = useState([]);
  const [existingDrivers, setExistingDrivers] = useState([]);

  useEffect(() => {
    Promise.all([api.getLines(), api.getBuses(), api.getDrivers()])
      .then(([lineBody, busBody, driverBody]) => {
        setLines(
          Array.isArray(lineBody)
            ? lineBody
            : lineBody?.results || lineBody?.data || [],
        );
        setBuses(
          Array.isArray(busBody)
            ? busBody
            : busBody?.results || busBody?.data || busBody?.buses || [],
        );
        setExistingDrivers(
          Array.isArray(driverBody)
            ? driverBody
            : driverBody?.results ||
                driverBody?.data ||
                driverBody?.drivers ||
                [],
        );
      })
      .catch((error) =>
        setSaveError(error.message || "تعذر تحميل بيانات الربط"),
      );
  }, []);

  const availableBuses = buses.filter((b) => {
    const busLine = b.line?.name ?? b.line_name ?? b.line;
    const busDriver = b.driver?.name ?? b.driver_name ?? b.driver;
    const lineMatches = form.line === "—" || !busLine || busLine === form.line;
    const usable = !["معطل", "قيد الصيانة"].includes(b.status);
    return usable && lineMatches && (!busDriver || busDriver === "—");
  });

  const handleChange = (key) => (e) => {
    const val = e.target.value;
    setForm((prev) => ({
      ...prev,
      [key]: val,
      ...(key === "line" ? { busId: "" } : {}),
    }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: "" }));
    }
  };

  const validate = () => {
    const newErrors = {};
    const cleanName = form.name.trim();
    const cleanPhone = form.phone.replace(/\s+/g, "");

    if (!cleanName || cleanName.length < 4) {
      newErrors.name = "يرجى إدخال الاسم الكامل للسائق (4 أحرف على الأقل).";
    }

    if (!/^09\d{8}$/.test(cleanPhone)) {
      newErrors.phone =
        "يرجى إدخال رقم موبايل سوري صحيح يبدأ بـ 09 (10 أرقام).";
    } else if (
      existingDrivers.some(
        (d) =>
          String(d.phone ?? d.phone_number ?? "").replace(/\s+/g, "") ===
          cleanPhone,
      )
    ) {
      newErrors.phone = "رقم الهاتف مسجل مسبقاً لسائق آخر.";
    }

    if (!form.licenseNumber.trim()) {
      newErrors.licenseNumber = "رقم رخصة القيادة مطلوب.";
    }

    if (!form.licenseExpiry) {
      newErrors.licenseExpiry = "يرجى تحديد تاريخ انتهاء الشهادة.";
    } else {
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (form.licenseExpiry <= today) {
        newErrors.licenseExpiry =
          "تاريخ الشهادة منتهي الصلاحية! يرجى إدخال شهادة سارية.";
      }
    }

    if (form.line !== "—" && !form.busId) {
      newErrors.busId = "اختاري حافلة، فالسائق يرتبط بالخط عن طريقها.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveAndGenerate = async () => {
    if (!validate()) return;

    setSaving(true);
    setSaveError("");

    const selectedBus = buses.find(
      (b) => String(b.id ?? b.bus_id) === String(form.busId),
    );

    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      licenseNumber: form.licenseNumber.trim(),
      licenseExpiry: form.licenseExpiry,
      busId: selectedBus?.id ?? selectedBus?.bus_id ?? null,
      line: form.line === "—" ? null : form.line,
    };

    try {
      const result = await api.createDriver(payload);
      const created =
        result?.driver || result?.data?.driver || result?.data || result || {};
      const username =
        created.user ??
        created.username ??
        created.user_name ??
        result?.username ??
        "";
      const password =
        created.temp_password ??
        created.password ??
        created.tempPassword ??
        result?.temp_password ??
        "";

      if (!username || !password) {
        setCreatedLocked(true);
        setSaveError(
          "تم إنشاء السائق ولكن لم ترد بيانات الدخول من الخادم بشكل كامل.",
        );
        return;
      }

      setCredentials({ username, password });
      const lineRecord = lines.find((l) => l.name === form.line);
      if (lineRecord && payload.busId) {
        try {
          await api.transferDriver(created.id, {
            line_id: lineRecord.id,
            bus_id: payload.busId,
          });
        } catch (error) {
          setSaveError(
            `تم إنشاء السائق، لكن تعذر ربطه بالخط: ${error.message}`,
          );
        }
      }
    } catch (error) {
      setSaveError(error.message || "تعذر إضافة السائق");
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = () => {
    if (!credentials) return;
    const text = `بيانات الدخول لتطبيق السائق:\nاسم المستخدم: ${credentials.username}\nكلمة المرور المؤقتة: ${credentials.password}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <Page
      title="إضافة سائق جديد"
      sub="السائقون · تسجيل وتوليد حساب"
      actions={
        credentials ? (
          <Btn variant="lime" onClick={() => go("/drivers")}>
            تم · العودة لقائمة السائقين
          </Btn>
        ) : (
          <>
            <Btn variant="ghost" onClick={() => go("/drivers")}>
              إلغاء
            </Btn>
            <Btn
              onClick={handleSaveAndGenerate}
              disabled={saving || createdLocked}
            >
              {saving ? "جارٍ الحفظ..." : "حفظ وتوليد الحساب"}
            </Btn>
          </>
        )
      }
    >
      {saveError && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {saveError}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card title="البيانات الشخصية والرخصة">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="الاسم الكامل *" error={errors.name}>
                <input
                  className={`inp ${errors.name ? "border-red-400" : ""}`}
                  placeholder="مثال: رامي العلي"
                  value={form.name}
                  onChange={handleChange("name")}
                  disabled={Boolean(credentials)}
                />
              </Field>
              <Field label="رقم الهاتف *" error={errors.phone}>
                <input
                  className={`inp ${errors.phone ? "border-red-400" : ""}`}
                  placeholder="0933555341"
                  value={form.phone}
                  onChange={handleChange("phone")}
                  disabled={Boolean(credentials)}
                />
              </Field>
              <Field label="رقم رخصة السواقة *" error={errors.licenseNumber}>
                <input
                  className={`inp ${errors.licenseNumber ? "border-red-400" : ""}`}
                  placeholder="مثال: 849201"
                  value={form.licenseNumber}
                  onChange={handleChange("licenseNumber")}
                  disabled={Boolean(credentials)}
                />
              </Field>
              <Field
                label="تاريخ انتهاء الشهادة *"
                error={errors.licenseExpiry}
              >
                <input
                  className={`inp ${errors.licenseExpiry ? "border-red-400" : ""}`}
                  type="date"
                  value={form.licenseExpiry}
                  onChange={handleChange("licenseExpiry")}
                  disabled={Boolean(credentials)}
                />
              </Field>
            </div>
          </Card>

          <Card title="الربط بخط وحافلة (اختياري)">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="الخط">
                <select
                  className="inp"
                  value={form.line}
                  onChange={handleChange("line")}
                  disabled={Boolean(credentials)}
                >
                  <option value="—">— بدون خط حالياً —</option>
                  {lines.map((l) => (
                    <option key={l.id} value={l.name}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="الحافلة" error={errors.busId}>
                <select
                  className="inp"
                  value={form.busId}
                  onChange={handleChange("busId")}
                  disabled={Boolean(credentials)}
                >
                  <option value="">— بدون حافلة حالياً —</option>
                  {availableBuses.map((b) => (
                    <option key={b.id} value={b.id}>
                      باص #{b.id} · حمص {b.plate} ({b.status})
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              يُنشأ الحساب بحالة «أوفلاين» تلقائياً، ويتحول إلى «أونلاين» فور
              تسجيل دخول السائق وتفعيل مشاركة موقعه للركاب.
            </p>
          </Card>
        </div>

        <div className="rounded-xl bg-navy p-5 text-white">
          <h3 className="font-bold">بيانات دخول السائق</h3>
          <p className="mt-1 text-xs text-slate-300">
            {credentials
              ? "تم إنشاء الحساب بنجاح! انسخ البيانات وأرسلها للسائق، لن تظهر كلمة المرور مرة أخرى."
              : "املأ بيانات السائق واضغط «حفظ وتوليد الحساب» لإصدار اسم مستخدم وكلمة مرور مؤقتة."}
          </p>

          {credentials ? (
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="rounded-lg bg-white/10 p-3">
                <small className="block text-xs text-slate-300">
                  اسم المستخدم
                </small>
                <div className="mt-0.5 font-mono font-bold text-lime">
                  {credentials.username}
                </div>
              </div>
              <div className="rounded-lg bg-white/10 p-3">
                <small className="block text-xs text-slate-300">
                  كلمة المرور المؤقتة
                </small>
                <div className="mt-0.5 font-mono font-bold text-lime">
                  {credentials.password}
                </div>
              </div>
              <Btn variant="lime" className="mt-3 w-full" onClick={handleCopy}>
                {copied ? "✓ تم النسخ للحافظة" : "نسخ بيانات الدخول"}
              </Btn>
            </div>
          ) : (
            <div className="mt-5 rounded-lg border border-white/15 bg-white/5 p-4 text-center text-xs text-slate-300">
              بانتظار حفظ البيانات لتوليد الحساب...
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}
