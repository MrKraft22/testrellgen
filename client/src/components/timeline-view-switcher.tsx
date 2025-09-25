import { Button } from "@/components/ui/button";
import { List, Calendar, Grid3x3 } from "lucide-react";

export type ViewType = 'list' | 'calendar';

interface TimelineViewSwitcherProps {
  currentView: ViewType;
  onViewChange: (view: ViewType) => void;
}

export default function TimelineViewSwitcher({ 
  currentView, 
  onViewChange 
}: TimelineViewSwitcherProps) {
  return (
    <div className="flex items-center gap-2 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg border" data-testid="timeline-view-switcher">
      <Button
        variant={currentView === 'list' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => onViewChange('list')}
        className={`flex items-center gap-2 transition-all ${
          currentView === 'list' 
            ? 'bg-white dark:bg-gray-700 shadow-sm' 
            : 'hover:bg-gray-50 dark:hover:bg-gray-700'
        }`}
        data-testid="button-view-list"
      >
        <List className="h-4 w-4" />
        <span className="hidden sm:inline">Список</span>
      </Button>
      
      <Button
        variant={currentView === 'calendar' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => onViewChange('calendar')}
        className={`flex items-center gap-2 transition-all ${
          currentView === 'calendar' 
            ? 'bg-white dark:bg-gray-700 shadow-sm' 
            : 'hover:bg-gray-50 dark:hover:bg-gray-700'
        }`}
        data-testid="button-view-calendar"
      >
        <Grid3x3 className="h-4 w-4" />
        <span className="hidden sm:inline">Календарь</span>
      </Button>
    </div>
  );
}