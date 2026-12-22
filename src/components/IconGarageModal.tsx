import { ICON_OPTIONS, PALETTE_OPTIONS } from '../game/levels';
import { IconShapeId, PlayerCosmetics } from '../game/types';
import { CubePreviewSvg } from './Icons';

interface IconGarageModalProps {
  cosmetics: PlayerCosmetics;
  onChange: (next: PlayerCosmetics) => void;
  onClose: () => void;
}

export function IconGarageModal({ cosmetics, onChange, onClose }: IconGarageModalProps) {
  const palette = PALETTE_OPTIONS[cosmetics.paletteIndex] ?? PALETTE_OPTIONS[0];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label="아이콘 꾸미기"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-[#0e1b3d] border-[3px] border-white/85 p-6 gd-panel-frame"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-2xl font-bold tracking-tight text-white">아이콘 꾸미기</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md bg-white/15 hover:bg-white/25 text-sm font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            닫기
          </button>
        </div>

        {/* Live Cube Preview */}
        <div className="flex items-center gap-4 p-4 mb-5 rounded-lg bg-[#071026] border border-white/20">
          <CubePreviewSvg
            iconId={cosmetics.iconId}
            primary={palette.primary}
            secondary={palette.secondary}
            size={64}
          />
          <div>
            <div className="text-lg font-bold text-white">{palette.name}</div>
            <div className="text-sm text-sky-200/80">
              {ICON_OPTIONS.find((i) => i.id === cosmetics.iconId)?.name ?? '클래식'} 큐브
            </div>
          </div>
        </div>

        {/* Icon Shapes */}
        <div className="mb-5">
          <div className="text-xs font-bold tracking-wide text-sky-200/80 mb-2">큐브 모양</div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {ICON_OPTIONS.map((item) => {
              const active = cosmetics.iconId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`${item.name} 모양 선택`}
                  onClick={() => onChange({ ...cosmetics, iconId: item.id as IconShapeId })}
                  className={`flex flex-col items-center gap-1 p-2 rounded-lg border-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/20 border-[#7dff00]'
                      : 'bg-[#071026] border-white/20 hover:border-white/60'
                  }`}
                >
                  <CubePreviewSvg
                    iconId={item.id}
                    primary={palette.primary}
                    secondary={palette.secondary}
                    size={38}
                  />
                  <span className="text-[11px] font-bold text-white whitespace-nowrap">{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Color Palettes */}
        <div>
          <div className="text-xs font-bold tracking-wide text-sky-200/80 mb-2">색상 조합</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {PALETTE_OPTIONS.map((pal, idx) => {
              const active = cosmetics.paletteIndex === idx;
              return (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => onChange({ ...cosmetics, paletteIndex: idx })}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/20 border-[#7dff00]'
                      : 'bg-[#071026] border-white/20 hover:border-white/60'
                  }`}
                >
                  <span className="flex items-center shrink-0">
                    <span
                      className="w-5 h-5 rounded-sm border border-black"
                      style={{ backgroundColor: pal.primary }}
                    />
                    <span
                      className="w-5 h-5 rounded-sm border border-black -ml-1"
                      style={{ backgroundColor: pal.secondary }}
                    />
                  </span>
                  <span className="text-xs font-bold text-white truncate">{pal.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
