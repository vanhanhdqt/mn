import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'ai-camera-vision-v2' });
  });

  // Natural Language Camera Assistant grounded strictly in live camera & event database
  app.post('/api/assistant/query', async (req, res) => {
    try {
      const { query, cameras, events, kpis } = req.body ?? {};
      if (!query || typeof query !== 'string' || !query.trim()) {
        return res.status(400).json({ error: 'Vui lòng nhập câu hỏi truy vấn.' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trong môi trường máy chủ. Vui lòng thiết lập khóa API trong phần Secrets để kích hoạt Trợ lý AI.',
        });
      }

      const systemContext = {
        kpis: kpis ?? {},
        cameras: Array.isArray(cameras)
          ? cameras.map((c: Record<string, unknown>) => ({
              id: c.id,
              name: c.name,
              zone: c.zone,
              zoneLabel: c.zoneLabel,
              status: c.status,
              peopleCountToday: c.peopleCountToday,
              vehicleCountToday: c.vehicleCountToday,
              enabledModules: c.enabledModules,
              ruleConfig: c.ruleConfig,
            }))
          : [],
        events: Array.isArray(events)
          ? events.map((e: Record<string, unknown>) => ({
              id: e.id,
              cameraId: e.cameraId,
              cameraName: e.cameraName,
              zoneLabel: e.zoneLabel,
              timestamp: e.timestamp,
              shift: e.shift,
              eventType: e.eventType,
              severity: e.severity,
              confidence: e.confidence,
              description: e.description,
              detectedObjects: e.detectedObjects,
              vehicleDetails: e.vehicleDetails,
              verificationStatus: e.verificationStatus,
              handlerName: e.handlerName,
              resolutionResult: e.resolutionResult,
            }))
          : [],
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Câu hỏi của người quản lý: "${query.trim()}"\n\nDữ liệu thực tế hệ thống camera & sự kiện (JSON):\n${JSON.stringify(systemContext)}`,
        config: {
          systemInstruction:
            'Bạn là Trợ lý AI Camera Vision V2. Hãy trả lời câu hỏi của người quản lý bằng tiếng Việt ngắn gọn, rõ ràng, chuyên nghiệp. NGUYÊN TẮC BẮT BUỘC: Chỉ trả lời dựa trên dữ liệu và bằng chứng thực tế trong JSON được cung cấp. Tuyệt đối không tự suy diễn sự kiện từ video chưa xử lý hoặc bịa đặt mã camera/mã sự kiện không có trong dữ liệu. Luôn nêu rõ mã camera (ví dụ CAM-005), mã sự kiện (ví dụ EVT-2026-0418), trạng thái xác minh thực tế (AI chỉ tạo cảnh báo nghi vấn, cần con người xác minh). Trả về đúng schema JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description:
                  'Câu trả lời tổng hợp bằng tiếng Việt dựa trên dữ liệu camera và sự kiện thực tế.',
              },
              matchedEventIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Danh sách mã sự kiện (EVT-...) liên quan trực tiếp đến câu hỏi.',
              },
              matchedCameraIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Danh sách mã camera (CAM-...) liên quan đến câu hỏi.',
              },
              metrics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.STRING },
                  },
                  required: ['label', 'value'],
                },
                description: 'Từ 1 đến 4 chỉ số tóm tắt trích xuất từ dữ liệu.',
              },
              disclaimer: {
                type: Type.STRING,
                description: 'Ghi chú nguyên tắc xác minh con người nếu có cảnh báo nghi vấn.',
              },
            },
            required: ['answer', 'matchedEventIds', 'matchedCameraIds', 'metrics'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Lỗi không xác định khi gọi Trợ lý AI.';
      console.error('Assistant query error:', message);
      return res.status(500).json({ error: message });
    }
  });

  // Multimodal frame inspection for a live camera snapshot
  app.post('/api/vision/analyze-frame', async (req, res) => {
    try {
      const { cameraId, cameraName, zoneLabel, imageUrl, activeModules } = req.body ?? {};
      if (!imageUrl || typeof imageUrl !== 'string') {
        return res.status(400).json({ error: 'Thiếu đường dẫn hình ảnh khung hình.' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trong môi trường máy chủ để phân tích khung hình.',
        });
      }

      // Safely resolve local image asset inside /src/assets/images/
      const cleanRelPath = imageUrl.replace(/^\/+/, '');
      const resolvedPath = path.resolve(__dirname, cleanRelPath);
      const allowedBase = path.resolve(__dirname, 'src', 'assets', 'images');

      if (!resolvedPath.startsWith(allowedBase) || !fs.existsSync(resolvedPath)) {
        return res.status(400).json({ error: 'Không tìm thấy tệp hình ảnh khung hình hợp lệ.' });
      }

      const imageBuffer = fs.readFileSync(resolvedPath);
      const base64Image = imageBuffer.toString('base64');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: base64Image,
              },
            },
            {
              text: `Phân tích khung hình từ camera ${cameraId ?? ''} (${cameraName ?? ''}) tại khu vực ${zoneLabel ?? ''}. Các module AI đang bật: ${Array.isArray(activeModules) ? activeModules.join(', ') : 'AI-PERSON, AI-VEHICLE, AI-PPE'}. Hãy đếm số người, số phương tiện, kiểm tra trang bị bảo hộ (mũ bảo hộ, áo phản quang) và ghi nhận dấu hiệu bất thường nếu có. Lưu ý: chỉ nêu quan sát thực tế trên ảnh và đánh dấu mức độ nghi vấn để con người xác minh.`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              observedPeopleCount: { type: Type.INTEGER },
              observedVehicleCount: { type: Type.INTEGER },
              ppeComplianceNotes: { type: Type.STRING },
              potentialAnomalies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              confidenceNote: { type: Type.STRING },
            },
            required: [
              'summary',
              'observedPeopleCount',
              'observedVehicleCount',
              'ppeComplianceNotes',
              'potentialAnomalies',
              'confidenceNote',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Lỗi không xác định khi phân tích khung hình.';
      console.error('Frame vision analysis error:', message);
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Camera Vision V2 server listening on http://localhost:${PORT}`);
  });
}

createServer();
