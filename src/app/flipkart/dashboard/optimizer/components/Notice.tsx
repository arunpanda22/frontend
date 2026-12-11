import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";

export type NoticeTone = "success" | "warning" | "error" | "info";

// Same colour pairs as the campaign summary card (bg-*-100 / text-*-700).
const TONES: Record<NoticeTone, { box: string; Icon: typeof Info }> = {
  success: { box: "bg-green-100 text-green-700", Icon: CheckCircle2 },
  warning: { box: "bg-yellow-100 text-yellow-700", Icon: AlertTriangle },
  error: { box: "bg-red-100 text-red-700", Icon: XCircle },
  info: { box: "bg-blue-100 text-blue-700", Icon: Info },
};

/** Inline message bar: icon, text and an optional action on the right. */
export default function Notice({
  tone,
  children,
  action,
}: {
  tone: NoticeTone;
  children: ReactNode;
  action?: ReactNode;
}) {
  const { box, Icon } = TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-lg p-3 text-sm ${box}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}