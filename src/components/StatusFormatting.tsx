import type { CameraStatus, SeverityLevel, VerificationStatus } from '../types/vision';
import { formatVerificationLabel } from '../utils/analytics';

export function SeverityText({ severity }: { severity: SeverityLevel }) {
  const styles: Record<SeverityLevel, { color: string; label: string }> = {
    P1: { color: 'text-red-700 font-semibold', label: 'P1 · Nghiêm trọng' },
    P2: { color: 'text-amber-700 font-semibold', label: 'P2 · Đáng chú ý' },
    P3: { color: 'text-blue-700 font-medium', label: 'P3 · Cần kiểm tra' },
    P4: { color: 'text-slate-600 font-medium', label: 'P4 · Thông thường' },
  };
  const cfg = styles[severity];
  return <span className={`text-xs whitespace-nowrap tabular-nums ${cfg.color}`}>{cfg.label}</span>;
}

export function VerificationText({ status }: { status: VerificationStatus }) {
  const colorMap: Record<VerificationStatus, string> = {
    unverified: 'text-red-700 font-medium',
    investigating: 'text-amber-700 font-medium',
    confirmed: 'text-slate-900 font-medium',
    false_alarm: 'text-slate-500',
    resolved: 'text-emerald-700 font-medium',
  };
  return (
    <span className={`text-xs whitespace-nowrap ${colorMap[status]}`}>
      {formatVerificationLabel(status)}
    </span>
  );
}

export function CameraStatusText({ status }: { status: CameraStatus }) {
  if (status === 'alert') {
    return <span className="text-xs font-semibold text-red-700 whitespace-nowrap">Cảnh báo P1</span>;
  }
  if (status === 'offline') {
    return <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Mất kết nối</span>;
  }
  return <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">Hoạt động</span>;
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatDateTimeVN(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
