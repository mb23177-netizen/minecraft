import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { InventoryModal } from './components/InventoryModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { GameModeState, HudSnapshot, VoxelEngine } from './game/VoxelEngine';

const INITIAL_HUD: HudSnapshot = {
  health: 20,
  maxHealth: 20,
  hunger: 20,
  maxHunger: 20,
  xp: 0,
  level: 1,
  selectedSlot: 0,
  slots: new Array(36).fill(null),
  isCreative: false,
  muted: false,
  dayCount: 1,
  timeOfDayLabel: 'Morning',
  isNight: false,
  coords: { x: 0, y: 20, z: 0 },
  targetBlockName: null,
  targetHint: null,
  mineProgress: 0,
  hurtFlash: 0,
  pointerLocked: false,
  blocksMined: 0,
  blocksPlaced: 0,
  mobsDefeated: 0,
  inventoryOpen: false,
  usingCraftingTable: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VoxelEngine | null>(null);

  const [gameState, setGameState] = useState<GameModeState>('title');
  const [selectedCreative, setSelectedCreative] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    document.body.dataset.state = 'title';
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new VoxelEngine(
      mount,
      (snap) => setHud(snap),
      (nextState) => setGameState(nextState),
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame(false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectMode = (creative: boolean) => {
    setSelectedCreative(creative);
    engineRef.current?.setMode(creative);
  };

  const handleStart = () => {
    engineRef.current?.startGame(selectedCreative);
  };

  return (
    <main className="relative w-full h-full overflow-hidden">
      {/* Isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        data-testid="voxel-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {gameState === 'title' && (
        <TitleScreen
          isCreative={selectedCreative}
          onSelectMode={handleSelectMode}
          onStart={handleStart}
        />
      )}

      {gameState === 'playing' && (
        <GameHud
          hud={hud}
          atlasCanvas={engineRef.current?.atlasCanvas ?? null}
          onSelectSlot={(idx) => engineRef.current?.selectHotbarSlot(idx)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleInventory={() => {
            if (hud.inventoryOpen) engineRef.current?.closeInventory();
            else engineRef.current?.openInventory(false);
          }}
          onToggleTime={() => engineRef.current?.toggleTimePhase()}
          onPause={() => engineRef.current?.setGameState('paused')}
        />
      )}

      {gameState === 'playing' && hud.inventoryOpen && engineRef.current && (
        <InventoryModal
          slots={engineRef.current.getSlotsRef()}
          usingTable={hud.usingCraftingTable}
          isCreative={hud.isCreative}
          atlasCanvas={engineRef.current.atlasCanvas}
          onMutateSlots={() => engineRef.current?.notifyInventoryMutated()}
          onClose={() => engineRef.current?.closeInventory()}
        />
      )}

      {(gameState === 'paused' || gameState === 'gameover') && (
        <StatusModal
          mode={gameState}
          hud={hud}
          onResume={() => engineRef.current?.setGameState('playing')}
          onRespawn={() => engineRef.current?.restartWorld(false)}
          onToggleMode={() => {
            const nextCreative = !hud.isCreative;
            setSelectedCreative(nextCreative);
            engineRef.current?.setMode(nextCreative);
            engineRef.current?.setGameState('playing');
          }}
          onNewWorld={() => engineRef.current?.restartWorld(true)}
          onReturnTitle={() => engineRef.current?.setGameState('title')}
        />
      )}
    </main>
  );
}
