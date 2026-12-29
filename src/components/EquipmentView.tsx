import React, { useState } from 'react';
import {
  EquipmentCategoryId,
  ExerciseDefinition,
} from '../types/gym.ts';
import { EQUIPMENT_CATEGORIES } from '../data/masterCatalog.ts';
import { ChevronDown, ChevronRight, SlidersHorizontal } from 'lucide-react';

interface EquipmentViewProps {
  masterExercises: Record<string, ExerciseDefinition>;
  onOpenCalibration: (exercise: ExerciseDefinition) => void;
}

export const EquipmentView: React.FC<EquipmentViewProps> = ({
  masterExercises,
  onOpenCalibration,
}) => {
  // Keep first 2 categories open by default
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({
    multipress: true,
    pec_fly_rear_delt: true,
  });

  const toggleCategory = (catId: EquipmentCategoryId) => {
    setOpenCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  const allExercises = Object.values(masterExercises);

  return (
    <div className="pb-16 select-none">
      {/* Category Accordions */}
      <div className="divide-y divide-[#262a36]">
        {EQUIPMENT_CATEGORIES.map((cat) => {
          const isOpen = openCategories[cat.id];
          const catExercises = allExercises.filter(
            (e) => e.equipmentCategoryId === cat.id
          );

          return (
            <div key={cat.id} className="bg-[#14171f]">
              {/* Category Header */}
              <button
                type="button"
                onClick={() => toggleCategory(cat.id)}
                className="w-full h-11 px-3 flex items-center justify-between text-left hover:bg-[#1c202a] transition-colors"
              >
                <div className="flex items-center gap-2">
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-[#64748b]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#64748b]" />
                  )}
                  <span className="text-xs font-bold text-white tracking-wide">
                    {cat.name}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-[#64748b]">
                  {catExercises.length} lifts
                </span>
              </button>

              {/* Category Exercise Rows */}
              {isOpen && (
                <div className="divide-y divide-[#262a36]/60 bg-[#161922]">
                  {catExercises.map((ex) => (
                    <div
                      key={ex.id}
                      onClick={() => onOpenCalibration(ex)}
                      className="h-10 px-4 pl-9 flex items-center justify-between hover:bg-[#1c202a] cursor-pointer transition-colors active:bg-[#262a36]"
                    >
                      <span className="text-xs font-medium text-[#cbd5e1] truncate pr-2">
                        {ex.name}
                      </span>
                      <div className="flex items-center gap-2 flex-shrink-0 font-mono text-[11px] tabular-nums text-[#94a3b8]">
                        <span>
                          {ex.defaultWeights[0]}/{ex.defaultWeights[1]}/{ex.defaultWeights[2]} {ex.unit}
                        </span>
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#64748b]" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
