import type {
  CameraFeed,
  EventType,
  SecurityEvent,
  SeverityLevel,
  VerificationStatus,
} from '../types/vision';

export interface DashboardKPIs {
  totalCameras: number;
  onlineCameras: number;
  offlineCameras: number;
  alertCameras: number;
  totalEventsToday: number;
  criticalEventsCount: number;
  unverifiedEventsCount: number;
  totalPeopleToday: number;
  totalVehiclesToday: number;
  avgConfidence: number;
}

export interface EventFilterCriteria {
  searchQuery?: string;
  cameraId?: string;
  eventType?: EventType | 'ALL';
  severity?: SeverityLevel | 'ALL';
  verificationStatus?: VerificationStatus | 'ALL';
  shift?: 'all' | 'day' | 'night';
}

export interface EventBreakdownItem {
  key: string;
  label: string;
  count: number;
  percentage: number;
}

export function computeDashboardKPIs(
  cameras: CameraFeed[],
  events: SecurityEvent[],
  referenceDatePrefix?: string
): DashboardKPIs {
  const totalCameras = cameras.length;
  const offlineCameras = cameras.filter((c) => c.status === 'offline').length;
  const alertCameras = cameras.filter((c) => c.status === 'alert').length;
  const onlineCameras = totalCameras - offlineCameras;

  const todayEvents = referenceDatePrefix
    ? events.filter((e) => e.timestamp.startsWith(referenceDatePrefix))
    : events;

  const criticalEventsCount = todayEvents.filter(
    (e) => e.severity === 'P1' || e.severity === 'P2'
  ).length;

  const unverifiedEventsCount = events.filter(
    (e) => e.verificationStatus === 'unverified' || e.verificationStatus === 'investigating'
  ).length;

  const totalPeopleToday = cameras.reduce((acc, cam) => acc + cam.peopleCountToday, 0);
  const totalVehiclesToday = cameras.reduce((acc, cam) => acc + cam.vehicleCountToday, 0);

  const avgConfidence =
    events.length > 0
      ? Number(
          (events.reduce((sum, ev) => sum + ev.confidence, 0) / events.length).toFixed(2)
        )
      : 0;

  return {
    totalCameras,
    onlineCameras,
    offlineCameras,
    alertCameras,
    totalEventsToday: todayEvents.length,
    criticalEventsCount,
    unverifiedEventsCount,
    totalPeopleToday,
    totalVehiclesToday,
    avgConfidence,
  };
}

export function filterSecurityEvents(
  events: SecurityEvent[],
  criteria: EventFilterCriteria
): SecurityEvent[] {
  const q = (criteria.searchQuery ?? '').trim().toLowerCase();

  return events.filter((ev) => {
    if (criteria.cameraId && criteria.cameraId !== 'ALL' && ev.cameraId !== criteria.cameraId) {
      return false;
    }
    if (criteria.eventType && criteria.eventType !== 'ALL' && ev.eventType !== criteria.eventType) {
      return false;
    }
    if (criteria.severity && criteria.severity !== 'ALL' && ev.severity !== criteria.severity) {
      return false;
    }
    if (
      criteria.verificationStatus &&
      criteria.verificationStatus !== 'ALL' &&
      ev.verificationStatus !== criteria.verificationStatus
    ) {
      return false;
    }
    if (criteria.shift && criteria.shift !== 'all' && ev.shift !== criteria.shift) {
      return false;
    }
    if (q.length > 0) {
      const haystack = [
        ev.id,
        ev.cameraId,
        ev.cameraName,
        ev.zoneLabel,
        ev.eventType,
        ev.description,
        ev.handlerName,
        ev.vehicleDetails?.color ?? '',
        ev.vehicleDetails?.type ?? '',
        ev.vehicleDetails?.plateNumber ?? '',
        ...ev.detectedObjects,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) {
        return false;
      }
    }
    return true;
  });
}

export function computeSeverityBreakdown(events: SecurityEvent[]): EventBreakdownItem[] {
  const labels: Record<SeverityLevel, string> = {
    P1: 'P1 · Nguy hiểm nghiêm trọng',
    P2: 'P2 · Bất thường đáng chú ý',
    P3: 'P3 · Cần kiểm tra',
    P4: 'P4 · Sự kiện thông thường',
  };
  const levels: SeverityLevel[] = ['P1', 'P2', 'P3', 'P4'];
  const total = events.length || 1;

  return levels.map((lvl) => {
    const count = events.filter((e) => e.severity === lvl).length;
    return {
      key: lvl,
      label: labels[lvl],
      count,
      percentage: Math.round((count / total) * 100),
    };
  });
}

export function computeTopEventTypes(events: SecurityEvent[], limit = 6): EventBreakdownItem[] {
  const counts = new Map<string, number>();
  for (const ev of events) {
    counts.set(ev.eventType, (counts.get(ev.eventType) ?? 0) + 1);
  }
  const total = events.length || 1;
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([type, count]) => ({
      key: type,
      label: type,
      count,
      percentage: Math.round((count / total) * 100),
    }));
}

export function computeTopAlertCameras(
  cameras: CameraFeed[],
  events: SecurityEvent[]
): Array<{ cameraId: string; cameraName: string; eventCount: number; p1Count: number }> {
  return cameras
    .map((cam) => {
      const camEvents = events.filter((e) => e.cameraId === cam.id);
      return {
        cameraId: cam.id,
        cameraName: cam.name,
        eventCount: camEvents.length,
        p1Count: camEvents.filter((e) => e.severity === 'P1').length,
      };
    })
    .sort((a, b) => b.eventCount - a.eventCount || b.p1Count - a.p1Count);
}

export function validateCameraRuleConfig(rule: {
  confidence_threshold: number;
  minimum_duration_seconds: number;
  active_time: string;
}): { valid: boolean; error?: string } {
  if (
    Number.isNaN(rule.confidence_threshold) ||
    rule.confidence_threshold < 0.3 ||
    rule.confidence_threshold > 0.99
  ) {
    return { valid: false, error: 'Ngưỡng tin cậy AI phải nằm trong khoảng 0.30 – 0.99.' };
  }
  if (
    Number.isNaN(rule.minimum_duration_seconds) ||
    rule.minimum_duration_seconds < 0 ||
    rule.minimum_duration_seconds > 300
  ) {
    return { valid: false, error: 'Thời lượng tối thiểu phải từ 0 đến 300 giây.' };
  }
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;
  if (!timePattern.test(rule.active_time.trim())) {
    return { valid: false, error: 'Khung giờ hoạt động phải theo định dạng HH:MM-HH:MM (ví dụ 22:00-06:00).' };
  }
  return { valid: true };
}

export function formatVerificationLabel(status: VerificationStatus): string {
  switch (status) {
    case 'unverified':
      return 'Chưa xác minh';
    case 'investigating':
      return 'Đang xử lý';
    case 'confirmed':
      return 'Đã xác nhận';
    case 'false_alarm':
      return 'Cảnh báo giả';
    case 'resolved':
      return 'Đã đóng';
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeEventsToCsv(events: SecurityEvent[]): string {
  const headers = [
    'Mã sự kiện',
    'Camera',
    'Khu vực',
    'Thời gian',
    'Ca trực',
    'Loại sự kiện',
    'Mức độ',
    'Độ tin cậy AI',
    'Trạng thái xác minh',
    'Người xử lý',
    'Kết quả xử lý',
    'Đối tượng / Biển số',
    'Mô tả chi tiết',
  ];

  const rows = events.map((ev) => [
    ev.id,
    `${ev.cameraId} - ${ev.cameraName}`,
    ev.zoneLabel,
    ev.timestamp,
    ev.shift === 'night' ? 'Ca đêm' : 'Ca ngày',
    ev.eventType,
    ev.severity,
    ev.confidence.toFixed(2),
    formatVerificationLabel(ev.verificationStatus),
    ev.handlerName || 'Chưa phân công',
    ev.resolutionResult || 'Đang chờ xác minh',
    [...ev.detectedObjects, ev.vehicleDetails?.plateNumber ?? ''].filter(Boolean).join('; '),
    ev.description,
  ]);

  // UTF-8 BOM for clean Vietnamese display in Excel
  return '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function getScenarioZoneOptions(
  cameras: CameraFeed[]
): Array<{ zone: CameraFeed['zone']; zoneLabel: string; count: number }> {
  const map = new Map<CameraFeed['zone'], { zoneLabel: string; count: number }>();
  for (const cam of cameras) {
    const existing = map.get(cam.zone);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(cam.zone, { zoneLabel: cam.zoneLabel, count: 1 });
    }
  }
  return Array.from(map.entries()).map(([zone, info]) => ({
    zone,
    zoneLabel: info.zoneLabel,
    count: info.count,
  }));
}

