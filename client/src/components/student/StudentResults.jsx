import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  GitBranch,
  Globe,
  MessageSquareText,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { formatShortDate } from "../../utils/academicLogic";
import { isSafeHttpUrl } from "../../utils/security";
import {
  EmptyState,
  SectionTabBar,
  SectionTabButton,
  StatusBadge,
} from "../ui/Primitives";

function getGradeLabel(pct) {
  if (pct >= 90) return { label: "Outstanding", tone: "text-[#15803D] bg-[#DCFCE7] border-[#BBF7D0]" };
  if (pct >= 80) return { label: "Excellent", tone: "text-[#1D4ED8] bg-[#DBEAFE] border-[#BFDBFE]" };
  if (pct >= 70) return { label: "Very Good", tone: "text-[#0369A1] bg-[#E0F2FE] border-[#BAE6FD]" };
  if (pct >= 50) return { label: "Satisfactory", tone: "text-[#B45309] bg-[#FEF3C7] border-[#FDE68A]" };
  return { label: "Needs Review", tone: "text-[#B91C1C] bg-[#FEE2E2] border-[#FECACA]" };
}

function getScorePct(sub, assignment) {
  if (typeof sub.marks !== "number") return null;
  const max = assignment?.maxMarks || 100;
  return Math.max(0, Math.min(100, Math.round((sub.marks / max) * 100)));
}

function StudentResultDetail({ submission, assignment, onBack }) {
  const maxMarks = assignment?.maxMarks || 100;
  const pct = getScorePct(submission, assignment);
  const grade = pct !== null ? getGradeLabel(pct) : null;
  const rubricEntries = submission.rubricScores && typeof submission.rubricScores === "object"
    ? Object.entries(submission.rubricScores).filter(([, v]) => typeof v === "number")
    : [];
  const hasSafeGithub = submission.githubUrl && isSafeHttpUrl(submission.githubUrl);
  const hasSafeLive = submission.liveUrl && isSafeHttpUrl(submission.liveUrl);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#DCE7F7] hover:bg-[#EFF6FF] text-xs font-semibold text-[#1E3A6B] transition-colors cursor-pointer shadow-xs"
        >
          <ArrowLeft className="w-4 h-4 text-[#1D4ED8]" />
          <span>Back to All Results</span>
        </button>

        <StatusBadge status={submission.evaluationStatus} />
      </div>

      {/* Hero Result Card */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F274A] via-[#15366B] to-[#1D4ED8] text-white p-5 sm:p-7 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#BFDBFE]">
              <span>{assignment?.batchName || "SMIT Edu"}</span>
              <span aria-hidden="true">·</span>
              <span>Version v{submission.version || 1}</span>
              {submission.isLate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FDE68A]">Late Submission</span>
                </>
              )}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
              {assignment?.title || "Assignment Result"}
            </h2>
            <p className="text-sm text-white/85 truncate">
              Project: <strong className="text-white">{submission.projectTitle}</strong>
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-white/75 font-mono">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Submitted {formatShortDate(submission.submittedAt)}
              </span>
              {submission.evaluatedBy && (
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Checked by {submission.evaluatedBy}
                </span>
              )}
            </div>
          </div>

          <div className="sm:text-right shrink-0 bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl px-5 py-4 min-w-[160px]">
            <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#BFDBFE]">
              Assignment Score
            </div>
            {pct !== null ? (
              <>
                <div className="mt-1 font-display text-3xl sm:text-4xl font-bold tabular-nums leading-none">
                  {submission.marks}
                  <span className="text-lg font-medium text-white/70"> / {maxMarks}</span>
                </div>
                <div className="mt-2 flex sm:justify-end items-center gap-2">
                  <span className="font-mono text-sm font-bold text-[#93C5FD] tabular-nums">
                    {pct}%
                  </span>
                  {grade && (
                    <span className="px-2 py-0.5 rounded-md bg-white/15 border border-white/25 text-[10.5px] font-semibold text-white">
                      {grade.label}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="mt-2 font-display text-lg font-semibold text-[#FDE68A]">
                Pending Marks
              </div>
            )}
          </div>
        </div>

        {pct !== null && (
          <div className="mt-5 pt-4 border-t border-white/15">
            <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#60A5FA] to-[#FFFFFF] transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Instructor Feedback + Rubric Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
              <MessageSquareText className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-[#0F274A]">
                Instructor Feedback
              </h3>
              <p className="text-[11px] text-[#526F99]">
                Official remarks for this assignment
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-[#F8FBFF] border border-[#E5EEFA] p-4 text-sm leading-relaxed text-[#1E3A6B]">
            {submission.feedback?.trim()
              ? submission.feedback
              : "Your submission has been received and is awaiting detailed instructor comments."}
          </div>
        </div>

        <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
              <Award className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-[#0F274A]">
                Submission Summary
              </h3>
              <p className="text-[11px] text-[#526F99]">
                Details saved for this evaluation
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#476285]">
            {submission.projectDescription || "No project description provided."}
          </p>

          {(hasSafeGithub || hasSafeLive) && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E5EEFA]">
              {hasSafeGithub && (
                <a
                  href={submission.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4F8FF] hover:bg-[#E5EEFA] border border-[#DCE7F7] text-xs font-semibold text-[#1D4ED8] transition-colors"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>GitHub Repo</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {hasSafeLive && (
                <a
                  href={submission.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4F8FF] hover:bg-[#E5EEFA] border border-[#DCE7F7] text-xs font-semibold text-[#1D4ED8] transition-colors"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Live Website</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      {rubricEntries.length > 0 && (
        <div className="bg-white border border-[#DCE7F7] rounded-2xl p-5 shadow-xs space-y-3">
          <h3 className="font-display text-sm font-bold text-[#0F274A]">
            Rubric Breakdown
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {rubricEntries.map(([criterion, score]) => (
              <div
                key={criterion}
                className="rounded-xl bg-[#F8FBFF] border border-[#E5EEFA] px-4 py-3 flex items-center justify-between gap-2"
              >
                <span className="text-xs font-medium text-[#39557D] capitalize">
                  {criterion.replace(/[_-]+/g, " ")}
                </span>
                <span className="font-mono text-sm font-bold text-[#0F274A] tabular-nums">
                  {score}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StudentResults({ focusTarget }) {
  const { currentStudentProfile, account, submissions, assignments } = useCampus();
  const [filterTab, setFilterTab] = useState("all");
  const [selectedSubId, setSelectedSubId] = useState(null);

  const mine = useMemo(() => {
    const filtered = submissions.filter(
      (s) =>
        (Boolean(currentStudentProfile?.id) && s.studentId === currentStudentProfile?.id) ||
        (Boolean(account?.uid) && s.studentUid === account?.uid)
    );
    return [...filtered].sort(
      (a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime()
    );
  }, [submissions, currentStudentProfile?.id, account?.uid]);

  const graded = useMemo(
    () => mine.filter((s) => typeof s.marks === "number" || s.evaluationStatus === "approved" || s.checked),
    [mine]
  );
  const scored = useMemo(() => mine.filter((s) => typeof s.marks === "number"), [mine]);
  const pendingReview = mine.length - graded.length;

  const avgPct = useMemo(() => {
    if (scored.length === 0) return 0;
    return Math.round(
      scored.reduce((acc, s) => {
        const max = assignments.find((a) => a.id === s.assignmentId)?.maxMarks || 100;
        return acc + ((s.marks ?? 0) / max) * 100;
      }, 0) / scored.length
    );
  }, [scored, assignments]);

  const highestPct = useMemo(() => {
    if (scored.length === 0) return 0;
    return Math.max(
      ...scored.map((s) => {
        const max = assignments.find((a) => a.id === s.assignmentId)?.maxMarks || 100;
        return Math.min(100, Math.round(((s.marks ?? 0) / max) * 100));
      })
    );
  }, [scored, assignments]);

  const visibleSubmissions = useMemo(() => {
    if (filterTab === "graded") return graded;
    if (filterTab === "pending") {
      return mine.filter((s) => !(typeof s.marks === "number" || s.evaluationStatus === "approved" || s.checked));
    }
    return mine;
  }, [filterTab, mine, graded]);

  useEffect(() => {
    if (!focusTarget?.targetId || focusTarget.type !== "grade") return;
    const match = mine.find((s) => s.id === focusTarget.targetId || s.assignmentId === focusTarget.targetId);
    if (match) {
      setSelectedSubId(match.id);
    }
  }, [focusTarget, mine]);

  const selectedSubmission = selectedSubId ? mine.find((s) => s.id === selectedSubId) || null : null;
  if (selectedSubmission) {
    const asgn = assignments.find((a) => a.id === selectedSubmission.assignmentId);
    return (
      <StudentResultDetail
        submission={selectedSubmission}
        assignment={asgn}
        onBack={() => setSelectedSubId(null)}
      />
    );
  }

  const overallGrade = scored.length > 0 ? getGradeLabel(avgPct) : null;

  return (
    <div className="space-y-6">
      {/* Main Results Hero Summary */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F274A] via-[#15366B] to-[#1D4ED8] text-white p-5 sm:p-6 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#BFDBFE]">
              Academic Performance Overview
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              My Assignment Results
            </h2>
            <p className="text-xs sm:text-sm text-white/80">
              Select any submitted or checked assignment below to view its individual result breakdown.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0 bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl px-5 py-3.5">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#BFDBFE]">
                Overall Average
              </div>
              <div className="font-display text-3xl font-bold tabular-nums leading-tight">
                {scored.length > 0 ? `${avgPct}%` : "—"}
              </div>
            </div>
            {overallGrade && (
              <span className="px-2.5 py-1 rounded-lg bg-white/15 border border-white/25 text-xs font-semibold text-white">
                {overallGrade.label}
              </span>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-4 pt-4 border-t border-white/15">
          <div className="rounded-xl bg-white/10 px-3 sm:px-4 py-2.5">
            <div className="flex items-center gap-1.5 text-[10.5px] sm:text-[11px] text-[#BFDBFE]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Checked</span>
            </div>
            <div className="mt-0.5 font-display text-lg sm:text-xl font-bold tabular-nums">
              {graded.length}
            </div>
          </div>
          <div className="rounded-xl bg-white/10 px-3 sm:px-4 py-2.5">
            <div className="flex items-center gap-1.5 text-[10.5px] sm:text-[11px] text-[#BFDBFE]">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">In Review</span>
            </div>
            <div className="mt-0.5 font-display text-lg sm:text-xl font-bold tabular-nums">
              {pendingReview}
            </div>
          </div>
          <div className="rounded-xl bg-white/10 px-3 sm:px-4 py-2.5">
            <div className="flex items-center gap-1.5 text-[10.5px] sm:text-[11px] text-[#BFDBFE]">
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Best Score</span>
            </div>
            <div className="mt-0.5 font-display text-lg sm:text-xl font-bold tabular-nums">
              {scored.length > 0 ? `${highestPct}%` : "—"}
            </div>
          </div>
        </div>

        {scored.length > 0 && (
          <div className="mt-4">
            <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#60A5FA] to-white transition-all duration-500"
                style={{ width: `${avgPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTabBar ariaLabel="Filter results">
          <SectionTabButton
            active={filterTab === "all"}
            onClick={() => setFilterTab("all")}
            icon={Award}
            label="All"
            count={mine.length}
          />
          <SectionTabButton
            active={filterTab === "graded"}
            onClick={() => setFilterTab("graded")}
            icon={TrendingUp}
            label="Checked"
            count={graded.length}
          />
          <SectionTabButton
            active={filterTab === "pending"}
            onClick={() => setFilterTab("pending")}
            icon={Clock}
            label="In Review"
            count={pendingReview}
          />
        </SectionTabBar>
      </div>

      {visibleSubmissions.length === 0 ? (
        <EmptyState
          icon={Award}
          title={mine.length === 0 ? "No submitted results yet" : "No results in this tab"}
          description={
            mine.length === 0
              ? "Submit an assignment to see your evaluation status, marks, and teacher feedback here."
              : "Switch to another tab to view your other assignment evaluations."
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {visibleSubmissions.map((sub) => {
            const asgn = assignments.find((a) => a.id === sub.assignmentId);
            const maxMarks = asgn?.maxMarks || 100;
            const pct = getScorePct(sub, asgn);
            const grade = pct !== null ? getGradeLabel(pct) : null;

            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSelectedSubId(sub.id)}
                className="group text-left bg-white border border-[#DCE7F7] hover:border-[#2563EB]/60 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono uppercase tracking-wider text-[#1D4ED8]">
                      <span>{asgn?.batchName || "Assignment"}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#526F99]">{formatShortDate(sub.submittedAt)}</span>
                    </div>
                    <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#0F274A] group-hover:text-[#1D4ED8] transition-colors line-clamp-1">
                      {asgn?.title || "Assignment"}
                    </h3>
                    <p className="text-xs text-[#526F99] truncate">{sub.projectTitle}</p>
                  </div>
                  <StatusBadge status={sub.evaluationStatus} />
                </div>

                <div className="space-y-2.5 pt-3 border-t border-[#E5EEFA]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-lg font-bold text-[#0F274A] tabular-nums">
                        {pct !== null ? `${sub.marks} / ${maxMarks}` : "Pending"}
                      </span>
                      {pct !== null && (
                        <span className="font-mono text-xs font-semibold text-[#1D4ED8] tabular-nums">
                          {pct}%
                        </span>
                      )}
                      {grade && (
                        <span className={`hidden sm:inline-flex px-2 py-0.5 rounded-md border text-[10px] font-semibold ${grade.tone}`}>
                          {grade.label}
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] shrink-0">
                      <span>View Result</span>
                      <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>

                  {pct !== null && (
                    <div className="h-1.5 w-full rounded-full bg-[#EFF5FF] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { StudentResults };
