import React, { useState } from 'react';
import { ITEM_DEFS } from '../game/blocks';
import {
  INVENTORY_SIZE,
  InventorySlot,
  RECIPES,
  RecipeDef,
  addItemToInventory,
  canCraftRecipe,
  countItemInInventory,
  craftRecipe,
} from '../game/crafting';
import { getItemIconDataUrl } from '../game/textures';

interface InventoryModalProps {
  slots: (InventorySlot | null)[];
  usingTable: boolean;
  isCreative: boolean;
  atlasCanvas: HTMLCanvasElement | null;
  onMutateSlots: () => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  slots,
  usingTable,
  isCreative,
  atlasCanvas,
  onMutateSlots,
  onClose,
}) => {
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSlotClick = (idx: number) => {
    if (pickedIndex === null) {
      if (slots[idx]) {
        setPickedIndex(idx);
      }
      return;
    }
    if (pickedIndex === idx) {
      setPickedIndex(null);
      return;
    }
    const a = slots[pickedIndex];
    const b = slots[idx];
    slots[pickedIndex] = b;
    slots[idx] = a;
    setPickedIndex(null);
    onMutateSlots();
  };

  const handleCraft = (recipe: RecipeDef) => {
    if (craftRecipe(slots, recipe, usingTable || isCreative)) {
      setStatusMsg(`Crafted ${recipe.output.count}x ${recipe.name}`);
      onMutateSlots();
    }
  };

  const handleCreativeSpawn = (itemId: number) => {
    addItemToInventory(slots, itemId, ITEM_DEFS[itemId]?.maxStack ?? 64);
    setStatusMsg(`Added ${ITEM_DEFS[itemId]?.name ?? 'Item'}`);
    onMutateSlots();
  };

  const allItems = Object.values(ITEM_DEFS);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Inventory and Crafting"
    >
      <div className="mc-panel w-full max-w-4xl max-h-[88vh] overflow-y-auto p-5 text-stone-100">
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#525663]">
          <div>
            <h2 className="text-lg font-black uppercase tracking-wider text-amber-200 mc-text-shadow">
              {usingTable ? 'Crafting Table (3x3)' : 'Backpack & Crafting (2x2)'}
            </h2>
            <p className="text-xs text-stone-300">
              Click two slots to move items into your hotbar · Press E or Esc to close
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="mc-btn px-4 py-1.5 text-xs font-bold uppercase cursor-pointer"
          >
            Close [E]
          </button>
        </div>

        {statusMsg && (
          <div className="mb-3 px-3 py-1.5 bg-[#315922] border border-[#74ba54] text-xs font-bold text-white">
            {statusMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: Backpack + Hotbar */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-300 mb-2">
              Inventory (Click to Swap)
            </h3>
            <div className="grid grid-cols-9 gap-1 mb-3">
              {Array.from({ length: INVENTORY_SIZE - 9 }).map((_, i) => {
                const idx = i + 9;
                const s = slots[idx];
                const icon = s && atlasCanvas ? getItemIconDataUrl(s.itemId, atlasCanvas) : null;
                const name = s ? ITEM_DEFS[s.itemId]?.name ?? 'Item' : `Backpack ${i + 1}`;
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-label={name}
                    title={name}
                    onClick={() => handleSlotClick(idx)}
                    className={`relative aspect-square flex items-center justify-center cursor-pointer ${
                      pickedIndex === idx ? 'mc-slot-active' : 'mc-slot'
                    }`}
                  >
                    {icon && <img src={icon} alt={name} className="w-7 h-7 pixelated" />}
                    {s && s.count > 1 && (
                      <span className="absolute bottom-0 right-0.5 text-[11px] font-black text-white mc-text-shadow tabular-nums">
                        {s.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200 mb-2">
              Hotbar (Keys 1–9)
            </h3>
            <div className="grid grid-cols-9 gap-1">
              {Array.from({ length: 9 }).map((_, idx) => {
                const s = slots[idx];
                const icon = s && atlasCanvas ? getItemIconDataUrl(s.itemId, atlasCanvas) : null;
                const name = s ? ITEM_DEFS[s.itemId]?.name ?? 'Item' : `Hotbar ${idx + 1}`;
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Hotbar ${idx + 1}: ${name}`}
                    title={name}
                    onClick={() => handleSlotClick(idx)}
                    className={`relative aspect-square flex items-center justify-center cursor-pointer ${
                      pickedIndex === idx ? 'mc-slot-active' : 'mc-slot'
                    }`}
                  >
                    {icon && <img src={icon} alt={name} className="w-7 h-7 pixelated" />}
                    {s && s.count > 1 && (
                      <span className="absolute bottom-0 right-0.5 text-[11px] font-black text-white mc-text-shadow tabular-nums">
                        {s.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Crafting Recipes or Creative Catalog */}
          <div>
            {isCreative ? (
              <>
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-300 mb-2">
                  Creative Block & Tool Catalog
                </h3>
                <div className="grid grid-cols-7 gap-1.5 max-h-64 overflow-y-auto p-1 bg-[#1b1d23] border border-[#494d59]">
                  {allItems.map((item) => {
                    const icon = atlasCanvas ? getItemIconDataUrl(item.id, atlasCanvas) : null;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={item.name}
                        aria-label={`Add ${item.name}`}
                        onClick={() => handleCreativeSpawn(item.id)}
                        className="mc-slot aspect-square flex items-center justify-center cursor-pointer hover:brightness-125"
                      >
                        {icon && <img src={icon} alt={item.name} className="w-7 h-7 pixelated" />}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-300 mb-2">
                  Crafting Recipes {usingTable ? '(All Unlocked)' : '(Place Crafting Table for 3x3 Tools)'}
                </h3>
                <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-1">
                  {RECIPES.map((recipe) => {
                    const craftable = canCraftRecipe(slots, recipe, usingTable);
                    const lockedByTable = recipe.requiresTable && !usingTable;
                    const outIcon = atlasCanvas
                      ? getItemIconDataUrl(recipe.output.itemId, atlasCanvas)
                      : null;

                    return (
                      <div
                        key={recipe.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#20232a] border border-[#464a57]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="mc-slot w-9 h-9 shrink-0 flex items-center justify-center">
                            {outIcon && (
                              <img src={outIcon} alt={recipe.name} className="w-6 h-6 pixelated" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {recipe.name} <span className="text-amber-300">×{recipe.output.count}</span>
                            </div>
                            <div className="text-[11px] text-stone-300 truncate">
                              {recipe.ingredients
                                .map((ing) => {
                                  const have = countItemInInventory(slots, ing.itemId);
                                  const iname = ITEM_DEFS[ing.itemId]?.name ?? 'Item';
                                  return `${iname} ${have}/${ing.count}`;
                                })
                                .join(' · ')}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!craftable}
                          onClick={() => handleCraft(recipe)}
                          className={`px-3 py-1.5 text-xs font-bold uppercase shrink-0 ${
                            craftable
                              ? 'mc-btn mc-btn-green cursor-pointer'
                              : 'mc-btn opacity-45 cursor-not-allowed'
                          }`}
                        >
                          {lockedByTable ? 'Need Table' : 'Craft'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
