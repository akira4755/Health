import React, { useState } from 'react';
import { MuscleGroup } from '../types/gym.ts';

interface MuscleDiagramProps {
  selectedMuscle: MuscleGroup | null;
  onSelectMuscle: (muscle: MuscleGroup) => void;
}

export const MuscleDiagram: React.FC<MuscleDiagramProps> = ({
  selectedMuscle,
  onSelectMuscle,
}) => {
  const [view, setView] = useState<'front' | 'back'>('front');

  const isSel = (m: MuscleGroup) => selectedMuscle === m;

  const getFill = (m: MuscleGroup) => {
    return isSel(m) ? '#10b981' : '#262a36';
  };

  const getStroke = (m: MuscleGroup) => {
    return isSel(m) ? '#34d399' : '#394050';
  };

  return (
    <div className="bg-[#14171f] text-[#e2e8f0]">
      {/* Front / Back Toggle Tabs */}
      <div className="flex items-center justify-center gap-1 mb-2">
        <button
          onClick={() => setView('front')}
          className={`px-3 py-1 text-xs font-semibold rounded-md transition ${
            view === 'front'
              ? 'bg-[#262a36] text-white'
              : 'text-[#64748b] hover:text-[#94a3b8]'
          }`}
        >
          Anterior (Front)
        </button>
        <span className="text-[#394050]">/</span>
        <button
          onClick={() => setView('back')}
          className={`px-3 py-1 text-xs font-semibold rounded-md transition ${
            view === 'back'
              ? 'bg-[#262a36] text-white'
              : 'text-[#64748b] hover:text-[#94a3b8]'
          }`}
        >
          Posterior (Back)
        </button>
      </div>

      {/* SVG Canvas */}
      <div className="relative flex justify-center items-center py-1">
        <svg
          viewBox="0 0 200 320"
          className="w-48 h-64 select-none touch-manipulation drop-shadow-md"
        >
          {view === 'front' ? (
            /* FRONT VIEW */
            <g>
              {/* Head / Neck */}
              <circle cx="100" cy="30" r="16" fill="#1c202a" stroke="#262a36" strokeWidth="1.5" />
              <rect x="94" y="46" width="12" height="12" rx="2" fill="#1c202a" />

              {/* Front Deltoids (Left & Right) */}
              <path
                d="M 68 58 C 66 65 65 76 72 82 C 77 78 78 68 76 58 Z"
                fill={getFill('front_delts')}
                stroke={getStroke('front_delts')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('front_delts')}
              />
              <path
                d="M 132 58 C 134 65 135 76 128 82 C 123 78 122 68 124 58 Z"
                fill={getFill('front_delts')}
                stroke={getStroke('front_delts')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('front_delts')}
              />

              {/* Chest (Left & Right Pectorals) */}
              <path
                d="M 78 60 Q 100 64 98 94 Q 74 94 72 82 Q 74 65 78 60 Z"
                fill={getFill('chest')}
                stroke={getStroke('chest')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('chest')}
              />
              <path
                d="M 122 60 Q 100 64 102 94 Q 126 94 128 82 Q 126 65 122 60 Z"
                fill={getFill('chest')}
                stroke={getStroke('chest')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('chest')}
              />

              {/* Biceps (Left & Right Arms) */}
              <path
                d="M 64 84 C 61 95 62 108 68 116 C 73 112 73 98 70 84 Z"
                fill={getFill('biceps')}
                stroke={getStroke('biceps')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('biceps')}
              />
              <path
                d="M 136 84 C 139 95 138 108 132 116 C 127 112 127 98 130 84 Z"
                fill={getFill('biceps')}
                stroke={getStroke('biceps')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('biceps')}
              />

              {/* Forearms (Left & Right) */}
              <path
                d="M 64 120 C 58 135 55 152 58 162 C 64 160 68 144 68 122 Z"
                fill={getFill('forearms')}
                stroke={getStroke('forearms')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('forearms')}
              />
              <path
                d="M 136 120 C 142 135 145 152 142 162 C 136 160 132 144 132 122 Z"
                fill={getFill('forearms')}
                stroke={getStroke('forearms')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('forearms')}
              />

              {/* Abs & Obliques (Core) */}
              <path
                d="M 80 98 Q 100 96 120 98 L 116 150 Q 100 156 84 150 Z"
                fill={getFill('abs_obliques')}
                stroke={getStroke('abs_obliques')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('abs_obliques')}
              />

              {/* Quads (Front Thighs) */}
              <path
                d="M 76 156 C 72 180 72 210 78 226 C 88 226 94 200 94 156 Z"
                fill={getFill('quads')}
                stroke={getStroke('quads')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('quads')}
              />
              <path
                d="M 124 156 C 128 180 128 210 122 226 C 112 226 106 200 106 156 Z"
                fill={getFill('quads')}
                stroke={getStroke('quads')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('quads')}
              />

              {/* Lower Legs / Front Shins */}
              <path
                d="M 78 232 C 76 255 77 285 82 300 L 90 298 C 88 275 88 245 86 232 Z"
                fill="#1c202a"
                stroke="#262a36"
                strokeWidth="1.5"
              />
              <path
                d="M 122 232 C 124 255 123 285 118 300 L 110 298 C 112 275 112 245 114 232 Z"
                fill="#1c202a"
                stroke="#262a36"
                strokeWidth="1.5"
              />
            </g>
          ) : (
            /* BACK VIEW */
            <g>
              {/* Head */}
              <circle cx="100" cy="30" r="16" fill="#1c202a" stroke="#262a36" strokeWidth="1.5" />
              <rect x="94" y="46" width="12" height="12" rx="2" fill="#1c202a" />

              {/* Upper Back & Traps */}
              <path
                d="M 82 50 L 118 50 L 126 66 L 100 86 L 74 66 Z"
                fill={getFill('upper_back_traps')}
                stroke={getStroke('upper_back_traps')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('upper_back_traps')}
              />

              {/* Rear Delts */}
              <path
                d="M 68 58 C 65 66 66 76 72 82 C 76 74 76 66 74 58 Z"
                fill={getFill('rear_delts')}
                stroke={getStroke('rear_delts')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('rear_delts')}
              />
              <path
                d="M 132 58 C 135 66 134 76 128 82 C 124 74 124 66 126 58 Z"
                fill={getFill('rear_delts')}
                stroke={getStroke('rear_delts')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('rear_delts')}
              />

              {/* Lats (Left & Right) */}
              <path
                d="M 74 84 C 74 110 82 124 94 130 L 98 88 L 74 84 Z"
                fill={getFill('lats')}
                stroke={getStroke('lats')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('lats')}
              />
              <path
                d="M 126 84 C 126 110 118 124 106 130 L 102 88 L 126 84 Z"
                fill={getFill('lats')}
                stroke={getStroke('lats')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('lats')}
              />

              {/* Triceps (Back Arms) */}
              <path
                d="M 64 84 C 60 98 62 114 68 118 C 72 110 72 96 68 84 Z"
                fill={getFill('triceps')}
                stroke={getStroke('triceps')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('triceps')}
              />
              <path
                d="M 136 84 C 140 98 138 114 132 118 C 128 110 128 96 132 84 Z"
                fill={getFill('triceps')}
                stroke={getStroke('triceps')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('triceps')}
              />

              {/* Lower Back */}
              <path
                d="M 88 130 L 112 130 L 114 154 L 86 154 Z"
                fill={getFill('lower_back')}
                stroke={getStroke('lower_back')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('lower_back')}
              />

              {/* Glutes */}
              <path
                d="M 78 156 C 76 174 82 192 98 192 L 98 156 Z"
                fill={getFill('glutes')}
                stroke={getStroke('glutes')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('glutes')}
              />
              <path
                d="M 122 156 C 124 174 118 192 102 192 L 102 156 Z"
                fill={getFill('glutes')}
                stroke={getStroke('glutes')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('glutes')}
              />

              {/* Hamstrings */}
              <path
                d="M 78 194 C 74 214 74 230 82 242 C 90 240 94 218 94 194 Z"
                fill={getFill('hamstrings')}
                stroke={getStroke('hamstrings')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('hamstrings')}
              />
              <path
                d="M 122 194 C 126 214 126 230 118 242 C 110 240 106 218 106 194 Z"
                fill={getFill('hamstrings')}
                stroke={getStroke('hamstrings')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('hamstrings')}
              />

              {/* Calves (Gastrocnemius & Soleus) */}
              <path
                d="M 76 248 C 72 268 76 288 82 300 L 88 298 C 88 278 86 258 84 248 Z"
                fill={getFill('calves')}
                stroke={getStroke('calves')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('calves')}
              />
              <path
                d="M 124 248 C 128 268 124 288 118 300 L 112 298 C 112 278 114 258 116 248 Z"
                fill={getFill('calves')}
                stroke={getStroke('calves')}
                strokeWidth="1.5"
                className="cursor-pointer transition-colors"
                onClick={() => onSelectMuscle('calves')}
              />
            </g>
          )}
        </svg>
      </div>

      <div className="text-center text-[11px] text-[#64748b]">
        {selectedMuscle ? (
          <span>
            Selected:{' '}
            <strong className="text-[#10b981] capitalize">
              {selectedMuscle.replace(/_/g, ' ')}
            </strong>
          </span>
        ) : (
          <span>Tap any muscle region above to filter</span>
        )}
      </div>
    </div>
  );
};
