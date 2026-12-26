import { useMemo, useState } from 'react';
import { Bot, Menu } from 'lucide-react';
import type {
  AIModuleId,
  AccessAuditLog,
  CameraFeed,
  CameraRuleConfig,
  EventType,
  NavigationTab,
  ScenarioId,
  SecurityEvent,
  SeverityLevel,
  VerificationStatus,
} from './types/vision';
import {
  HOURLY_ANALYTICS_24H,
  INDUSTRIAL_MAP_ZONES,
  INITIAL_AUDIT_LOGS,
  INITIAL_CAMERAS,
  INITIAL_EVENTS,
  MONTHLY_ANALYTICS_30D,
  SUGGESTED_ASSISTANT_QUERIES,
  WEEKLY_ANALYTICS_7D,
} from './data/seedData';
import {
  AIRPORT_AUDIT_LOGS,
  AIRPORT_CAMERAS,
  AIRPORT_EVENTS,
  AIRPORT_HOURLY_24H,
  AIRPORT_MAP_ZONES,
  AIRPORT_MONTHLY_30D,
  AIRPORT_SUGGESTED_QUERIES,
  AIRPORT_WEEKLY_7D,
  type AirportDemoStep,
} from './data/airportScenario';
import { computeDashboardKPIs } from './utils/analytics';
import { SidebarNav } from './components/SidebarNav';
import { OverviewDashboard } from './components/OverviewDashboard';
import { LiveMonitoringView } from './components/LiveMonitoringView';
import { EventsHistoryView } from './components/EventsHistoryView';
import { AIConfigGovernanceView } from './components/AIConfigGovernanceView';
import { AIAssistantView } from './components/AIAssistantView';
import { EventEvidenceDrawer } from './components/EventEvidenceDrawer';

const TAB_TITLES: Record<NavigationTab, { title: string; section: string }> = {
  overview: { title: 'Tổng quan trung tâm', section: 'Tổng quan' },
  live: { title: 'Giám sát trực tiếp', section: 'Luồng Camera AI' },
  events: { title: 'Lịch sử & Bằng chứng', section: 'Sự kiện & Xác minh' },
  config: { title: 'Cấu hình AI & Quản trị', section: 'Cấu hình & Bảo mật' },
  assistant: { title: 'Trợ lý AI Camera', section: 'Truy vấn Ngôn ngữ Tự nhiên' },
};

interface ScenarioWorkspaceState {
  cameras: CameraFeed[];
  events: SecurityEvent[];
  auditLogs: AccessAuditLog[];
  selectedCameraId: string;
  configCameraId: string;
}

function getInitialScenario(): ScenarioId {
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('scenario');
    if (param === 'industrial' || param === 'airport') {
      return param;
    }
  }
  return 'airport';
}

export default function App() {
  const [activeScenario, setActiveScenario] = useState<ScenarioId>(getInitialScenario);
  const [activeTab, setActiveTab] = useState<NavigationTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [inspectedEvent, setInspectedEvent] = useState<SecurityEvent | null>(null);

  const [workspaces, setWorkspaces] = useState<Record<ScenarioId, ScenarioWorkspaceState>>({
    airport: {
      cameras: AIRPORT_CAMERAS,
      events: AIRPORT_EVENTS,
      auditLogs: AIRPORT_AUDIT_LOGS,
      selectedCameraId: AIRPORT_CAMERAS[0].id,
      configCameraId: AIRPORT_CAMERAS[0].id,
    },
    industrial: {
      cameras: INITIAL_CAMERAS,
      events: INITIAL_EVENTS,
      auditLogs: INITIAL_AUDIT_LOGS,
      selectedCameraId: INITIAL_CAMERAS[0].id,
      configCameraId: INITIAL_CAMERAS[0].id,
    },
  });

  const currentWorkspace = workspaces[activeScenario];
  const { cameras, events, auditLogs, selectedCameraId, configCameraId } = currentWorkspace;

  const kpis = useMemo(() => computeDashboardKPIs(cameras, events), [cameras, events]);

  const updateCurrentWorkspace = (
    updater: (prev: ScenarioWorkspaceState) => ScenarioWorkspaceState
  ) => {
    setWorkspaces((prev) => ({
      ...prev,
      [activeScenario]: updater(prev[activeScenario]),
    }));
  };

  const handleSelectScenario = (scenario: ScenarioId) => {
    setActiveScenario(scenario);
    setInspectedEvent(null);
  };

  const handleSelectCamera = (cameraId: string) => {
    updateCurrentWorkspace((ws) => ({ ...ws, selectedCameraId: cameraId }));
  };

  const handleInspectCamera = (cameraId: string) => {
    handleSelectCamera(cameraId);
    setActiveTab('live');
  };

  const handleToggleCameraModule = (cameraId: string, moduleId: AIModuleId) => {
    updateCurrentWorkspace((ws) => ({
      ...ws,
      cameras: ws.cameras.map((cam) => {
        if (cam.id !== cameraId) return cam;
        const exists = cam.enabledModules.includes(moduleId);
        const enabledModules = exists
          ? cam.enabledModules.filter((m) => m !== moduleId)
          : [...cam.enabledModules, moduleId];
        return { ...cam, enabledModules };
      }),
    }));
  };

  const handleUpdateRoiPolygon = (
    cameraId: string,
    points: Array<{ x: number; y: number }>
  ) => {
    updateCurrentWorkspace((ws) => ({
      ...ws,
      cameras: ws.cameras.map((cam) =>
        cam.id === cameraId ? { ...cam, roiPolygon: points } : cam
      ),
    }));
  };

  const handleCaptureManualEvent = ({
    camera,
    eventType,
    severity,
    description,
  }: {
    camera: CameraFeed;
    eventType: EventType;
    severity: SeverityLevel;
    description: string;
  }) => {
    const now = new Date();
    const prefix = activeScenario === 'airport' ? 'AIR-EVT-' : 'EVT-2026-';
    const seqBase = activeScenario === 'airport' ? 1 : 419;

    updateCurrentWorkspace((ws) => {
      const newId = `${prefix}${String(seqBase + ws.events.length).padStart(
        activeScenario === 'airport' ? 3 : 4,
        '0'
      )}`;
      const hour = now.getHours();
      const shift = hour >= 22 || hour < 6 ? 'night' : 'day';

      const newEvent: SecurityEvent = {
        id: newId,
        cameraId: camera.id,
        cameraName: camera.name,
        zone: camera.zone,
        zoneLabel: camera.zoneLabel,
        timestamp: now.toISOString().slice(0, 19),
        shift,
        eventType,
        severity,
        confidence: camera.ruleConfig.confidence_threshold,
        snapshotUrl: camera.imageUrl,
        videoClipDurationSec: 15,
        videoTriggerOffsetSec: 5,
        description,
        detectedObjects: ['Ghi nhận thủ công từ luồng trực tiếp'],
        verificationStatus: 'unverified',
        handlerName: '',
        resolutionResult: '',
        ruleApplied: camera.ruleConfig.rule,
      };

      const logPrefix = activeScenario === 'airport' ? 'AIR-LOG-' : 'LOG-';
      return {
        ...ws,
        events: [newEvent, ...ws.events],
        auditLogs: [
          {
            id: `${logPrefix}${902 + ws.auditLogs.length}`,
            timestamp: now.toISOString().slice(0, 19),
            actor: 'Điều hành viên trực ca',
            role: 'Điều hành viên',
            action: 'Chụp bằng chứng thủ công',
            target: newId,
            detail: `Ghi nhận ${eventType} (${severity}) từ ${camera.id}.`,
          },
          ...ws.auditLogs,
        ],
      };
    });
  };

  const handleVerifyEvent = ({
    eventId,
    verificationStatus,
    handlerName,
    resolutionResult,
  }: {
    eventId: string;
    verificationStatus: VerificationStatus;
    handlerName: string;
    resolutionResult: string;
  }) => {
    const logPrefix = activeScenario === 'airport' ? 'AIR-LOG-' : 'LOG-';
    updateCurrentWorkspace((ws) => ({
      ...ws,
      events: ws.events.map((ev) =>
        ev.id === eventId
          ? { ...ev, verificationStatus, handlerName, resolutionResult }
          : ev
      ),
      auditLogs: [
        {
          id: `${logPrefix}${902 + ws.auditLogs.length}`,
          timestamp: new Date().toISOString().slice(0, 19),
          actor: handlerName,
          role: 'Điều hành viên',
          action: 'Xác minh sự kiện',
          target: eventId,
          detail: `${verificationStatus} — ${resolutionResult}`,
        },
        ...ws.auditLogs,
      ],
    }));

    setInspectedEvent((prev) =>
      prev && prev.id === eventId
        ? { ...prev, verificationStatus, handlerName, resolutionResult }
        : prev
    );
  };

  const handleSaveCameraConfig = ({
    cameraId,
    enabledModules,
    ruleConfig,
  }: {
    cameraId: string;
    enabledModules: AIModuleId[];
    ruleConfig: CameraRuleConfig;
  }) => {
    const logPrefix = activeScenario === 'airport' ? 'AIR-LOG-' : 'LOG-';
    updateCurrentWorkspace((ws) => ({
      ...ws,
      cameras: ws.cameras.map((cam) =>
        cam.id === cameraId ? { ...cam, enabledModules, ruleConfig } : cam
      ),
      auditLogs: [
        {
          id: `${logPrefix}${902 + ws.auditLogs.length}`,
          timestamp: new Date().toISOString().slice(0, 19),
          actor: 'Quản trị hệ thống',
          role: 'Quản trị viên',
          action: 'Cập nhật cấu hình AI',
          target: cameraId,
          detail: `Rule ${ruleConfig.rule}, ngưỡng ${ruleConfig.confidence_threshold.toFixed(2)}, khung giờ ${ruleConfig.active_time}.`,
        },
        ...ws.auditLogs,
      ],
    }));
  };

  const handleRunAirportDemoStep = (step: AirportDemoStep) => {
    if (step.cameraId) {
      updateCurrentWorkspace((ws) => ({
        ...ws,
        selectedCameraId: step.cameraId!,
        configCameraId: step.targetTab === 'config' ? step.cameraId! : ws.configCameraId,
      }));
    }

    setActiveTab(step.targetTab);

    if (step.eventId) {
      const targetEv = events.find((e) => e.id === step.eventId);
      if (targetEv) {
        setInspectedEvent(targetEv);
      }
    }
  };

  const headerInfo = TAB_TITLES[activeTab];
  const scenarioBreadcrumb =
    activeScenario === 'airport' ? 'An ninh Sân bay (Demo A–Z)' : 'Nhà máy & Kho bãi';

  const mapZones = activeScenario === 'airport' ? AIRPORT_MAP_ZONES : INDUSTRIAL_MAP_ZONES;
  const hourlySeries = activeScenario === 'airport' ? AIRPORT_HOURLY_24H : HOURLY_ANALYTICS_24H;
  const weeklySeries = activeScenario === 'airport' ? AIRPORT_WEEKLY_7D : WEEKLY_ANALYTICS_7D;
  const monthlySeries = activeScenario === 'airport' ? AIRPORT_MONTHLY_30D : MONTHLY_ANALYTICS_30D;
  const suggestedQueries =
    activeScenario === 'airport' ? AIRPORT_SUGGESTED_QUERIES : SUGGESTED_ASSISTANT_QUERIES;

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] text-slate-900">
      <SidebarNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        activeScenario={activeScenario}
        onSelectScenario={handleSelectScenario}
        unverifiedCount={kpis.unverifiedEventsCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 2-side Workspace Top Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-5 lg:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu điều hướng"
              className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 truncate">
                {scenarioBreadcrumb} / {headerInfo.section}
              </div>
              <h1 className="font-display text-lg font-semibold text-slate-900 truncate">
                {headerInfo.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'assistant' ? (
              <button
                type="button"
                onClick={() => setActiveTab('assistant')}
                className="px-4 py-2 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                Hỏi Trợ lý AI
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="px-4 py-2 rounded-md border border-slate-300 bg-white text-slate-900 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Về Tổng quan
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewDashboard
              scenarioId={activeScenario}
              cameras={cameras}
              events={events}
              mapZones={mapZones}
              hourlySeries={hourlySeries}
              weeklySeries={weeklySeries}
              monthlySeries={monthlySeries}
              onNavigate={setActiveTab}
              onInspectCamera={handleInspectCamera}
              onInspectEvent={setInspectedEvent}
              onRunAirportDemoStep={handleRunAirportDemoStep}
            />
          )}

          {activeTab === 'live' && (
            <LiveMonitoringView
              cameras={cameras}
              selectedCameraId={selectedCameraId}
              onSelectCamera={handleSelectCamera}
              onToggleCameraModule={handleToggleCameraModule}
              onUpdateRoiPolygon={handleUpdateRoiPolygon}
              onCaptureManualEvent={handleCaptureManualEvent}
            />
          )}

          {activeTab === 'events' && (
            <EventsHistoryView
              cameras={cameras}
              events={events}
              onInspectEvent={setInspectedEvent}
            />
          )}

          {activeTab === 'config' && (
            <AIConfigGovernanceView
              cameras={cameras}
              auditLogs={auditLogs}
              focusedCameraId={configCameraId}
              onSaveCameraConfig={handleSaveCameraConfig}
            />
          )}

          {activeTab === 'assistant' && (
            <AIAssistantView
              scenarioId={activeScenario}
              cameras={cameras}
              events={events}
              suggestedQueries={suggestedQueries}
              onInspectEvent={setInspectedEvent}
              onInspectCamera={handleInspectCamera}
            />
          )}
        </main>
      </div>

      <EventEvidenceDrawer
        event={inspectedEvent}
        onClose={() => setInspectedEvent(null)}
        onVerifyEvent={handleVerifyEvent}
      />
    </div>
  );
}
