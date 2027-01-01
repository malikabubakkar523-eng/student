import { Download, HardDriveDownload } from "lucide-react";
import { formatDateTime } from "../../utils/academicLogic";
import { btnEmeraldClass } from "../ui/Primitives";

export function StudentBackupCard({
  studentBackupStats,
  latestStudentBackup,
  onDownload,
}) {
  return (
    <div className="bg-[#FFFFFF] border border-[#DCE7F7] rounded-2xl p-6 space-y-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5EEFA]">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
            <HardDriveDownload className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#0F274A]">
              Personal Backup &amp; Offline Archive
            </h3>
            <p className="text-xs text-[#526F99] mt-0.5">
              Auto-saved copy of your profile, class assignments, submissions, grades, announcements, and form records.
            </p>
          </div>
        </div>
        <span className="font-mono text-[10.5px] font-semibold text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] px-2.5 py-1 rounded-lg">
          Auto-Backup Active
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Assignments", val: studentBackupStats.assignments },
          { label: "My Submissions", val: studentBackupStats.submissions },
          { label: "Announcements", val: studentBackupStats.announcements },
          { label: "Forms", val: studentBackupStats.forms },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#E5EEFA] bg-[#F8FBFF] px-3 py-2.5">
            <div className="text-[11px] font-medium text-[#526F99]">{item.label}</div>
            <div className="font-display text-lg font-bold text-[#0F274A] tabular-nums mt-0.5">
              {item.val}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="text-xs text-[#526F99]">
          {latestStudentBackup
            ? `Latest local auto-backup: ${formatDateTime(latestStudentBackup.createdAt)}`
            : "Auto-backup snapshot is saved locally on this device."}
        </div>
        <button type="button" onClick={onDownload} className={btnEmeraldClass}>
          <Download className="w-4 h-4" />
          Download My Backup (.json)
        </button>
      </div>
    </div>
  );
}
