import { useEffect, useState } from 'react';
import { AlertCircle, ArrowUpRight, Bot, Send } from 'lucide-react';
import type { AssistantQueryResponse, CameraFeed, ScenarioId, SecurityEvent } from '../types/vision';
import { SUGGESTED_ASSISTANT_QUERIES } from '../data/seedData';
import { computeDashboardKPIs } from '../utils/analytics';
import { SeverityText, VerificationText, formatDateTimeVN } from './StatusFormatting';

interface AIAssistantViewProps {
  scenarioId: ScenarioId;
  cameras: CameraFeed[];
  events: SecurityEvent[];
  suggestedQueries?: string[];
  onInspectEvent: (event: SecurityEvent) => void;
  onInspectCamera: (cameraId: string) => void;
}

interface AssistantTurn {
  id: string;
  query: string;
  response?: AssistantQueryResponse;
  error?: string;
  timestamp: string;
}

export function AIAssistantView({
  scenarioId,
  cameras,
  events,
  suggestedQueries,
  onInspectEvent,
  onInspectCamera,
}: AIAssistantViewProps) {
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<AssistantTurn[]>([]);

  useEffect(() => {
    setTurns([]);
    setInputQuery('');
  }, [scenarioId]);

  const activeSuggestedQueries = suggestedQueries ?? SUGGESTED_ASSISTANT_QUERIES;

  const submitQuery = async (rawText: string) => {
    const query = rawText.trim();
    if (!query || loading) return;

    setInputQuery('');
    setLoading(true);
    const turnId = `turn-${Date.now()}`;
    const kpis = computeDashboardKPIs(cameras, events);

    try {
      const res = await fetch('/api/assistant/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          cameras,
          events,
          kpis,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTurns((prev) => [
          {
            id: turnId,
            query,
            error: data.error || 'Không thể truy vấn Trợ lý AI.',
            timestamp: new Date().toISOString(),
          },
          ...prev,
        ]);
      } else {
        setTurns((prev) => [
          {
            id: turnId,
            query,
            response: data as AssistantQueryResponse,
            timestamp: new Date().toISOString(),
          },
          ...prev,
        ]);
      }
    } catch {
      setTurns((prev) => [
        {
          id: turnId,
          query,
          error: 'Lỗi kết nối tới máy chủ Trợ lý AI.',
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitQuery(inputQuery);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Query & Suggested Prompts */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-md bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Bot className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Trợ lý AI Camera
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Truy vấn trực tiếp cơ sở dữ liệu camera và bằng chứng sự kiện bằng ngôn ngữ tự nhiên.
            </p>
          </div>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-3">
          <label htmlFor="assistant-query-input" className="block text-xs font-medium text-slate-700">
            Đặt câu hỏi điều hành
          </label>
          <textarea
            id="assistant-query-input"
            rows={3}
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            placeholder={
              scenarioId === 'airport'
                ? 'Ví dụ: Có hành lý bỏ quên nào tại nhà ga không?'
                : 'Ví dụ: Những sự kiện bất thường xảy ra trong ca đêm?'
            }
            className="w-full text-xs border border-slate-300 rounded-md p-3 bg-white text-slate-900"
          />
          <button
            type="submit"
            disabled={loading || !inputQuery.trim()}
            className="w-full py-2.5 px-4 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 flex items-center justify-center gap-1.5"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {loading ? 'Đang truy vấn dữ liệu...' : 'Truy vấn dữ liệu Camera'}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          <div className="text-xs font-semibold text-slate-800">Câu hỏi mẫu nhanh</div>
          <div className="flex flex-col gap-1.5">
            {activeSuggestedQueries.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => submitQuery(prompt)}
                className="text-left px-3 py-2 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-slate-800 transition-colors flex items-center justify-between gap-2"
              >
                <span>{prompt}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 rounded-md bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
          <strong className="text-slate-900">Nguyên tắc chống suy diễn:</strong> Trợ lý AI chỉ tổng hợp
          từ {cameras.length} camera và {events.length} sự kiện đã được xử lý thực tế trong hệ thống, kèm
          liên kết bằng chứng để kiểm chứng.
        </div>
      </div>

      {/* Right Results & Linked Evidence */}
      <div className="lg:col-span-7 space-y-4">
        {loading && (
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <div className="h-4 w-48 bg-slate-200 rounded animate-pulse" />
            <div className="h-3 w-full bg-slate-100 rounded animate-pulse" />
            <div className="h-3 w-5/6 bg-slate-100 rounded animate-pulse" />
          </div>
        )}

        {turns.length === 0 && !loading ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-2">
            <Bot className="h-8 w-8 text-slate-400 mx-auto" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Sẵn sàng truy vấn dữ liệu giám sát
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Chọn một câu hỏi mẫu ở bên trái hoặc nhập yêu cầu của bạn để tổng hợp số liệu người/xe,
              camera mất kết nối hoặc tìm kiếm bằng chứng theo khung giờ.
            </p>
          </div>
        ) : (
          turns.map((turn) => {
            const matchedEvents = turn.response
              ? events.filter((e) => turn.response!.matchedEventIds.includes(e.id))
              : [];
            const matchedCameras = turn.response
              ? cameras.filter((c) => turn.response!.matchedCameraIds.includes(c.id))
              : [];

            return (
              <article
                key={turn.id}
                className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="text-sm font-semibold text-slate-900">“{turn.query}”</div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
                    {formatDateTimeVN(turn.timestamp)}
                  </span>
                </div>

                {turn.error && (
                  <div
                    role="alert"
                    className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{turn.error}</span>
                  </div>
                )}

                {turn.response && (
                  <div className="space-y-4">
                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                      {turn.response.answer}
                    </p>

                    {turn.response.metrics.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                        {turn.response.metrics.map((m, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-md bg-slate-50 border border-slate-200"
                          >
                            <div className="text-[11px] text-slate-500">{m.label}</div>
                            <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                              {m.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {matchedCameras.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-slate-500">Camera liên quan:</span>
                        {matchedCameras.map((cam) => (
                          <button
                            key={cam.id}
                            type="button"
                            onClick={() => onInspectCamera(cam.id)}
                            className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 font-mono text-slate-900"
                          >
                            {cam.id} · {cam.zoneLabel}
                          </button>
                        ))}
                      </div>
                    )}

                    {matchedEvents.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <div className="text-xs font-semibold text-slate-700">
                          Bằng chứng trích xuất ({matchedEvents.length})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {matchedEvents.map((ev) => (
                            <div
                              key={ev.id}
                              className="border border-slate-200 rounded-md p-3 flex gap-3 items-start bg-slate-50"
                            >
                              <img
                                src={ev.snapshotUrl}
                                alt={ev.id}
                                referrerPolicy="no-referrer"
                                className="h-14 w-20 object-cover rounded border border-slate-200 shrink-0 bg-slate-900"
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="font-mono font-semibold text-slate-900">
                                    {ev.id}
                                  </span>
                                  <SeverityText severity={ev.severity} />
                                </div>
                                <div className="text-xs font-medium text-slate-800 truncate">
                                  {ev.eventType} · {ev.cameraId}
                                </div>
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <VerificationText status={ev.verificationStatus} />
                                  <button
                                    type="button"
                                    onClick={() => onInspectEvent(ev)}
                                    className="text-blue-700 hover:underline font-medium whitespace-nowrap"
                                  >
                                    Mở bằng chứng
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {turn.response.disclaimer && (
                      <div className="text-[11px] text-slate-500 pt-1">
                        {turn.response.disclaimer}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
