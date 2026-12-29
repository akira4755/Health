import React from 'react';
import {
  MoreVertical,
  MessageSquare,
  CheckSquare,
  Dumbbell,
  Activity,
  Scale,
  Wrench,
} from 'lucide-react';

export type MainTab = 'coach' | 'habits' | 'today' | 'equipment' | 'muscles' | 'weight';

interface TopNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  onOpenMenu: () => void;
}

const TAB_TITLES: Record<MainTab, string> = {
  coach: 'Coach',
  habits: 'Habits',
  today: 'Today',
  muscles: 'Muscles',
  equipment: 'Equipment',
  weight: 'Weight',
};

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenMenu,
}) => {
  return (
    <header
      className="sticky top-0 z-40 bg-[#14171f] border-b border-[#262a36] px-3.5 pb-2.5 flex items-end justify-between select-none"
      style={{ paddingTop: 'max(env(safe-area-inset-top, 0px), 10px)', minHeight: '54px' }}
    >
      <div className="flex items-center gap-2.5">
        <span className="text-base font-bold tracking-wide text-white">
          {TAB_TITLES[activeTab]}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onSelectTab(activeTab === 'equipment' ? 'today' : 'equipment')}
          className={`h-9 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition ${
            activeTab === 'equipment'
              ? 'bg-[#10b981]/15 border-[#10b981]/50 text-[#10b981]'
              : 'bg-[#1c202a] border-[#262a36] text-[#94a3b8] hover:text-white'
          }`}
          aria-label="Equipment"
        >
          <Wrench className="w-3.5 h-3.5" />
          <span>Equipment</span>
        </button>

        <button
          type="button"
          onClick={onOpenMenu}
          className="w-10 h-9 rounded-lg flex items-center justify-center text-[#94a3b8] hover:text-white bg-[#1c202a] border border-[#262a36] active:bg-[#262a36] transition-colors"
          aria-label="Open menu"
        >
          <MoreVertical className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
};

interface BottomNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab }) => {
  const navItems: { id: MainTab; label: string; icon: React.ReactNode }[] = [
    { id: 'coach', label: 'Coach', icon: <MessageSquare className="w-5 h-5" /> },
    { id: 'habits', label: 'Habits', icon: <CheckSquare className="w-5 h-5" /> },
    { id: 'today', label: 'Today', icon: <Dumbbell className="w-5 h-5" /> },
    { id: 'muscles', label: 'Muscles', icon: <Activity className="w-5 h-5" /> },
    { id: 'weight', label: 'Weight', icon: <Scale className="w-5 h-5" /> },
  ];

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-[#14171f]/95 backdrop-blur-sm border-t border-[#262a36] grid grid-cols-5 select-none"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 6px)' }}
    >
      {navItems.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            className={`min-h-[60px] flex flex-col items-center justify-center gap-1 transition-colors relative ${
              isActive ? 'text-[#10b981]' : 'text-[#94a3b8] active:bg-[#1c202a]'
            }`}
          >
            {isActive && (
              <span className="absolute top-0 inset-x-4 h-[2.5px] bg-[#10b981] rounded-b-full" />
            )}
            {item.icon}
            <span className="text-[12px] font-semibold tracking-wide">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
