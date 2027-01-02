import { useCallback } from "react";
import { campusApi } from "../services/campusApi";
import { makeId } from "./useOverlayState";
import { defaultPreviewState } from "./usePreviewState";

const REALTIME_CHANNEL_NAME = "smit_edu_realtime_v1";

function broadcastPortalChange(resource, action = "upsert", id = "") {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(REALTIME_CHANNEL_NAME);
    channel.postMessage({ resource, action, id: String(id || ""), ts: Date.now() });
    channel.close();
  } catch {
  }
}

export function useCampusActions(p) {
  const {
    mode,
    account,
    currentStudentProfile,
    students,
    assignments,
    submissions,
    notifications,
    setPreviewStore,
    applyLiveSlice,
    loadBootstrap,
    pushToast,
    requestConfirm,
  } = p;

  const isLive = mode === "live";

  const emitNotification = useCallback(
    async (item) => {
      const notif = {
        ...item,
        id: makeId("ntf"),
        read: false,
        createdAt: new Date().toISOString(),
      };
      if (isLive) {
        const saved = await campusApi.upsert("notifications", notif).catch(() => null);
        if (saved) {
          applyLiveSlice("notifications", (prev) =>
            prev.some((x) => x.id === saved.id)
              ? prev.map((x) => (x.id === saved.id ? saved : x))
              : [saved, ...prev]
          );
          broadcastPortalChange("notifications", "upsert", saved.id);
        }
      } else {
        setPreviewStore((prev) => ({ ...prev, notifications: [notif, ...prev.notifications] }));
      }
    },
    [applyLiveSlice, isLive, setPreviewStore]
  );

  const upsertEntity = useCallback(
    async (resource, storeKey, item) => {
      if (isLive) {
        let hadPrevious = false;
        let previousItem = null;
        applyLiveSlice(storeKey, (list) => {
          const existing = list.find((x) => x.id === item.id);
          if (existing) {
            hadPrevious = true;
            previousItem = existing;
            return list.map((x) => (x.id === item.id ? item : x));
          }
          return [item, ...list];
        });
        try {
          const saved = await campusApi.upsert(resource, item);
          applyLiveSlice(storeKey, (list) => {
            const exists = list.some((x) => x.id === saved.id);
            return exists ? list.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...list];
          });
          broadcastPortalChange(resource, "upsert", saved.id);
          return saved;
        } catch (err) {
          applyLiveSlice(storeKey, (list) => {
            if (hadPrevious && previousItem) {
              return list.map((x) => (x.id === item.id ? previousItem : x));
            }
            return list.filter((x) => x.id !== item.id);
          });
          throw err;
        }
      } else {
        setPreviewStore((prev) => {
          const list = prev[storeKey];
          const exists = list.some((x) => x.id === item.id);
          return {
            ...prev,
            [storeKey]: exists ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list],
          };
        });
        return item;
      }
    },
    [applyLiveSlice, isLive, setPreviewStore]
  );

  const deleteEntity = useCallback(
    async (resource, storeKey, id, confirmTitle, confirmMessage) => {
      const ok = await requestConfirm({
        title: confirmTitle,
        message: confirmMessage,
        confirmLabel: "Delete",
        tone: "danger",
      });
      if (!ok) return false;
      if (isLive) {
        await campusApi.remove(resource, id);
        applyLiveSlice(storeKey, (list) => list.filter((x) => x.id !== id));
        broadcastPortalChange(resource, "delete", id);
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          [storeKey]: prev[storeKey].filter((x) => x.id !== id),
        }));
      }
      return true;
    },
    [applyLiveSlice, isLive, requestConfirm, setPreviewStore]
  );

  const saveBatch = useCallback(
    async (batch) => {
      await upsertEntity("batches", "batches", batch);
      pushToast(`Class "${batch.name}" saved.`, "success");
    },
    [pushToast, upsertEntity]
  );

  const deleteBatch = useCallback(
    async (id, opts) => {
      if (!opts?.skipConfirm) {
        const ok = await requestConfirm({
          title: "Delete Class",
          message: "Are you sure you want to delete this class?",
          confirmLabel: "Delete",
          tone: "danger",
        });
        if (!ok) return false;
      }
      if (isLive) {
        await campusApi.remove("batches", id);
        applyLiveSlice("batches", (list) => list.filter((b) => b.id !== id));
        broadcastPortalChange("batches", "delete", id);
      } else {
        setPreviewStore((prev) => ({ ...prev, batches: prev.batches.filter((b) => b.id !== id) }));
      }
      pushToast("Class deleted.", "info");
      return true;
    },
    [applyLiveSlice, isLive, pushToast, requestConfirm, setPreviewStore]
  );

  const saveStudent = useCallback(
    async (student) => {
      await upsertEntity("students", "students", student);
      pushToast(`Student ${student.fullName} saved.`, "success");
    },
    [pushToast, upsertEntity]
  );

  const completeStudentOnboarding = useCallback(
    async (updates) => {
      if (!currentStudentProfile) return;
      const updated = { ...currentStudentProfile, ...updates, profileCompleted: true };
      await upsertEntity("students", "students", updated);
      pushToast("Profile completed.", "success");
    },
    [currentStudentProfile, pushToast, upsertEntity]
  );

  const bulkUpdateStudents = useCallback(
    async (ids, patch) => {
      const targets = students.filter((s) => ids.includes(s.id));
      for (let i = 0; i < targets.length; i += 6) {
        const chunk = targets.slice(i, i + 6);
        await Promise.all(chunk.map((s) => upsertEntity("students", "students", { ...s, ...patch })));
      }
      pushToast(`Updated ${targets.length} students.`, "success");
    },
    [pushToast, students, upsertEntity]
  );

  const deleteStudent = useCallback(
    (id) => deleteEntity("students", "students", id, "Remove Student", "Remove this student record?"),
    [deleteEntity]
  );

  const bulkDeleteStudents = useCallback(
    async (ids) => {
      const ok = await requestConfirm({
        title: "Delete Selected Students",
        message: `Remove ${ids.length} selected students?`,
        confirmLabel: "Delete",
        tone: "danger",
      });
      if (!ok) return false;
      if (isLive) {
        await Promise.all(ids.map((id) => campusApi.remove("students", id)));
        applyLiveSlice("students", (list) => list.filter((s) => !ids.includes(s.id)));
        broadcastPortalChange("students", "delete", ids.join(","));
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          students: prev.students.filter((s) => !ids.includes(s.id)),
        }));
      }
      pushToast(`Removed ${ids.length} students.`, "info");
      return true;
    },
    [applyLiveSlice, isLive, pushToast, requestConfirm, setPreviewStore]
  );

  const importStudentsBatch = useCallback(
    async (list) => {
      for (let i = 0; i < list.length; i += 6) {
        const chunk = list.slice(i, i + 6);
        await Promise.all(chunk.map((s) => upsertEntity("students", "students", s)));
      }
      pushToast(`Imported ${list.length} students.`, "success");
    },
    [pushToast, upsertEntity]
  );

  const saveAssignment = useCallback(
    async (assignment, notify = false) => {
      await upsertEntity("assignments", "assignments", assignment);
      if (notify && assignment.status === "published") {
        void emitNotification({
          title: "New Assignment Published",
          message: `${assignment.title} (${assignment.batchName})`,
          type: "assignment",
          recipientRole: "student",
          targetId: assignment.id,
        });
      }
      pushToast(`Assignment "${assignment.title}" saved.`, "success");
    },
    [emitNotification, pushToast, upsertEntity]
  );

  const updateAssignmentSchedule = useCallback(
    async (assignmentId, updates) => {
      const target = assignments.find((a) => a.id === assignmentId);
      if (!target) return;
      await upsertEntity("assignments", "assignments", { ...target, ...updates });
      pushToast("Assignment schedule updated.", "success");
    },
    [assignments, pushToast, upsertEntity]
  );

  const deleteAssignment = useCallback(
    (id) => deleteEntity("assignments", "assignments", id, "Delete Assignment", "Delete this assignment?"),
    [deleteEntity]
  );

  const submitAssignment = useCallback(
    async (submission) => {
      const enriched = { ...submission, studentUid: submission.studentUid || account?.uid };
      await upsertEntity("submissions", "submissions", enriched);
      void emitNotification({
        title: "New Submission Received",
        message: `${enriched.studentName} submitted ${enriched.projectTitle}`,
        type: "submission",
        recipientRole: "teacher",
        targetId: enriched.assignmentId,
      });
      pushToast("Project submitted successfully.", "success");
    },
    [account?.uid, emitNotification, pushToast, upsertEntity]
  );

  const unsubmitAssignment = useCallback(
    (submissionId) =>
      deleteEntity("submissions", "submissions", submissionId, "Withdraw Submission", "Withdraw this submission?"),
    [deleteEntity]
  );

  const toggleSubmissionCheck = useCallback(
    async (submissionId, checked) => {
      const target = submissions.find((s) => s.id === submissionId);
      if (!target) return;
      await upsertEntity("submissions", "submissions", {
        ...target,
        checked,
        checkedAt: checked ? new Date().toISOString() : undefined,
        checkedBy: checked ? account?.displayName : undefined,
      });
    },
    [account?.displayName, submissions, upsertEntity]
  );

  const evaluateSubmission = useCallback(
    async (submissionId, updates) => {
      const target = submissions.find((s) => s.id === submissionId);
      if (!target) return;
      await upsertEntity("submissions", "submissions", {
        ...target,
        ...updates,
        evaluatedAt: new Date().toISOString(),
        checked: true,
      });
      void emitNotification({
        title: "Submission Evaluated",
        message: `Your project "${target.projectTitle}" was marked ${updates.evaluationStatus.replace("_", " ")}.`,
        type: updates.evaluationStatus === "revision_requested" ? "revision" : "grade",
        recipientRole: "student",
        recipientId: target.studentId,
        recipientUid: target.studentUid,
        targetId: target.assignmentId,
      });
      pushToast("Evaluation saved.", "success");
    },
    [emitNotification, pushToast, submissions, upsertEntity]
  );

  const saveAnnouncement = useCallback(
    async (announcement, notify = false) => {
      await upsertEntity("announcements", "announcements", announcement);
      if (notify && announcement.status === "published") {
        void emitNotification({
          title: announcement.title,
          message: announcement.body.slice(0, 140),
          type: "announcement",
          recipientRole: "student",
          targetId: announcement.id,
        });
      }
      pushToast("Announcement saved.", "success");
    },
    [emitNotification, pushToast, upsertEntity]
  );

  const deleteAnnouncement = useCallback(
    (id) => deleteEntity("announcements", "announcements", id, "Delete Announcement", "Delete this announcement?"),
    [deleteEntity]
  );

  const saveForm = useCallback(
    async (form) => {
      await upsertEntity("forms", "forms", form);
      pushToast(`Form "${form.title}" saved.`, "success");
    },
    [pushToast, upsertEntity]
  );

  const deleteForm = useCallback(
    (id) => deleteEntity("forms", "forms", id, "Delete Form", "Delete this form?"),
    [deleteEntity]
  );

  const submitFormResponse = useCallback(
    async (response) => {
      if (isLive) {
        const saved = await campusApi.submitPublicForm(response.formId, response);
        if (account) {
          applyLiveSlice("formResponses", (prev) =>
            prev.some((x) => x.id === saved.id)
              ? prev.map((x) => (x.id === saved.id ? saved : x))
              : [saved, ...prev]
          );
        }
        broadcastPortalChange("form-responses", "upsert", saved.id);
      } else {
        setPreviewStore((prev) => ({ ...prev, formResponses: [response, ...prev.formResponses] }));
      }
      pushToast("Form response submitted.", "success");
    },
    [account, applyLiveSlice, isLive, pushToast, setPreviewStore]
  );

  const updateFormResponse = useCallback(
    async (id, updates) => {
      const target = p.formResponses.find((r) => r.id === id);
      if (!target) return;
      await upsertEntity("form-responses", "formResponses", { ...target, ...updates });
    },
    [p.formResponses, upsertEntity]
  );

  const deleteFormResponse = useCallback(
    (id) => deleteEntity("form-responses", "formResponses", id, "Delete Response", "Delete this form response?"),
    [deleteEntity]
  );

  const saveSession = useCallback(
    async (session) => {
      await upsertEntity("sessions", "sessions", session);
      pushToast(`Session "${session.title}" saved.`, "success");
    },
    [pushToast, upsertEntity]
  );

  const deleteSession = useCallback(
    (id) => deleteEntity("sessions", "sessions", id, "Delete Session", "Delete this session?"),
    [deleteEntity]
  );

  const markNotificationRead = useCallback(
    async (id) => {
      const target = notifications.find((n) => n.id === id);
      if (!target || target.read) return;
      const updated = { ...target, read: true };
      if (isLive) {
        applyLiveSlice("notifications", (list) =>
          list.map((n) => (n.id === id ? updated : n))
        );
        await campusApi.upsert("notifications", updated).catch(() => {});
        broadcastPortalChange("notifications", "upsert", id);
      } else {
        setPreviewStore((prev) => ({
          ...prev,
          notifications: prev.notifications.map((n) => (n.id === id ? updated : n)),
        }));
      }
    },
    [applyLiveSlice, isLive, notifications, setPreviewStore]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    if (isLive) {
      applyLiveSlice("notifications", (list) => list.map((n) => (n.read ? n : { ...n, read: true })));
      await Promise.all(
        unread.map((n) => campusApi.upsert("notifications", { ...n, read: true }).catch(() => null))
      );
      broadcastPortalChange("notifications", "bulk-read", String(unread.length));
    } else {
      setPreviewStore((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.read ? n : { ...n, read: true })),
      }));
    }
  }, [applyLiveSlice, isLive, notifications, setPreviewStore]);

  const saveSettings = useCallback(
    async (next) => {
      const updated = { ...next, updatedAt: new Date().toISOString() };
      if (isLive) {
        const saved = await campusApi.saveSettings(updated);
        if (saved) applyLiveSlice("settings", () => saved);
        broadcastPortalChange("settings", "upsert", "global");
      } else {
        setPreviewStore((prev) => ({ ...prev, settings: updated }));
      }
      pushToast("Settings saved.", "success");
    },
    [applyLiveSlice, isLive, pushToast, setPreviewStore]
  );

  const updateStaffAdmin = useCallback(
    async (staff) => {
      await upsertEntity("staff-admins", "staffAdmins", staff);
      pushToast(`Updated ${staff.fullName}.`, "success");
    },
    [pushToast, upsertEntity]
  );

  const removeStaffAdmin = useCallback(
    (staff) => deleteEntity("staff-admins", "staffAdmins", staff.id, "Remove Staff", `Remove ${staff.fullName}?`),
    [deleteEntity]
  );

  const restoreAdminBackup = useCallback(
    async (backup) => {
      if (isLive) {
        await campusApi.restoreBackup(backup.data);
        await loadBootstrap();
        broadcastPortalChange("portal", "restore", "backup");
      } else {
        setPreviewStore((prev) => ({ ...prev, ...backup.data }));
      }
      pushToast("Workspace backup restored.", "success");
      return true;
    },
    [isLive, loadBootstrap, pushToast, setPreviewStore]
  );

  const clearAllCampusData = useCallback(async () => {
    const ok = await requestConfirm({
      title: "Reset Workspace Data",
      message: "This resets preview/workspace data. Continue?",
      confirmLabel: "Reset",
      tone: "danger",
    });
    if (!ok) return false;
    setPreviewStore(defaultPreviewState());
    pushToast("Workspace reset.", "info");
    return true;
  }, [pushToast, requestConfirm, setPreviewStore]);

  const seedSampleData = useCallback(async () => {
    setPreviewStore(defaultPreviewState());
    pushToast("Sample data loaded.", "info");
  }, [pushToast, setPreviewStore]);

  const resetPreviewData = useCallback(() => {
    setPreviewStore(defaultPreviewState());
    pushToast("Preview data reset.", "info");
  }, [pushToast, setPreviewStore]);

  const markAttendanceBatch = useCallback(
    async (records) => {
      if (!Array.isArray(records) || records.length === 0) return;
      if (isLive) {
        const saved = await campusApi.bulkMarkAttendance(records);
        applyLiveSlice("attendance", (prev) => {
          const map = new Map(prev.map((r) => [`${r.studentId}::${r.attendanceDate}`, r]));
          for (const s of saved) map.set(`${s.studentId}::${s.attendanceDate}`, s);
          return Array.from(map.values());
        });
        broadcastPortalChange("attendance", "bulk", String(saved.length));
      } else {
        setPreviewStore((prev) => {
          const current = prev.attendance || [];
          const map = new Map(current.map((r) => [`${r.studentId}::${r.attendanceDate}`, r]));
          for (const r of records) {
            const key = `${r.studentId}::${r.attendanceDate}`;
            const existing = map.get(key);
            map.set(key, { ...existing, ...r, id: existing?.id || r.id || makeId("att") });
          }
          return { ...prev, attendance: Array.from(map.values()) };
        });
      }
      pushToast(`Saved attendance for ${records.length} students.`, "success");
    },
    [applyLiveSlice, isLive, pushToast, setPreviewStore]
  );

  return {
    saveBatch,
    deleteBatch,
    saveStudent,
    completeStudentOnboarding,
    bulkUpdateStudents,
    deleteStudent,
    bulkDeleteStudents,
    importStudentsBatch,
    saveAssignment,
    updateAssignmentSchedule,
    deleteAssignment,
    submitAssignment,
    unsubmitAssignment,
    toggleSubmissionCheck,
    evaluateSubmission,
    saveAnnouncement,
    deleteAnnouncement,
    saveForm,
    deleteForm,
    submitFormResponse,
    updateFormResponse,
    deleteFormResponse,
    saveSession,
    deleteSession,
    markNotificationRead,
    markAllNotificationsRead,
    saveSettings,
    updateStaffAdmin,
    removeStaffAdmin,
    restoreAdminBackup,
    clearAllCampusData,
    seedSampleData,
    resetPreviewData,
    markAttendanceBatch,
  };
}
