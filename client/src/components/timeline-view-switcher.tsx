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
    <div className="flex items-center gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg border" data-testid="timeline-view-switcher">
      <Button
        variant="outline"
        size="sm"
        onClick={() => onViewChange('list')}
        className={`flex items-center gap-2 transition-all min-h-[44px] px-3 py-2 border-0 ${
          currentView === 'list' 
            ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-gray-100 font-medium' 
            : 'bg-transparent text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-200'
        }`}
        data-testid="button-view-list"
      >
        <List className="h-4 w-4" />
        <span className="hidden sm:inline">Список</span>
      </Button>
      
      <Button
        variant="outline"
        size="sm"
        onClick={() => onViewChange('calendar')}
        className={`flex items-center gap-2 transition-all min-h-[44px] px-3 py-2 border-0 ${
          currentView === 'calendar' 
            ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-gray-100 font-medium' 
            : 'bg-transparent text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-200'
        }`}
        data-testid="button-view-calendar"
      >
        <Grid3x3 className="h-4 w-4" />
        <span className="hidden sm:inline">Календарь</span>
      </Button>
    </div>
  );
}