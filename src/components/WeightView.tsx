import React, { useState } from 'react';
import { WeightLog } from '../types/gym.ts';
import { Plus, Trash2, TrendingDown } from 'lucide-react';

interface WeightViewProps {
  currentWeightKg: number;
  goalWeightKg: number;
  history: WeightLog[];
  onUpdateWeight: (newWeight: number, date?: string) => void;
  onDeleteWeight: (date: string) => void;
}

export const WeightView: React.FC<WeightViewProps> = ({
  currentWeightKg,
  goalWeightKg,
  history,
  onUpdateWeight,
  onDeleteWeight,
}) => {
  const [inputWeight, setInputWeight] = useState(currentWeightKg.toString());
  const [inputDate, setInputDate] = useState(new Date().toISOString().split('T')[0]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(inputWeight);
    if (!isNaN(val) && val > 30 && val < 250) {
      onUpdateWeight(val, inputDate);
    }
  };

  // Sort history ascending by date for line graph
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const weights = sorted.map((s) => s.weightKg);

  const minW = Math.min(goalWeightKg, ...weights) - 2;
  const maxW = Math.max(95, ...weights) + 2;
  const range = Math.max(1, maxW - minW);

  // SVG dimensions
  const svgWidth = 360;
  const svgHeight = 160;
  const paddingX = 30;
  const paddingY = 20;
  const chartW = svgWidth - paddingX * 2;
  const chartH = svgHeight - paddingY * 2;

  const points = sorted.map((entry, idx) => {
    const x = paddingX + (sorted.length > 1 ? (idx / (sorted.length - 1)) * chartW : chartW / 2);
    const y = paddingY + chartH - ((entry.weightKg - minW) / range) * chartH;
    return { x, y, ...entry };
  });

  const pathD = points.reduce((acc, pt, idx) => {
    return `${acc} ${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
  }, '');

  // Goal line y
  const goalY = paddingY + chartH - ((goalWeightKg - minW) / range) * chartH;

  const totalLost = (95.0 - currentWeightKg).toFixed(1);
  const remaining = (currentWeightKg - goalWeightKg).toFixed(1);

  return (
    <div className="pb-16 px-3 pt-3 select-none text-[#e2e8f0] max-w-md mx-auto space-y-4">
      {/* Metric Cards Header */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="p-2.5 rounded-xl bg-[#1c202a] border border-[#262a36]">
          <span className="text-[10px] uppercase font-bold text-[#64748b] block">Current</span>
          <span className="text-base font-black text-white font-mono">{currentWeightKg} kg</span>
        </div>
        <div className="p-2.5 rounded-xl bg-[#1c202a] border border-[#262a36]">
          <span className="text-[10px] uppercase font-bold text-[#64748b] block">Goal</span>
          <span className="text-base font-black text-[#10b981] font-mono">{goalWeightKg} kg</span>
        </div>
        <div className="p-2.5 rounded-xl bg-[#1c202a] border border-[#262a36]">
          <span className="text-[10px] uppercase font-bold text-[#64748b] block">Lost / Rem</span>
          <span className="text-xs font-black text-[#38bdf8] font-mono">
            -{totalLost} / {remaining}kg
          </span>
        </div>
      </div>

      {/* SVG Line Graph */}
      <div className="p-3 bg-[#161922] border border-[#262a36] rounded-xl shadow-lg">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748b] mb-1">
          <span>Weight History</span>
          <span className="text-[#10b981] font-mono">Target: {goalWeightKg} kg</span>
        </div>

        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-44 overflow-visible">
          {/* Horizontal Grid lines */}
          <line
            x1={paddingX}
            y1={goalY}
            x2={svgWidth - paddingX}
            y2={goalY}
            stroke="#10b981"
            strokeDasharray="4 4"
            strokeWidth="1"
            opacity="0.6"
          />
          <text
            x={svgWidth - paddingX + 4}
            y={goalY + 3}
            fill="#10b981"
            fontSize="9"
            fontFamily="monospace"
          >
            {goalWeightKg}
          </text>

          {/* Area fill under curve */}
          {points.length > 1 && (
            <polygon
              points={`${points[0].x},${paddingY + chartH} ${points
                .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                .join(' ')} ${points[points.length - 1].x},${paddingY + chartH}`}
              fill="rgba(56, 189, 248, 0.08)"
            />
          )}

          {/* Line Path */}
          {points.length > 1 && (
            <path d={pathD} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
          )}

          {/* Data Points */}
          {points.map((pt, i) => (
            <g key={i}>
              <circle cx={pt.x} cy={pt.y} r="4" fill="#14171f" stroke="#38bdf8" strokeWidth="2" />
              <text
                x={pt.x}
                y={pt.y - 7}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="9"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {pt.weightKg}
              </text>
            </g>
          ))}
        </svg>

        {/* Date Labels below graph */}
        <div className="flex justify-between text-[9px] font-mono text-[#64748b] px-4 pt-1">
          {sorted.length > 0 && <span>{sorted[0].date.slice(5)}</span>}
          {sorted.length > 2 && <span>{sorted[Math.floor(sorted.length / 2)].date.slice(5)}</span>}
          {sorted.length > 1 && <span>{sorted[sorted.length - 1].date.slice(5)}</span>}
        </div>
      </div>

      {/* Log Today Weight Form */}
      <form onSubmit={handleAdd} className="p-3 bg-[#1c202a] border border-[#262a36] rounded-xl flex gap-2 items-center">
        <input
          type="date"
          value={inputDate}
          onChange={(e) => setInputDate(e.target.value)}
          className="bg-[#14171f] border border-[#262a36] rounded-lg px-2 py-1.5 text-xs text-[#94a3b8] font-mono"
        />
        <input
          type="number"
          step="0.1"
          value={inputWeight}
          onChange={(e) => setInputWeight(e.target.value)}
          placeholder="Weight (kg)"
          className="flex-1 bg-[#14171f] border border-[#262a36] rounded-lg px-2 py-1.5 text-xs text-white text-center font-mono font-bold"
        />
        <button
          type="submit"
          className="h-8 px-3 rounded-lg bg-[#10b981] hover:bg-[#059669] text-[#14171f] font-bold text-xs flex items-center gap-1 transition active:scale-95"
        >
          <Plus className="w-3.5 h-3.5 stroke-[3]" />
          <span>Log</span>
        </button>
      </form>

      {/* History Log Table */}
      <div className="bg-[#161922] border border-[#262a36] rounded-xl overflow-hidden divide-y divide-[#262a36]">
        <div className="px-3 py-1.5 bg-[#14171f] text-[10px] font-mono text-[#64748b] uppercase tracking-wider flex justify-between">
          <span>Date</span>
          <span>Weight</span>
        </div>
        {[...sorted].reverse().map((entry) => (
          <div key={entry.date} className="px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-mono text-[#94a3b8]">{entry.date}</span>
            <div className="flex items-center gap-3">
              <span className="font-mono font-bold text-white">{entry.weightKg} kg</span>
              {sorted.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteWeight(entry.date)}
                  className="text-[#64748b] hover:text-[#f43f5e] transition"
                  title="Delete log"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
