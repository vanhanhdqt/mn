export type ScenarioId = 'industrial' | 'airport';

export type NavigationTab = 'overview' | 'live' | 'events' | 'config' | 'assistant';

export type AIModuleId =
  | 'AI-PERSON'
  | 'AI-VEHICLE'
  | 'AI-FACE'
  | 'AI-PLATE'
  | 'AI-OBJECT'
  | 'AI-PPE'
  | 'AI-COUNT'
  | 'AI-TRACK';

export type SeverityLevel = 'P1' | 'P2' | 'P3' | 'P4';

export type EventType =
  | 'Xâm nhập'
  | 'Đột nhập'
  | 'Tụ tập'
  | 'Bỏ quên đồ vật'
  | 'Mất đồ vật'
  | 'Té ngã'
  | 'Đánh nhau'
  | 'Cháy'
  | 'Khói'
  | 'Không đội mũ'
  | 'Không mặc áo phản quang'
  | 'Vượt tốc độ';

export type VerificationStatus =
  | 'unverified'
  | 'investigating'
  | 'confirmed'
  | 'false_alarm'
  | 'resolved';

export type CameraStatus = 'online' | 'offline' | 'alert';

export type FacilityZoneId =
  | 'WAREHOUSE'
  | 'MAIN_GATE'
  | 'LOADING_DOCK'
  | 'PRODUCTION'
  | 'PERIMETER'
  | 'PARKING'
  | 'TERMINAL'
  | 'SCREENING'
  | 'BAGGAGE'
  | 'APRON'
  | 'CURBSIDE';

export type RuleAction = 'SAVE_SNAPSHOT' | 'SAVE_VIDEO' | 'SEND_NOTIFICATION';

export interface FacilityMapZoneRect {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

export interface CameraRuleConfig {
  camera_id: string;
  zone: FacilityZoneId;
  rule: string;
  active_time: string;
  confidence_threshold: number;
  minimum_duration_seconds: number;
  action: RuleAction[];
}

export interface DetectionBox {
  id: string;
  trackId: string;
  category: 'person' | 'vehicle' | 'object' | 'ppe_warning' | 'hazard';
  label: string;
  confidence: number;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  w: number; // percentage 0-100
  h: number; // percentage 0-100
  plateNumber?: string;
  ppeCompliant?: boolean;
  requiredModules: AIModuleId[];
}

export interface CameraFeed {
  id: string;
  name: string;
  location: string;
  zone: FacilityZoneId;
  zoneLabel: string;
  status: CameraStatus;
  protocol: 'RTSP / H.265' | 'ONVIF / H.264';
  resolution: string;
  fps: number;
  uptimePercent: number;
  imageUrl: string;
  mapCoords: { x: number; y: number; angle: number };
  roiPolygon: Array<{ x: number; y: number }>;
  enabledModules: AIModuleId[];
  detections: DetectionBox[];
  peopleCountToday: number;
  vehicleCountToday: number;
  ruleConfig: CameraRuleConfig;
}

export interface SecurityEvent {
  id: string;
  cameraId: string;
  cameraName: string;
  zone: FacilityZoneId;
  zoneLabel: string;
  timestamp: string; // ISO string
  shift: 'day' | 'night';
  eventType: EventType;
  severity: SeverityLevel;
  confidence: number;
  snapshotUrl: string;
  videoClipDurationSec: number;
  videoTriggerOffsetSec: number;
  description: string;
  detectedObjects: string[];
  vehicleDetails?: {
    type: string;
    color: string;
    plateNumber?: string;
    speedKmh?: number;
  };
  verificationStatus: VerificationStatus;
  handlerName: string;
  resolutionResult: string;
  ruleApplied: string;
  highlightBox?: { x: number; y: number; w: number; h: number; label: string };
}

export interface AccessAuditLog {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  detail: string;
}

export interface HourlyTrafficPoint {
  label: string;
  people: number;
  vehicles: number;
  anomalies: number;
}

export interface AssistantQueryResponse {
  answer: string;
  matchedEventIds: string[];
  matchedCameraIds: string[];
  metrics: Array<{ label: string; value: string }>;
  disclaimer?: string;
}

export interface FrameVisionAnalysis {
  summary: string;
  observedPeopleCount: number;
  observedVehicleCount: number;
  ppeComplianceNotes: string;
  potentialAnomalies: string[];
  confidenceNote: string;
}
