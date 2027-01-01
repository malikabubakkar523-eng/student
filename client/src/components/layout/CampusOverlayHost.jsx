import { useCampusOverlay } from "../../context/CampusContext";
import { ConfirmDialog, PushNotificationStack, ToastContainer } from "../ui/Primitives";

export function CampusOverlayHost({
  onOpenNotification,
  showPushAlerts = false,
  showConfirm = true,
}) {
  const {
    toasts,
    dismissToast,
    confirmState,
    resolveConfirm,
    pushAlerts,
    dismissPushAlert,
  } = useCampusOverlay();

  return (
    <>
      {showPushAlerts && (
        <PushNotificationStack
          alerts={pushAlerts}
          onOpen={onOpenNotification}
          onDismiss={dismissPushAlert}
        />
      )}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      {showConfirm && (
        <ConfirmDialog
          open={Boolean(confirmState)}
          title={confirmState?.title || "Confirm Action"}
          message={confirmState?.message || "Are you sure you want to proceed?"}
          confirmLabel={confirmState?.confirmLabel}
          cancelLabel={confirmState?.cancelLabel}
          tone={confirmState?.tone}
          onConfirm={() => resolveConfirm(true)}
          onCancel={() => resolveConfirm(false)}
        />
      )}
    </>
  );
}
