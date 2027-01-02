import React, { useEffect, useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  ArrowRight,
  Award,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Code2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Flag,
  Link2,
  Moon,
  Paperclip,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Video
} from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import {
  extractSafeFormIdFromUrl,
  formatCountdown,
  formatDateTime,
  formatShortDate,
  getStudentSubmissionStatus,
  isSafeExternalUrl,
  matchesStudentClassScope,
  parseTextSegmentsWithSafeLinks,
  sortAssignmentsNewestFirst
} from "../../utils/academicLogic";
import { buildWelcomeGreeting } from "../../utils/greetingLogic";
import { isSafeAnnouncementFileUrl, isSafeImageDataOrUrl } from "../../utils/security";
import { Avatar, btnEmeraldClass, btnSecondaryClass, ImageLightbox, StatusBadge } from "../ui/Primitives";

const GREETING_THEMES = {
  morning: {
    card: "bg-gradient-to-br from-[#F4F9FF] via-white to-[#FFFBEB] border-[#DCE7F7]",
    iconBox: "bg-[#FEF3C7] text-[#D97706]"
  },
  afternoon: {
    card: "bg-gradient-to-br from-white via-[#F7FAFF] to-[#EFF6FF] border-[#DCE7F7]",
    iconBox: "bg-[#DBEAFE] text-[#1D4ED8]"
  },
  evening: {
    card: "bg-gradient-to-br from-[#FFF7ED] via-white to-[#EFF6FF] border-[#DCE7F7]",
    iconBox: "bg-[#FFEDD5] text-[#EA580C]"
  },
  night: {
    card: "bg-gradient-to-br from-[#F1F5FF] via-white to-[#EEF2FF] border-[#C7D7EE]",
    iconBox: "bg-[#E0E7FF] text-[#3730A3]"
  },
  pakistan: {
    card: "bg-gradient-to-br from-[#ECFDF5] via-white to-[#F0FDF4] border-[#BBF7D0]",
    iconBox: "bg-[#059669] text-white"
  },
  celebration: {
    card: "bg-gradient-to-br from-[#EFF6FF] via-white to-[#EEF2FF] border-[#BFDBFE]",
    iconBox: "bg-[#1D4ED8] text-white"
  },
  calm: {
    card: "bg-gradient-to-br from-[#F0F9FF] via-white to-[#EFF6FF] border-[#BAE6FD]",
    iconBox: "bg-[#0284C7] text-white"
  }
};

function GreetingIcon({ iconKey }) {
  switch (iconKey) {
    case "sunrise":
      return <Sunrise className="w-4 h-4" />;
    case "sun":
      return <Sun className="w-4 h-4" />;
    case "sunset":
      return <Sunset className="w-4 h-4" />;
    case "moon":
    case "moon_star":
      return <Moon className="w-4 h-4" />;
    case "flag":
      return <Flag className="w-4 h-4" />;
    case "award":
      return <Award className="w-4 h-4" />;
    case "code":
      return <Code2 className="w-4 h-4" />;
    default:
      return <Sparkles className="w-4 h-4" />;
  }
}
function StudentDashboard({
  onNavigate,
  onOpenShareForm,
  onOpenAi
}) {
  const {
    account,
    currentStudentProfile,
    batches,
    sessions,
    assignments,
    submissions,
    announcements,
    forms,
    formResponses,
    attendance = []
  } = useCampus();
  const [photoLightboxOpen, setPhotoLightboxOpen] = useState(false);
  const [annLightbox, setAnnLightbox] = useState(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const studentClassTarget = useMemo(
    () => currentStudentProfile ? { id: currentStudentProfile.batchId, name: currentStudentProfile.batchName } : null,
    [currentStudentProfile]
  );
  const myClassRecord = useMemo(() => {
    if (!studentClassTarget) return null;
    return batches.find(
      (b) => b.id === studentClassTarget.id || b.name.trim().toLowerCase() === studentClassTarget.name.trim().toLowerCase()
    ) || null;
  }, [batches, studentClassTarget]);
  const myAssignments = useMemo(() => {
    const filtered = assignments.filter(
      (a) => a.status === "published" && matchesStudentClassScope(a, currentStudentProfile)
    );
    return sortAssignmentsNewestFirst(filtered);
  }, [assignments, currentStudentProfile]);
  const mySubmissions = useMemo(
    () => submissions.filter(
      (s) => Boolean(currentStudentProfile?.id) && s.studentId === currentStudentProfile?.id || Boolean(account?.uid) && s.studentUid === account?.uid
    ),
    [submissions, currentStudentProfile, account]
  );
  const mySessions = useMemo(() => {
    return sessions.filter((s) => s.status !== "completed" && matchesStudentClassScope(s, currentStudentProfile)).sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()).slice(0, 3);
  }, [sessions, currentStudentProfile]);
  const stats = useMemo(() => {
    let submitted = 0;
    let pending = 0;
    let overdue = 0;
    for (const a of myAssignments) {
      const sub = mySubmissions.find((s) => s.assignmentId === a.id);
      if (sub) {
        submitted += 1;
      } else {
        const st = getStudentSubmissionStatus(a, void 0);
        if (st === "overdue") overdue += 1;
        else pending += 1;
      }
    }
    return { total: myAssignments.length, submitted, pending, overdue };
  }, [myAssignments, mySubmissions]);
  const attendanceStats = useMemo(() => {
    const mine = attendance.filter(
      (r) => (currentStudentProfile?.id && r.studentId === currentStudentProfile.id) || (account?.email && r.studentEmail === account.email)
    );
    const total = mine.length;
    const present = mine.filter((r) => r.status === "present").length;
    const rate = total > 0 ? Math.round((present / total) * 100) : null;
    return { total, present, rate };
  }, [account?.email, attendance, currentStudentProfile?.id]);
  const chartData = [
    { name: "Submitted", value: stats.submitted, color: "#1D4ED8" },
    { name: "Pending", value: stats.pending, color: "#F59E0B" },
    { name: "Overdue", value: stats.overdue, color: "#EF4444" }
  ].filter((d) => d.value > 0);
  const availableForms = useMemo(() => {
    return forms.filter(
      (f) => f.status === "published" && matchesStudentClassScope(f, currentStudentProfile)
    );
  }, [forms, currentStudentProfile]);
  const recentGrades = mySubmissions.filter((s) => typeof s.marks === "number" || s.feedback).slice(0, 3);
  const latestAnnouncements = useMemo(
    () => announcements.filter((a) => a.status === "published" && matchesStudentClassScope(a, currentStudentProfile)).sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()).slice(0, 3),
    [announcements, currentStudentProfile]
  );
  const avatarSrc = currentStudentProfile?.avatarUrl || account?.photoUrl;
  const studentDisplayName = currentStudentProfile?.fullName || account?.displayName || "Student";
  const greeting = useMemo(
    () => buildWelcomeGreeting({ name: studentDisplayName, date: now }),
    [studentDisplayName, now]
  );
  const themeStyle = GREETING_THEMES[greeting.theme] || GREETING_THEMES.afternoon;
  const classMetaLine = [
    myClassRecord?.instructorName || null,
    myClassRecord?.term || null,
    myClassRecord?.name || currentStudentProfile?.batchName || null
  ].filter(Boolean).join(" \u00B7 ");
  const nextSession = mySessions[0] || null;
  const fallbackJoinUrl = !nextSession && isSafeExternalUrl(myClassRecord?.meetingUrl) ? myClassRecord.meetingUrl : null;
  return <div className="space-y-6">
      {
    /* Unified Dynamic Welcome & Class Header */
  }
      <div className={`border rounded-2xl p-5 sm:p-6 shadow-xs transition-colors ${themeStyle.card}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar
    src={avatarSrc}
    name={studentDisplayName}
    size="lg"
    onClick={() => setPhotoLightboxOpen(true)}
  />
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-lg sm:text-[22px] font-bold tracking-tight text-[#0F274A] truncate">
                  {greeting.headline}
                </h2>
                <span
                  aria-hidden="true"
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${themeStyle.iconBox}`}
                >
                  <GreetingIcon iconKey={greeting.iconKey} />
                </span>
              </div>
              {greeting.occasionNote && <p className="mt-0.5 text-xs font-medium text-[#1E3A6B]">
                  {greeting.occasionNote}
                </p>}
              {classMetaLine && <p className="mt-1 text-xs sm:text-[13px] font-medium text-[#476285] truncate">
                  {classMetaLine}
                </p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {nextSession && isSafeExternalUrl(nextSession.meetingUrl) && <a
    href={nextSession.meetingUrl}
    target="_blank"
    rel="noopener noreferrer"
    title={`${nextSession.status === "live" ? "LIVE: " : "Next: "}${nextSession.title} (${formatDateTime(nextSession.startAt)})`}
    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F274A] hover:bg-[#1E3A6B] text-white text-xs font-semibold transition-colors shrink-0"
  >
                <Video className="w-3.5 h-3.5" />
                <span>{nextSession.status === "live" ? "Join Live" : "Join Class"}</span>
                <ExternalLink className="w-3 h-3" />
              </a>}
            {!nextSession && fallbackJoinUrl && <a
    href={fallbackJoinUrl}
    target="_blank"
    rel="noopener noreferrer"
    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F274A] hover:bg-[#1E3A6B] text-white text-xs font-semibold transition-colors shrink-0"
  >
                <Video className="w-3.5 h-3.5" />
                <span>Join Class</span>
                <ExternalLink className="w-3 h-3" />
              </a>}
            {onOpenAi && <button type="button" onClick={onOpenAi} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#005BFF] text-xs font-semibold transition-colors cursor-pointer">
                <Sparkles className="w-3.5 h-3.5" />
                Ask AI
              </button>}
            <button type="button" onClick={() => onNavigate("forms")} className={btnSecondaryClass}>
              <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8]" />
              Open Forms
            </button>
            <button type="button" onClick={() => onNavigate("assignments")} className={btnEmeraldClass}>
              <ClipboardList className="w-4 h-4" />
              My Assignments
            </button>
          </div>
        </div>
      </div>

      {
    /* KPIs */
  }
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
    { label: "Assigned Tasks", value: stats.total, sub: "Active & published", tone: "text-[#0F274A]" },
    { label: "Pending", value: stats.pending, sub: "Awaiting submission", tone: "text-[#B45309]" },
    { label: "Submitted", value: stats.submitted, sub: "Projects turned in", tone: "text-[#1D4ED8]" },
    { label: "Overdue", value: stats.overdue, sub: "Past due date", tone: "text-[#DC2626]" }, { label: "Attendance", value: attendanceStats.rate !== null ? `${attendanceStats.rate}%` : "-", sub: attendanceStats.total > 0 ? `${attendanceStats.present}/${attendanceStats.total} days present` : "No records yet", tone: "text-[#047857]" }
  ].map((k) => <div key={k.label} className="bg-white border border-[#DCE7F7] rounded-2xl p-5 shadow-xs">
            <div className="text-xs font-semibold text-[#526F99]">{k.label}</div>
            <div className={`mt-2 font-display text-2xl font-bold tabular-nums ${k.tone}`}>{k.value}</div>
            <div className="mt-1 text-xs text-[#526F99]">{k.sub}</div>
          </div>)}
      </div>

      {
    /* Progress Chart & Upcoming Deadlines */
  }
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 shadow-xs">
          <h3 className="font-display text-base font-bold text-[#0F274A]">Assignment Progress</h3>
          <div className="h-44 w-full mt-2">
            {chartData.length > 0 ? <ResponsiveContainer width="100%" height="100%" debounce={220}>
                <PieChart>
                  <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={46} outerRadius={70} paddingAngle={2}>
                    {chartData.map((d) => <Cell key={d.name} fill={d.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer> : <div className="h-full flex items-center justify-center text-xs text-[#526F99]">No assigned tasks yet.</div>}
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs text-[#1E3A6B] mt-1">
            {chartData.map((d) => <span key={d.name} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: d.color }} />
                {d.name}: <strong className="font-mono tabular-nums">{d.value}</strong>
              </span>)}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-[#DCE7F7] rounded-2xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-[#E5EEFA] flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0F274A]">Upcoming Deadlines</h3>
            <button
    type="button"
    onClick={() => onNavigate("assignments")}
    className="text-xs font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1 cursor-pointer"
  >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-[#E5EEFA]">
            {myAssignments.slice(0, 4).map((a) => {
    const sub = mySubmissions.find((s) => s.assignmentId === a.id);
    const status = getStudentSubmissionStatus(a, sub);
    return <div key={a.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F5F9FF] transition-colors">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F274A] truncate">{a.title}</p>
                    <p className="text-xs text-[#526F99] inline-flex items-center gap-1.5 mt-0.5">
                      <CalendarClock className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      {formatCountdown(a.deadlineAt)} · {a.maxMarks} marks
                    </p>
                  </div>
                  <StatusBadge status={status} />
                </div>;
  })}
            {myAssignments.length === 0 && <div className="p-8 text-center text-sm text-[#526F99]">No assignments assigned to your batch yet.</div>}
          </div>
        </div>
      </div>

      {
    /* Announcements, Open Forms, Recent Grades */
  }
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0F274A]">Latest Announcements</h3>
            <button
              type="button"
              onClick={() => onNavigate("announcements")}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>
          {latestAnnouncements.map((ann) => {
    const validAttachments = (ann.attachments || []).filter(
      (att) => att.url && isSafeAnnouncementFileUrl(att.url)
    );
    const validLinks = (ann.links || []).filter((lnk) => isSafeExternalUrl(lnk.url));
    const bodySegments = parseTextSegmentsWithSafeLinks(ann.body);
    return <div key={ann.id} className="pb-3 border-b last:border-b-0 last:pb-0 border-[#E5EEFA]">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#0F274A] truncate">{ann.title}</p>
                  <span className="font-mono text-[10px] text-[#526F99] shrink-0">
                    {formatShortDate(ann.publishedAt)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#476285] whitespace-pre-line break-words">
                  {bodySegments.map((seg, idx) => {
      if (seg.kind !== "link") {
        return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
      }
      if (seg.formId && onOpenShareForm) {
        return <button
          key={idx}
          type="button"
          onClick={() => onOpenShareForm(seg.formId)}
          className="font-semibold text-[#1D4ED8] underline underline-offset-2 hover:text-[#1E40AF] break-all cursor-pointer inline text-left"
        >
                          {seg.value}
                        </button>;
      }
      return <a
        key={idx}
        href={seg.href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-[#1D4ED8] underline underline-offset-2 hover:text-[#1E40AF] break-all"
      >
                        {seg.value}
                      </a>;
    })}
                </p>

                {ann.imageUrl && isSafeImageDataOrUrl(ann.imageUrl) && <button
      type="button"
      onClick={() => setAnnLightbox({ src: ann.imageUrl, title: ann.title })}
      className="mt-2 block rounded-lg overflow-hidden border border-[#DCE7F7] hover:border-[#2563EB] cursor-pointer"
    >
                    <img
      src={ann.imageUrl}
      alt={ann.title}
      referrerPolicy="no-referrer"
      className="max-h-28 w-auto object-cover"
    />
                  </button>}

                {(validAttachments.length > 0 || validLinks.length > 0 || ann.formId && onOpenShareForm) && <div className="mt-2 flex flex-wrap gap-1.5">
                    {ann.formId && onOpenShareForm && <button
      type="button"
      onClick={() => onOpenShareForm(ann.formId)}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[11px] font-semibold text-[#1D4ED8] cursor-pointer transition-colors"
    >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>Open {ann.formTitle || "Attached Form"}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>}

                    {validAttachments.map((att) => {
      const isDataUri = att.url.startsWith("data:");
      return <a
        key={att.id}
        href={att.url}
        download={isDataUri ? att.name : void 0}
        target={isDataUri ? void 0 : "_blank"}
        rel={isDataUri ? void 0 : "noopener noreferrer"}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FBFF] hover:bg-[#EFF6FF] border border-[#DCE7F7] text-[11px] font-semibold text-[#0F274A] transition-colors"
      >
                          <Paperclip className="w-3 h-3 text-[#1D4ED8]" />
                          <span className="truncate max-w-[140px]">{att.name}</span>
                          <Download className="w-3 h-3 text-[#1D4ED8]" />
                        </a>;
    })}

                    {validLinks.map((lnk) => {
      const directFormId = extractSafeFormIdFromUrl(lnk.url);
      if (directFormId && onOpenShareForm) {
        return <button
          key={lnk.id}
          type="button"
          onClick={() => onOpenShareForm(directFormId)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[11px] font-semibold text-[#1D4ED8] transition-colors cursor-pointer"
        >
                            <Link2 className="w-3 h-3" />
                            <span className="truncate max-w-[140px]">{lnk.label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>;
      }
      return <a
        key={lnk.id}
        href={lnk.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[11px] font-semibold text-[#1D4ED8] transition-colors"
      >
                          <Link2 className="w-3 h-3" />
                          <span className="truncate max-w-[140px]">{lnk.label}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>;
    })}
                  </div>}
              </div>;
  })}
          {latestAnnouncements.length === 0 && <p className="text-xs text-[#526F99]">No announcements posted yet.</p>}
        </div>

        <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0F274A]">Open Campus Forms</h3>
            <button
    type="button"
    onClick={() => onNavigate("forms")}
    className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
  >
              View all
            </button>
          </div>
          {availableForms.slice(0, 3).map((f) => {
    const targetEmail = (currentStudentProfile?.email || account?.email || "").toLowerCase();
    const done = formResponses.some(
      (r) => r.formId === f.id && (Boolean(account?.uid) && r.respondentUid === account?.uid || Boolean(targetEmail) && r.respondentEmail.toLowerCase() === targetEmail)
    );
    return <div key={f.id} className="pb-3 border-b last:border-b-0 last:pb-0 border-[#E5EEFA]">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#0F274A] truncate">{f.title}</p>
                  <StatusBadge status={done ? "submitted" : "pending"} labelOverride={done ? "Completed" : "Open"} />
                </div>
                <p className="mt-1 text-xs text-[#476285] line-clamp-1">{f.description || f.batchName}</p>
              </div>;
  })}
          {availableForms.length === 0 && <p className="text-xs text-[#526F99]">No published forms assigned right now.</p>}
        </div>

        <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0F274A]">Recent Grades</h3>
            <button
    type="button"
    onClick={() => onNavigate("results")}
    className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer inline-flex items-center gap-1"
  >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Results
            </button>
          </div>
          {recentGrades.map((g) => <div key={g.id} className="pb-3 border-b last:border-b-0 last:pb-0 border-[#E5EEFA]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#0F274A] truncate">{g.projectTitle}</p>
                {typeof g.marks === "number" && <span className="text-xs font-mono font-semibold text-[#1D4ED8] tabular-nums">{g.marks} pts</span>}
              </div>
              {g.feedback && <p className="mt-1 text-xs text-[#476285] line-clamp-2">{g.feedback}</p>}
            </div>)}
          {recentGrades.length === 0 && <p className="text-xs text-[#526F99]">Grades and feedback will appear once evaluated.</p>}
        </div>
      </div>

      <ImageLightbox
    open={photoLightboxOpen}
    src={avatarSrc}
    title={studentDisplayName}
    subtitle={currentStudentProfile?.studentId}
    onClose={() => setPhotoLightboxOpen(false)}
  />
      <ImageLightbox
    open={Boolean(annLightbox)}
    src={annLightbox?.src}
    title={annLightbox?.title || "Announcement Image"}
    onClose={() => setAnnLightbox(null)}
  />
    </div>;
}
export {
  StudentDashboard
};
