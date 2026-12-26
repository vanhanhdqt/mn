import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Save, Server, Shield } from 'lucide-react';
import type {
  AIModuleId,
  AccessAuditLog,
  CameraFeed,
  CameraRuleConfig,
  RuleAction,
} from '../types/vision';
import {
  AI_MODULE_CATALOG,
  ARCHITECTURE_LAYERS,
  MATURITY_LEVELS,
} from '../data/seedData';
import { validateCameraRuleConfig } from '../utils/analytics';
import { formatDateTimeVN } from './StatusFormatting';

interface AIConfigGovernanceViewProps {
  cameras: CameraFeed[];
  auditLogs: AccessAuditLog[];
  focusedCameraId?: string;
  onSaveCameraConfig: (payload: {
    cameraId: string;
    enabledModules: AIModuleId[];
    ruleConfig: CameraRuleConfig;
  }) => void;
}

type ConfigSubTab = 'rules' | 'architecture' | 'governance';

export function AIConfigGovernanceView({
  cameras,
  auditLogs,
  focusedCameraId,
  onSaveCameraConfig,
}: AIConfigGovernanceViewProps) {
  const [subTab, setSubTab] = useState<ConfigSubTab>('rules');
  const [selectedCameraId, setSelectedCameraId] = useState(
    focusedCameraId ?? cameras[0]?.id ?? 'CAM-001'
  );
  const [retentionDays, setRetentionDays] = useState('90');
  const [onPremisePriority, setOnPremisePriority] = useState(true);
  const [faceLegalApproved, setFaceLegalApproved] = useState(false);

  const selectedCamera = cameras.find((c) => c.id === selectedCameraId) ?? cameras[0];

  useEffect(() => {
    if (focusedCameraId && cameras.some((c) => c.id === focusedCameraId)) {
      setSelectedCameraId(focusedCameraId);
      setSubTab('rules');
    }
  }, [focusedCameraId, cameras]);

  useEffect(() => {
    if (cameras.length > 0 && !cameras.some((c) => c.id === selectedCameraId)) {
      setSelectedCameraId(cameras[0].id);
    }
  }, [cameras, selectedCameraId]);

  const [draftModules, setDraftModules] = useState<AIModuleId[]>(selectedCamera?.enabledModules ?? []);
  const [draftRule, setDraftRule] = useState<CameraRuleConfig>(
    selectedCamera?.ruleConfig ?? {
      camera_id: 'CAM-001',
      zone: 'WAREHOUSE',
      rule: 'PERSON_INTRUSION',
      active_time: '22:00-06:00',
      confidence_threshold: 0.85,
      minimum_duration_seconds: 3,
      action: ['SAVE_SNAPSHOT', 'SAVE_VIDEO', 'SEND_NOTIFICATION'],
    }
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedCamera) return;
    setDraftModules(selectedCamera.enabledModules);
    setDraftRule(selectedCamera.ruleConfig);
    setSaveError(null);
    setSaveSuccess(null);
  }, [selectedCamera]);

  const toggleModule = (modId: AIModuleId) => {
    setDraftModules((prev) =>
      prev.includes(modId) ? prev.filter((m) => m !== modId) : [...prev, modId]
    );
  };

  const toggleAction = (action: RuleAction) => {
    setDraftRule((prev) => {
      const exists = prev.action.includes(action);
      return {
        ...prev,
        action: exists ? prev.action.filter((a) => a !== action) : [...prev.action, action],
      };
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);

    const validation = validateCameraRuleConfig({
      confidence_threshold: draftRule.confidence_threshold,
      minimum_duration_seconds: draftRule.minimum_duration_seconds,
      active_time: draftRule.active_time,
    });
    if (!validation.valid) {
      setSaveError(validation.error ?? 'Tham số cấu hình chưa hợp lệ.');
      return;
    }
    if (draftRule.action.length === 0) {
      setSaveError('Cần chọn ít nhất một hành động xử lý khi phát sinh cảnh báo.');
      return;
    }

    onSaveCameraConfig({
      cameraId: selectedCamera.id,
      enabledModules: draftModules,
      ruleConfig: draftRule,
    });
    setSaveSuccess(`Đã lưu cấu hình AI cho ${selectedCamera.id} và ghi nhật ký hệ thống.`);
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div
        role="tablist"
        aria-label="Phân mục cấu hình và quản trị"
        className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg w-fit"
      >
        {(
          [
            { id: 'rules', label: 'Cấu hình Camera & Rule AI' },
            { id: 'architecture', label: 'Kiến trúc 5 tầng & Lộ trình' },
            { id: 'governance', label: 'Bảo mật, Phân quyền & Nhật ký' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={subTab === tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Camera AI Rules & Module Settings */}
      {subTab === 'rules' && selectedCamera && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSave}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Thiết lập module & điều kiện cảnh báo
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cấu hình trực tiếp cho từng camera theo ngưỡng tin cậy và khung giờ giám sát
                </p>
              </div>
              <select
                aria-label="Chọn camera cần cấu hình"
                value={selectedCameraId}
                onChange={(e) => setSelectedCameraId(e.target.value)}
                className="text-xs border border-slate-300 rounded-md px-3 py-2 bg-white text-slate-900 font-medium"
              >
                {cameras.map((cam) => (
                  <option key={cam.id} value={cam.id}>
                    {cam.id} — {cam.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 8 AI Modules */}
            <div>
              <h3 className="text-xs font-semibold text-slate-800 mb-2.5">
                Danh mục 8 module nhận diện AI
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {AI_MODULE_CATALOG.map((mod) => {
                  const checked = draftModules.includes(mod.id);
                  return (
                    <label
                      key={mod.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-md border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-slate-50 border-slate-900'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleModule(mod.id)}
                        className="mt-0.5 accent-slate-900"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-semibold text-slate-900">
                          {mod.id}
                        </div>
                        <div className="text-xs text-slate-600">{mod.name}</div>
                        <div className="text-[11px] text-slate-400">{mod.layer}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Rule Parameters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
              <div>
                <label htmlFor="rule-name-input" className="block text-xs font-medium text-slate-700 mb-1">
                  Mã quy tắc cảnh báo (Rule)
                </label>
                <input
                  id="rule-name-input"
                  type="text"
                  value={draftRule.rule}
                  onChange={(e) => setDraftRule((r) => ({ ...r, rule: e.target.value }))}
                  className="w-full text-xs font-mono border border-slate-300 rounded-md px-3 py-2 bg-white text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="active-time-input" className="block text-xs font-medium text-slate-700 mb-1">
                  Khung giờ hoạt động (HH:MM-HH:MM)
                </label>
                <input
                  id="active-time-input"
                  type="text"
                  value={draftRule.active_time}
                  onChange={(e) => setDraftRule((r) => ({ ...r, active_time: e.target.value }))}
                  placeholder="22:00-06:00"
                  className="w-full text-xs font-mono tabular-nums border border-slate-300 rounded-md px-3 py-2 bg-white text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="confidence-slider" className="block text-xs font-medium text-slate-700 mb-1">
                  Ngưỡng tin cậy AI:{' '}
                  <span className="font-mono tabular-nums text-slate-900">
                    {draftRule.confidence_threshold.toFixed(2)}
                  </span>
                </label>
                <input
                  id="confidence-slider"
                  type="range"
                  min={0.5}
                  max={0.99}
                  step={0.01}
                  value={draftRule.confidence_threshold}
                  onChange={(e) =>
                    setDraftRule((r) => ({
                      ...r,
                      confidence_threshold: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-slate-900"
                />
              </div>

              <div>
                <label htmlFor="min-duration-input" className="block text-xs font-medium text-slate-700 mb-1">
                  Thời lượng duy trì tối thiểu (giây)
                </label>
                <input
                  id="min-duration-input"
                  type="number"
                  min={0}
                  max={300}
                  value={draftRule.minimum_duration_seconds}
                  onChange={(e) =>
                    setDraftRule((r) => ({
                      ...r,
                      minimum_duration_seconds: Number(e.target.value),
                    }))
                  }
                  className="w-full text-xs font-mono tabular-nums border border-slate-300 rounded-md px-3 py-2 bg-white text-slate-900"
                />
              </div>
            </div>

            {/* Trigger Actions */}
            <div className="pt-3 border-t border-slate-100">
              <span className="block text-xs font-semibold text-slate-800 mb-2">
                Hành động khi phát sinh sự kiện
              </span>
              <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                {(
                  [
                    { id: 'SAVE_SNAPSHOT', label: 'Lưu ảnh bằng chứng (SAVE_SNAPSHOT)' },
                    { id: 'SAVE_VIDEO', label: 'Lưu video trích đoạn (SAVE_VIDEO)' },
                    { id: 'SEND_NOTIFICATION', label: 'Gửi cảnh báo tức thời (SEND_NOTIFICATION)' },
                  ] as const
                ).map((act) => (
                  <label key={act.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftRule.action.includes(act.id)}
                      onChange={() => toggleAction(act.id)}
                      className="accent-slate-900"
                    />
                    <span>{act.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {saveError && (
              <div role="alert" className="p-2.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
                {saveError}
              </div>
            )}
            {saveSuccess && (
              <div className="p-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{saveSuccess}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 flex items-center gap-1.5"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Lưu cấu hình Camera
              </button>
            </div>
          </form>

          {/* Live JSON Rule Schema Preview (Section 7) */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Đặc tả quy tắc JSON (Event Engine)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Cấu trúc chuẩn đồng bộ xuống tầng AI Engine & Event Engine
              </p>
            </div>
            <pre className="bg-slate-950 text-slate-100 p-4 rounded-md text-xs font-mono overflow-x-auto leading-relaxed">
              {JSON.stringify(draftRule, null, 2)}
            </pre>
            <div className="text-xs text-slate-600 space-y-1.5 pt-2 border-t border-slate-100">
              <div className="flex justify-between">
                <span>Giao thức luồng</span>
                <span className="font-mono text-slate-900">{selectedCamera.protocol}</span>
              </div>
              <div className="flex justify-between">
                <span>Độ phân giải</span>
                <span className="font-mono tabular-nums text-slate-900">{selectedCamera.resolution}</span>
              </div>
              <div className="flex justify-between">
                <span>Độ ổn định 30 ngày</span>
                <span className="font-mono tabular-nums text-slate-900">{selectedCamera.uptimePercent}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 5-Layer Architecture, 6 Maturity Levels, Roadmap & Product Tiers */}
      {subTab === 'architecture' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <Server className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Kiến trúc hệ thống 5 tầng & Thành phần công nghệ
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {ARCHITECTURE_LAYERS.map((layer) => (
                <div key={layer.tier} className="border border-slate-200 rounded-md p-3.5 bg-slate-50 space-y-2">
                  <div className="text-[11px] font-mono font-semibold text-blue-700">{layer.tier}</div>
                  <div className="text-sm font-semibold text-slate-900">{layer.name}</div>
                  <div className="text-xs text-slate-600 leading-relaxed">{layer.components}</div>
                  <div className="pt-2 border-t border-slate-200 text-[11px] font-mono text-slate-500">
                    {layer.protocol}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
              <h3 className="font-display text-base font-semibold text-slate-900 mb-3">
                6 cấp độ phát triển năng lực AI
              </h3>
              <div className="divide-y divide-slate-100">
                {MATURITY_LEVELS.map((lvl) => (
                  <div key={lvl.level} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">
                        <span className="font-mono text-blue-700 mr-2">{lvl.level}</span>
                        {lvl.title}
                      </div>
                      <div className="text-slate-500 mt-0.5">{lvl.desc}</div>
                    </div>
                    <span
                      className={`whitespace-nowrap font-medium ${
                        lvl.status === 'Đang vận hành' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {lvl.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Lộ trình 4 giai đoạn & Phiên bản triển khai
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 border border-slate-200 rounded-md">
                  <div className="font-mono font-semibold text-slate-900">GĐ1 · Kết nối Camera</div>
                  <div className="text-slate-600 mt-1">Hiển thị RTSP/ONVIF tập trung</div>
                </div>
                <div className="p-3 border border-slate-200 rounded-md">
                  <div className="font-mono font-semibold text-slate-900">GĐ2 · Nhận diện AI</div>
                  <div className="text-slate-600 mt-1">Người, xe, biển số, PPE, vật thể</div>
                </div>
                <div className="p-3 border border-slate-200 rounded-md">
                  <div className="font-mono font-semibold text-slate-900">GĐ3 · Cảnh báo chủ động</div>
                  <div className="text-slate-600 mt-1">Phân cấp P1–P4, lưu video bằng chứng</div>
                </div>
                <div className="p-3 border border-slate-200 rounded-md">
                  <div className="font-mono font-semibold text-slate-900">GĐ4 · Trợ lý AI & Báo cáo</div>
                  <div className="text-slate-600 mt-1">Truy vấn ngôn ngữ tự nhiên & tổng hợp</div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-md border border-slate-200">
                  <div className="font-semibold text-slate-900">Basic</div>
                  <div className="text-slate-600 mt-1">Người/xe, đếm đối tượng, vùng cấm</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-md border border-slate-200">
                  <div className="font-semibold text-slate-900">Pro</div>
                  <div className="text-slate-600 mt-1">Hành vi, ANPR biển số, PPE, báo cáo</div>
                </div>
                <div className="p-3 bg-slate-900 text-white rounded-md">
                  <div className="font-semibold">Enterprise</div>
                  <div className="text-slate-300 mt-1">Đa mô hình, Trợ lý AI, máy chủ nội bộ</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Governance, Security & Audit Logs */}
      {subTab === 'governance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-slate-800" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Chính sách Bảo mật & Pháp lý
              </h2>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="retention-select" className="block font-medium text-slate-700 mb-1">
                  Thời hạn lưu trữ bằng chứng (Video & Snapshot)
                </label>
                <select
                  id="retention-select"
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(e.target.value)}
                  className="w-full border border-slate-300 rounded-md px-2.5 py-2 bg-white text-slate-900"
                >
                  <option value="30">30 ngày (Tiêu chuẩn)</option>
                  <option value="90">90 ngày (Khuyến nghị doanh nghiệp)</option>
                  <option value="180">180 ngày (Kiểm toán dài hạn)</option>
                </select>
              </div>

              <label className="flex items-start gap-2.5 p-3 border border-slate-200 rounded-md cursor-pointer">
                <input
                  type="checkbox"
                  checked={onPremisePriority}
                  onChange={(e) => setOnPremisePriority(e.target.checked)}
                  className="mt-0.5 accent-slate-900"
                />
                <div>
                  <div className="font-medium text-slate-900">
                    Ưu tiên xử lý tại máy chủ AI nội bộ (On-Premise)
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Duy trì vận hành phân tích biên ngay cả khi mất kết nối Internet.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 border border-slate-200 rounded-md cursor-pointer">
                <input
                  type="checkbox"
                  checked={faceLegalApproved}
                  onChange={(e) => setFaceLegalApproved(e.target.checked)}
                  className="mt-0.5 accent-slate-900"
                />
                <div>
                  <div className="font-medium text-slate-900">
                    Xác nhận đánh giá pháp lý cho module AI-FACE
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Bắt buộc phê duyệt quy chế bảo vệ dữ liệu cá nhân trước khi bật nhận diện khuôn mặt.
                  </div>
                </div>
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ma trận phân quyền sử dụng (RBAC)</span>
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                <div className="px-3 py-2 flex justify-between">
                  <span className="font-medium text-slate-900">Quản trị viên</span>
                  <span className="text-slate-600">Toàn quyền cấu hình & phân quyền</span>
                </div>
                <div className="px-3 py-2 flex justify-between">
                  <span className="font-medium text-slate-900">Điều hành viên</span>
                  <span className="text-slate-600">Giám sát trực tiếp, xác minh sự kiện</span>
                </div>
                <div className="px-3 py-2 flex justify-between">
                  <span className="font-medium text-slate-900">Giám sát an toàn</span>
                  <span className="text-slate-600">Xử lý cảnh báo PPE, xuất báo cáo</span>
                </div>
                <div className="px-3 py-2 flex justify-between">
                  <span className="font-medium text-slate-900">Kiểm toán viên</span>
                  <span className="text-slate-600">Chỉ đọc nhật ký & truy xuất bằng chứng</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Nhật ký truy cập & xác minh hệ thống
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tự động ghi nhận mọi thao tác xác minh sự cố và thay đổi ngưỡng AI
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {auditLogs.length} bản ghi
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Thời gian</th>
                    <th className="py-2.5 px-3">Người thực hiện</th>
                    <th className="py-2.5 px-3">Hành động</th>
                    <th className="py-2.5 px-3">Đối tượng</th>
                    <th className="py-2.5 px-4">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateTimeVN(log.timestamp)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{log.actor}</div>
                        <div className="text-[11px] text-slate-500">{log.role}</div>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-800 whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-900 whitespace-nowrap">
                        {log.target}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{log.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
