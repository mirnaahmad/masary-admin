import { useEffect, useRef, useState } from "react";

const ROOT = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const BASE = ROOT && !ROOT.endsWith("/api") ? `${ROOT}/api` : ROOT;
const wait = (ms = 700) => new Promise((r) => setTimeout(r, ms));

function handleUnauthorized(path) {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  if (
    !path.includes("/auth/login") &&
    typeof window !== "undefined" &&
    window.location.pathname !== "/login"
  ) {
    window.location.href = "/login";
  }
}

function flattenErrors(value) {
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(flattenErrors);
  }
  const text = String(value ?? "").trim();
  return text ? [text] : [];
}

async function call(path, mock, opts = {}) {
  if (!BASE) {
    await wait();
    return mock;
  }

  const token = localStorage.getItem("token");
  const headers = {
    "Content-Type": "application/json",
    ...(opts.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let r;
  try {
    r = await fetch(BASE + path, { ...opts, headers });
  } catch {
    throw new Error("تعذّر الاتصال بالخادم. تأكدي أن الـ Backend يعمل.");
  }

  let body = null;
  try {
    body = await r.json();
  } catch {
    body = null;
  }

  if (!r.ok) {
    if (r.status === 401) {
      handleUnauthorized(path);
    }

    const fieldLabels = {
      plate: "رقم اللوحة",
      plate_number: "رقم اللوحة",
      seats: "عدد المقاعد",
      line: "الخط",
      line_id: "الخط",
      busId: "الحافلة",
      licenseNumber: "رقم رخصة السواقة",
      licenseExpiry: "تاريخ انتهاء الشهادة",
      name: "الاسم",
      fare: "التعرفة",
      stops: "المحطات",
      status: "الحالة",
      phone: "رقم الهاتف",
    };

    if (body?.message || body?.detail) {
      throw new Error(body.message || body.detail);
    }

    const fieldErrors = [];
    if (body && typeof body === "object") {
      Object.entries(body).forEach(([field, value]) => {
        if (field === "ok") return;
        const label = fieldLabels[field] || field;
        flattenErrors(value).forEach((text) =>
          fieldErrors.push(`${label}: ${text}`),
        );
      });
    }

    throw new Error(
      fieldErrors.length
        ? fieldErrors.join(" · ")
        : `تعذّر تنفيذ الطلب (HTTP ${r.status}).`,
    );
  }
  return body;
}

function asArray(body) {
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.results)) return body.results;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.buses)) return body.buses;
  if (Array.isArray(body?.complaints)) return body.complaints;
  if (Array.isArray(body?.active_buses)) return body.active_buses;
  return [];
}

function firstNumber(...values) {
  for (const value of values) {
    if (value === null || value === undefined || value === "") continue;
    if (typeof value === "object") continue;
    const number = Number(value);
    if (Number.isFinite(number) && number >= 0) return number;
  }
  return 0;
}

export const api = {
  login: async (username, password) => {
    const request = () =>
      call("/auth/login", null, {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
    const result = await request();
    if (!BASE || !result?.token) return result;
    const check = await fetch(`${BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${result.token}` },
    });
    return check.status === 401 ? request() : result;
  },
  me: () => call("/auth/me", null),
  logout: () => call("/auth/logout", null, { method: "POST" }),
  dashboard: async () => {
    const [overview, tracking, busesBody, complaintsBody, driversBody] =
      await Promise.all([
        call("/dashboard/overview", null),
        call("/buses/live-tracking", { active_buses: [] }),
        call("/buses", []),
        call("/complaints", []),
        call("/drivers", []),
      ]);

    if (!overview) {
      return { stats: [], buses: [] };
    }

    const todayRevenue = firstNumber(
      overview?.today_revenue,
      overview?.revenue_today,
      overview?.daily_revenue,
      overview?.revenue?.today,
      overview?.total_revenue_today,
    );

    const activeBuses = asArray(tracking);
    const buses = asArray(busesBody);
    const complaints = asArray(complaintsBody);
    const drivers = asArray(driversBody);

    const brokenBus = buses.find((bus) => bus.status === "معطل" && bus.line);

    const pendingComplaint = complaints.find((complaint) => {
      const status = String(
        complaint.status ?? complaint.state ?? complaint.status_name ?? "",
      ).toLowerCase();
      return ["قيد الانتظار", "pending", "open", "new"].includes(status);
    });

    const congestionCandidate = null;
    // const congestionCandidate = { id: 1, name: "اسم الخط" };
    const congestionLine = null;

    return {
      stats: [
        {
          key: "published_lines",
          label: "الخطوط المنشورة",
          value: overview?.active_lines ?? 0,
          to: "/lines",
        },
        {
          key: "online_buses",
          label: "الباصات الشغالة",
          value: overview?.online_buses ?? 0,
          to: "/buses",
        },
        {
          key: "today_revenue",
          label: "إيرادات اليوم",
          value: todayRevenue.toLocaleString("en-US"),
          to: "/reports",
        },
        {
          key: "pending_complaints",
          label: "شكاوى جديدة",
          value: overview?.pending_complaints ?? 0,
          to: "/complaints",
        },
      ],
      alerts: {
        lineCongestion: Boolean(congestionCandidate),
        congestionLine: congestionLine
          ? {
              id: congestionLine.id,
              name: congestionLine.name ?? congestionLine.line_name,
            }
          : typeof congestionCandidate === "object"
            ? congestionCandidate
            : congestionCandidate
              ? { id: null, name: String(congestionCandidate) }
              : null,
        brokenBus: brokenBus
          ? {
              id: brokenBus.id ?? brokenBus.bus_id,
              plate: brokenBus.plate ?? brokenBus.plate_number,
              line:
                brokenBus.line?.name ?? brokenBus.line_name ?? brokenBus.line,
              driver:
                brokenBus.driver?.name ??
                brokenBus.driver_name ??
                brokenBus.driver,
            }
          : null,
        complaint: pendingComplaint
          ? {
              id: pendingComplaint.id ?? pendingComplaint.complaint_id,
              from:
                pendingComplaint.from ??
                pendingComplaint.passenger_name ??
                pendingComplaint.user_name,
              type:
                pendingComplaint.type ?? pendingComplaint.category ?? "شكوى",
            }
          : null,
      },
      buses: activeBuses
        .map((bus) => ({
          id: bus.bus_id ?? bus.id,
          pos: [bus.lat, bus.lng],
          on: true,
          plate: bus.plate ?? bus.plate_number,
          line: bus.line?.name ?? bus.line_name ?? bus.line,
          speed: bus.speed,
        }))
        .filter(
          (bus) =>
            Array.isArray(bus.pos) &&
            Number.isFinite(Number(bus.pos[0])) &&
            Number.isFinite(Number(bus.pos[1])),
        ),
      spareBuses: buses
        .filter(
          (bus) =>
            String(bus.status).toLowerCase() === "احتياطي" ||
            String(bus.status).toLowerCase() === "spare",
        )
        .map((bus) => ({
          id: bus.id ?? bus.bus_id,
          plate: bus.plate ?? bus.plate_number,
          line: bus.line?.name ?? bus.line_name ?? bus.line,
          driver: bus.driver?.name ?? bus.driver_name ?? bus.driver,
        })),
      availableDrivers: drivers
        .filter((driver) => !driver.bus)
        .map((driver) => ({
          id: driver.id,
          name: driver.name,
          phone: driver.phone,
          bus: driver.bus,
        })),
    };
  },
  sendExtraBus: (lineId, busId, driverId = null) =>
    call(
      `/buses/dispatch-extra`,
      { ok: true },
      {
        method: "POST",
        body: JSON.stringify({
          line_id: lineId,
          bus_id: busId,
          ...(driverId ? { driver_id: driverId } : {}),
        }),
      },
    ),
  reassignBus: (busId, spareBusId, transferDriver) =>
    call(
      `/buses/${busId}/reassign`,
      { ok: true },
      {
        method: "POST",
        body: JSON.stringify({
          spare_bus_id: spareBusId,
          transfer_driver: transferDriver,
        }),
      },
    ),
  getLiveTracking: () => call("/buses/live-tracking", { active_buses: [] }),
  getLines: () => call("/lines", []),
  getLine: (id) => call(`/lines/${id}`, null),
  createLine: (data) =>
    call("/lines", null, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateLine: (id, data) =>
    call(`/lines/${id}`, null, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  deleteLine: (id) => call(`/lines/${id}`, { ok: true }, { method: "DELETE" }),
  getReportsSummary: (period, startDate, endDate) => {
    const params = new URLSearchParams({ period });
    if (period === "custom") {
      params.set("start_date", startDate || "");
      params.set("end_date", endDate || "");
    }
    return call(`/reports/summary?${params.toString()}`, null);
  },
  getReportTransactions: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.period) params.set("period", filters.period);
    if (filters.period === "custom") {
      if (filters.startDate) params.set("start_date", filters.startDate);
      if (filters.endDate) params.set("end_date", filters.endDate);
    }
    if (filters.lineId) params.set("line_id", filters.lineId);
    if (filters.status) params.set("status", filters.status);
    if (filters.search) params.set("search", filters.search);
    const query = params.toString();
    return call(`/reports/transactions${query ? `?${query}` : ""}`, []);
  },
  getRevenueByLine: (period, startDate, endDate) => {
    const params = new URLSearchParams({ period });
    if (period === "custom") {
      params.set("start_date", startDate || "");
      params.set("end_date", endDate || "");
    }
    return call(`/reports/revenue-by-line?${params.toString()}`, []);
  },
  exportReports: async (period, startDate, endDate) => {
    if (!BASE) {
      await wait();
      return;
    }
    const params = new URLSearchParams({ period, format: "xlsx" });
    if (period === "custom") {
      params.set("start_date", startDate || "");
      params.set("end_date", endDate || "");
    }
    const token = localStorage.getItem("token");
    const r = await fetch(`${BASE}/reports/export?${params.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!r.ok) {
      if (r.status === 401) {
        handleUnauthorized("/reports/export");
      }
      const body = await r.json().catch(() => null);
      throw new Error(body?.message || body?.detail || `HTTP ${r.status}`);
    }
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "transactions.xlsx";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  },
  getBuses: () => call("/buses", []),
  createBus: (data) =>
    call("/buses", null, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateBus: (id, data) =>
    call(`/buses/${id}`, null, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  deleteBus: (id) => call(`/buses/${id}`, { ok: true }, { method: "DELETE" }),
  getDrivers: () => call("/drivers", []),
  getDriver: (id) => call(`/drivers/${id}`, null),
  createDriver: (data) =>
    call("/drivers", null, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  deleteDriver: (id) =>
    call(`/drivers/${id}`, { ok: true }, { method: "DELETE" }),
  transferDriver: (id, data) =>
    call(`/drivers/${id}/transfer`, null, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  getComplaints: () => call("/complaints", []),
  getComplaint: (id) => call(`/complaints/${id}`, null),
  resolveComplaint: (id, decision, note, refund = false) =>
    call(`/complaints/${id}/resolve`, null, {
      method: "PATCH",
      body: JSON.stringify({ decision, note, refund }),
    }),
};

export function useLoad(fn) {
  const [s, setS] = useState({ data: null, loading: true, error: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const reload = async () => {
    try {
      const data = await fnRef.current();
      setS({ data, loading: false, error: null });
      return data;
    } catch (error) {
      setS((prev) => ({
        data: prev.data,
        loading: false,
        error: prev.data ? null : error,
      }));
      return null;
    }
  };

  useEffect(() => {
    let on = true;
    const run = async () => {
      try {
        const data = await fnRef.current();
        if (on) setS({ data, loading: false, error: null });
      } catch (error) {
        if (on) {
          setS((prev) => ({
            data: prev.data,
            loading: false,
            error: prev.data ? null : error,
          }));
        }
      }
    };
    run();
    const timer = setInterval(run, 10000);
    return () => {
      on = false;
      clearInterval(timer);
    };
  }, []);

  return { ...s, reload };
}
