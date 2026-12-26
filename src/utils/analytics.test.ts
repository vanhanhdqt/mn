import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDashboardKPIs,
  computeSeverityBreakdown,
  computeTopAlertCameras,
  filterSecurityEvents,
  getScenarioZoneOptions,
  serializeEventsToCsv,
  validateCameraRuleConfig,
} from './analytics';
import type { CameraFeed, SecurityEvent } from '../types/vision';

const sampleCameras: CameraFeed[] = [
  {
    id: 'CAM-001',
    name: 'Kho Hàng A - Lối đi C3',
    location: 'Tầng 1, Kho A',
    zone: 'WAREHOUSE',
    zoneLabel: 'Kho hàng',
    status: 'alert',
    protocol: 'RTSP / H.265',
    resolution: '2560x1440',
    fps: 25,
    uptimePercent: 99.8,
    imageUrl: '/sample.jpg',
    mapCoords: { x: 20, y: 30, angle: 45 },
    roiPolygon: [],
    enabledModules: ['AI-PERSON', 'AI-TRACK'],
    detections: [],
    peopleCountToday: 42,
    vehicleCountToday: 8,
    ruleConfig: {
      camera_id: 'CAM-001',
      zone: 'WAREHOUSE',
      rule: 'PERSON_INTRUSION',
      active_time: '22:00-06:00',
      confidence_threshold: 0.85,
      minimum_duration_seconds: 3,
      action: ['SAVE_SNAPSHOT'],
    },
  },
  {
    id: 'CAM-002',
    name: 'Hành lang Kỹ thuật Bắc',
    location: 'Khu phụ trợ',
    zone: 'PERIMETER',
    zoneLabel: 'Vành đai',
    status: 'offline',
    protocol: 'ONVIF / H.264',
    resolution: '1920x1080',
    fps: 0,
    uptimePercent: 91.2,
    imageUrl: '/sample2.jpg',
    mapCoords: { x: 60, y: 20, angle: 120 },
    roiPolygon: [],
    enabledModules: ['AI-PERSON'],
    detections: [],
    peopleCountToday: 5,
    vehicleCountToday: 0,
    ruleConfig: {
      camera_id: 'CAM-002',
      zone: 'PERIMETER',
      rule: 'PERIMETER_BREACH',
      active_time: '00:00-23:59',
      confidence_threshold: 0.8,
      minimum_duration_seconds: 2,
      action: ['SAVE_SNAPSHOT'],
    },
  },
];

const sampleEvents: SecurityEvent[] = [
  {
    id: 'EVT-2026-001',
    cameraId: 'CAM-001',
    cameraName: 'Kho Hàng A - Lối đi C3',
    zone: 'WAREHOUSE',
    zoneLabel: 'Kho hàng',
    timestamp: '2026-12-06T02:14:00',
    shift: 'night',
    eventType: 'Xâm nhập',
    severity: 'P1',
    confidence: 0.94,
    snapshotUrl: '/snap1.jpg',
    videoClipDurationSec: 15,
    videoTriggerOffsetSec: 5,
    description: 'Phát hiện người đi vào khu vực hạn chế ca đêm.',
    detectedObjects: ['Người #P-104'],
    verificationStatus: 'unverified',
    handlerName: '',
    resolutionResult: '',
    ruleApplied: 'PERSON_INTRUSION',
  },
  {
    id: 'EVT-2026-002',
    cameraId: 'CAM-001',
    cameraName: 'Kho Hàng A - Lối đi C3',
    zone: 'WAREHOUSE',
    zoneLabel: 'Kho hàng',
    timestamp: '2026-12-06T09:30:00',
    shift: 'day',
    eventType: 'Vượt tốc độ',
    severity: 'P2',
    confidence: 0.88,
    snapshotUrl: '/snap2.jpg',
    videoClipDurationSec: 12,
    videoTriggerOffsetSec: 4,
    description: 'Xe tải màu trắng di chuyển vượt ngưỡng tại cổng.',
    detectedObjects: ['Xe tải trắng'],
    vehicleDetails: { type: 'Xe tải', color: 'Trắng', plateNumber: '51C-849.21', speedKmh: 38 },
    verificationStatus: 'confirmed',
    handlerName: 'Trần Quốc Bảo',
    resolutionResult: 'Đã nhắc nhở tài xế giảm tốc độ.',
    ruleApplied: 'SPEED_LIMIT',
  },
];

test('computeDashboardKPIs aggregates camera status, unverified counts, and traffic accurately', () => {
  const kpis = computeDashboardKPIs(sampleCameras, sampleEvents, '2026-12-06');
  assert.equal(kpis.totalCameras, 2);
  assert.equal(kpis.onlineCameras, 1);
  assert.equal(kpis.offlineCameras, 1);
  assert.equal(kpis.alertCameras, 1);
  assert.equal(kpis.totalEventsToday, 2);
  assert.equal(kpis.criticalEventsCount, 2);
  assert.equal(kpis.unverifiedEventsCount, 1);
  assert.equal(kpis.totalPeopleToday, 47);
  assert.equal(kpis.totalVehiclesToday, 8);
  assert.equal(kpis.avgConfidence, 0.91);
});

test('filterSecurityEvents filters by search query (including vehicle color & plate), severity, and shift', () => {
  const byTruck = filterSecurityEvents(sampleEvents, { searchQuery: 'xe tải màu trắng' });
  assert.equal(byTruck.length, 1);
  assert.equal(byTruck[0].id, 'EVT-2026-002');

  const byNightP1 = filterSecurityEvents(sampleEvents, { severity: 'P1', shift: 'night' });
  assert.equal(byNightP1.length, 1);
  assert.equal(byNightP1[0].eventType, 'Xâm nhập');
});

test('computeSeverityBreakdown and computeTopAlertCameras compute deterministic totals', () => {
  const breakdown = computeSeverityBreakdown(sampleEvents);
  assert.equal(breakdown[0].key, 'P1');
  assert.equal(breakdown[0].count, 1);
  assert.equal(breakdown[0].percentage, 50);

  const topCams = computeTopAlertCameras(sampleCameras, sampleEvents);
  assert.equal(topCams[0].cameraId, 'CAM-001');
  assert.equal(topCams[0].eventCount, 2);
});

test('validateCameraRuleConfig validates thresholds, durations, and active_time format', () => {
  assert.equal(
    validateCameraRuleConfig({
      confidence_threshold: 0.85,
      minimum_duration_seconds: 3,
      active_time: '22:00-06:00',
    }).valid,
    true
  );
  assert.equal(
    validateCameraRuleConfig({
      confidence_threshold: 0.2,
      minimum_duration_seconds: 3,
      active_time: '22:00-06:00',
    }).valid,
    false
  );
  assert.equal(
    validateCameraRuleConfig({
      confidence_threshold: 0.85,
      minimum_duration_seconds: 3,
      active_time: 'invalid-time',
    }).valid,
    false
  );
});

test('serializeEventsToCsv produces UTF-8 BOM and properly escaped rows', () => {
  const csv = serializeEventsToCsv(sampleEvents);
  assert.ok(csv.startsWith('\uFEFFMã sự kiện,Camera'));
  assert.ok(csv.includes('EVT-2026-001'));
  assert.ok(csv.includes('51C-849.21'));
});

test('getScenarioZoneOptions aggregates unique camera zones accurately', () => {
  const zones = getScenarioZoneOptions(sampleCameras);
  assert.equal(zones.length, 2);
  assert.equal(zones[0].zone, 'WAREHOUSE');
  assert.equal(zones[0].count, 1);
  assert.equal(zones[1].zone, 'PERIMETER');
});

