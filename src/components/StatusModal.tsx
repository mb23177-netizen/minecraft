import React from 'react';
import { HudSnapshot } from '../game/VoxelEngine';

interface StatusModalProps {
  mode: 'paused' | 'gameover';
  hud: HudSnapshot;
  onResume: () => void;
  onRespawn: () => void;
  onToggleMode: () => void;
  onNewWorld: () => void;
  onReturnTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  mode,
  hud,
  onResume,
  onRespawn,
  onToggleMode,
  onNewWorld,
  onReturnTitle,
}) => {
  const isGameOver = mode === 'gameover';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isGameOver ? 'You Died' : 'Game Paused'}
    >
      <div className="mc-panel w-full max-w-md p-6 text-center text-stone-100">
        <h2
          className={`text-2xl font-black uppercase tracking-widest mb-1 mc-text-shadow ${
            isGameOver ? 'text-red-400' : 'text-amber-200'
          }`}
        >
          {isGameOver ? 'You Died' : 'Game Paused'}
        </h2>
        <p className="text-xs text-stone-300 mb-5">
          {isGameOver
            ? 'Your expedition ended—respawn to continue building.'
            : `${hud.isCreative ? 'Creative' : 'Survival'} Mode · Day ${hud.dayCount}`}
        </p>

        {/* Stat Tiles */}
        <div className="grid grid-cols-3 gap-2 mb-6">
          <div className="mc-slot p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Mined</div>
            <div className="text-lg font-black text-white tabular-nums">{hud.blocksMined}</div>
          </div>
          <div className="mc-slot p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Placed</div>
            <div className="text-lg font-black text-white tabular-nums">{hud.blocksPlaced}</div>
          </div>
          <div className="mc-slot p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Mobs</div>
            <div className="text-lg font-black text-white tabular-nums">{hud.mobsDefeated}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {isGameOver ? (
            <button
              type="button"
              data-start="true"
              onClick={onRespawn}
              className="mc-btn mc-btn-green w-full py-3 text-sm font-black uppercase tracking-wider cursor-pointer"
            >
              Respawn World
            </button>
          ) : (
            <button
              type="button"
              onClick={onResume}
              className="mc-btn mc-btn-green w-full py-3 text-sm font-black uppercase tracking-wider cursor-pointer"
            >
              Resume Game
            </button>
          )}

          {!isGameOver && (
            <button
              type="button"
              onClick={onToggleMode}
              className="mc-btn w-full py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Switch to {hud.isCreative ? 'Survival' : 'Creative'} Mode
            </button>
          )}

          <button
            type="button"
            onClick={onNewWorld}
            className="mc-btn w-full py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            Generate New World
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="mc-btn w-full py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
