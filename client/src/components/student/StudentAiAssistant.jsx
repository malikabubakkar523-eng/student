import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  X
} from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { getAuthToken } from "../../services/api";
import { campusApi } from "../../services/campusApi";
import {
  formatCountdown,
  getStudentSubmissionStatus,
  matchesStudentClassScope,
  sortAssignmentsNewestFirst
} from "../../utils/academicLogic";
import {
  buildAssignmentExplainPrompt,
  buildAssistantStarterPrompts,
  parseAssistantMarkdownBlocks,
  parseInlineMarkdownTokens
} from "../../utils/assistantChatLogic";

function MetaAiOrb({ size = "md", streaming = false }) {
  const dims = size === "lg" ? "w-10 h-10" : size === "sm" ? "w-5 h-5" : "w-7 h-7";
  const ringId = useMemo(() => `smit-orb-${Math.random().toString(36).slice(2, 8)}`, []);
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex items-center justify-center shrink-0 ${dims}`}
    >
      <svg
        viewBox="0 0 36 36"
        className={`w-full h-full ${streaming ? "motion-safe:animate-[spin_2.8s_linear_infinite]" : ""}`}
        fill="none"
      >
        <defs>
          <linearGradient id={ringId} x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#005BFF" />
            <stop offset="45%" stopColor="#3B82F6" />
            <stop offset="78%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
        </defs>
        <circle
          cx="18"
          cy="18"
          r="13.5"
          stroke={`url(#${ringId})`}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <circle
          cx="18"
          cy="18"
          r="7.5"
          stroke={`url(#${ringId})`}
          strokeWidth="1.5"
          strokeOpacity="0.35"
        />
      </svg>
    </span>
  );
}

function InlineTokens({ text }) {
  const tokens = useMemo(() => parseInlineMarkdownTokens(text), [text]);
  return (
    <>
      {tokens.map((tok, idx) => {
        if (tok.kind === "bold") {
          return (
            <strong key={idx} className="font-semibold text-[#0B2447]">
              {tok.value}
            </strong>
          );
        }
        if (tok.kind === "code") {
          return (
            <code
              key={idx}
              className="px-1.5 py-0.5 mx-0.5 rounded-md bg-[#E6EFFD] text-[#0F274A] font-mono text-[12px] break-all"
            >
              {tok.value}
            </code>
          );
        }
        if (tok.kind === "link") {
          return (
            <a
              key={idx}
              href={tok.href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#005BFF] underline underline-offset-2 hover:text-[#0041C2] break-all"
            >
              {tok.value}
            </a>
          );
        }
        return <React.Fragment key={idx}>{tok.value}</React.Fragment>;
      })}
    </>
  );
}

function CodeBlock({ lang, value }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-[#1E335A] bg-[#0B1730] text-[#E6F0FF]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#112244] border-b border-[#1E335A] text-[11px] font-mono text-[#9BB4D8]">
        <span className="uppercase tracking-wider">{lang || "code"}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] text-[#CBE0FF] hover:bg-white/10 transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-[#34D399]" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="p-3 text-[12px] leading-relaxed font-mono overflow-x-auto whitespace-pre">
        <code>{value}</code>
      </pre>
    </div>
  );
}

function AssistantMarkdownBody({ text }) {
  const blocks = useMemo(() => parseAssistantMarkdownBlocks(text), [text]);
  if (blocks.length === 0) return null;

  return (
    <div className="space-y-2 text-[13.5px] leading-relaxed text-[#0F274A] break-words">
      {blocks.map((block, idx) => {
        if (block.kind === "heading") {
          return (
            <h4
              key={idx}
              className={`font-display font-bold text-[#0B2447] pt-1 ${
                block.level <= 2 ? "text-[14.5px]" : "text-[13.5px]"
              }`}
            >
              <InlineTokens text={block.text} />
            </h4>
          );
        }
        if (block.kind === "code") {
          return <CodeBlock key={idx} lang={block.lang} value={block.value} />;
        }
        if (block.kind === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag
              key={idx}
              className={`pl-5 space-y-1 ${block.ordered ? "list-decimal" : "list-disc"}`}
            >
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="leading-relaxed">
                  <InlineTokens text={item} />
                </li>
              ))}
            </Tag>
          );
        }
        return (
          <p key={idx} className="leading-relaxed">
            <InlineTokens text={block.text} />
          </p>
        );
      })}
    </div>
  );
}

export function StudentAiAssistant({
  open,
  onOpenChange,
  focusedAssignmentId = "",
  onFocusedAssignmentChange,
  pendingExplainRequest = null,
  onConsumeExplainRequest
}) {
  const {
    account,
    mode,
    currentStudentProfile,
    batches = [],
    assignments = [],
    submissions = [],
    attendance = []
  } = useCampus();

  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [errorBanner, setErrorBanner] = useState(null);
  const [copiedMessageId, setCopiedMessageId] = useState("");

  const abortRef = useRef(null);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const myAssignments = useMemo(() => {
    const filtered = assignments.filter(
      (a) => a.status === "published" && matchesStudentClassScope(a, currentStudentProfile)
    );
    return sortAssignmentsNewestFirst(filtered);
  }, [assignments, currentStudentProfile]);

  const mySubmissions = useMemo(
    () =>
      submissions.filter(
        (s) =>
          (Boolean(currentStudentProfile?.id) && s.studentId === currentStudentProfile.id) ||
          (Boolean(account?.uid) && s.studentUid === account.uid)
      ),
    [submissions, currentStudentProfile, account]
  );

  const assignmentStats = useMemo(() => {
    let pending = 0;
    let submitted = 0;
    for (const a of myAssignments) {
      const sub = mySubmissions.find((s) => s.assignmentId === a.id);
      if (sub) {
        submitted += 1;
      } else {
        const st = getStudentSubmissionStatus(a, null);
        if (st === "pending" || st === "overdue" || st === "scheduled") {
          pending += 1;
        }
      }
    }
    return { total: myAssignments.length, pending, submitted };
  }, [myAssignments, mySubmissions]);

  const attendanceRate = useMemo(() => {
    const mine = attendance.filter(
      (r) =>
        (currentStudentProfile?.id && r.studentId === currentStudentProfile.id) ||
        (account?.email && r.studentEmail === account.email)
    );
    if (mine.length === 0) return null;
    const present = mine.filter((r) => r.status === "present").length;
    return Math.round((present / mine.length) * 100);
  }, [attendance, currentStudentProfile?.id, account?.email]);

  const focusedAssignment = useMemo(
    () => myAssignments.find((a) => a.id === focusedAssignmentId) || null,
    [myAssignments, focusedAssignmentId]
  );

  const starterPrompts = useMemo(
    () =>
      buildAssistantStarterPrompts({
        assignments: myAssignments,
        submissions: mySubmissions,
        attendanceRate,
        focusedAssignment
      }),
    [myAssignments, mySubmissions, attendanceRate, focusedAssignment]
  );

  const batchLabel = useMemo(() => {
    if (currentStudentProfile?.batchName) return currentStudentProfile.batchName;
    const activeBatch = batches.find((b) => b.status === "active");
    return activeBatch?.name || "Student Portal";
  }, [currentStudentProfile?.batchName, batches]);

  const firstName = useMemo(() => {
    const full = currentStudentProfile?.fullName || account?.displayName || "Student";
    return String(full).trim().split(/\s+/)[0] || "Student";
  }, [currentStudentProfile?.fullName, account?.displayName]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, []);

  useEffect(() => {
    if (open) {
      scrollToBottom();
    }
  }, [open, messages.length, scrollToBottom]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        onOpenChange(false);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 120);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onOpenChange]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  }, []);

  const sendMessage = useCallback(
    async (rawText, overrideAssignmentId) => {
      const cleanText = String(rawText || "").trim();
      if (!cleanText || streaming) return;

      const targetAssignmentId =
        typeof overrideAssignmentId === "string" ? overrideAssignmentId : focusedAssignmentId;

      if (!getAuthToken()) {
        const userMsg = { id: `u_${Date.now()}`, role: "user", text: cleanText };
        setMessages((prev) => [...prev, userMsg]);
        setInputText("");
        setErrorBanner({
          code: "AUTH_REQUIRED",
          message:
            mode === "preview"
              ? "Sign in with your SMIT Edu account to use live Gemini AI responses."
              : "Your session token is missing. Please sign in again to chat with SMIT Study AI.",
          lastUserText: cleanText
        });
        return;
      }

      setErrorBanner(null);
      setInputText("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }

      const userMsg = { id: `u_${Date.now()}`, role: "user", text: cleanText };
      const assistantId = `a_${Date.now() + 1}`;
      const historyPayload = [...messagesRef.current, userMsg]
        .filter((m) => m.text && m.text.trim().length > 0)
        .slice(-16)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMsg, { id: assistantId, role: "assistant", text: "" }]);
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        let receivedText = "";
        await campusApi.streamAssistantChat({
          messages: historyPayload,
          focusedAssignmentId: targetAssignmentId,
          previewStudentId: account?.role === "teacher" ? currentStudentProfile?.id || "" : "",
          signal: controller.signal,
          onEvent: (evt) => {
            if (evt.type === "delta" && typeof evt.text === "string" && evt.text.length > 0) {
              receivedText += evt.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, text: receivedText } : m))
              );
              scrollToBottom();
            } else if (evt.type === "error") {
              setErrorBanner({
                code: evt.code || "GEMINI_ERROR",
                message: evt.error || "Could not complete AI response.",
                lastUserText: cleanText
              });
            }
          }
        });

        if (!receivedText) {
          setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.text.trim().length > 0));
        }
      } catch (err) {
        if (err?.name !== "AbortError") {
          setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.text.trim().length > 0));
          setErrorBanner({
            code: err?.code || "NETWORK_ERROR",
            message: err?.message || "Could not connect to SMIT Study AI. Please try again.",
            lastUserText: cleanText
          });
        }
      } finally {
        abortRef.current = null;
        setStreaming(false);
        scrollToBottom();
      }
    },
    [account?.role, currentStudentProfile?.id, focusedAssignmentId, mode, scrollToBottom, streaming]
  );

  // Handle "Ask AI Tutor" trigger sent from Assignment cards
  useEffect(() => {
    if (!pendingExplainRequest?.assignment || !open) return;
    const targetAsgn = pendingExplainRequest.assignment;
    onConsumeExplainRequest?.();
    onFocusedAssignmentChange?.(targetAsgn.id);
    if (!streaming) {
      void sendMessage(buildAssignmentExplainPrompt(targetAsgn), targetAsgn.id);
    }
  }, [
    pendingExplainRequest,
    open,
    onConsumeExplainRequest,
    onFocusedAssignmentChange,
    sendMessage,
    streaming
  ]);

  const handleComposerChange = (e) => {
    setInputText(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  };

  const handleComposerKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(inputText);
    }
  };

  const handleCopyReply = async (msg) => {
    try {
      await navigator.clipboard.writeText(msg.text || "");
      setCopiedMessageId(msg.id);
      window.setTimeout(() => setCopiedMessageId(""), 1500);
    } catch {
      setCopiedMessageId("");
    }
  };

  const handleResetChat = () => {
    stopGeneration();
    setMessages([]);
    setErrorBanner(null);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Open SMIT Study AI Assistant"
          data-testid="student-ai-launcher"
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 h-12 sm:px-4 w-12 sm:w-auto rounded-full bg-[#FFFFFF] border border-[#BFD6FA] shadow-[0_10px_28px_-6px_rgba(0,91,255,0.32)] hover:shadow-[0_14px_34px_-6px_rgba(0,91,255,0.45)] hover:border-[#005BFF] flex items-center justify-center gap-2.5 transition-all duration-150 active:scale-95 cursor-pointer"
        >
          <MetaAiOrb size="sm" />
          <span className="hidden sm:inline font-display text-[13px] font-bold text-[#0F274A] tracking-tight">
            Ask SMIT AI
          </span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="SMIT Study AI Assistant"
          data-testid="student-ai-drawer"
          className="fixed inset-0 z-[70] flex items-end sm:items-stretch sm:justify-end"
        >
          <div
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 bg-[#08142B]/35 backdrop-blur-[2px] smit-more-backdrop-in"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full h-[90dvh] sm:h-full sm:w-[460px] sm:max-w-[92vw] bg-[#FFFFFF] rounded-t-[26px] sm:rounded-none border-t sm:border-t-0 sm:border-l border-[#DCE7F7] shadow-2xl flex flex-col overflow-hidden smit-more-sheet-in sm:animate-none">
            <div className="sm:hidden flex justify-center pt-2 pb-1 shrink-0" aria-hidden="true">
              <span className="w-10 h-1 rounded-full bg-[#CBD5E1]" />
            </div>

            {/* Header */}
            <header className="px-4 py-3 border-b border-[#E5EEFA] bg-[#FFFFFF] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <MetaAiOrb size="md" streaming={streaming} />
                <div className="min-w-0">
                  <h2 className="font-display text-[15px] font-bold text-[#0B2447] truncate leading-tight">
                    SMIT Study AI
                  </h2>
                  <p className="text-[11px] font-medium text-[#526F99] truncate mt-0.5 tabular-nums">
                    {batchLabel} · {assignmentStats.pending} pending
                    {attendanceRate !== null ? ` · ${attendanceRate}% att.` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetChat}
                    title="Start new conversation"
                    aria-label="New conversation"
                    className="w-9 h-9 rounded-xl text-[#526F99] hover:text-[#0F274A] hover:bg-[#F2F7FF] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close SMIT Study AI"
                  className="w-10 h-10 rounded-xl text-[#39557D] hover:text-[#0F274A] hover:bg-[#F2F7FF] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </header>

            {/* Focused Assignment Picker Bar */}
            {myAssignments.length > 0 && (
              <div className="px-4 py-2 bg-[#F8FBFF] border-b border-[#E5EEFA] flex items-center gap-2 shrink-0">
                <BookOpen className="w-3.5 h-3.5 text-[#005BFF] shrink-0" />
                <select
                  aria-label="Select assignment for AI context"
                  value={focusedAssignmentId}
                  onChange={(e) => onFocusedAssignmentChange?.(e.target.value)}
                  className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-[#0F274A] focus:outline-none truncate cursor-pointer"
                >
                  <option value="">All Portal Context (Assignments, Marks & Attendance)</option>
                  {myAssignments.map((a) => (
                    <option key={a.id} value={a.id}>
                      Assignment: {a.title} ({formatCountdown(a.deadlineAt)})
                    </option>
                  ))}
                </select>
                {focusedAssignment && (
                  <button
                    type="button"
                    onClick={() => onFocusedAssignmentChange?.("")}
                    className="text-[11px] font-semibold text-[#526F99] hover:text-[#0F274A] shrink-0 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#FFFFFF]">
              {messages.length === 0 ? (
                <div className="pt-2 space-y-5">
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-[#F4F8FF] via-[#FFFFFF] to-[#EFF6FF] border border-[#DCE7F7]">
                    <div className="flex items-center gap-2.5">
                      <MetaAiOrb size="sm" />
                      <h3 className="font-display text-base font-bold text-[#0B2447]">
                        Assalam o Alaikum, {firstName}
                      </h3>
                    </div>
                    <p className="mt-2 text-[13px] text-[#39557D] leading-relaxed">
                      {focusedAssignment
                        ? `Ready to help you understand "${focusedAssignment.title}" (${focusedAssignment.maxMarks} marks · ${formatCountdown(focusedAssignment.deadlineAt)}). Ask in English or Roman Urdu.`
                        : "I have live access to your assignments, deadlines, marks, instructor feedback, attendance, and announcements. Ask anything in English or Roman Urdu."}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#526F99] px-0.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#005BFF]" />
                      <span>Quick Suggestions</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {starterPrompts.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => void sendMessage(item.prompt)}
                          className="w-full text-left px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#DCE7F7] hover:border-[#005BFF] hover:bg-[#F5F9FF] text-[13px] font-medium text-[#0F274A] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="truncate">{item.label}</span>
                          <ArrowUp className="w-3.5 h-3.5 text-[#005BFF] rotate-45 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.role === "user";
                  const isEmptyStreaming = !isUser && streaming && !msg.text;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                    >
                      {isUser ? (
                        <div className="max-w-[85%] rounded-2xl rounded-br-sm px-4 py-2.5 bg-gradient-to-br from-[#005BFF] to-[#1D4ED8] text-white text-[13.5px] leading-relaxed shadow-xs whitespace-pre-wrap break-words">
                          {msg.text}
                        </div>
                      ) : (
                        <div className="w-full rounded-2xl rounded-bl-sm px-4 py-3 bg-[#F6F9FF] border border-[#E2ECFA]">
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-1.5">
                              <MetaAiOrb size="sm" streaming={isEmptyStreaming} />
                              <span className="text-[11px] font-bold text-[#39557D]">
                                SMIT Study AI
                              </span>
                            </div>
                            {msg.text && !streaming && (
                              <button
                                type="button"
                                onClick={() => void handleCopyReply(msg)}
                                aria-label="Copy response"
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#526F99] hover:text-[#0F274A] cursor-pointer"
                              >
                                {copiedMessageId === msg.id ? (
                                  <>
                                    <Check className="w-3 h-3 text-[#15803D]" />
                                    <span className="text-[#15803D]">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>

                          {isEmptyStreaming ? (
                            <div className="py-2 space-y-2" aria-label="Generating response">
                              <div className="h-2.5 w-3/4 rounded-full bg-[#DCE7F7] animate-pulse" />
                              <div className="h-2.5 w-1/2 rounded-full bg-[#DCE7F7] animate-pulse" />
                            </div>
                          ) : (
                            <AssistantMarkdownBody text={msg.text} />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {errorBanner && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] space-y-2"
                >
                  <p className="font-medium leading-relaxed">{errorBanner.message}</p>
                  {errorBanner.lastUserText && errorBanner.code !== "AUTH_REQUIRED" && (
                    <button
                      type="button"
                      onClick={() => void sendMessage(errorBanner.lastUserText)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#FECACA] text-[#B91C1C] font-semibold hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Retry
                    </button>
                  )}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(inputText);
              }}
              className="px-3.5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#E5EEFA] bg-[#FFFFFF] shrink-0"
            >
              <div className="flex items-end gap-2 p-1.5 rounded-2xl bg-[#F4F8FF] border border-[#C7D7EE] focus-within:border-[#005BFF] focus-within:bg-[#FFFFFF] transition-colors">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  maxLength={3000}
                  value={inputText}
                  onChange={handleComposerChange}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Ask about assignments or code…"
                  aria-label="Message SMIT Study AI"
                  className="flex-1 max-h-32 min-h-[44px] px-2.5 py-2.5 bg-transparent text-[13.5px] text-[#0F274A] placeholder:text-[#6B82A3] resize-none overflow-y-auto focus:outline-none leading-normal"
                />
                {streaming ? (
                  <button
                    type="button"
                    onClick={stopGeneration}
                    aria-label="Stop generating"
                    title="Stop response"
                    className="w-10 h-10 rounded-xl bg-[#0F274A] hover:bg-[#1E3A6B] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!inputText.trim()}
                    aria-label="Send message"
                    className="w-10 h-10 rounded-xl bg-[#005BFF] hover:bg-[#004AE0] disabled:bg-[#BFD6FA] disabled:cursor-not-allowed text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <ArrowUp className="w-4.5 h-4.5" />
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
