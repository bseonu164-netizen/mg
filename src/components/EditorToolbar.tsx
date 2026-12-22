import { EDITOR_TOOLS } from '../game/storage';
import { ObstacleType } from '../game/types';
import { ArrowLeft, ChevronLeft, ChevronRight, Eraser, Play, Trash2 } from 'lucide-react';

interface EditorToolbarProps {
  selectedTool: ObstacleType | 'erase';
  onSelectTool: (tool: ObstacleType | 'erase') => void;
  onScroll: (deltaBlocks: number) => void;
  onClearAll: () => void;
  onPlayTest: () => void;
  onExit: () => void;
  editorCamX: number;
  levelLength: number;
  objectCount: number;
}

export function EditorToolbar({
  selectedTool,
  onSelectTool,
  onScroll,
  onClearAll,
  onPlayTest,
  onExit,
  editorCamX,
  levelLength,
  objectCount,
}: EditorToolbarProps) {
  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExit}
            aria-label="타이틀로 나가기"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1836]/90 border-2 border-white/75 text-sm font-bold text-white hover:bg-[#162755] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            나가기
          </button>
          <span className="hidden sm:inline text-sm font-bold text-white hud-text-shadow-sm whitespace-nowrap">
            스테이지 에디터 · {objectCount}개 오브젝트
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onScroll(-8)}
            aria-label="왼쪽으로 이동"
            className="p-2 rounded-lg bg-[#0d1836]/90 border-2 border-white/70 text-white hover:bg-[#162755] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-mono-num text-xs font-bold text-white hud-text-shadow-sm min-w-[66px] text-center">
            X {Math.round(editorCamX)}/{levelLength}
          </span>
          <button
            type="button"
            onClick={() => onScroll(8)}
            aria-label="오른쪽으로 이동"
            className="p-2 rounded-lg bg-[#0d1836]/90 border-2 border-white/70 text-white hover:bg-[#162755] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClearAll}
            aria-label="모두 지우기"
            className="flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#4c0519]/90 border-2 border-rose-300/80 text-xs font-bold text-white hover:bg-rose-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">비우기</span>
          </button>

          <button
            type="button"
            onClick={onPlayTest}
            data-testid="editor-play-test"
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7dff00] border-2 border-[#050811] text-sm font-bold text-[#050811] gd-button-bevel cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            테스트 플레이
          </button>
        </div>
      </div>

      {/* Bottom Tool Palette Dock */}
      <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
        <div className="text-xs font-bold text-white/90 hud-text-shadow-sm">
          격자 클릭으로 배치 · 우클릭으로 삭제 · A/D 또는 화살표로 화면 이동
        </div>
        <div className="flex items-center gap-1.5 p-2 rounded-xl bg-[#07112b]/95 border-2 border-white/80 max-w-full overflow-x-auto gd-panel-frame">
          {EDITOR_TOOLS.map((tool) => {
            const active = selectedTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                className={`flex flex-col items-center justify-center gap-1 min-w-[58px] px-2 py-1.5 rounded-lg border-2 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#7dff00] text-[#050811] border-white'
                    : 'bg-[#101f46] text-white border-white/25 hover:border-white/70'
                }`}
              >
                {tool.id === 'erase' ? (
                  <Eraser className="w-4 h-4" />
                ) : (
                  <span
                    className="w-4 h-4 rounded-sm border border-black/70"
                    style={{
                      backgroundColor: tool.color,
                      boxShadow: tool.accent ? `inset 0 2px 0 ${tool.accent}` : undefined,
                    }}
                  />
                )}
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
