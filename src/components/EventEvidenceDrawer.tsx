import { useEffect, useState } from 'react';
import { Pause, Play, ShieldCheck, X } from 'lucide-react';
import type { SecurityEvent, VerificationStatus } from '../types/vision';
import { SeverityText, VerificationText, formatDateTimeVN } from './StatusFormatting';

interface EventEvidenceDrawerProps {
  event: SecurityEvent | null;
  onClose: () => void;
  onVerifyEvent: (payload: {
    eventId: string;
    verificationStatus: VerificationStatus;
    handlerName: string;
    resolutionResult: string;
  }) => void;
}

export function EventEvidenceDrawer({
  event,
  onClose,
  onVerifyEvent,
}: EventEvidenceDrawerProps) {
  const [status, setStatus] = useState<VerificationStatus>('confirmed');
  const [handlerName, setHandlerName] = useState('');
  const [resolutionResult, setResolutionResult] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [playbackSec, setPlaybackSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!event) return;
    setStatus(event.verificationStatus === 'unverified' ? 'confirmed' : event.verificationStatus);
    setHandlerName(event.handlerName || '');
    setResolutionResult(event.resolutionResult || '');
    setFormError(null);
    setPlaybackSec(event.videoTriggerOffsetSec);
    setIsPlaying(false);
  }, [event]);

  useEffect(() => {
    if (!isPlaying || !event) return;
    const timer = setInterval(() => {
      setPlaybackSec((prev) => {
        if (prev >= event.videoClipDurationSec) {
          setIsPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, 600);
    return () => clearInterval(timer);
  }, [isPlaying, event]);

  if (!event) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handlerName.trim()) {
      setFormError('Vui lòng nhập họ tên người xác minh xử lý sự kiện.');
      return;
    }
    if (!resolutionResult.trim()) {
      setFormError('Vui lòng ghi nhận kết quả xác minh hoặc lý do khiếu nại.');
      return;
    }
    setFormError(null);
    onVerifyEvent({
      eventId: event.id,
      verificationStatus: status,
      handlerName: handlerName.trim(),
      resolutionResult: resolutionResult.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-drawer-title"
    >
      <div className="relative w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
              <span>{event.id}</span>
              <span aria-hidden="true">·</span>
              <span>{event.cameraId}</span>
              <span aria-hidden="true">·</span>
              <span>{formatDateTimeVN(event.timestamp)}</span>
            </div>
            <h2 id="evidence-drawer-title" className="font-display text-lg font-semibold text-slate-900 mt-0.5">
              Hồ sơ bằng chứng & Xác minh sự kiện
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hồ sơ bằng chứng"
            className="p-2 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {/* Evidence Snapshot + Simulated Video Clip Scrubber */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-medium text-slate-900">Ảnh & Video trích đoạn bằng chứng</span>
              <span className="font-mono tabular-nums">
                Độ tin cậy AI: {event.confidence.toFixed(2)}
              </span>
            </div>

            <div className="relative aspect-video bg-slate-950 rounded-md overflow-hidden border border-slate-200">
              <img
                src={event.snapshotUrl}
                alt={`Bằng chứng sự kiện ${event.id}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {event.highlightBox && (
                <div
                  style={{
                    left: `${event.highlightBox.x}%`,
                    top: `${event.highlightBox.y}%`,
                    width: `${event.highlightBox.w}%`,
                    height: `${event.highlightBox.h}%`,
                  }}
                  className="absolute border-2 border-red-500 bg-red-500/10 pointer-events-none"
                >
                  <span className="absolute -top-5 left-0 bg-red-600 text-white text-[10px] font-mono px-1.5 py-0.5 whitespace-nowrap">
                    {event.highlightBox.label}
                  </span>
                </div>
              )}
              <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-white bg-black/60 px-2.5 py-1 rounded">
                <span>
                  {event.cameraId} · {event.zoneLabel}
                </span>
                <span className="tabular-nums">
                  Clip 00:{String(playbackSec).padStart(2, '0')} / 00:
                  {String(event.videoClipDurationSec).padStart(2, '0')}
                </span>
              </div>
            </div>

            {/* Video clip timeline bar */}
            <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Tạm dừng đoạn trích video' : 'Phát đoạn trích video'}
                className="p-1.5 rounded bg-slate-900 text-white hover:bg-slate-800 shrink-0"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <div className="flex-1 space-y-1">
                <input
                  type="range"
                  aria-label="Thanh tua đoạn trích video bằng chứng"
                  min={0}
                  max={event.videoClipDurationSec}
                  value={playbackSec}
                  onChange={(e) => setPlaybackSec(Number(e.target.value))}
                  className="w-full accent-slate-900 cursor-pointer"
                />
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                  <span>Bắt đầu clip</span>
                  <span className="text-red-700 font-medium">
                    Điểm kích hoạt cảnh báo: {event.videoTriggerOffsetSec}s
                  </span>
                  <span>{event.videoClipDurationSec}s</span>
                </div>
              </div>
            </div>
          </div>

          {/* 10 Required Metadata Attributes (Section 8) */}
          <div className="border border-slate-200 rounded-md divide-y divide-slate-100 text-xs">
            <div className="grid grid-cols-3 px-4 py-2.5">
              <span className="text-slate-500">Loại sự kiện & Mức độ</span>
              <div className="col-span-2 flex items-center gap-2">
                <span className="font-semibold text-slate-900">{event.eventType}</span>
                <span aria-hidden="true">·</span>
                <SeverityText severity={event.severity} />
              </div>
            </div>
            <div className="grid grid-cols-3 px-4 py-2.5">
              <span className="text-slate-500">Camera & Quy tắc</span>
              <div className="col-span-2 text-slate-900">
                {event.cameraName} (<span className="font-mono">{event.ruleApplied}</span>)
              </div>
            </div>
            <div className="grid grid-cols-3 px-4 py-2.5">
              <span className="text-slate-500">Đối tượng phát hiện</span>
              <div className="col-span-2 text-slate-900">{event.detectedObjects.join(', ')}</div>
            </div>
            <div className="grid grid-cols-3 px-4 py-2.5">
              <span className="text-slate-500">Mô tả sự kiện</span>
              <div className="col-span-2 text-slate-800 leading-relaxed">{event.description}</div>
            </div>
            <div className="grid grid-cols-3 px-4 py-2.5">
              <span className="text-slate-500">Trạng thái hiện tại</span>
              <div className="col-span-2 flex items-center gap-2">
                <VerificationText status={event.verificationStatus} />
                {event.handlerName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-700">Người xử lý: {event.handlerName}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Human Verification & Governance Form */}
          <form onSubmit={handleSubmit} className="border border-slate-200 rounded-md p-4 space-y-4 bg-slate-50">
            <div className="flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Xác minh & Xử lý của điều hành viên
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Theo nguyên tắc quản trị: AI chỉ tạo cảnh báo nghi vấn, không mặc nhiên kết luận vi phạm.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="verify-status-select" className="block text-xs font-medium text-slate-700 mb-1">
                  Kết luận xác minh
                </label>
                <select
                  id="verify-status-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as VerificationStatus)}
                  className="w-full text-xs border border-slate-300 rounded-md px-2.5 py-2 bg-white text-slate-900"
                >
                  <option value="investigating">Đang xử lý / Kiểm tra thực địa</option>
                  <option value="confirmed">Đã xác nhận vi phạm</option>
                  <option value="false_alarm">Cảnh báo giả (False Alarm)</option>
                  <option value="resolved">Đã đóng sự cố</option>
                </select>
              </div>
              <div>
                <label htmlFor="verify-handler-input" className="block text-xs font-medium text-slate-700 mb-1">
                  Người xử lý
                </label>
                <input
                  id="verify-handler-input"
                  type="text"
                  value={handlerName}
                  onChange={(e) => setHandlerName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn Minh"
                  className="w-full text-xs border border-slate-300 rounded-md px-2.5 py-2 bg-white text-slate-900"
                />
              </div>
            </div>

            <div>
              <label htmlFor="verify-note-textarea" className="block text-xs font-medium text-slate-700 mb-1">
                Kết quả xử lý / Ghi chú đối chiếu
              </label>
              <textarea
                id="verify-note-textarea"
                rows={3}
                value={resolutionResult}
                onChange={(e) => setResolutionResult(e.target.value)}
                placeholder="Ghi rõ kết quả kiểm tra tại hiện trường hoặc phản hồi khiếu nại..."
                className="w-full text-xs border border-slate-300 rounded-md px-2.5 py-2 bg-white text-slate-900"
              />
            </div>

            {formError && (
              <div role="alert" className="text-xs text-red-700 font-medium">
                {formError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
              >
                Lưu xác minh
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
