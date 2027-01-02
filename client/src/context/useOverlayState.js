import { useCallback, useRef, useState } from "react";
function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
function useOverlayState() {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [pushAlerts, setPushAlerts] = useState([]);
  const [browserPushStatus, setBrowserPushStatus] = useState(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return window.Notification.permission;
  });
  const confirmResolverRef = useRef(null);
  const clickHandlerRef = useRef(null);
  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const pushToast = useCallback((title, variant = "info") => {
    const id = makeId("toast");
    setToasts((prev) => [...prev.slice(-3), { id, title, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);
  const requestConfirm = useCallback((options) => {
    return new Promise((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmState(options);
    });
  }, []);
  const resolveConfirm = useCallback((confirmed) => {
    const fn = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setConfirmState(null);
    fn?.(confirmed);
  }, []);
  const dismissPushAlert = useCallback((id) => {
    setPushAlerts((prev) => prev.filter((p) => p.id !== id));
  }, []);
  const pushNotificationAlert = useCallback((notif) => {
    if (!notif?.id) return;
    setPushAlerts((prev) => {
      if (prev.some((p) => p.id === notif.id)) return prev;
      return [notif, ...prev].slice(0, 4);
    });
    window.setTimeout(() => {
      setPushAlerts((prev) => prev.filter((p) => p.id !== notif.id));
    }, 8000);
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "granted" &&
      document.hidden
    ) {
      try {
        const nativeNotif = new window.Notification(notif.title || "SMIT Edu Update", {
          body: notif.message || ""
        });
        nativeNotif.onclick = () => {
          window.focus();
          clickHandlerRef.current?.(notif);
          nativeNotif.close();
        };
      } catch {
      }
    }
  }, []);
  const requestBrowserPushPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    const perm = await window.Notification.requestPermission();
    setBrowserPushStatus(perm);
    return perm;
  }, []);
  const registerNotificationClickHandler = useCallback(
    (handler) => {
      clickHandlerRef.current = handler;
      return () => {
        if (clickHandlerRef.current === handler) clickHandlerRef.current = null;
      };
    },
    []
  );
  return {
    toasts,
    dismissToast,
    pushToast,
    confirmState,
    requestConfirm,
    resolveConfirm,
    pushAlerts,
    setPushAlerts,
    dismissPushAlert,
    pushNotificationAlert,
    browserPushStatus,
    requestBrowserPushPermission,
    registerNotificationClickHandler
  };
}
export {
  makeId,
  useOverlayState
};
