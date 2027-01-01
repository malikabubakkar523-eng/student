import { useEffect, useMemo, useState } from "react";
import { CalendarCheck2, CheckCircle2, Clock, Save, Users, XCircle } from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { matchesClassScope } from "../../utils/academicLogic";
import { Avatar, btnEmeraldClass, btnSecondaryClass, inputClass } from "../ui/Primitives";

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

const STATUS_STYLES = {
  present: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
  absent: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
  leave: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
};

export function TeacherAttendance() {
  const { students, batches, activeClass, attendance, markAttendanceBatch } = useCampus();
  const [date, setDate] = useState(todayIsoDate);
  const [batchFilter, setBatchFilter] = useState(activeClass?.name || "all");
  const [saving, setSaving] = useState(false);
  const [drafts, setDrafts] = useState({});

  const visibleStudents = useMemo(() => {
    return students
      .filter((s) => s.status !== "inactive")
      .filter((s) => (batchFilter === "all" ? true : matchesClassScope(s.batchName, batchFilter)))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [batchFilter, students]);

  useEffect(() => {
    const next = {};
    for (const s of visibleStudents) {
      const existing = attendance.find(
        (r) => r.studentId === s.id && r.attendanceDate === date
      );
      next[s.id] = {
        status: existing?.status || "present",
        remarks: existing?.remarks || "",
      };
    }
    setDrafts(next);
  }, [attendance, date, visibleStudents]);

  const setStudentField = (studentId, patch) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: { ...(prev[studentId] || { status: "present", remarks: "" }), ...patch },
    }));
  };

  const markAllPresent = () => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const s of visibleStudents) {
        next[s.id] = { ...(next[s.id] || { remarks: "" }), status: "present" };
      }
      return next;
    });
  };

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    for (const s of visibleStudents) {
      const st = drafts[s.id]?.status || "present";
      if (st === "present") present++;
      else if (st === "absent") absent++;
      else leave++;
    }
    const total = visibleStudents.length;
    const rate = total > 0 ? Math.round((present / total) * 100) : 0;
    return { present, absent, leave, total, rate };
  }, [drafts, visibleStudents]);

  const handleSave = async () => {
    if (visibleStudents.length === 0) return;
    setSaving(true);
    try {
      const records = visibleStudents.map((s) => ({
        studentId: s.id,
        studentName: s.fullName,
        studentEmail: s.email,
        batchId: s.batchId || "",
        batchName: s.batchName || "All Batches",
        attendanceDate: date,
        status: drafts[s.id]?.status || "present",
        remarks: drafts[s.id]?.remarks || "",
      }));
      await markAttendanceBatch(records);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F274A]">Attendance Register</h2>
          <p className="text-xs text-[#526F99] mt-0.5">
            Mark daily class attendance and track student presence across batches.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={markAllPresent} className={btnSecondaryClass}>
            <CheckCircle2 className="w-4 h-4 text-[#047857]" />
            Mark All Present
          </button>
          <button
            type="button"
            disabled={saving || visibleStudents.length === 0}
            onClick={handleSave}
            className={btnEmeraldClass}
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Attendance"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Students", value: summary.total, icon: Users, tone: "text-[#1D4ED8] bg-[#EFF6FF]" },
          { label: "Present", value: summary.present, icon: CheckCircle2, tone: "text-[#047857] bg-[#ECFDF5]" },
          { label: "Absent", value: summary.absent, icon: XCircle, tone: "text-[#B91C1C] bg-[#FEF2F2]" },
          { label: "Leave / Rate", value: `${summary.leave} (${summary.rate}%)`, icon: CalendarCheck2, tone: "text-[#B45309] bg-[#FFFBEB]" },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white border border-[#DCE7F7] rounded-xl p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${card.tone}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-[#526F99] font-medium">{card.label}</div>
                <div className="font-display text-xl font-bold text-[#0F274A] tabular-nums">{card.value}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-[#DCE7F7] rounded-2xl p-4 sm:p-5 flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="att-date" className="block text-xs font-semibold text-[#1E3A6B] mb-1">
            Attendance Date
          </label>
          <input
            id="att-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="min-w-[200px]">
          <label htmlFor="att-batch" className="block text-xs font-semibold text-[#1E3A6B] mb-1">
            Class / Batch
          </label>
          <select
            id="att-batch"
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className={inputClass}
          >
            <option value="all">All Classes</option>
            {batches.map((b) => (
              <option key={b.id} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white border border-[#DCE7F7] rounded-2xl overflow-hidden">
        {visibleStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#526F99]">
            No active students found for this class filter.
          </div>
        ) : (
          <div className="divide-y divide-[#E5EEFA]">
            {visibleStudents.map((s) => {
              const current = drafts[s.id] || { status: "present", remarks: "" };
              return (
                <div
                  key={s.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#F8FBFF]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={s.avatarUrl} name={s.fullName} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0F274A] truncate">{s.fullName}</div>
                      <div className="text-xs text-[#526F99] font-mono">
                        {s.studentId} · {s.batchName}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {["present", "absent", "leave"].map((st) => {
                      const active = current.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setStudentField(s.id, { status: st })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border capitalize transition-colors cursor-pointer ${
                            active
                              ? STATUS_STYLES[st]
                              : "bg-white text-[#526F99] border-[#DCE7F7] hover:bg-[#F1F6FF]"
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                    <input
                      type="text"
                      value={current.remarks}
                      onChange={(e) => setStudentField(s.id, { remarks: e.target.value })}
                      placeholder="Remarks (optional)"
                      className="px-3 py-1.5 text-xs rounded-lg border border-[#DCE7F7] text-[#0F274A] placeholder:text-[#7D95B5] w-44"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
