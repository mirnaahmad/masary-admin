import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Btn, Field } from "../components/ui";
import { api } from "../api";

export function Login() {
  const go = useNavigate();

  const [u, setU] = useState("admin.homs");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();

    if (u.trim() === "" || p.trim() === "") {
      setErr("الرجاء تعبئة جميع الحقول المطلوبة");
      return;
    }

    if (u.length < 4) {
      setErr("اسم المستخدم قصير، يجب ألا يقل عن 4 محارف");
      return;
    }

    if (p.length < 4) {
      setErr("كلمة المرور قصيرة، أدخل 4 أحرف على الأقل");
      return;
    }

    setErr("");
    setBusy(true);

    try {
      if (!import.meta.env.VITE_API_URL) {
        go("/");
        return;
      }

      const result = await api.login(u.trim(), p);
      if (!result?.ok || !result.token) {
        throw new Error(result?.message || "تعذر تسجيل الدخول");
      }

      if (result.user?.role !== "super_admin") {
        throw new Error("هذه اللوحة مخصصة لمدير النظام فقط");
      }

      localStorage.setItem("token", result.token);
      localStorage.setItem("user", JSON.stringify(result.user));
      go("/");
    } catch (error) {
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-center bg-navy p-16 text-white">
        <div className="mb-3 text-4xl font-extrabold">
          مساري <span className="text-lime">MASARY</span>
        </div>
        <h2 className="text-2xl font-bold">طريقك.. بوقتك</h2>
        <p className="mt-3 max-w-sm text-sm text-slate-300">
          لوحة إدارة الخطوط والحافلات والسائقين لمدينة حمص، تابع الشكاوى
          والتقارير المالية في مكان واحد.
        </p>
      </div>

      <form onSubmit={submit} className="m-auto w-full max-w-sm space-y-4 p-8">
        <div>
          <h1 className="text-xl font-extrabold">تسجيل الدخول</h1>
          <p className="text-xs text-slate-400">
            للموظفين المعتمدين من مديرية النقل
          </p>
        </div>

        <Field label="اسم المستخدم">
          <input
            className="inp"
            value={u}
            onChange={(e) => setU(e.target.value)}
            disabled={busy}
          />
        </Field>

        <Field label="كلمة المرور" error={err}>
          <input
            type="password"
            className="inp"
            value={p}
            onChange={(e) => setP(e.target.value)}
            disabled={busy}
          />
        </Field>

        <Btn className="w-full py-3" disabled={busy}>
          {busy ? "جارٍ تسجيل الدخول..." : "تسجيل الدخول"}
        </Btn>
      </form>
    </div>
  );
}
