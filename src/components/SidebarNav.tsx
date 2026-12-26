import {
  Activity,
  Bot,
  Camera,
  History,
  LayoutDashboard,
  Plane,
  Settings2,
  Warehouse,
  X,
} from 'lucide-react';
import type { NavigationTab, ScenarioId } from '../types/vision';

interface SidebarNavProps {
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  activeScenario: ScenarioId;
  onSelectScenario: (scenario: ScenarioId) => void;
  unverifiedCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function SidebarNav({
  activeTab,
  onSelectTab,
  activeScenario,
  onSelectScenario,
  unverifiedCount,
  mobileOpen,
  onCloseMobile,
}: SidebarNavProps) {
  const navItems: Array<{
    id: NavigationTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'live', label: 'Giám sát trực tiếp', icon: Camera },
    {
      id: 'events',
      label: 'Lịch sử & Bằng chứng',
      icon: History,
      count: unverifiedCount > 0 ? unverifiedCount : undefined,
    },
    { id: 'config', label: 'Cấu hình AI', icon: Settings2 },
    { id: 'assistant', label: 'Trợ lý AI Camera', icon: Bot },
  ];

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200 w-[252px]">
      <div>
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
              AI Camera Vision
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng menu điều hướng"
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scenario Switcher */}
        <div className="px-3 pt-4 pb-2">
          <div className="px-1 text-[11px] font-medium text-slate-500 mb-1.5">
            Kịch bản giám sát
          </div>
          <div
            role="group"
            aria-label="Chọn kịch bản giám sát"
            className="grid grid-cols-1 gap-1 p-1 bg-slate-100 rounded-md"
          >
            <button
              type="button"
              onClick={() => {
                onSelectScenario('airport');
                onCloseMobile();
              }}
              aria-pressed={activeScenario === 'airport'}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                activeScenario === 'airport'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Plane className="h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
              <span className="truncate">An ninh Sân bay (Demo A–Z)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectScenario('industrial');
                onCloseMobile();
              }}
              aria-pressed={activeScenario === 'industrial'}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                activeScenario === 'industrial'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Warehouse className="h-3.5 w-3.5 shrink-0 text-slate-700" aria-hidden="true" />
              <span className="truncate">Nhà máy & Kho bãi</span>
            </button>
          </div>
        </div>

        <nav aria-label="Điều hướng chính" className="px-3 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isActive ? 'text-slate-200' : 'text-red-700 font-semibold'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 text-xs text-slate-600 space-y-1.5">
        <div className="font-medium text-slate-900">
          {activeScenario === 'airport'
            ? 'Chỉ huy An ninh Hàng không'
            : 'Trung tâm Điều hành An ninh'}
        </div>
        <div className="flex items-center justify-between text-slate-500">
          <span>Nguyên tắc vận hành</span>
          <span className="font-mono tabular-nums">24/7</span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-500">
          AI tạo cảnh báo nghi vấn; nhân sự trực tiếp xác minh trước khi kết luận.
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
