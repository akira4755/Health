import React from 'react';
import { MoreVertical } from 'lucide-react';

export type MainTab = 'coach' | 'habits' | 'today' | 'equipment' | 'muscles' | 'weight';

interface TopNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  onOpenMenu: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenMenu,
}) => {
  const tabs: { id: MainTab; label: string }[] = [
    { id: 'coach', label: 'Coach' },
    { id: 'habits', label: 'Habits' },
    { id: 'today', label: 'Today' },
    { id: 'equipment', label: 'Equipment' },
    { id: 'muscles', label: 'Muscles' },
    { id: 'weight', label: 'Weight' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#14171f] border-b border-[#262a36] px-1.5 h-12 flex items-center justify-between safe-area-top select-none">
      {/* 5 Main View Tabs (Coach = Landing Page) */}
      <nav className="flex items-center gap-0.5 min-w-0 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`h-9 px-2 sm:px-2.5 rounded-md text-[11px] sm:text-xs font-semibold tracking-wide whitespace-nowrap transition-colors relative flex items-center justify-center ${
                isActive
                  ? 'text-white bg-[#1c202a]'
                  : 'text-[#64748b] hover:text-[#94a3b8] active:bg-[#1c202a]/60'
              }`}
            >
              {tab.label}
              {isActive && (
                <span className="absolute bottom-1 left-2 right-2 h-[2px] bg-[#10b981] rounded-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Overflow Menu Button */}
      <button
        type="button"
        onClick={onOpenMenu}
        className="w-8 h-9 flex-shrink-0 rounded-md flex items-center justify-center text-[#64748b] hover:text-white hover:bg-[#1c202a] active:bg-[#262a36] transition-colors"
        aria-label="Open menu"
      >
        <MoreVertical className="w-4 h-4" />
      </button>
    </header>
  );
};
