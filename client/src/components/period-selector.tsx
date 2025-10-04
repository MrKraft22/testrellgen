import { useState } from "react";
import { ChevronLeft, ChevronRight, CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

interface PeriodSelectorProps {
  periodType: 'today' | 'month' | 'custom' | 'all';
  setPeriodType: (type: 'today' | 'month' | 'custom' | 'all') => void;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  customStartDate: string;
  customEndDate: string;
  setCustomStartDate: (date: string) => void;
  setCustomEndDate: (date: string) => void;
}

export function PeriodSelector({
  periodType,
  setPeriodType,
  selectedMonth,
  setSelectedMonth,
  selectedDate,
  setSelectedDate,
  customStartDate,
  customEndDate,
  setCustomStartDate,
  setCustomEndDate,
}: PeriodSelectorProps) {
  const [customDialogOpen, setCustomDialogOpen] = useState(false);
  const [startDate, setStartDate] = useState<Date | undefined>(
    customStartDate ? new Date(customStartDate) : undefined
  );
  const [endDate, setEndDate] = useState<Date | undefined>(
    customEndDate ? new Date(customEndDate) : undefined
  );

  const handleApplyCustomPeriod = () => {
    if (startDate && endDate) {
      const formatDate = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };
      
      setCustomStartDate(formatDate(startDate));
      setCustomEndDate(formatDate(endDate));
      setPeriodType('custom');
      setCustomDialogOpen(false);
    }
  };

  const handlePrevMonth = () => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const prevDate = new Date(year, month - 2, 1);
    setSelectedMonth(`${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleNextMonth = () => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const nextDate = new Date(year, month, 1);
    setSelectedMonth(`${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`);
  };

  const handlePrevDay = () => {
    const [year, month, day] = selectedDate.split('-').map(Number);
    const prevDate = new Date(year, month - 1, day - 1);
    const y = prevDate.getFullYear();
    const m = String(prevDate.getMonth() + 1).padStart(2, '0');
    const d = String(prevDate.getDate()).padStart(2, '0');
    setSelectedDate(`${y}-${m}-${d}`);
  };

  const handleNextDay = () => {
    const [year, month, day] = selectedDate.split('-').map(Number);
    const nextDate = new Date(year, month - 1, day + 1);
    const y = nextDate.getFullYear();
    const m = String(nextDate.getMonth() + 1).padStart(2, '0');
    const d = String(nextDate.getDate()).padStart(2, '0');
    setSelectedDate(`${y}-${m}-${d}`);
  };

  const getPeriodDisplay = () => {
    if (periodType === 'today') {
      return new Date(selectedDate).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
    } else if (periodType === 'month') {
      return new Date(selectedMonth + '-01').toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
    } else if (periodType === 'all') {
      return 'За всё время';
    } else if (periodType === 'custom' && customStartDate && customEndDate) {
      const start = new Date(customStartDate).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
      const end = new Date(customEndDate).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
      return `${start} - ${end}`;
    }
    return '';
  };

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0 border-t pt-2 sm:pt-4">
      {/* Period Display */}
      <div className="flex items-center space-x-1 sm:space-x-2">
        {periodType === 'today' && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrevDay}
              data-testid="button-prev-day"
              className="h-8 sm:h-9 px-2"
            >
              <ChevronLeft className="h-3 w-3 sm:h-4 sm:w-4" />
            </Button>
            <span className="text-sm sm:text-lg font-semibold text-gray-900 min-w-[140px] sm:min-w-[200px] text-center" data-testid="text-period-display">
              {getPeriodDisplay()}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleNextDay}
              data-testid="button-next-day"
              className="h-8 sm:h-9 px-2"
            >
              <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
            </Button>
          </>
        )}
        {periodType === 'month' && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrevMonth}
              data-testid="button-prev-month"
              className="h-8 sm:h-9 px-2"
            >
              <ChevronLeft className="h-3 w-3 sm:h-4 sm:w-4" />
            </Button>
            <span className="text-sm sm:text-lg font-semibold text-gray-900 min-w-[140px] sm:min-w-[200px] text-center" data-testid="text-period-display">
              {getPeriodDisplay()}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleNextMonth}
              data-testid="button-next-month"
              className="h-8 sm:h-9 px-2"
            >
              <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
            </Button>
          </>
        )}
        {periodType !== 'month' && periodType !== 'today' && (
          <span className="text-sm sm:text-lg font-semibold text-gray-900" data-testid="text-period-display">
            {getPeriodDisplay()}
          </span>
        )}
      </div>

      {/* Period Type Buttons */}
      <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto w-full sm:w-auto">
        <Button
          variant={periodType === 'today' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setPeriodType('today')}
          data-testid="button-period-today"
          className="h-8 sm:h-9 px-2 sm:px-3 text-xs sm:text-sm whitespace-nowrap"
        >
          Сегодня
        </Button>
        <Button
          variant={periodType === 'month' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setPeriodType('month')}
          data-testid="button-period-month"
          className="h-8 sm:h-9 px-2 sm:px-3 text-xs sm:text-sm whitespace-nowrap"
        >
          Месяц
        </Button>
        <Button
          variant={periodType === 'all' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setPeriodType('all')}
          data-testid="button-period-all"
          className="h-8 sm:h-9 px-2 sm:px-3 text-xs sm:text-sm whitespace-nowrap"
        >
          Всё время
        </Button>
        
        {/* Custom Period Dialog */}
        <Dialog open={customDialogOpen} onOpenChange={setCustomDialogOpen}>
          <DialogTrigger asChild>
            <Button
              variant={periodType === 'custom' ? 'default' : 'outline'}
              size="sm"
              data-testid="button-period-custom"
              className="h-8 sm:h-9 px-2 sm:px-3 text-xs sm:text-sm whitespace-nowrap"
            >
              <CalendarIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Выбрать период</span>
              <span className="sm:hidden">Период</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[600px]" data-testid="dialog-custom-period">
            <DialogHeader>
              <DialogTitle>Выбрать период</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Дата начала</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                      data-testid="button-select-start-date"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {startDate ? format(startDate, 'PPP', { locale: ru }) : 'Выберите дату'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={startDate}
                      onSelect={setStartDate}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Дата окончания</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                      data-testid="button-select-end-date"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {endDate ? format(endDate, 'PPP', { locale: ru }) : 'Выберите дату'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={endDate}
                      onSelect={setEndDate}
                      initialFocus
                      disabled={(date) => startDate ? date < startDate : false}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => setCustomDialogOpen(false)}
                data-testid="button-cancel-custom-period"
              >
                Отмена
              </Button>
              <Button
                onClick={handleApplyCustomPeriod}
                disabled={!startDate || !endDate}
                data-testid="button-apply-custom-period"
              >
                Применить
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
