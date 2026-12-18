/* Hublot_Cheung */
import { useAppStore } from '../store/useAppStore';

export function Toast() {
  const toast = useAppStore((s) => s.toast);
  const clearToast = useAppStore((s) => s.clearToast);
  if (!toast) return null;
  return (
    <div className={`toast toast-${toast.kind}`} onClick={() => clearToast(toast.id)}>
      {toast.message}
    </div>
  );
}
