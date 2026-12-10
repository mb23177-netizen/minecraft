import React from 'react';

interface TitleScreenProps {
  isCreative: boolean;
  onSelectMode: (creative: boolean) => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  isCreative,
  onSelectMode,
  onStart,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between px-6 py-8 pointer-events-none">
      {/* Top negative-space lockup over open sky */}
      <div className="flex flex-col items-center mt-4 sm:mt-8 pointer-events-auto">
        <svg
          viewBox="0 0 540 116"
          className="w-[min(520px,90vw)] h-auto drop-shadow-[0_6px_0_rgba(18,22,30,0.85)]"
          role="img"
          aria-label="BlockCraft"
        >
          {/* Carved stone plaque backing */}
          <rect x="14" y="14" width="512" height="88" fill="#464b54" stroke="#1b1e24" strokeWidth="6" />
          <rect x="20" y="20" width="500" height="12" fill="#639e42" />
          <rect x="20" y="32" width="500" height="5" fill="#49792e" />
          {/* Corner voxel rivets */}
          <rect x="24" y="84" width="8" height="8" fill="#2c3038" />
          <rect x="508" y="84" width="8" height="8" fill="#2c3038" />
          {/* Blocky title lettering */}
          <text
            x="270"
            y="78"
            textAnchor="middle"
            fill="#f7f4e9"
            stroke="#1b1e24"
            strokeWidth="7"
            paintOrder="stroke fill"
            fontFamily="ui-monospace, Menlo, Consolas, monospace"
            fontWeight="900"
            fontSize="50"
            letterSpacing="6"
          >
            BLOCKCRAFT
          </text>
        </svg>
      </div>

      {/* Center-bottom clear action cluster keeping center flyover vista open */}
      <div className="flex flex-col items-center gap-4 mb-2 pointer-events-auto">
        <div className="flex items-center gap-2" role="group" aria-label="Game Mode">
          <button
            type="button"
            onClick={() => onSelectMode(false)}
            className={`px-5 py-2.5 text-sm font-bold uppercase tracking-wider cursor-pointer ${
              !isCreative ? 'mc-btn mc-btn-green' : 'mc-btn opacity-85'
            }`}
          >
            Survival Mode
          </button>
          <button
            type="button"
            onClick={() => onSelectMode(true)}
            className={`px-5 py-2.5 text-sm font-bold uppercase tracking-wider cursor-pointer ${
              isCreative ? 'mc-btn mc-btn-green' : 'mc-btn opacity-85'
            }`}
          >
            Creative Mode
          </button>
        </div>

        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="mc-btn mc-btn-green px-12 py-3.5 text-lg font-black uppercase tracking-widest cursor-pointer"
        >
          Enter World
        </button>

        <p className="text-xs sm:text-sm font-semibold text-white/95 mc-text-shadow text-center tracking-wide">
          WASD Move · Space Jump · Click / F Mine · Right-Click / G Place · E Craft · Esc Pause
        </p>
      </div>
    </div>
  );
};
