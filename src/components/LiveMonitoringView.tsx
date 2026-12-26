import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  Grid2x2,
  Grid3x3,
  Layers,
  ScanSearch,
  Sparkles,
  Square,
} from 'lucide-react';
import type {
  AIModuleId,
  CameraFeed,
  EventType,
  FacilityZoneId,
  FrameVisionAnalysis,
  SeverityLevel,
} from '../types/vision';
import { AI_MODULE_CATALOG } from '../data/seedData';
import { getScenarioZoneOptions } from '../utils/analytics';
import { CameraStatusText } from './StatusFormatting';

interface LiveMonitoringViewProps {
  cameras: CameraFeed[];
  selectedCameraId: string;
  onSelectCamera: (cameraId: string) => void;
  onToggleCameraModule: (cameraId: string, moduleId: AIModuleId) => void;
  onUpdateRoiPolygon: (cameraId: string, points: Array<{ x: number; y: number }>) => void;
  onCaptureManualEvent: (payload: {
    camera: CameraFeed;
    eventType: EventType;
    severity: SeverityLevel;
    description: string;
  }) => void;
}

type GridLayout = '1x1' | '2x2' | '3x2';

export function LiveMonitoringView({
  cameras,
  selectedCameraId,
  onSelectCamera,
  onToggleCameraModule,
  onUpdateRoiPolygon,
  onCaptureManualEvent,
}: LiveMonitoringViewProps) {
  const [layout, setLayout] = useState<GridLayout>('2x2');
  const [zoneFilter, setZoneFilter] = useState<FacilityZoneId | 'ALL'>('ALL');
  const [showOverlayBoxes, setShowOverlayBoxes] = useState(true);
  const [showRoiZone, setShowRoiZone] = useState(true);
  const [isEditingRoi, setIsEditingRoi] = useState(false);
  const [draftEventType, setDraftEventType] = useState<EventType>('Xâm nhập');
  const [draftSeverity, setDraftSeverity] = useState<SeverityLevel>('P2');
  const [captureFeedback, setCaptureFeedback] = useState<string | null>(null);

  const [visionLoading, setVisionLoading] = useState(false);
  const [visionError, setVisionError] = useState<string | null>(null);
  const [visionResult, setVisionResult] = useState<FrameVisionAnalysis | null>(null);

  const zoneOptions = useMemo(() => getScenarioZoneOptions(cameras), [cameras]);

  useEffect(() => {
    if (zoneFilter !== 'ALL' && !zoneOptions.some((z) => z.zone === zoneFilter)) {
      setZoneFilter('ALL');
    }
  }, [zoneOptions, zoneFilter]);

  const filteredCameras = useMemo(() => {
    if (zoneFilter === 'ALL') return cameras;
    return cameras.filter((c) => c.zone === zoneFilter);
  }, [cameras, zoneFilter]);

  const focusedCamera = useMemo(
    () => cameras.find((c) => c.id === selectedCameraId) ?? filteredCameras[0] ?? cameras[0],
    [cameras, filteredCameras, selectedCameraId]
  );

  useEffect(() => {
    setVisionResult(null);
    setVisionError(null);
  }, [focusedCamera?.id]);

  const visibleGridCameras = useMemo(() => {
    const limit = layout === '1x1' ? 1 : layout === '2x2' ? 4 : 6;
    if (layout === '1x1' && focusedCamera) {
      return [focusedCamera];
    }
    const list = filteredCameras.slice(0, limit);
    if (focusedCamera && !list.some((c) => c.id === focusedCamera.id) && list.length > 0) {
      return [focusedCamera, ...list.slice(0, limit - 1)];
    }
    return list;
  }, [filteredCameras, focusedCamera, layout]);

  const getVisibleDetections = (cam: CameraFeed) => {
    if (cam.status === 'offline' || !showOverlayBoxes) return [];
    return cam.detections.filter((det) =>
      det.requiredModules.some((m) => cam.enabledModules.includes(m))
    );
  };

  const handleRoiCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isEditingRoi || !focusedCamera) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    const current = focusedCamera.roiPolygon;
    const next = current.length >= 4 ? [{ x, y }] : [...current, { x, y }];
    onUpdateRoiPolygon(focusedCamera.id, next);
  };

  const handleAnalyzeFrame = async () => {
    if (!focusedCamera || focusedCamera.status === 'offline') return;
    setVisionLoading(true);
    setVisionError(null);
    setVisionResult(null);

    try {
      const res = await fetch('/api/vision/analyze-frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cameraId: focusedCamera.id,
          cameraName: focusedCamera.name,
          zoneLabel: focusedCamera.zoneLabel,
          imageUrl: focusedCamera.imageUrl,
          activeModules: focusedCamera.enabledModules,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVisionError(data.error || 'Không thể phân tích khung hình.');
      } else {
        setVisionResult(data as FrameVisionAnalysis);
      }
    } catch {
      setVisionError('Lỗi kết nối máy chủ khi phân tích khung hình.');
    } finally {
      setVisionLoading(false);
    }
  };

  const handleQuickRecordEvent = () => {
    if (!focusedCamera) return;
    onCaptureManualEvent({
      camera: focusedCamera,
      eventType: draftEventType,
      severity: draftSeverity,
      description: `Sự kiện "${draftEventType}" ghi nhận trực tiếp từ luồng ${focusedCamera.id} (${focusedCamera.zoneLabel}) qua kiểm tra điều hành viên.`,
    });
    setCaptureFeedback(`Đã lưu bằng chứng ${draftEventType} từ ${focusedCamera.id} vào Lịch sử.`);
    setTimeout(() => setCaptureFeedback(null), 4000);
  };

  const gridClass =
    layout === '1x1'
      ? 'grid-cols-1'
      : layout === '2x2'
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';

  return (
    <div className="space-y-5">
      {/* Control Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="live-zone-filter" className="text-xs font-medium text-slate-600">
              Khu vực
            </label>
            <select
              id="live-zone-filter"
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value as FacilityZoneId | 'ALL')}
              className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-900"
            >
              <option value="ALL">Tất cả khu vực ({cameras.length})</option>
              {zoneOptions.map((opt) => (
                <option key={opt.zone} value={opt.zone}>
                  {opt.zoneLabel} ({opt.count})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowOverlayBoxes((v) => !v)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              showOverlayBoxes
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <ScanSearch className="h-3.5 w-3.5" aria-hidden="true" />
            Khung nhận diện AI
          </button>

          <button
            type="button"
            onClick={() => setShowRoiZone((v) => !v)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              showRoiZone
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Vùng giám sát (ROI)
          </button>
        </div>

        <div
          role="group"
          aria-label="Chế độ hiển thị lưới camera"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-md"
        >
          <button
            type="button"
            onClick={() => setLayout('1x1')}
            className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
              layout === '1x1' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
            1×1
          </button>
          <button
            type="button"
            onClick={() => setLayout('2x2')}
            className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
              layout === '2x2' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
            2×2
          </button>
          <button
            type="button"
            onClick={() => setLayout('3x2')}
            className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
              layout === '3x2' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
            3×2
          </button>
        </div>
      </div>

      {/* Main Split: Multi-Camera Grid + Active Camera AI Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className={`xl:col-span-8 grid ${gridClass} gap-4`}>
          {visibleGridCameras.map((cam) => {
            const isSelected = focusedCamera?.id === cam.id;
            const visibleDets = getVisibleDetections(cam);
            const peopleLive = visibleDets.filter(
              (d) => d.category === 'person' || d.category === 'ppe_warning' || d.category === 'hazard'
            ).length;
            const vehicleLive = visibleDets.filter((d) => d.category === 'vehicle').length;

            return (
              <div
                key={cam.id}
                className={`bg-white border rounded-lg overflow-hidden transition-colors ${
                  isSelected ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200'
                }`}
              >
                {/* Video Viewport */}
                <div
                  className={`relative aspect-video bg-slate-950 overflow-hidden ${
                    isSelected && isEditingRoi ? 'cursor-crosshair' : 'cursor-pointer'
                  }`}
                  onClick={(e) => {
                    if (isSelected && isEditingRoi) {
                      handleRoiCanvasClick(e);
                    } else {
                      onSelectCamera(cam.id);
                      setVisionResult(null);
                      setVisionError(null);
                    }
                  }}
                >
                  <img
                    src={cam.imageUrl}
                    alt={`Luồng camera ${cam.id} - ${cam.name}`}
                    referrerPolicy="no-referrer"
                    className={`h-full w-full object-cover ${
                      cam.status === 'offline' ? 'opacity-25 grayscale' : ''
                    }`}
                  />

                  {/* Contrast Scrim for top/bottom text legibility */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/55 pointer-events-none" />

                  {/* ROI Polygon Overlay */}
                  {showRoiZone && cam.status !== 'offline' && cam.roiPolygon.length >= 2 && (
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="absolute inset-0 w-full h-full pointer-events-none"
                    >
                      {cam.roiPolygon.length >= 3 ? (
                        <polygon
                          points={cam.roiPolygon.map((p) => `${p.x},${p.y}`).join(' ')}
                          fill="rgba(37, 99, 235, 0.14)"
                          stroke="#60a5fa"
                          strokeWidth="0.6"
                          strokeDasharray="2 1"
                        />
                      ) : (
                        <polyline
                          points={cam.roiPolygon.map((p) => `${p.x},${p.y}`).join(' ')}
                          fill="none"
                          stroke="#60a5fa"
                          strokeWidth="0.7"
                        />
                      )}
                      {cam.roiPolygon.map((p, idx) => (
                        <circle key={idx} cx={p.x} cy={p.y} r="1.2" fill="#93c5fd" />
                      ))}
                    </svg>
                  )}

                  {/* AI Detection Bounding Boxes */}
                  {visibleDets.map((det) => {
                    const boxColor =
                      det.category === 'hazard'
                        ? 'border-red-500 bg-red-500/10'
                        : det.category === 'ppe_warning'
                        ? 'border-amber-400 bg-amber-400/10'
                        : det.category === 'vehicle'
                        ? 'border-sky-400 bg-sky-400/10'
                        : 'border-emerald-400 bg-emerald-400/10';
                    const tagBg =
                      det.category === 'hazard'
                        ? 'bg-red-600 text-white'
                        : det.category === 'ppe_warning'
                        ? 'bg-amber-500 text-slate-950'
                        : det.category === 'vehicle'
                        ? 'bg-sky-600 text-white'
                        : 'bg-emerald-600 text-white';
                    const alignRight = det.x > 52;
                    const shortLabel = det.plateNumber
                      ? `${det.plateNumber} (${det.confidence.toFixed(2)})`
                      : `${det.label.split('·')[0].trim()} (${det.confidence.toFixed(2)})`;

                    return (
                      <div
                        key={det.id}
                        style={{
                          left: `${det.x}%`,
                          top: `${det.y}%`,
                          width: `${det.w}%`,
                          height: `${det.h}%`,
                        }}
                        className={`absolute border-2 pointer-events-none ${boxColor}`}
                      >
                        <div
                          className={`absolute -top-5 ${
                            alignRight ? 'right-0' : 'left-0'
                          } px-1.5 py-0.5 text-[10px] font-mono font-medium whitespace-nowrap max-w-[190px] truncate ${tagBg}`}
                        >
                          {cam.enabledModules.includes('AI-TRACK') ? `#${det.trackId} ` : ''}
                          {shortLabel}
                        </div>
                      </div>
                    );
                  })}

                  {/* Offline Overlay */}
                  {cam.status === 'offline' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-white text-center px-4">
                      <AlertTriangle className="h-6 w-6 text-amber-400 mb-1.5" aria-hidden="true" />
                      <span className="text-sm font-semibold">Mất kết nối luồng RTSP/ONVIF</span>
                      <span className="text-xs text-slate-300 mt-0.5">
                        Đang thử kết nối lại tự động
                      </span>
                    </div>
                  )}

                  {/* Top HUD strip */}
                  <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2 text-white text-xs pointer-events-none">
                    <div className="flex items-center gap-1.5 font-mono min-w-0">
                      <span className="font-semibold whitespace-nowrap shrink-0">{cam.id}</span>
                      <span aria-hidden="true" className="shrink-0">·</span>
                      <span className="font-sans truncate">{cam.name}</span>
                    </div>
                    <div className="font-mono tabular-nums text-[11px] text-slate-200 whitespace-nowrap shrink-0">
                      {cam.status === 'offline' ? '0 FPS' : `${cam.fps} FPS`}
                    </div>
                  </div>

                  {/* Bottom HUD strip */}
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-white text-[11px] pointer-events-none">
                    <span>{cam.zoneLabel}</span>
                    {cam.enabledModules.includes('AI-COUNT') && cam.status !== 'offline' && (
                      <span className="font-mono tabular-nums text-slate-100">
                        Hiện tại: {peopleLive} người · {vehicleLive} xe
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white border-t border-slate-100">
                  <div className="flex items-center gap-2 min-w-0 text-xs text-slate-600">
                    <CameraStatusText status={cam.status} />
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums truncate">
                      {cam.enabledModules.length} module AI
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCamera(cam.id);
                      setVisionResult(null);
                      setVisionError(null);
                    }}
                    className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
                  >
                    {isSelected ? 'Đang chọn' : 'Điều khiển'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Inspector Panel for Focused Camera */}
        {focusedCamera && (
          <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-900">{focusedCamera.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{focusedCamera.protocol}</span>
                </div>
                <h2 className="font-display text-base font-semibold text-slate-900 mt-0.5">
                  {focusedCamera.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{focusedCamera.location}</p>
              </div>
              <CameraStatusText status={focusedCamera.status} />
            </div>

            {/* Camera selector quick list */}
            <div>
              <label htmlFor="focused-camera-select" className="block text-xs font-medium text-slate-700 mb-1.5">
                Chuyển nhanh camera đang theo dõi
              </label>
              <select
                id="focused-camera-select"
                value={focusedCamera.id}
                onChange={(e) => {
                  onSelectCamera(e.target.value);
                  setVisionResult(null);
                  setVisionError(null);
                }}
                className="w-full text-xs border border-slate-300 rounded-md px-2.5 py-2 bg-white text-slate-900"
              >
                {cameras.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} — {c.name} ({c.status === 'offline' ? 'Mất kết nối' : c.zoneLabel})
                  </option>
                ))}
              </select>
            </div>

            {/* Live AI Modules Toggle */}
            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-slate-800">Module nhận diện AI đang bật</h3>
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {focusedCamera.enabledModules.length}/8
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {AI_MODULE_CATALOG.map((mod) => {
                  const active = focusedCamera.enabledModules.includes(mod.id);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onToggleCameraModule(focusedCamera.id, mod.id)}
                      aria-pressed={active}
                      className={`px-2.5 py-2 rounded-md border text-left transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-[11px] font-mono font-semibold">{mod.id}</div>
                      <div
                        className={`text-[11px] truncate ${
                          active ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {mod.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive ROI Zone Control */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-800">Khoanh vùng cấm (ROI)</h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowRoiZone(true);
                    setIsEditingRoi((v) => !v);
                  }}
                  className={`text-xs font-medium px-2.5 py-1 rounded border transition-colors ${
                    isEditingRoi
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {isEditingRoi ? 'Xong chỉnh sửa' : 'Chỉnh điểm vùng'}
                </button>
              </div>
              <p className="text-xs text-slate-500">
                {isEditingRoi
                  ? 'Nhấp vào khung hình camera đang chọn để đặt lại 4 đỉnh vùng cấm.'
                  : `Đang áp dụng vùng ${focusedCamera.roiPolygon.length} điểm cho quy tắc ${focusedCamera.ruleConfig.rule}.`}
              </p>
            </div>

            {/* Gemini Vision Multimodal Frame Inspection */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-800">Kiểm tra khung hình bằng Gemini</h3>
                <button
                  type="button"
                  disabled={visionLoading || focusedCamera.status === 'offline'}
                  onClick={handleAnalyzeFrame}
                  className="px-3 py-1.5 rounded-md bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 disabled:opacity-50 transition-colors flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {visionLoading ? 'Đang phân tích...' : 'Phân tích khung hình AI'}
                </button>
              </div>

              {visionError && (
                <div className="p-2.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                  {visionError}
                </div>
              )}

              {visionResult && (
                <div className="p-3 rounded-md bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="font-medium text-slate-900">{visionResult.summary}</div>
                  <div className="flex items-center gap-3 font-mono tabular-nums text-slate-700">
                    <span>Người: {visionResult.observedPeopleCount}</span>
                    <span>·</span>
                    <span>Phương tiện: {visionResult.observedVehicleCount}</span>
                  </div>
                  <div className="text-slate-600">
                    <span className="font-medium text-slate-800">Bảo hộ PPE: </span>
                    {visionResult.ppeComplianceNotes}
                  </div>
                  {visionResult.potentialAnomalies.length > 0 && (
                    <ul className="list-disc pl-4 text-amber-800 space-y-0.5">
                      {visionResult.potentialAnomalies.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  )}
                  <div className="text-[11px] text-slate-500">{visionResult.confidenceNote}</div>
                </div>
              )}
            </div>

            {/* Manual Snapshot & Event Logging */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-800">Ghi nhận sự kiện từ luồng này</h3>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Loại sự kiện ghi nhận"
                  value={draftEventType}
                  onChange={(e) => setDraftEventType(e.target.value as EventType)}
                  className="text-xs border border-slate-300 rounded-md px-2 py-1.5 bg-white text-slate-900"
                >
                  <option value="Xâm nhập">Xâm nhập</option>
                  <option value="Đột nhập">Đột nhập</option>
                  <option value="Không đội mũ">Không đội mũ</option>
                  <option value="Không mặc áo phản quang">Thiếu áo phản quang</option>
                  <option value="Vượt tốc độ">Vượt tốc độ</option>
                  <option value="Bỏ quên đồ vật">Bỏ quên đồ vật</option>
                  <option value="Khói">Khói</option>
                  <option value="Cháy">Cháy</option>
                  <option value="Té ngã">Té ngã</option>
                  <option value="Tụ tập">Tụ tập</option>
                </select>
                <select
                  aria-label="Mức độ ưu tiên"
                  value={draftSeverity}
                  onChange={(e) => setDraftSeverity(e.target.value as SeverityLevel)}
                  className="text-xs border border-slate-300 rounded-md px-2 py-1.5 bg-white text-slate-900"
                >
                  <option value="P1">P1 · Nghiêm trọng</option>
                  <option value="P2">P2 · Đáng chú ý</option>
                  <option value="P3">P3 · Cần kiểm tra</option>
                  <option value="P4">P4 · Thông thường</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleQuickRecordEvent}
                className="w-full py-2 px-3 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-900 flex items-center justify-center gap-1.5"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                Chụp bằng chứng & Tạo cảnh báo
              </button>
              {captureFeedback && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{captureFeedback}</span>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Độ ổn định luồng</span>
              <span className="font-mono tabular-nums text-slate-800">
                {focusedCamera.uptimePercent}% · {focusedCamera.peopleCountToday} lượt người
              </span>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
