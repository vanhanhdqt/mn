import { useEffect, useMemo, useState } from 'react';
import { Download, Printer, RotateCcw, Search } from 'lucide-react';
import type {
  CameraFeed,
  EventType,
  SecurityEvent,
  SeverityLevel,
  VerificationStatus,
} from '../types/vision';
import { filterSecurityEvents, serializeEventsToCsv } from '../utils/analytics';
import { SeverityText, VerificationText, formatDateTimeVN } from './StatusFormatting';

interface EventsHistoryViewProps {
  cameras: CameraFeed[];
  events: SecurityEvent[];
  onInspectEvent: (event: SecurityEvent) => void;
}

const ALL_EVENT_TYPES: EventType[] = [
  'Xâm nhập',
  'Đột nhập',
  'Tụ tập',
  'Bỏ quên đồ vật',
  'Mất đồ vật',
  'Té ngã',
  'Đánh nhau',
  'Cháy',
  'Khói',
  'Không đội mũ',
  'Không mặc áo phản quang',
  'Vượt tốc độ',
];

export function EventsHistoryView({
  cameras,
  events,
  onInspectEvent,
}: EventsHistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [cameraId, setCameraId] = useState('ALL');
  const [eventType, setEventType] = useState<EventType | 'ALL'>('ALL');
  const [severity, setSeverity] = useState<SeverityLevel | 'ALL'>('ALL');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus | 'ALL'>('ALL');
  const [shift, setShift] = useState<'all' | 'day' | 'night'>('all');

  useEffect(() => {
    if (cameraId !== 'ALL' && !cameras.some((c) => c.id === cameraId)) {
      setCameraId('ALL');
    }
  }, [cameras, cameraId]);

  const filteredEvents = useMemo(
    () =>
      filterSecurityEvents(events, {
        searchQuery,
        cameraId,
        eventType,
        severity,
        verificationStatus,
        shift,
      }),
    [events, searchQuery, cameraId, eventType, severity, verificationStatus, shift]
  );

  const resetFilters = () => {
    setSearchQuery('');
    setCameraId('ALL');
    setEventType('ALL');
    setSeverity('ALL');
    setVerificationStatus('ALL');
    setShift('all');
  };

  const handleExportCsv = () => {
    const csv = serializeEventsToCsv(filteredEvents);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ai-camera-vision-events-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Filter & Export Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[260px]">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Tìm kiếm sự kiện theo mã, camera, biển số hoặc mô tả"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã sự kiện, camera, hành lý bỏ quên, biển số..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md bg-white text-slate-900"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Xuất Excel (CSV)
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="px-3.5 py-2 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              In báo cáo (PDF)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Severity segmented filter */}
          <div
            role="group"
            aria-label="Lọc theo mức độ nguy hiểm"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-md"
          >
            {(['ALL', 'P1', 'P2', 'P3', 'P4'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSeverity(lvl)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  severity === lvl
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl === 'ALL' ? 'Tất cả mức' : lvl}
              </button>
            ))}
          </div>

          <select
            aria-label="Lọc theo camera"
            value={cameraId}
            onChange={(e) => setCameraId(e.target.value)}
            className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900"
          >
            <option value="ALL">Tất cả camera</option>
            {cameras.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} · {c.zoneLabel}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo loại sự kiện"
            value={eventType}
            onChange={(e) => setEventType(e.target.value as EventType | 'ALL')}
            className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900"
          >
            <option value="ALL">Tất cả loại sự kiện</option>
            {ALL_EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo trạng thái xác minh"
            value={verificationStatus}
            onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus | 'ALL')}
            className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="unverified">Chưa xác minh</option>
            <option value="investigating">Đang xử lý</option>
            <option value="confirmed">Đã xác nhận</option>
            <option value="false_alarm">Cảnh báo giả</option>
            <option value="resolved">Đã đóng</option>
          </select>

          <select
            aria-label="Lọc theo ca trực"
            value={shift}
            onChange={(e) => setShift(e.target.value as 'all' | 'day' | 'night')}
            className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900"
          >
            <option value="all">Cả ngày & Ca đêm</option>
            <option value="day">Ca ngày (06:00–22:00)</option>
            <option value="night">Ca đêm (22:00–06:00)</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1 px-2 py-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Đặt lại
          </button>
        </div>
      </div>

      {/* Results Summary */}
      <div className="flex items-center justify-between text-xs text-slate-600 px-1">
        <span>
          Hiển thị <strong className="font-mono tabular-nums text-slate-900">{filteredEvents.length}</strong>{' '}
          / {events.length} sự kiện đã ghi nhận
        </span>
        <span>Nhấp vào dòng sự kiện để xem video bằng chứng và xác minh xử lý</span>
      </div>

      {/* High-Density Evidence Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filteredEvents.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">
              Không tìm thấy sự kiện khớp với bộ lọc hiện tại
            </p>
            <p className="text-xs text-slate-500">
              Thử nới lỏng từ khóa tìm kiếm hoặc đặt lại bộ lọc mức độ và thời gian.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-3.5 py-2 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-3 whitespace-nowrap">Mã sự kiện</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Thời gian</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Camera</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Sự kiện</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Mức độ</th>
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Tin cậy</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Trạng thái</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Người xử lý</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap no-print">Xử lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEvents.map((ev) => (
                  <tr
                    key={ev.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono text-slate-900 whitespace-nowrap">
                      {ev.id}
                    </td>
                    <td className="py-2.5 px-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDateTimeVN(ev.timestamp)}
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <div className="font-mono text-slate-900">{ev.cameraId}</div>
                      <div className="text-[11px] text-slate-500">{ev.zoneLabel}</div>
                    </td>
                    <td className="py-2.5 px-2.5">
                      <div className="font-medium text-slate-900 whitespace-nowrap">{ev.eventType}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[170px]">
                        {ev.description}
                      </div>
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <SeverityText severity={ev.severity} />
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {ev.confidence.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <VerificationText status={ev.verificationStatus} />
                    </td>
                    <td className="py-2.5 px-2.5 text-slate-700 whitespace-nowrap">
                      {ev.handlerName || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap no-print">
                      <button
                        type="button"
                        onClick={() => onInspectEvent(ev)}
                        aria-label={`Xem bằng chứng sự kiện ${ev.id}`}
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                      >
                        Xác minh
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
