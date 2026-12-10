import React from 'react';
import { ITEM_DEFS } from '../game/blocks';
import { HOTBAR_SIZE } from '../game/crafting';
import { getItemIconDataUrl } from '../game/textures';
import { HudSnapshot } from '../game/VoxelEngine';

interface GameHudProps {
  hud: HudSnapshot;
  atlasCanvas: HTMLCanvasElement | null;
  onSelectSlot: (idx: number) => void;
  onToggleMute: () => void;
  onToggleInventory: () => void;
  onToggleTime: () => void;
  onPause: () => void;
}

const HeartIcon: React.FC<{ state: 'full' | 'half' | 'empty' }> = ({ state }) => (
  <svg viewBox="0 0 18 18" className="w-4 h-4 sm:w-5 sm:h-5 drop-shadow-[1px_1px_0_rgba(0,0,0,0.9)]">
    {/* Dark outer socket */}
    <path
      d="M3 3h4v2h1V4h2v1h1V3h4v5h-1v2h-2v2h-2v2H8v-2H6v-2H4V8H3z"
      fill="#18181e"
      stroke="#09090c"
      strokeWidth="1.2"
    />
    {state === 'full' && (
      <>
        <path d="M4 4h3v2h2V4h4v4h-1v2h-2v2H8v-2H6V8H4z" fill="#e12d39" />
        <rect x="5" y="5" width="2" height="2" fill="#ff8a90" />
      </>
    )}
    {state === 'half' && (
      <>
        <path d="M4 4h3v2h2v6H8v-2H6V8H4z" fill="#e12d39" />
        <rect x="5" y="5" width="2" height="2" fill="#ff8a90" />
      </>
    )}
  </svg>
);

const HungerIcon: React.FC<{ state: 'full' | 'half' | 'empty' }> = ({ state }) => (
  <svg viewBox="0 0 18 18" className="w-4 h-4 sm:w-5 sm:h-5 drop-shadow-[1px_1px_0_rgba(0,0,0,0.9)]">
    <path
      d="M5 10h2V8h2V5h4v4h-2v2H9v2H7v2H4v-3h1z"
      fill="#1b1817"
      stroke="#09090c"
      strokeWidth="1.2"
    />
    {state !== 'empty' && (
      <>
        <path
          d={state === 'full' ? 'M8 8h2V6h3v3h-2v2H9v1H7v-2h1z' : 'M8 8h2V6h1v5H9v1H7v-2h1z'}
          fill="#c4763c"
        />
        <rect x="4" y="12" width="3" height="2" fill="#ece5d5" />
      </>
    )}
  </svg>
);

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  atlasCanvas,
  onSelectSlot,
  onToggleMute,
  onToggleInventory,
  onToggleTime,
  onPause,
}) => {
  const heldSlot = hud.slots[hud.selectedSlot];
  const heldItem = heldSlot ? ITEM_DEFS[heldSlot.itemId] : null;
  const xpPct = Math.min(100, Math.round((hud.xp / 15) * 100));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Peripheral damage flash */}
      {hud.hurtFlash > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 90px rgba(215, 32, 32, ${Math.min(0.65, hud.hurtFlash * 0.65)})`,
          }}
        />
      )}

      {/* Center Crosshair */}
      {!hud.inventoryOpen && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <svg viewBox="0 0 24 24" className="w-6 h-6">
            <rect x="11" y="4" width="2" height="16" fill="#ffffff" fillOpacity="0.9" stroke="#111116" strokeWidth="0.6" />
            <rect x="4" y="11" width="16" height="2" fill="#ffffff" fillOpacity="0.9" stroke="#111116" strokeWidth="0.6" />
          </svg>
        </div>
      )}

      {/* Top-Left Compact World Readout */}
      <div className="fixed top-3 left-3 flex flex-col gap-1">
        <div className="mc-panel px-3 py-1.5 flex items-center gap-3 text-xs text-stone-100">
          <span className="font-bold tracking-wide text-amber-200 tabular-nums">
            DAY {hud.dayCount} · {hud.timeOfDayLabel.toUpperCase()}
          </span>
          <span className="text-stone-300 tabular-nums">
            {hud.coords.x}, {hud.coords.y}, {hud.coords.z}
          </span>
        </div>
        {hud.targetBlockName && !hud.inventoryOpen && (
          <div className="px-2.5 py-1 bg-[#181a20]/85 border border-[#545864] text-[11px] text-stone-100 w-fit">
            <span className="font-bold">{hud.targetBlockName}</span>
            {hud.targetHint && <span className="ml-2 text-amber-300">{hud.targetHint}</span>}
          </div>
        )}
      </div>

      {/* Top-Right Utility Square Buttons */}
      <div className="fixed top-3 right-3 flex items-center gap-1.5 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Inventory and Crafting (E)"
          title="Inventory & Crafting (E)"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleInventory();
          }}
          className="mc-btn w-9 h-9 flex items-center justify-center cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="4" y="6" width="16" height="14" fill="#8b5e34" stroke="#1b1e24" />
            <path d="M4 11h16M10 11v3h4v-3" stroke="#f5e9d3" strokeWidth="1.8" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label={hud.isNight ? 'Switch to Daytime (T)' : 'Switch to Nighttime (T)'}
          title="Toggle Day/Night (T)"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleTime();
          }}
          className="mc-btn w-9 h-9 flex items-center justify-center cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5">
            {hud.isNight ? (
              <path d="M15 4a8 8 0 1 0 5 14A7 7 0 0 1 15 4z" fill="#dbe6ff" stroke="#181a20" strokeWidth="1.4" />
            ) : (
              <circle cx="12" cy="12" r="5" fill="#ffe169" stroke="#181a20" strokeWidth="1.5" />
            )}
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label={hud.muted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
          title={hud.muted ? 'Unmute (M)' : 'Mute (M)'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="mc-btn w-9 h-9 flex items-center justify-center cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5">
            <path d="M5 9h4l5-4v14l-5-4H5z" fill="#f3f4f6" stroke="#181a20" strokeWidth="1.4" />
            {hud.muted ? (
              <path d="M17 9l4 6M21 9l-4 6" stroke="#ef4444" strokeWidth="2.2" />
            ) : (
              <path d="M17 9a5 5 0 0 1 0 6" fill="none" stroke="#a3e635" strokeWidth="2.2" />
            )}
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Pause Game (P)"
          title="Pause (P / Esc)"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="mc-btn w-9 h-9 flex items-center justify-center cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5">
            <rect x="6" y="5" width="4" height="14" fill="#f3f4f6" stroke="#181a20" strokeWidth="1.2" />
            <rect x="14" y="5" width="4" height="14" fill="#f3f4f6" stroke="#181a20" strokeWidth="1.2" />
          </svg>
        </button>
      </div>

      {/* Bottom-Center Survival Bars + Hotbar */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
        {/* Held Item Clue */}
        {heldItem && (
          <div className="text-xs font-bold text-white mc-text-shadow tracking-wide">
            {heldItem.name}
            <span className="ml-2 text-stone-300 font-normal">· {heldItem.roleHint}</span>
          </div>
        )}

        {/* Hearts, Hunger & XP Bar (Survival Mode) */}
        {!hud.isCreative && (
          <div className="w-[min(468px,94vw)] flex flex-col gap-1.5 px-1">
            <div className="flex items-center justify-between gap-6">
              <div className="flex items-center gap-0.5" aria-label={`Health ${hud.health} of ${hud.maxHealth}`}>
                {Array.from({ length: 10 }).map((_, i) => {
                  const val = hud.health - i * 2;
                  const state = val >= 2 ? 'full' : val === 1 ? 'half' : 'empty';
                  return <HeartIcon key={i} state={state} />;
                })}
              </div>
              <div className="flex items-center gap-0.5" aria-label={`Hunger ${hud.hunger} of ${hud.maxHunger}`}>
                {Array.from({ length: 10 }).map((_, i) => {
                  const val = hud.hunger - (9 - i) * 2;
                  const state = val >= 2 ? 'full' : val === 1 ? 'half' : 'empty';
                  return <HungerIcon key={i} state={state} />;
                })}
              </div>
            </div>

            {/* XP Bar */}
            <div className="relative h-2 bg-[#1a1d24] border border-[#0b0d11]">
              <div className="h-full bg-[#7be038]" style={{ width: `${xpPct}%` }} />
              <span className="absolute left-1/2 -top-4 -translate-x-1/2 text-xs font-black text-[#8ef748] mc-text-shadow tabular-nums">
                {hud.level}
              </span>
            </div>
          </div>
        )}

        {/* 9-Slot Hotbar */}
        <div className="mc-panel p-1 flex items-center gap-1 pointer-events-auto" role="toolbar" aria-label="Hotbar">
          {Array.from({ length: HOTBAR_SIZE }).map((_, idx) => {
            const slot = hud.slots[idx];
            const active = hud.selectedSlot === idx;
            const iconUrl = slot && atlasCanvas ? getItemIconDataUrl(slot.itemId, atlasCanvas) : null;
            const itemName = slot ? ITEM_DEFS[slot.itemId]?.name ?? 'Item' : `Empty Slot ${idx + 1}`;

            return (
              <button
                key={idx}
                type="button"
                tabIndex={-1}
                aria-label={`${idx + 1}: ${itemName}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectSlot(idx);
                }}
                className={`relative w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center cursor-pointer ${
                  active ? 'mc-slot-active' : 'mc-slot'
                }`}
              >
                <span className="absolute top-0.5 left-1 text-[9px] font-bold text-stone-400 tabular-nums">
                  {idx + 1}
                </span>
                {iconUrl && (
                  <img
                    src={iconUrl}
                    alt={itemName}
                    className="w-8 h-8 pixelated pointer-events-none"
                  />
                )}
                {slot && slot.count > 1 && (
                  <span className="absolute bottom-0 right-1 text-xs font-black text-white mc-text-shadow tabular-nums">
                    {slot.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
