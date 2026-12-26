import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Eye, MapPin, ShieldAlert } from 'lucide-react';
import type {
  CameraFeed,
  FacilityMapZoneRect,
  HourlyTrafficPoint,
  NavigationTab,
  ScenarioId,
  SecurityEvent,
} from '../types/vision';
import {
  computeDashboardKPIs,
  computeSeverityBreakdown,
  computeTopAlertCameras,
  computeTopEventTypes,
} from '../utils/analytics';
import { AIRPORT_DEMO_STEPS, type AirportDemoStep } from '../data/airportScenario';
import {
  CameraStatusText,
  SeverityText,
  VerificationText,
  formatDateTimeVN,
} from './StatusFormatting';

interface OverviewDashboardProps {
  scenarioId: ScenarioId;
  cameras: CameraFeed[];
  events: SecurityEvent[];
  mapZones: FacilityMapZoneRect[];
  hourlySeries: HourlyTrafficPoint[];
  weeklySeries: HourlyTrafficPoint[];
  monthlySeries: HourlyTrafficPoint[];
  onNavigate: (tab: NavigationTab) => void;
  onInspectCamera: (cameraId: string) => void;
  onInspectEvent: (event: SecurityEvent) => void;
  onRunAirportDemoStep: (step: AirportDemoStep) => void;
}

type TimeRangeKey = '24h' | '7d' | '30d';

export function OverviewDashboard({
  scenarioId,
  cameras,
  events,
  mapZones,
  hourlySeries,
  weeklySeries,
  monthlySeries,
  onNavigate,
  onInspectCamera,
  onInspectEvent,
  onRunAirportDemoStep,
}: OverviewDashboardProps) {
  const [selectedMapCamId, setSelectedMapCamId] = useState<string>(
    cameras.find((c) => c.status === 'alert')?.id ?? cameras[0]?.id ?? ''
  );
  const [timeRange, setTimeRange] = useState<TimeRangeKey>('24h');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedMapCamId(cameras.find((c) => c.status === 'alert')?.id ?? cameras[0]?.id ?? '');
  }, [scenarioId, cameras]);

  const kpis = useMemo(() => computeDashboardKPIs(cameras, events), [cameras, events]);
  const severityBreakdown = useMemo(() => computeSeverityBreakdown(events), [events]);
  const topEventTypes = useMemo(() => computeTopEventTypes(events, 5), [events]);
  const topAlertCameras = useMemo(
    () => computeTopAlertCameras(cameras, events).slice(0, 5),
    [cameras, events]
  );

  const priorityEvents = useMemo(
    () =>
      events
        .filter((e) => e.verificationStatus === 'unverified' || e.verificationStatus === 'investigating')
        .slice(0, 5),
    [events]
  );

  const selectedMapCamera = useMemo(
    () => cameras.find((c) => c.id === selectedMapCamId) ?? cameras[0],
    [cameras, selectedMapCamId]
  );

  const chartSeries: HourlyTrafficPoint[] = useMemo(() => {
    if (timeRange === '7d') return weeklySeries;
    if (timeRange === '30d') return monthlySeries;
    return hourlySeries;
  }, [timeRange, hourlySeries, weeklySeries, monthlySeries]);

  const maxPeople = useMemo(
    () => Math.max(...chartSeries.map((p) => p.people), 10),
    [chartSeries]
  );
  const maxAnomalies = useMemo(
    () => Math.max(...chartSeries.map((p) => p.anomalies), 4),
    [chartSeries]
  );

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <section aria-label="Chỉ số vận hành tổng quan" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Tổng số camera</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
              {kpis.totalCameras}
            </span>
            <span className="text-xs text-slate-600 tabular-nums">
              <span className="text-emerald-700 font-medium">{kpis.onlineCameras} hoạt động</span>
              {' · '}
              <span className={kpis.offlineCameras > 0 ? 'text-red-700 font-medium' : 'text-slate-500'}>
                {kpis.offlineCameras} mất kết nối
              </span>
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="whitespace-nowrap">Lưu lượng</span>
            <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap">
              {kpis.totalPeopleToday.toLocaleString('vi-VN')} người · {kpis.totalVehiclesToday} xe
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Tổng sự kiện hôm nay</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
              {kpis.totalEventsToday}
            </span>
            <span className="text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
              Tin cậy TB {kpis.avgConfidence.toFixed(2)}
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="whitespace-nowrap">Bằng chứng số</span>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="text-blue-700 hover:text-blue-900 font-medium whitespace-nowrap"
            >
              Xem lịch sử
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Sự kiện nghiêm trọng (P1/P2)</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
              {kpis.criticalEventsCount}
            </span>
            <span className="text-xs text-amber-700 font-medium tabular-nums whitespace-nowrap">
              {events.filter((e) => e.severity === 'P1').length} mức P1 tức thời
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="whitespace-nowrap">
              {scenarioId === 'airport' ? 'Hành lý & Airside' : 'Vùng cấm & PPE'}
            </span>
            <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap">
              {Math.round((kpis.criticalEventsCount / Math.max(kpis.totalEventsToday, 1)) * 100)}% sự kiện
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Cảnh báo chưa xử lý</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              data-testid="kpi-unverified-count"
              className={`font-display text-3xl font-bold tabular-nums ${
                kpis.unverifiedEventsCount > 0 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {kpis.unverifiedEventsCount}
            </span>
            <span className="text-xs text-slate-600 whitespace-nowrap">Chờ xác minh</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="whitespace-nowrap">Tỷ lệ đã xử lý</span>
            <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap">
              {Math.round(
                ((events.length - kpis.unverifiedEventsCount) / Math.max(events.length, 1)) * 100
              )}
              %
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Airport Demo A-Z Playbook Strip */}
      {scenarioId === 'airport' && (
        <section
          aria-label="Lộ trình demo an ninh sân bay từ A đến Z"
          className="bg-white border border-slate-200 rounded-lg p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Lộ trình Demo An ninh Sân bay từ A–Z
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Thực hành tuần tự 5 bước từ thiết lập quy tắc sân bay đến xác minh bằng chứng và hỏi Trợ lý AI
              </p>
            </div>
            <span className="text-xs font-mono text-slate-600">5 bước tương tác</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {AIRPORT_DEMO_STEPS.map((step) => (
              <div
                key={step.stepNumber}
                className="border border-slate-200 rounded-md p-3.5 bg-slate-50 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-[11px] font-mono font-semibold text-blue-700">
                    Bước {step.stepNumber}
                  </div>
                  <div className="text-xs font-semibold text-slate-900">{step.title}</div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{step.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onRunAirportDemoStep(step)}
                  className="w-full py-1.5 px-2.5 rounded border border-slate-300 bg-white text-xs font-medium text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  {step.actionLabel}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Spatial Map + Priority Triage Queue */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                {scenarioId === 'airport'
                  ? 'Bản đồ camera Nhà ga & Khu bay (Airside)'
                  : 'Bản đồ vị trí & trạng thái camera'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Chọn điểm camera trên sơ đồ mặt bằng để kiểm tra luồng và cảnh báo tại chỗ
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                Hoạt động
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs bg-red-600" />
                Cảnh báo P1
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-xs bg-slate-400" />
                Mất kết nối
              </span>
            </div>
          </div>

          <div className="relative w-full aspect-[16/9] bg-slate-50 border border-slate-200 rounded-md overflow-hidden">
            <svg
              viewBox="0 0 100 64"
              className="w-full h-full select-none"
              role="img"
              aria-label="Sơ đồ bố trí camera trong khu vực giám sát"
            >
              <defs>
                <pattern id="facility-grid" width="8" height="8" patternUnits="userSpaceOnUse">
                  <path d="M 8 0 L 0 0 0 8" fill="none" stroke="#e2e8f0" strokeWidth="0.25" />
                </pattern>
              </defs>
              <rect width="100" height="64" fill="url(#facility-grid)" />

              {/* Perimeter boundary */}
              <rect
                x="4"
                y="4"
                width="92"
                height="56"
                fill="none"
                stroke="#94a3b8"
                strokeWidth="0.4"
                strokeDasharray="1.5 1"
              />

              {/* Scenario Zone Rectangles */}
              {mapZones.map((zone) => (
                <g key={zone.label}>
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.w}
                    height={zone.h}
                    rx="1"
                    fill="#ffffff"
                    stroke="#cbd5e1"
                    strokeWidth="0.4"
                  />
                  <text
                    x={zone.x + 2}
                    y={zone.y + 4.5}
                    fontSize="2.2"
                    fontWeight="600"
                    fill="#475569"
                  >
                    {zone.label}
                  </text>
                </g>
              ))}

              {/* Camera nodes */}
              {cameras.map((cam) => {
                const cx = cam.mapCoords.x;
                const cy = (cam.mapCoords.y / 100) * 60 + 2;
                const isSelected = selectedMapCamera?.id === cam.id;
                const fill =
                  cam.status === 'alert'
                    ? '#dc2626'
                    : cam.status === 'offline'
                    ? '#94a3b8'
                    : '#16a34a';
                const rad = (cam.mapCoords.angle * Math.PI) / 180;
                const fovLen = 7;
                const spread = 0.42;
                const x1 = cx + Math.cos(rad - spread) * fovLen;
                const y1 = cy + Math.sin(rad - spread) * fovLen;
                const x2 = cx + Math.cos(rad + spread) * fovLen;
                const y2 = cy + Math.sin(rad + spread) * fovLen;

                return (
                  <g
                    key={cam.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedMapCamId(cam.id)}
                  >
                    {cam.status !== 'offline' && (
                      <polygon
                        points={`${cx},${cy} ${x1},${y1} ${x2},${y2}`}
                        fill={fill}
                        fillOpacity={isSelected ? 0.25 : 0.12}
                      />
                    )}
                    {isSelected && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="3.2"
                        fill="none"
                        stroke="#1d4ed8"
                        strokeWidth="0.55"
                      />
                    )}
                    <circle cx={cx} cy={cy} r="1.9" fill={fill} stroke="#ffffff" strokeWidth="0.45" />
                    <text
                      x={cx}
                      y={cy + 4.3}
                      textAnchor="middle"
                      fontSize="2.1"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight={isSelected ? '700' : '500'}
                      fill={isSelected ? '#0f172a' : '#475569'}
                    >
                      {cam.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {selectedMapCamera && (
            <div className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-12 w-20 rounded overflow-hidden bg-slate-900 shrink-0 border border-slate-200">
                  <img
                    src={selectedMapCamera.imageUrl}
                    alt={selectedMapCamera.name}
                    referrerPolicy="no-referrer"
                    className={`h-full w-full object-cover ${
                      selectedMapCamera.status === 'offline' ? 'opacity-40 grayscale' : ''
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <span className="font-mono text-xs text-slate-600">{selectedMapCamera.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{selectedMapCamera.name}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {selectedMapCamera.location}
                    </span>
                    <span aria-hidden="true">·</span>
                    <CameraStatusText status={selectedMapCamera.status} />
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{selectedMapCamera.resolution}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onInspectCamera(selectedMapCamera.id)}
                className="px-3.5 py-2 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Mở luồng trực tiếp
              </button>
            </div>
          )}
        </div>

        {/* Priority Triage Queue */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Cảnh báo cần xác minh
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ưu tiên sự kiện P1/P2 đang chờ điều hành viên kiểm tra bằng chứng
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="text-xs font-medium text-blue-700 hover:text-blue-900 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Tất cả
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {priorityEvents.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 border border-dashed border-slate-200 rounded-md">
              <ShieldAlert className="h-6 w-6 text-emerald-600 mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-900">Tất cả cảnh báo đã được xác minh</p>
              <p className="text-xs text-slate-500 mt-1">
                Không còn sự kiện nghi vấn tồn đọng trong hàng đợi.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 flex-1">
              {priorityEvents.map((ev) => (
                <div key={ev.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityText severity={ev.severity} />
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-xs font-mono text-slate-600 tabular-nums">{ev.cameraId}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {formatDateTimeVN(ev.timestamp)}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {ev.eventType} — {ev.zoneLabel}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <VerificationText status={ev.verificationStatus} />
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Tin cậy {ev.confidence.toFixed(2)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectEvent(ev)}
                    className="px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    Xác minh
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Deep Data Analytics Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Phân tích lưu lượng & xu hướng bất thường
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Thống kê đối tượng di chuyển kết hợp tần suất cảnh báo theo chu kỳ
              </p>
            </div>
            <div
              role="group"
              aria-label="Chọn chu kỳ thống kê"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-md"
            >
              {(
                [
                  { id: '24h', label: 'Hôm nay' },
                  { id: '7d', label: '7 ngày' },
                  { id: '30d', label: '30 ngày' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTimeRange(tab.id)}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    timeRange === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <svg
              viewBox="0 0 640 220"
              className="w-full h-56 overflow-visible"
              role="img"
              aria-label="Biểu đồ lưu lượng người, phương tiện và sự kiện bất thường"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
                const y = 180 - frac * 150;
                return (
                  <g key={idx}>
                    <line x1="40" y1={y} x2="620" y2={y} stroke="#f1f5f9" strokeWidth="1" />
                    <text
                      x="32"
                      y={y + 3}
                      textAnchor="end"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                      fill="#94a3b8"
                    >
                      {Math.round(maxPeople * frac)}
                    </text>
                  </g>
                );
              })}

              {chartSeries.map((pt, idx) => {
                const slotW = 580 / chartSeries.length;
                const xCenter = 40 + slotW * idx + slotW / 2;
                const peopleH = (pt.people / maxPeople) * 145;
                const vehH = (pt.vehicles / maxPeople) * 145;
                const barW = Math.min(16, slotW * 0.28);

                return (
                  <g
                    key={pt.label}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={xCenter - slotW / 2}
                      y="20"
                      width={slotW}
                      height="165"
                      fill={hoveredIdx === idx ? '#f8fafc' : 'transparent'}
                    />
                    <rect
                      x={xCenter - barW - 1}
                      y={180 - peopleH}
                      width={barW}
                      height={Math.max(peopleH, 2)}
                      rx="2"
                      fill="#0f172a"
                    />
                    <rect
                      x={xCenter + 1}
                      y={180 - vehH}
                      width={barW}
                      height={Math.max(vehH, 2)}
                      rx="2"
                      fill="#3b82f6"
                    />
                    <text
                      x={xCenter}
                      y="198"
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                      fill="#64748b"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}

              <polyline
                fill="none"
                stroke="#dc2626"
                strokeWidth="2"
                points={chartSeries
                  .map((pt, idx) => {
                    const slotW = 580 / chartSeries.length;
                    const xCenter = 40 + slotW * idx + slotW / 2;
                    const y = 180 - (pt.anomalies / maxAnomalies) * 135;
                    return `${xCenter},${y}`;
                  })
                  .join(' ')}
              />
              {chartSeries.map((pt, idx) => {
                const slotW = 580 / chartSeries.length;
                const xCenter = 40 + slotW * idx + slotW / 2;
                const y = 180 - (pt.anomalies / maxAnomalies) * 135;
                return (
                  <circle
                    key={`dot-${pt.label}`}
                    cx={xCenter}
                    cy={y}
                    r={hoveredIdx === idx ? 4.5 : 3}
                    fill="#dc2626"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                );
              })}
            </svg>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <div className="flex items-center gap-5">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-slate-900" />
                  Lượt người
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-blue-500" />
                  Phương tiện
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
                  Sự kiện bất thường
                </span>
              </div>
              {hoveredIdx !== null && chartSeries[hoveredIdx] && (
                <span className="font-mono tabular-nums text-slate-900">
                  {chartSeries[hoveredIdx].label}: {chartSeries[hoveredIdx].people} người ·{' '}
                  {chartSeries[hoveredIdx].vehicles} xe · {chartSeries[hoveredIdx].anomalies} bất thường
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Phân cấp cảnh báo & Camera trọng điểm
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tỷ trọng mức độ P1–P4 và nhóm hành vi xuất hiện nhiều nhất
            </p>
          </div>

          <div className="space-y-2.5">
            {severityBreakdown.map((item) => {
              const barColor =
                item.key === 'P1'
                  ? 'bg-red-600'
                  : item.key === 'P2'
                  ? 'bg-amber-500'
                  : item.key === 'P3'
                  ? 'bg-blue-600'
                  : 'bg-slate-400';
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 font-medium">{item.label}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {item.count} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                    <div
                      className={`h-full ${barColor}`}
                      style={{ width: `${Math.max(item.percentage, item.count > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4">
            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2">Loại sự kiện phổ biến</h3>
              <ul className="space-y-1.5 text-xs">
                {topEventTypes.map((et) => (
                  <li key={et.key} className="flex items-center justify-between gap-2">
                    <span className="text-slate-600 truncate">{et.label}</span>
                    <span className="font-mono tabular-nums text-slate-900 font-medium">
                      {et.count}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2">Camera nhiều cảnh báo</h3>
              <ul className="space-y-1.5 text-xs">
                {topAlertCameras.map((cam) => (
                  <li key={cam.cameraId} className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectCamera(cam.cameraId)}
                      className="text-left text-blue-700 hover:underline font-mono truncate"
                    >
                      {cam.cameraId}
                    </button>
                    <span className="font-mono tabular-nums text-slate-900 font-medium">
                      {cam.eventCount} sự kiện
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
