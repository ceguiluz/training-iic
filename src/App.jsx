import { useState, useMemo, useEffect, useCallback } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Users, BookOpen, FlaskConical, LayoutDashboard,
  Plus, X, Check, Download, Edit2, Search,
  ChevronUp, ChevronDown, ArrowUpDown, Calendar,
  AlertCircle, CheckCircle2, Clock,
  Trash2, GraduationCap, Activity, Mail, Send,
  Monitor, Link2, Globe, Loader2
} from "lucide-react";

// ─── SUPABASE ─────────────────────────────────────────────────────────────────
const supabase = createClient(
  "https://rhktrdapfzplpcvzkwod.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJoa3RyZGFwZnpwbHBjdnprd29kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4OTIwMDYsImV4cCI6MjA5MDQ2ODAwNn0.LVg1YJ_MMjQUxcBoU_81ic9u_7Y9BwxCAs3sIAlalgA"
);

// ─── PLATFORMS ───────────────────────────────────────────────────────────────
const PLATFORMS = [
  "Veeva Vault", "CTMS Interno", "Moodle", "Cornerstone",
  "iMedris", "SureClinical", "Medidata Rave", "Presencial", "Otro",
];

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const uid = () => Math.random().toString(36).slice(2, 9);
const fmt = (d) => d ? new Date(d + "T12:00:00").toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" }) : "—";

const buildMailto = (member, training, study) => {
  const studyName = study ? study.name : "General";
  const platform = training.platform || "la plataforma indicada";
  const urlLine = training.platform_url ? `\n\n   Acceso directo: ${training.platform_url}` : "";
  const subject = encodeURIComponent(`Recordatorio: Entrenamiento pendiente — ${training.name}`);
  const body = encodeURIComponent(
    `Estimado/a ${member.name},\n\n` +
    `Le recordamos que tiene pendiente completar el siguiente entrenamiento:\n\n` +
    `   📋 Entrenamiento: ${training.name}\n` +
    `   🏥 Estudio: ${studyName}\n` +
    (training.sponsor ? `   🏢 Sponsor: ${training.sponsor}\n` : "") +
    `   💻 Plataforma: ${platform}` + urlLine + `\n\n` +
    `Por favor, complete el entrenamiento a la brevedad y notifique al equipo de coordinación una vez finalizado.\n\n` +
    `Saludos cordiales,\nEquipo de Investigación Clínica`
  );
  return `mailto:${member.email}?subject=${subject}&body=${body}`;
};

const buildBulkMailto = (pendingRecords, staffMap, training, studyMap) => {
  const study = training.study_id !== "general" ? studyMap[training.study_id] : null;
  const emails = pendingRecords.map(r => staffMap[r.staff_id]).filter(m => m?.email).map(m => m.email);
  if (!emails.length) return null;
  const studyName = study ? study.name : "General";
  const platform = training.platform || "la plataforma indicada";
  const urlLine = training.platform_url ? `\n\n   Acceso directo: ${training.platform_url}` : "";
  const subject = encodeURIComponent(`Recordatorio: Entrenamiento pendiente — ${training.name}`);
  const body = encodeURIComponent(
    `Estimado/a equipo,\n\nLes recordamos que tienen pendiente completar el siguiente entrenamiento:\n\n` +
    `   📋 Entrenamiento: ${training.name}\n` +
    `   🏥 Estudio: ${studyName}\n` +
    (training.sponsor ? `   🏢 Sponsor: ${training.sponsor}\n` : "") +
    `   💻 Plataforma: ${platform}` + urlLine + `\n\n` +
    `Por favor, completen el entrenamiento a la brevedad posible.\n\nSaludos,\nEquipo de Investigación Clínica`
  );
  return `mailto:${emails.join(";")}?subject=${subject}&body=${body}`;
};

// ─── COMPONENTS ──────────────────────────────────────────────────────────────

function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(8px)" }}>
      <div className={`bg-white rounded-3xl shadow-2xl w-full ${wide ? "max-w-2xl" : "max-w-lg"} overflow-hidden`}
        style={{ maxHeight: "90vh", overflowY: "auto" }}>
        <div className="flex items-center justify-between px-7 pt-7 pb-4 border-b border-gray-100">
          <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors">
            <X size={15} className="text-gray-500" />
          </button>
        </div>
        <div className="px-7 py-6">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children, hint }) {
  return (
    <div className="mb-4">
      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">{label}</label>
      {children}
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  );
}

const inputCls = "w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all";

function SegmentedControl({ options, value, onChange }) {
  return (
    <div className="flex bg-gray-100 rounded-xl p-1 gap-0.5">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)}
          className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${value === o.value ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Badge({ status }) {
  const map = {
    Pendiente: "bg-amber-50 text-amber-700 border-amber-200",
    OK: "bg-green-50 text-green-700 border-green-200",
    Activo: "bg-blue-50 text-blue-700 border-blue-200",
    Inactivo: "bg-gray-100 text-gray-500 border-gray-200",
    Cerrado: "bg-red-50 text-red-600 border-red-200",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${map[status] || "bg-gray-100 text-gray-600 border-gray-200"}`}>
      {status}
    </span>
  );
}

function PlatformBadge({ platform }) {
  if (!platform) return null;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-600 text-xs font-medium border border-indigo-100">
      <Monitor size={9} /> {platform}
    </span>
  );
}

function SearchBar({ value, onChange, placeholder = "Buscar..." }) {
  return (
    <div className="relative">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full pl-9 pr-4 py-2 rounded-xl border border-gray-200 bg-white text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all" />
    </div>
  );
}

function SortBtn({ field, current, dir, onClick }) {
  const active = current === field;
  return (
    <button onClick={() => onClick(field)}
      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${active ? "bg-blue-50 text-blue-600" : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"}`}>
      {field} {active ? (dir === "asc" ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ArrowUpDown size={11} />}
    </button>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-center gap-4">
      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${color}`}>
        <Icon size={20} className="text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-500 font-medium">{label}</p>
      </div>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "#F5F5F7" }}>
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 bg-blue-500 rounded-2xl flex items-center justify-center">
          <GraduationCap size={20} className="text-white" />
        </div>
        <div className="flex items-center gap-2 text-gray-500 text-sm">
          <Loader2 size={14} className="animate-spin" /> Cargando datos...
        </div>
      </div>
    </div>
  );
}

function ReminderModal({ training, pendingRecords, staffMap, studyMap, onClose }) {
  const study = training.study_id !== "general" ? studyMap[training.study_id] : null;
  const bulkHref = buildBulkMailto(pendingRecords, staffMap, training, studyMap);
  const withEmail = pendingRecords.filter(r => staffMap[r.staff_id]?.email);
  const noEmail = pendingRecords.filter(r => !staffMap[r.staff_id]?.email);

  return (
    <Modal title="Enviar recordatorios" onClose={onClose} wide>
      <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 mb-5 flex items-start gap-3">
        <div className="w-9 h-9 bg-indigo-500 rounded-xl flex items-center justify-center flex-shrink-0">
          <BookOpen size={15} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-indigo-900 text-sm">{training.name}</p>
          <p className="text-xs text-indigo-600 mt-0.5 flex items-center gap-2 flex-wrap">
            {study ? study.name : "General"}
            {training.platform && <PlatformBadge platform={training.platform} />}
            {training.platform_url && (
              <a href={training.platform_url} target="_blank" rel="noreferrer" className="underline hover:text-indigo-800 flex items-center gap-0.5">
                <Globe size={10} /> Ver plataforma ↗
              </a>
            )}
          </p>
        </div>
        {bulkHref && (
          <a href={bulkHref} className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all">
            <Send size={12} /> Enviar a todos ({withEmail.length})
          </a>
        )}
      </div>
      <div className="space-y-2">
        {withEmail.length === 0 && noEmail.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-6">No hay pendientes 🎉</p>
        )}
        {withEmail.map(rec => {
          const m = staffMap[rec.staff_id];
          if (!m) return null;
          return (
            <div key={rec.id} className="flex items-center gap-3 p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
              <div className="w-9 h-9 bg-gradient-to-br from-blue-400 to-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
                {m.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900">{m.name}</p>
                <p className="text-xs text-gray-400 flex items-center gap-1"><Mail size={10} />{m.email}</p>
              </div>
              <a href={buildMailto(m, training, study)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold border border-indigo-100 transition-all">
                <Mail size={12} /> Enviar
              </a>
            </div>
          );
        })}
        {noEmail.length > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-100">
            <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider mb-2">Sin email registrado</p>
            {noEmail.map(rec => {
              const m = staffMap[rec.staff_id];
              if (!m) return null;
              return (
                <div key={rec.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50/60 opacity-60">
                  <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center text-gray-500 text-xs font-semibold">
                    {m.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-700">{m.name}</p>
                    <p className="text-xs text-amber-600 flex items-center gap-1"><AlertCircle size={10} /> Sin email — editá el perfil para agregar</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <button onClick={onClose} className="mt-5 w-full py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-all">
        Cerrar
      </button>
    </Modal>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [studies, setStudies] = useState([]);
  const [staff, setStaff] = useState([]);
  const [trainings, setTrainings] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modal, setModal] = useState(null);
  const [editing, setEditing] = useState(null);
  const [reminderTraining, setReminderTraining] = useState(null);

  const [dashView, setDashView] = useState("staff");
  const [dashSearch, setDashSearch] = useState("");
  const [dashFilter, setDashFilter] = useState("all");

  const [staffSearch, setStaffSearch] = useState("");
  const [staffSort, setStaffSort] = useState({ field: "name", dir: "asc" });
  const [studySearch, setStudySearch] = useState("");
  const [studySort, setStudySort] = useState({ field: "name", dir: "asc" });
  const [trainingSearch, setTrainingSearch] = useState("");
  const [trainingSort, setTrainingSort] = useState({ field: "name", dir: "asc" });

  const [completingId, setCompletingId] = useState(null);
  const [completeDate, setCompleteDate] = useState("");

  // ── Load all data ─────────────────────────────────────────────────────────
  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [s, st, tr, rc] = await Promise.all([
        supabase.from("studies").select("*").order("created_at"),
        supabase.from("staff").select("*").order("created_at"),
        supabase.from("trainings").select("*").order("created_at"),
        supabase.from("records").select("*").order("created_at"),
      ]);
      if (s.error) throw s.error;
      if (st.error) throw st.error;
      if (tr.error) throw tr.error;
      if (rc.error) throw rc.error;
      setStudies(s.data || []);
      setStaff(st.data || []);
      setTrainings(tr.data || []);
      setRecords(rc.data || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Maps
  const studyMap = useMemo(() => Object.fromEntries(studies.map(s => [s.id, s])), [studies]);
  const staffMap = useMemo(() => Object.fromEntries(staff.map(m => [m.id, m])), [staff]);
  const trainingMap = useMemo(() => Object.fromEntries(trainings.map(t => [t.id, t])), [trainings]);

  const sortFn = (arr, sort) => [...arr].sort((a, b) => {
    const va = (a[sort.field] || "").toString().toLowerCase();
    const vb = (b[sort.field] || "").toString().toLowerCase();
    return sort.dir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
  });
  const toggleSort = (setter, current, field) =>
    setter(prev => prev.field === field ? { field, dir: prev.dir === "asc" ? "desc" : "asc" } : { field, dir: "asc" });

  // ── CRUD Staff ────────────────────────────────────────────────────────────
  const handleSaveStaff = async (data) => {
    if (editing) {
      const { error } = await supabase.from("staff").update(data).eq("id", editing.id);
      if (error) return alert("Error: " + error.message);
    } else {
      const { error } = await supabase.from("staff").insert(data);
      if (error) return alert("Error: " + error.message);
    }
    await loadAll();
    setModal(null); setEditing(null);
  };

  const handleDeleteStaff = async (id) => {
    if (!confirm("¿Eliminar este miembro del staff? Se eliminarán también sus registros de entrenamiento.")) return;
    await supabase.from("records").delete().eq("staff_id", id);
    await supabase.from("staff").delete().eq("id", id);
    await loadAll();
  };

  // ── CRUD Studies ──────────────────────────────────────────────────────────
  const handleSaveStudy = async (data) => {
    if (editing) {
      const { error } = await supabase.from("studies").update(data).eq("id", editing.id);
      if (error) return alert("Error: " + error.message);
    } else {
      const { error } = await supabase.from("studies").insert(data);
      if (error) return alert("Error: " + error.message);
    }
    await loadAll();
    setModal(null); setEditing(null);
  };

  const handleDeleteStudy = async (id) => {
    if (!confirm("¿Eliminar este estudio?")) return;
    // Remove study from staff arrays
    const affected = staff.filter(m => (m.studies || []).includes(id));
    for (const m of affected) {
      await supabase.from("staff").update({ studies: m.studies.filter(s => s !== id) }).eq("id", m.id);
    }
    await supabase.from("studies").delete().eq("id", id);
    await loadAll();
  };

  // ── CRUD Trainings ────────────────────────────────────────────────────────
  const handleSaveTraining = async (data) => {
    let trainingId;
    if (editing) {
      const { error } = await supabase.from("trainings").update(data).eq("id", editing.id);
      if (error) return alert("Error: " + error.message);
      trainingId = editing.id;
      // Remove old pending records, keep completed
      await supabase.from("records").delete().eq("training_id", trainingId).eq("status", "Pendiente");
    } else {
      const { data: newT, error } = await supabase.from("trainings").insert(data).select().single();
      if (error) return alert("Error: " + error.message);
      trainingId = newT.id;
    }
    // Determine targets
    const currentStaff = (await supabase.from("staff").select("*")).data || [];
    const targets = data.study_id === "general"
      ? currentStaff.filter(m => m.status === "Activo")
      : currentStaff.filter(m => (m.studies || []).includes(data.study_id));

    // Get existing completed staff ids for this training
    const existingOK = (await supabase.from("records").select("staff_id").eq("training_id", trainingId).eq("status", "OK")).data || [];
    const okIds = new Set(existingOK.map(r => r.staff_id));

    const newRecords = targets
      .filter(m => !okIds.has(m.id))
      .map(m => ({ training_id: trainingId, staff_id: m.id, status: "Pendiente", completed_date: null }));

    if (newRecords.length > 0) {
      await supabase.from("records").insert(newRecords);
    }
    await loadAll();
    setModal(null); setEditing(null);
  };

  const handleDeleteTraining = async (id) => {
    if (!confirm("¿Eliminar este entrenamiento? Se eliminarán todos sus registros.")) return;
    await supabase.from("records").delete().eq("training_id", id);
    await supabase.from("trainings").delete().eq("id", id);
    await loadAll();
  };

  // ── Records ───────────────────────────────────────────────────────────────
  const handleComplete = async (recordId) => {
    if (!completeDate) return;
    await supabase.from("records").update({ status: "OK", completed_date: completeDate }).eq("id", recordId);
    setRecords(prev => prev.map(r => r.id === recordId ? { ...r, status: "OK", completed_date: completeDate } : r));
    setCompletingId(null); setCompleteDate("");
  };

  const handleUncomplete = async (recordId) => {
    await supabase.from("records").update({ status: "Pendiente", completed_date: null }).eq("id", recordId);
    setRecords(prev => prev.map(r => r.id === recordId ? { ...r, status: "Pendiente", completed_date: null } : r));
  };

  // ── Export CSV ────────────────────────────────────────────────────────────
  const exportCSV = () => {
    const rows = [["Staff", "Email", "Rol", "Entrenamiento", "Plataforma", "URL", "Estudio", "Sponsor", "Estado", "Fecha Completado"]];
    records.forEach(r => {
      const m = staffMap[r.staff_id]; const t = trainingMap[r.training_id];
      if (!m || !t) return;
      const study = t.study_id === "general" ? "General" : studyMap[t.study_id]?.name || "—";
      rows.push([m.name, m.email || "—", m.role, t.name, t.platform || "—", t.platform_url || "—", study, t.sponsor || "—", r.status, r.completed_date || "—"]);
    });
    const csv = rows.map(r => r.map(c => `"${c}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `entrenamientos_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  // ── Dashboard data ────────────────────────────────────────────────────────
  const dashData = useMemo(() => {
    if (dashView === "staff") {
      return staff.filter(m => {
        const q = dashSearch.toLowerCase();
        if (!q) return true;
        if (m.name.toLowerCase().includes(q) || (m.email || "").toLowerCase().includes(q)) return true;
        return records.filter(r => r.staff_id === m.id).some(r => trainingMap[r.training_id]?.name.toLowerCase().includes(q));
      }).map(m => {
        let recs = records.filter(r => r.staff_id === m.id);
        if (dashFilter === "pending") recs = recs.filter(r => r.status === "Pendiente");
        if (dashFilter === "ok") recs = recs.filter(r => r.status === "OK");
        return { ...m, records: recs };
      }).filter(m => dashFilter === "all" ? true : m.records.length > 0);
    } else {
      return trainings.filter(t => {
        const q = dashSearch.toLowerCase();
        if (!q) return true;
        return t.name.toLowerCase().includes(q) || (studyMap[t.study_id]?.name || "").toLowerCase().includes(q) || (t.platform || "").toLowerCase().includes(q);
      }).map(t => {
        let recs = records.filter(r => r.training_id === t.id);
        if (dashFilter === "pending") recs = recs.filter(r => r.status === "Pendiente");
        if (dashFilter === "ok") recs = recs.filter(r => r.status === "OK");
        return { ...t, records: recs };
      }).filter(t => dashFilter === "all" ? true : t.records.length > 0);
    }
  }, [dashView, dashSearch, dashFilter, staff, trainings, records, trainingMap, studyMap]);

  const totalPending = records.filter(r => r.status === "Pendiente").length;
  const totalOK = records.filter(r => r.status === "OK").length;
  const compliance = records.length > 0 ? Math.round((totalOK / records.length) * 100) : 0;

  const filteredStaff = useMemo(() => {
    const q = staffSearch.toLowerCase();
    return sortFn(staff.filter(m => !q || m.name.toLowerCase().includes(q) || (m.email || "").toLowerCase().includes(q) || m.role.toLowerCase().includes(q)), staffSort);
  }, [staff, staffSearch, staffSort]);

  const filteredStudies = useMemo(() => {
    const q = studySearch.toLowerCase();
    return sortFn(studies.filter(s => !q || s.name.toLowerCase().includes(q) || (s.sponsor || "").toLowerCase().includes(q)), studySort);
  }, [studies, studySearch, studySort]);

  const filteredTrainings = useMemo(() => {
    const q = trainingSearch.toLowerCase();
    return sortFn(trainings.filter(t => !q || t.name.toLowerCase().includes(q) || (t.sponsor || "").toLowerCase().includes(q) || (t.platform || "").toLowerCase().includes(q)), trainingSort);
  }, [trainings, trainingSearch, trainingSort]);

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "staff", label: "Staff", icon: Users },
    { id: "studies", label: "Estudios", icon: FlaskConical },
    { id: "trainings", label: "Entrenamientos", icon: BookOpen },
  ];

  const RecordRow = ({ rec, label, sublabel, showMailBtn }) => {
    const t = trainingMap[rec.training_id];
    const m = staffMap[rec.staff_id];
    if (!t || !m) return null;
    const study = t.study_id !== "general" ? studyMap[t.study_id] : null;
    return (
      <div className="flex items-center gap-4 px-6 py-3">
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${rec.status === "OK" ? "bg-green-400" : "bg-amber-400"}`} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800 truncate">{label}</p>
          <p className="text-xs text-gray-400 flex items-center gap-2 flex-wrap">
            {sublabel}
            {t.platform && <PlatformBadge platform={t.platform} />}
            {t.platform_url && (
              <a href={t.platform_url} target="_blank" rel="noreferrer" className="text-blue-400 hover:text-blue-600 flex items-center gap-0.5 transition-colors">
                <Globe size={9} /> acceder
              </a>
            )}
          </p>
        </div>
        {rec.status === "OK" ? (
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-xs text-green-600 font-medium">{fmt(rec.completed_date)}</span>
            <Badge status="OK" />
            <button onClick={() => handleUncomplete(rec.id)} className="text-xs text-gray-300 hover:text-red-400 transition-colors px-1">↩</button>
          </div>
        ) : completingId === rec.id ? (
          <div className="flex items-center gap-2 flex-shrink-0">
            <input type="date" value={completeDate} onChange={e => setCompleteDate(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-green-400/40 focus:border-green-400" />
            <button onClick={() => handleComplete(rec.id)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-green-50 hover:bg-green-100 text-green-700 text-xs font-semibold border border-green-100 transition-all">
              <Check size={11} /> OK
            </button>
            <button onClick={() => setCompletingId(null)} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <Badge status="Pendiente" />
            <button onClick={() => { setCompletingId(rec.id); setCompleteDate(new Date().toISOString().slice(0, 10)); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold transition-all">
              <Calendar size={11} /> Marcar OK
            </button>
            {showMailBtn && m.email && (
              <a href={buildMailto(m, t, study)} title={`Recordatorio a ${m.email}`}
                className="w-7 h-7 rounded-xl flex items-center justify-center bg-indigo-50 hover:bg-indigo-100 text-indigo-500 border border-indigo-100 transition-all">
                <Mail size={12} />
              </a>
            )}
          </div>
        )}
      </div>
    );
  };

  if (loading) return <LoadingScreen />;
  if (error) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "#F5F5F7" }}>
      <div className="bg-white rounded-2xl p-8 shadow-sm border border-red-100 max-w-md text-center">
        <AlertCircle size={32} className="text-red-400 mx-auto mb-3" />
        <p className="font-semibold text-gray-900 mb-1">Error al conectar con la base de datos</p>
        <p className="text-sm text-gray-500 mb-4">{error}</p>
        <button onClick={loadAll} className="px-4 py-2 bg-blue-500 text-white rounded-xl text-sm font-semibold hover:bg-blue-600 transition-all">
          Reintentar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen" style={{ background: "#F5F5F7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif" }}>

      {/* NAV */}
      <nav className="sticky top-0 z-40 border-b border-white/60"
        style={{ background: "rgba(245,245,247,0.82)", backdropFilter: "blur(20px) saturate(180%)" }}>
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between h-14">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-blue-500 rounded-lg flex items-center justify-center">
              <GraduationCap size={15} className="text-white" />
            </div>
            <span className="font-semibold text-gray-900 text-sm">TrainTrack</span>
            <span className="text-gray-300 text-xs ml-1">Investigación Clínica</span>
          </div>
          <div className="flex items-center gap-1">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${tab === id ? "bg-white shadow-sm text-gray-900" : "text-gray-500 hover:text-gray-700 hover:bg-white/50"}`}>
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-8">

        {/* ═══ DASHBOARD ══════════════════════════════════════════════════════ */}
        {tab === "dashboard" && (
          <div className="space-y-6">
            <div className="grid grid-cols-4 gap-4">
              <StatCard icon={Activity} label="Cumplimiento Global" value={`${compliance}%`} color="bg-blue-500" />
              <StatCard icon={CheckCircle2} label="Completados" value={totalOK} color="bg-green-500" />
              <StatCard icon={Clock} label="Pendientes" value={totalPending} color="bg-amber-500" />
              <StatCard icon={Users} label="Staff Activo" value={staff.filter(m => m.status === "Activo").length} color="bg-purple-500" />
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <SegmentedControl
                options={[{ value: "staff", label: "Por Staff" }, { value: "trainings", label: "Por Entrenamiento" }]}
                value={dashView} onChange={setDashView}
              />
              <div className="flex-1 min-w-48 max-w-xs">
                <SearchBar value={dashSearch} onChange={setDashSearch} placeholder="Staff, entrenamiento, plataforma..." />
              </div>
              <SegmentedControl
                options={[{ value: "all", label: "Todos" }, { value: "pending", label: "Pendientes" }, { value: "ok", label: "OK" }]}
                value={dashFilter} onChange={setDashFilter}
              />
              <button onClick={exportCSV} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-all">
                <Download size={14} /> Exportar CSV
              </button>
            </div>

            {dashView === "staff" && (
              <div className="space-y-4">
                {dashData.length === 0 && <div className="bg-white rounded-2xl p-10 text-center text-gray-400 text-sm">Sin resultados.</div>}
                {dashData.map(member => {
                  const pendingRecs = member.records.filter(r => r.status === "Pendiente");
                  return (
                    <div key={member.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                      <div className="flex items-center gap-3 px-6 py-4 border-b border-gray-50">
                        <div className="w-9 h-9 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white text-sm font-semibold flex-shrink-0">
                          {member.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-gray-900 text-sm">{member.name}</p>
                          <p className="text-xs mt-0.5 flex items-center gap-1">
                            {member.email
                              ? <><Mail size={10} className="text-gray-300" /><span className="text-gray-400">{member.email}</span></>
                              : <><AlertCircle size={10} className="text-amber-400" /><span className="text-amber-500">Sin email registrado</span></>}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-xs text-gray-400">{member.records.filter(r => r.status === "OK").length}/{member.records.length} completados</span>
                          <Badge status={member.status} />
                          {member.email && pendingRecs.length > 0 && (() => {
                            const list = pendingRecs.map(r => `  • ${trainingMap[r.training_id]?.name}`).join("\n");
                            const subj = encodeURIComponent("Entrenamientos pendientes de completar");
                            const bdy = encodeURIComponent(`Estimado/a ${member.name},\n\nTiene los siguientes entrenamientos pendientes:\n\n${list}\n\nPor favor, complételos a la brevedad.\n\nSaludos,\nEquipo de Investigación Clínica`);
                            return (
                              <a href={`mailto:${member.email}?subject=${subj}&body=${bdy}`}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold border border-indigo-100 transition-all">
                                <Mail size={12} /> Recordatorio
                              </a>
                            );
                          })()}
                        </div>
                      </div>
                      <div className="divide-y divide-gray-50">
                        {member.records.map(rec => (
                          <RecordRow key={rec.id} rec={rec} showMailBtn
                            label={trainingMap[rec.training_id]?.name}
                            sublabel={trainingMap[rec.training_id]?.study_id === "general"
                              ? <span className="text-purple-500">General</span>
                              : <span>{studyMap[trainingMap[rec.training_id]?.study_id]?.name}</span>}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {dashView === "trainings" && (
              <div className="space-y-4">
                {dashData.length === 0 && <div className="bg-white rounded-2xl p-10 text-center text-gray-400 text-sm">Sin resultados.</div>}
                {dashData.map(training => {
                  const study = training.study_id !== "general" ? studyMap[training.study_id] : null;
                  const pendingRecs = training.records.filter(r => r.status === "Pendiente");
                  return (
                    <div key={training.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                      <div className="flex items-center gap-3 px-6 py-4 border-b border-gray-50">
                        <div className="w-9 h-9 bg-gradient-to-br from-violet-400 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
                          <BookOpen size={15} className="text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-gray-900 text-sm">{training.name}</p>
                          <p className="text-xs text-gray-400 flex items-center gap-2 flex-wrap mt-0.5">
                            {study ? study.name : <span className="text-purple-500 font-medium">General</span>}
                            {training.sponsor ? `· ${training.sponsor}` : ""}
                            {training.platform && <PlatformBadge platform={training.platform} />}
                            {training.platform_url && (
                              <a href={training.platform_url} target="_blank" rel="noreferrer" className="text-blue-400 hover:text-blue-600 flex items-center gap-0.5 transition-colors text-xs">
                                <Globe size={9} /> ver plataforma
                              </a>
                            )}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-xs text-gray-400">{training.records.filter(r => r.status === "OK").length}/{training.records.length} completados</span>
                          {pendingRecs.length > 0 && (
                            <button onClick={() => setReminderTraining(training)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold border border-indigo-100 transition-all">
                              <Send size={12} /> Recordatorios ({pendingRecs.length})
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="divide-y divide-gray-50">
                        {training.records.map(rec => {
                          const m = staffMap[rec.staff_id];
                          return (
                            <RecordRow key={rec.id} rec={rec}
                              label={m?.name}
                              sublabel={<><span className="text-gray-400">{m?.role}</span>{m?.email && <span className="text-gray-300 ml-1">· {m.email}</span>}</>}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ═══ STAFF ══════════════════════════════════════════════════════════ */}
        {tab === "staff" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex-1 max-w-xs"><SearchBar value={staffSearch} onChange={setStaffSearch} placeholder="Nombre, email, rol..." /></div>
              <div className="flex gap-1">
                <SortBtn field="name" current={staffSort.field} dir={staffSort.dir} onClick={() => toggleSort(setStaffSort, staffSort, "name")} />
                <SortBtn field="role" current={staffSort.field} dir={staffSort.dir} onClick={() => toggleSort(setStaffSort, staffSort, "role")} />
              </div>
              <button onClick={() => { setEditing(null); setModal("staff"); }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold shadow-sm transition-all">
                <Plus size={14} /> Agregar Staff
              </button>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              {filteredStaff.length === 0 && <div className="p-10 text-center text-gray-400 text-sm">No hay miembros del staff.</div>}
              <div className="divide-y divide-gray-50">
                {filteredStaff.map(m => (
                  <div key={m.id} className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50/50 transition-colors">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-indigo-600 rounded-full flex items-center justify-center text-white text-sm font-semibold flex-shrink-0">
                      {m.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 text-sm">{m.name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{m.role}</p>
                      {m.email
                        ? <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5"><Mail size={10} className="text-gray-300" />{m.email}</p>
                        : <p className="text-xs text-amber-500 flex items-center gap-1 mt-0.5"><AlertCircle size={10} /> Sin email</p>}
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-w-xs justify-end">
                      {(m.studies || []).map(sid => studyMap[sid] && (
                        <span key={sid} className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-600 text-xs font-medium border border-blue-100">{studyMap[sid].name}</span>
                      ))}
                    </div>
                    <Badge status={m.status} />
                    {m.email && (
                      <a href={`mailto:${m.email}`} title="Enviar email" className="w-7 h-7 rounded-lg hover:bg-indigo-50 flex items-center justify-center text-gray-300 hover:text-indigo-500 transition-colors">
                        <Mail size={13} />
                      </a>
                    )}
                    <div className="flex items-center gap-1">
                      <button onClick={() => { setEditing(m); setModal("staff"); }} className="w-7 h-7 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"><Edit2 size={13} /></button>
                      <button onClick={() => handleDeleteStaff(m.id)} className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center text-gray-400 hover:text-red-500 transition-colors"><Trash2 size={13} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ═══ STUDIES ════════════════════════════════════════════════════════ */}
        {tab === "studies" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex-1 max-w-xs"><SearchBar value={studySearch} onChange={setStudySearch} placeholder="Nombre, sponsor..." /></div>
              <div className="flex gap-1">
                <SortBtn field="name" current={studySort.field} dir={studySort.dir} onClick={() => toggleSort(setStudySort, studySort, "name")} />
                <SortBtn field="sponsor" current={studySort.field} dir={studySort.dir} onClick={() => toggleSort(setStudySort, studySort, "sponsor")} />
              </div>
              <button onClick={() => { setEditing(null); setModal("study"); }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold shadow-sm transition-all">
                <Plus size={14} /> Nuevo Estudio
              </button>
            </div>
            <div className="grid gap-3">
              {filteredStudies.length === 0 && <div className="bg-white rounded-2xl p-10 text-center text-gray-400 text-sm">No hay estudios.</div>}
              {filteredStudies.map(s => {
                const studyStaff = staff.filter(m => (m.studies || []).includes(s.id));
                const studyTrainings = trainings.filter(t => t.study_id === s.id);
                const studyRecords = records.filter(r => trainingMap[r.training_id]?.study_id === s.id);
                return (
                  <div key={s.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-teal-400 to-emerald-600 rounded-xl flex items-center justify-center">
                          <FlaskConical size={17} className="text-white" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{s.name}</h3>
                          <p className="text-xs text-gray-500 mt-0.5">{s.phase} · <span className="font-medium text-gray-600">{s.sponsor || "Sin sponsor"}</span></p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge status={s.status} />
                        <button onClick={() => { setEditing(s); setModal("study"); }} className="w-7 h-7 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"><Edit2 size={13} /></button>
                        <button onClick={() => handleDeleteStudy(s.id)} className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center text-gray-400 hover:text-red-500 transition-colors"><Trash2 size={13} /></button>
                      </div>
                    </div>
                    <div className="mt-4 flex gap-6 text-xs text-gray-500">
                      <span><span className="font-semibold text-gray-800">{studyStaff.length}</span> miembros</span>
                      <span><span className="font-semibold text-gray-800">{studyTrainings.length}</span> entrenamientos</span>
                      {studyRecords.length > 0 && <span className="text-green-600"><span className="font-semibold">{studyRecords.filter(r => r.status === "OK").length}/{studyRecords.length}</span> completados</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ═══ TRAININGS ══════════════════════════════════════════════════════ */}
        {tab === "trainings" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex-1 max-w-xs"><SearchBar value={trainingSearch} onChange={setTrainingSearch} placeholder="Nombre, sponsor, plataforma..." /></div>
              <div className="flex gap-1">
                <SortBtn field="name" current={trainingSort.field} dir={trainingSort.dir} onClick={() => toggleSort(setTrainingSort, trainingSort, "name")} />
                <SortBtn field="date" current={trainingSort.field} dir={trainingSort.dir} onClick={() => toggleSort(setTrainingSort, trainingSort, "date")} />
              </div>
              <button onClick={() => { setEditing(null); setModal("training"); }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold shadow-sm transition-all">
                <Plus size={14} /> Nuevo Entrenamiento
              </button>
            </div>
            <div className="grid gap-3">
              {filteredTrainings.length === 0 && <div className="bg-white rounded-2xl p-10 text-center text-gray-400 text-sm">No hay entrenamientos.</div>}
              {filteredTrainings.map(t => {
                const study = t.study_id !== "general" ? studyMap[t.study_id] : null;
                const recs = records.filter(r => r.training_id === t.id);
                const ok = recs.filter(r => r.status === "OK").length;
                const pct = recs.length > 0 ? Math.round((ok / recs.length) * 100) : 0;
                const pendingRecs = recs.filter(r => r.status === "Pendiente");
                return (
                  <div key={t.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 bg-gradient-to-br from-violet-400 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
                          <BookOpen size={17} className="text-white" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-gray-900">{t.name}</h3>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {study ? study.name : <span className="text-purple-600 font-medium">General</span>}
                            {t.sponsor ? ` · ${t.sponsor}` : ""}
                            {t.date ? ` · ${fmt(t.date)}` : ""}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            {t.platform && <PlatformBadge platform={t.platform} />}
                            {t.platform_url && (
                              <a href={t.platform_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-500 hover:text-blue-700 transition-colors">
                                <Link2 size={10} />{t.platform_url.length > 45 ? t.platform_url.slice(0, 45) + "…" : t.platform_url}
                              </a>
                            )}
                          </div>
                          {t.description && <p className="text-xs text-gray-400 mt-1 italic">{t.description}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {pendingRecs.length > 0 && (
                          <button onClick={() => setReminderTraining(t)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold border border-indigo-100 transition-all">
                            <Send size={12} /> {pendingRecs.length} pendientes
                          </button>
                        )}
                        <button onClick={() => { setEditing(t); setModal("training"); }} className="w-7 h-7 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"><Edit2 size={13} /></button>
                        <button onClick={() => handleDeleteTraining(t.id)} className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center text-gray-400 hover:text-red-500 transition-colors"><Trash2 size={13} /></button>
                      </div>
                    </div>
                    {recs.length > 0 && (
                      <div className="mt-4">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs text-gray-500">{ok}/{recs.length} completados</span>
                          <span className="text-xs font-semibold text-gray-700">{pct}%</span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-green-400 rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {modal === "staff" && <StaffModal editing={editing} studies={studies} onSave={handleSaveStaff} onClose={() => { setModal(null); setEditing(null); }} />}
      {modal === "study" && <StudyModal editing={editing} onSave={handleSaveStudy} onClose={() => { setModal(null); setEditing(null); }} />}
      {modal === "training" && <TrainingModal editing={editing} studies={studies} onSave={handleSaveTraining} onClose={() => { setModal(null); setEditing(null); }} />}
      {reminderTraining && (
        <ReminderModal training={reminderTraining} pendingRecords={records.filter(r => r.training_id === reminderTraining.id && r.status === "Pendiente")} staffMap={staffMap} studyMap={studyMap} onClose={() => setReminderTraining(null)} />
      )}
    </div>
  );
}

// ─── STAFF MODAL ──────────────────────────────────────────────────────────────
function StaffModal({ editing, studies, onSave, onClose }) {
  const [form, setForm] = useState({ name: editing?.name || "", email: editing?.email || "", role: editing?.role || "", status: editing?.status || "Activo", studies: editing?.studies || [] });
  const toggle = (id) => setForm(f => ({ ...f, studies: f.studies.includes(id) ? f.studies.filter(s => s !== id) : [...f.studies, id] }));
  const valid = form.name.trim() && form.role.trim();
  const emailOk = !form.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email);
  return (
    <Modal title={editing ? "Editar miembro" : "Agregar al Staff"} onClose={onClose}>
      <Field label="Nombre completo"><input className={inputCls} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ej. Dra. Ana García" /></Field>
      <Field label="Email institucional" hint="Se usará para enviar recordatorios de entrenamientos pendientes.">
        <div className="relative">
          <Mail size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className={`${inputCls} pl-9 ${form.email && !emailOk ? "border-red-300 ring-2 ring-red-100" : ""}`} type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="nombre@clinica.com" />
        </div>
        {form.email && !emailOk && <p className="text-xs text-red-500 mt-1 flex items-center gap-1"><AlertCircle size={10} /> Email inválido</p>}
      </Field>
      <Field label="Rol"><input className={inputCls} value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} placeholder="Ej. Investigadora Principal" /></Field>
      <Field label="Estado">
        <select className={inputCls} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
          <option>Activo</option><option>Inactivo</option>
        </select>
      </Field>
      <Field label="Estudios asignados">
        <div className="flex flex-wrap gap-2 mt-1">
          {studies.map(s => (
            <button key={s.id} onClick={() => toggle(s.id)} type="button"
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${form.studies.includes(s.id) ? "bg-blue-500 text-white border-blue-500" : "bg-gray-50 text-gray-600 border-gray-200 hover:border-blue-300"}`}>
              {s.name}
            </button>
          ))}
          {studies.length === 0 && <p className="text-xs text-gray-400">No hay estudios creados aún.</p>}
        </div>
      </Field>
      <div className="flex gap-2 mt-6">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-all">Cancelar</button>
        <button onClick={() => valid && emailOk && onSave(form)} disabled={!valid || !emailOk}
          className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${valid && emailOk ? "bg-blue-500 hover:bg-blue-600 text-white shadow-sm" : "bg-gray-200 text-gray-400 cursor-not-allowed"}`}>
          {editing ? "Guardar cambios" : "Agregar"}
        </button>
      </div>
    </Modal>
  );
}

// ─── STUDY MODAL ──────────────────────────────────────────────────────────────
function StudyModal({ editing, onSave, onClose }) {
  const [form, setForm] = useState({ name: editing?.name || "", sponsor: editing?.sponsor || "", phase: editing?.phase || "Fase II", status: editing?.status || "Activo" });
  const valid = form.name.trim();
  return (
    <Modal title={editing ? "Editar estudio" : "Nuevo Estudio"} onClose={onClose}>
      <Field label="Nombre del estudio"><input className={inputCls} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ej. AURORA-3" /></Field>
      <Field label="Sponsor"><input className={inputCls} value={form.sponsor} onChange={e => setForm(f => ({ ...f, sponsor: e.target.value }))} placeholder="Ej. Pfizer, Roche..." /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fase">
          <select className={inputCls} value={form.phase} onChange={e => setForm(f => ({ ...f, phase: e.target.value }))}>
            {["Fase I", "Fase II", "Fase III", "Fase IV", "Observacional"].map(p => <option key={p}>{p}</option>)}
          </select>
        </Field>
        <Field label="Estado">
          <select className={inputCls} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
            <option>Activo</option><option>Cerrado</option>
          </select>
        </Field>
      </div>
      <div className="flex gap-2 mt-6">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-all">Cancelar</button>
        <button onClick={() => valid && onSave(form)} disabled={!valid}
          className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${valid ? "bg-blue-500 hover:bg-blue-600 text-white shadow-sm" : "bg-gray-200 text-gray-400 cursor-not-allowed"}`}>
          {editing ? "Guardar cambios" : "Crear estudio"}
        </button>
      </div>
    </Modal>
  );
}

// ─── TRAINING MODAL ───────────────────────────────────────────────────────────
function TrainingModal({ editing, studies, onSave, onClose }) {
  const [form, setForm] = useState({ name: editing?.name || "", sponsor: editing?.sponsor || "", study_id: editing?.study_id || "general", platform: editing?.platform || "", platform_url: editing?.platform_url || "", date: editing?.date || new Date().toISOString().slice(0, 10), description: editing?.description || "" });
  const valid = form.name.trim();
  const urlOk = !form.platform_url || form.platform_url.startsWith("http");
  return (
    <Modal title={editing ? "Editar entrenamiento" : "Nuevo Entrenamiento"} onClose={onClose}>
      <Field label="Nombre del entrenamiento"><input className={inputCls} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ej. GCP ICH E6 R3" /></Field>
      <Field label="Sponsor"><input className={inputCls} value={form.sponsor} onChange={e => setForm(f => ({ ...f, sponsor: e.target.value }))} placeholder="Ej. Pfizer, Interno..." /></Field>
      <Field label="Estudio asociado">
        <select className={inputCls} value={form.study_id} onChange={e => setForm(f => ({ ...f, study_id: e.target.value }))}>
          <option value="general">⭐ General (Todo el staff activo)</option>
          {studies.map(s => <option key={s.id} value={s.id}>{s.name}{s.sponsor ? ` · ${s.sponsor}` : ""}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Plataforma">
          <div className="relative">
            <Monitor size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <select className={`${inputCls} pl-9`} value={form.platform} onChange={e => setForm(f => ({ ...f, platform: e.target.value }))}>
              <option value="">Sin especificar</option>
              {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
        </Field>
        <Field label="Fecha"><input type="date" className={inputCls} value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} /></Field>
      </div>
      <Field label="URL de acceso" hint="Se incluirá en los recordatorios por email.">
        <div className="relative">
          <Globe size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className={`${inputCls} pl-9 ${form.platform_url && !urlOk ? "border-red-300 ring-2 ring-red-100" : ""}`} value={form.platform_url} onChange={e => setForm(f => ({ ...f, platform_url: e.target.value }))} placeholder="https://..." />
        </div>
        {form.platform_url && !urlOk && <p className="text-xs text-red-500 mt-1 flex items-center gap-1"><AlertCircle size={10} /> Debe comenzar con https://</p>}
        {form.platform_url && urlOk && <a href={form.platform_url} target="_blank" rel="noreferrer" className="text-xs text-blue-500 hover:text-blue-700 mt-1 flex items-center gap-1"><Globe size={10} /> Verificar enlace ↗</a>}
      </Field>
      <Field label="Descripción (opcional)"><textarea className={`${inputCls} resize-none`} rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Notas o descripción breve..." /></Field>
      <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 text-xs text-indigo-700 flex items-start gap-2">
        <Mail size={13} className="flex-shrink-0 mt-0.5 text-indigo-400" />
        <span>La plataforma y el URL se incluirán automáticamente en los emails de recordatorio.</span>
      </div>
      <div className="flex gap-2 mt-4">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-all">Cancelar</button>
        <button onClick={() => valid && urlOk && onSave(form)} disabled={!valid || !urlOk}
          className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${valid && urlOk ? "bg-blue-500 hover:bg-blue-600 text-white shadow-sm" : "bg-gray-200 text-gray-400 cursor-not-allowed"}`}>
          {editing ? "Guardar cambios" : "Crear y asignar"}
        </button>
      </div>
    </Modal>
  );
}
