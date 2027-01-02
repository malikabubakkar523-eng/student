import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Megaphone,
  Paperclip,
  Search,
  User,
} from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import {
  extractSafeFormIdFromUrl,
  formatDateTime,
  formatShortDate,
  isSafeExternalUrl,
  matchesStudentClassScope,
  parseTextSegmentsWithSafeLinks,
} from "../../utils/academicLogic";
import {
  formatFileSizeLabel,
  isSafeAnnouncementFileUrl,
  isSafeImageDataOrUrl,
} from "../../utils/security";
import {
  EmptyState,
  ImageLightbox,
  SectionTabBar,
  SectionTabButton,
} from "../ui/Primitives";

const CATEGORY_META = {
  general: { label: "General", badge: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]" },
  deadline: { label: "Deadline", badge: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]" },
  event: { label: "Event", badge: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]" },
  reminder: { label: "Reminder", badge: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]" },
};

function getCategoryMeta(category) {
  const key = String(category || "general").toLowerCase();
  return CATEGORY_META[key] || {
    label: key.charAt(0).toUpperCase() + key.slice(1),
    badge: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
  };
}

function AnnouncementBodyText({ text, onOpenShareForm }) {
  const segments = parseTextSegmentsWithSafeLinks(text || "");
  return (
    <p className="text-sm leading-relaxed text-[#1E3A6B] whitespace-pre-line break-words">
      {segments.map((seg, idx) => {
        if (seg.kind !== "link") {
          return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
        }
        if (seg.formId && onOpenShareForm) {
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onOpenShareForm(seg.formId)}
              className="font-semibold text-[#1D4ED8] underline underline-offset-2 hover:text-[#1E40AF] break-all cursor-pointer inline text-left"
            >
              {seg.value}
            </button>
          );
        }
        return (
          <a
            key={idx}
            href={seg.href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#1D4ED8] underline underline-offset-2 hover:text-[#1E40AF] break-all"
          >
            {seg.value}
          </a>
        );
      })}
    </p>
  );
}

function StudentAnnouncementDetail({ announcement, onBack, onOpenShareForm, onOpenImage }) {
  const cat = getCategoryMeta(announcement.category);
  const validAttachments = (announcement.attachments || []).filter(
    (att) => att.url && isSafeAnnouncementFileUrl(att.url)
  );
  const validLinks = (announcement.links || []).filter((lnk) => isSafeExternalUrl(lnk.url));
  const hasImage = Boolean(announcement.imageUrl && isSafeImageDataOrUrl(announcement.imageUrl));
  const hasExtras = Boolean(
    hasImage ||
      validAttachments.length > 0 ||
      validLinks.length > 0 ||
      (announcement.formId && onOpenShareForm)
  );

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#DCE7F7] hover:bg-[#EFF6FF] text-xs font-semibold text-[#1E3A6B] transition-colors cursor-pointer shadow-xs"
        >
          <ArrowLeft className="w-4 h-4 text-[#1D4ED8]" />
          <span>Back to Announcements</span>
        </button>

        <span className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-semibold ${cat.badge}`}>
          {cat.label}
        </span>
      </div>

      <article className="bg-white border border-[#DCE7F7] rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 sm:p-7 border-b border-[#E5EEFA] bg-gradient-to-br from-[#F8FBFF] to-[#FFFFFF] space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#1D4ED8]">
            <span>{announcement.batchName || "All Batches"}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#526F99]">Notice</span>
          </div>

          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0F274A] leading-snug">
            {announcement.title}
          </h2>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#526F99]">
            {announcement.authorName && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#39557D]">
                <User className="w-3.5 h-3.5 text-[#1D4ED8]" />
                {announcement.authorName}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Calendar className="w-3.5 h-3.5 text-[#1D4ED8]" />
              {announcement.publishedAt
                ? formatDateTime(announcement.publishedAt)
                : formatShortDate(announcement.createdAt)}
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          <AnnouncementBodyText
            text={announcement.body}
            onOpenShareForm={onOpenShareForm}
          />

          {hasImage && (
            <button
              type="button"
              onClick={() => onOpenImage({ src: announcement.imageUrl, title: announcement.title })}
              className="block w-full max-w-xl rounded-xl overflow-hidden border border-[#DCE7F7] hover:border-[#2563EB] transition-colors cursor-pointer bg-[#F8FBFF]"
            >
              <img
                src={announcement.imageUrl}
                alt={announcement.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[420px] object-contain"
              />
            </button>
          )}

          {hasExtras && (validAttachments.length > 0 || validLinks.length > 0 || (announcement.formId && onOpenShareForm)) && (
            <div className="pt-5 border-t border-[#E5EEFA] space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[#526F99]">
                Attached Forms, Links &amp; Files
              </h3>
              <div className="flex flex-wrap gap-2.5">
                {announcement.formId && onOpenShareForm && (
                  <button
                    type="button"
                    onClick={() => onOpenShareForm(announcement.formId)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Open {announcement.formTitle || "Attached Form"}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                {validLinks.map((lnk) => {
                  const directFormId = extractSafeFormIdFromUrl(lnk.url);
                  if (directFormId && onOpenShareForm) {
                    return (
                      <button
                        key={lnk.id || lnk.url}
                        type="button"
                        onClick={() => onOpenShareForm(directFormId)}
                        className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8] transition-colors cursor-pointer"
                      >
                        <Link2 className="w-4 h-4" />
                        <span>{lnk.label || "Open Form"}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    );
                  }
                  return (
                    <a
                      key={lnk.id || lnk.url}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8] transition-colors"
                    >
                      <Link2 className="w-4 h-4" />
                      <span>{lnk.label || "Open Link"}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  );
                })}

                {validAttachments.map((att) => {
                  const isDataUri = att.url.startsWith("data:");
                  return (
                    <a
                      key={att.id || att.name}
                      href={att.url}
                      download={isDataUri ? att.name : undefined}
                      target={isDataUri ? undefined : "_blank"}
                      rel={isDataUri ? undefined : "noopener noreferrer"}
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] hover:bg-[#EFF6FF] border border-[#DCE7F7] text-xs font-semibold text-[#0F274A] transition-colors"
                    >
                      <Paperclip className="w-4 h-4 text-[#1D4ED8]" />
                      <span className="truncate max-w-[200px]">{att.name}</span>
                      {typeof att.sizeBytes === "number" && (
                        <span className="font-mono text-[10.5px] text-[#526F99]">
                          {formatFileSizeLabel(att.sizeBytes)}
                        </span>
                      )}
                      <Download className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}

export function StudentAnnouncements({ focusTarget, onOpenShareForm }) {
  const { announcements, currentStudentProfile } = useCampus();
  const [categoryTab, setCategoryTab] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);

  const publishedNotices = useMemo(() => {
    return announcements
      .filter((a) => a.status === "published" && matchesStudentClassScope(a, currentStudentProfile))
      .sort(
        (a, b) =>
          new Date(b.publishedAt || b.createdAt || 0).getTime() -
          new Date(a.publishedAt || a.createdAt || 0).getTime()
      );
  }, [announcements, currentStudentProfile]);

  const counts = useMemo(() => {
    return {
      all: publishedNotices.length,
      general: publishedNotices.filter((a) => (a.category || "general") === "general").length,
      deadline: publishedNotices.filter((a) => a.category === "deadline").length,
      event: publishedNotices.filter((a) => a.category === "event").length,
    };
  }, [publishedNotices]);

  const filteredNotices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publishedNotices.filter((a) => {
      if (categoryTab !== "all" && (a.category || "general") !== categoryTab) return false;
      if (!q) return true;
      return (
        String(a.title || "").toLowerCase().includes(q) ||
        String(a.body || "").toLowerCase().includes(q) ||
        String(a.authorName || "").toLowerCase().includes(q)
      );
    });
  }, [publishedNotices, categoryTab, search]);

  useEffect(() => {
    if (!focusTarget?.targetId || focusTarget.type !== "announcement") return;
    const match = publishedNotices.find((a) => a.id === focusTarget.targetId);
    if (match) {
      setSelectedId(match.id);
    }
  }, [focusTarget, publishedNotices]);

  const selectedNotice = selectedId
    ? publishedNotices.find((a) => a.id === selectedId) || null
    : null;

  if (selectedNotice) {
    return (
      <>
        <StudentAnnouncementDetail
          announcement={selectedNotice}
          onBack={() => setSelectedId(null)}
          onOpenShareForm={onOpenShareForm}
          onOpenImage={setLightboxImage}
        />
        <ImageLightbox
          src={lightboxImage?.src || null}
          alt={lightboxImage?.title || "Announcement attachment"}
          onClose={() => setLightboxImage(null)}
        />
      </>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE7F7]">
        <div>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#0F274A]">
            Class Announcements
          </h2>
          <p className="text-xs text-[#526F99] mt-0.5">
            Official notices, schedules, forms, and updates posted by your instructors.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#7D95B5] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search announcements…"
            aria-label="Search announcements"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DCE7F7] rounded-xl text-[#0F274A] placeholder:text-[#7D95B5] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
          />
        </div>
      </div>

      <SectionTabBar ariaLabel="Filter announcements by category">
        <SectionTabButton
          active={categoryTab === "all"}
          onClick={() => setCategoryTab("all")}
          icon={Megaphone}
          label="All"
          count={counts.all}
        />
        <SectionTabButton
          active={categoryTab === "general"}
          onClick={() => setCategoryTab("general")}
          icon={Megaphone}
          label="General"
          count={counts.general}
        />
        <SectionTabButton
          active={categoryTab === "deadline"}
          onClick={() => setCategoryTab("deadline")}
          icon={Clock}
          label="Deadlines"
          count={counts.deadline}
        />
        <SectionTabButton
          active={categoryTab === "event"}
          onClick={() => setCategoryTab("event")}
          icon={Calendar}
          label="Events"
          count={counts.event}
        />
      </SectionTabBar>

      {filteredNotices.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={publishedNotices.length === 0 ? "No announcements yet" : "No matching announcements"}
          description={
            publishedNotices.length === 0
              ? "Official class updates, forms, and reminders from your instructors will appear here."
              : "Try clearing your search or switching to another category tab."
          }
        />
      ) : (
        <div className="space-y-3.5">
          {filteredNotices.map((ann) => {
            const cat = getCategoryMeta(ann.category);
            const hasAttachments = (ann.attachments || []).some(
              (att) => att.url && isSafeAnnouncementFileUrl(att.url)
            );
            const hasLinks = (ann.links || []).some((lnk) => isSafeExternalUrl(lnk.url));
            const hasForm = Boolean(ann.formId);

            return (
              <button
                key={ann.id}
                type="button"
                onClick={() => setSelectedId(ann.id)}
                className="group w-full text-left bg-white border border-[#DCE7F7] hover:border-[#2563EB]/60 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md transition-all cursor-pointer space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="min-w-0 space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono uppercase tracking-wider text-[#526F99]">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full border font-sans font-semibold normal-case tracking-normal text-[10.5px] ${cat.badge}`}>
                        {cat.label}
                      </span>
                      <span>{ann.batchName || "All Batches"}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatShortDate(ann.publishedAt || ann.createdAt)}</span>
                    </div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#0F274A] group-hover:text-[#1D4ED8] transition-colors">
                      {ann.title}
                    </h3>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] shrink-0 pt-1">
                    <span className="hidden sm:inline">Read Notice</span>
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>

                <p className="text-xs sm:text-[13px] text-[#476285] leading-relaxed line-clamp-2">
                  {ann.body}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E5EEFA]">
                  <span className="text-[11px] font-medium text-[#526F99]">
                    Posted by {ann.authorName || "Instructor"}
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {hasForm && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[10.5px] font-semibold text-[#1D4ED8]">
                        <FileSpreadsheet className="w-3 h-3" />
                        Form
                      </span>
                    )}
                    {hasLinks && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F8FBFF] border border-[#DCE7F7] text-[10.5px] font-semibold text-[#39557D]">
                        <Link2 className="w-3 h-3" />
                        Link
                      </span>
                    )}
                    {hasAttachments && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F8FBFF] border border-[#DCE7F7] text-[10.5px] font-semibold text-[#39557D]">
                        <Paperclip className="w-3 h-3" />
                        File
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
