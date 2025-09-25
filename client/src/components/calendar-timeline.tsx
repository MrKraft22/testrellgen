import { useState, useEffect, useRef, useCallback } from "react";
import { ChevronLeft, ChevronRight, Plus, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DayColumn from "./day-column";
import type { DailyTransaction, Partner } from "@shared/schema";

interface CalendarTimelineProps {
  partner: Partner;
  transactions: DailyTransaction[];
  onAddTransaction: (date: string, type: 'income' | 'expense') => void;
  onEditTransaction: (transaction: DailyTransaction) => void;
  onDeleteTransaction: (id: number) => void;
  selectedMonth: string; // формат "YYYY-MM"
  onMonthChange: (month: string) => void;
}

// Функция для генерации дат месяца
const getMonthDates = (monthString: string) => {
  const [year, month] = monthString.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  
  const dates = [];
  for (let d = new Date(firstDay); d <= lastDay; d.setDate(d.getDate() + 1)) {
    dates.push(new Date(d).toISOString().split('T')[0]);
  }
  return dates;
};

// Функция для форматирования названия месяца
const formatMonthName = (monthString: string) => {
  const [year, month] = monthString.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('ru-RU', { 
    month: 'long', 
    year: 'numeric' 
  });
};

// Функция для проверки выходного дня
const isWeekend = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.getDay() === 0 || date.getDay() === 6;
};

// Функция для проверки сегодняшнего дня
const isToday = (dateStr: string) => {
  const today = new Date().toISOString().split('T')[0];
  return dateStr === today;
};

// Функция для группировки транзакций по датам
const groupTransactionsByDate = (transactions: DailyTransaction[]) => {
  return transactions.reduce((acc, transaction) => {
    const date = transaction.date;
    if (!acc[date]) {
      acc[date] = [];
    }
    acc[date].push(transaction);
    return acc;
  }, {} as Record<string, DailyTransaction[]>);
};

export default function CalendarTimeline({
  partner,
  transactions,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  selectedMonth,
  onMonthChange
}: CalendarTimelineProps) {
  const monthDates = getMonthDates(selectedMonth);
  const groupedTransactions = groupTransactionsByDate(transactions);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [autoScrolled, setAutoScrolled] = useState(false);
  
  // Состояние для кастомного скроллбара
  const [scrollPosition, setScrollPosition] = useState(0);
  const [scrollbarWidth, setScrollbarWidth] = useState(100);
  
  // Состояние для drag/swipe
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState(0);
  const [scrollStart, setScrollStart] = useState(0);
  const [velocity, setVelocity] = useState(0);
  const [lastMoveTime, setLastMoveTime] = useState(0);
  const [lastMoveX, setLastMoveX] = useState(0);
  
  // Функции для навигации по месяцам
  const goToPreviousMonth = () => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const prevDate = new Date(year, month - 2, 1);
    const newMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    onMonthChange(newMonth);
  };

  const goToNextMonth = () => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const nextDate = new Date(year, month, 1);
    const newMonth = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`;
    onMonthChange(newMonth);
  };

  const goToCurrentMonth = () => {
    const today = new Date();
    const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    onMonthChange(currentMonth);
    setAutoScrolled(false); // Разрешить автоскролл к сегодняшнему дню
  };

  // Функция автоскролла к сегодняшнему дню
  const scrollToToday = () => {
    const today = new Date().toISOString().split('T')[0];
    const todayElement = scrollContainerRef.current?.querySelector(`[data-testid="day-column-${today}"]`);
    
    if (todayElement && scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const elementLeft = (todayElement as HTMLElement).offsetLeft;
      const elementWidth = (todayElement as HTMLElement).offsetWidth;
      const containerWidth = container.offsetWidth;
      
      // Центрируем элемент в контейнере
      const scrollPosition = elementLeft - (containerWidth - elementWidth) / 2;
      
      container.scrollTo({
        left: Math.max(0, scrollPosition),
        behavior: 'smooth'
      });
      
      setAutoScrolled(true);
    }
  };

  // Обновление состояния скроллбара
  const updateScrollbar = useCallback(() => {
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const scrollLeft = container.scrollLeft;
      const maxScroll = container.scrollWidth - container.clientWidth;
      const percentage = maxScroll > 0 ? (scrollLeft / maxScroll) * 100 : 0;
      
      setScrollPosition(percentage);
      
      // Рассчитываем ширину ползунка скроллбара
      const visibleRatio = container.clientWidth / container.scrollWidth;
      setScrollbarWidth(Math.max(visibleRatio * 100, 10)); // минимум 10%
    }
  }, []);

  // Обработчик скролла для обновления кастомного скроллбара
  const handleScroll = useCallback(() => {
    updateScrollbar();
  }, [updateScrollbar]);

  // Функции для drag/swipe на скроллбаре
  const handleScrollbarMouseDown = useCallback((e: React.MouseEvent) => {
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const scrollbarElement = e.currentTarget as HTMLElement;
      const rect = scrollbarElement.getBoundingClientRect();
      const clickPosition = (e.clientX - rect.left) / rect.width;
      
      // Переход к позиции клика
      const maxScroll = container.scrollWidth - container.clientWidth;
      const targetScroll = clickPosition * maxScroll;
      
      container.scrollTo({
        left: targetScroll,
        behavior: 'smooth'
      });
    }
  }, []);

  // Функции для drag/swipe на timeline
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    console.log('🖱️ MouseDown triggered:', {
      clientX: e.clientX,
      button: e.button,
      scrollContainer: !!scrollContainerRef.current,
      scrollLeft: scrollContainerRef.current?.scrollLeft,
      scrollWidth: scrollContainerRef.current?.scrollWidth,
      clientWidth: scrollContainerRef.current?.clientWidth
    });
    
    if (scrollContainerRef.current) {
      setIsDragging(true);
      setDragStart(e.clientX);
      setScrollStart(scrollContainerRef.current.scrollLeft);
      setLastMoveTime(Date.now());
      setLastMoveX(e.clientX);
      setVelocity(0);
      e.preventDefault();
      console.log('🖱️ MouseDown setup complete, isDragging=true');
    }
  }, []);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (scrollContainerRef.current && e.touches.length === 1) {
      const touch = e.touches[0];
      setIsDragging(true);
      setDragStart(touch.clientX);
      setScrollStart(scrollContainerRef.current.scrollLeft);
      setLastMoveTime(Date.now());
      setLastMoveX(touch.clientX);
      setVelocity(0);
    }
  }, []);

  const handleMove = useCallback((clientX: number) => {
    if (isDragging && scrollContainerRef.current) {
      const currentTime = Date.now();
      const timeDelta = currentTime - lastMoveTime;
      
      if (timeDelta > 0) {
        const currentVelocity = (clientX - lastMoveX) / timeDelta;
        setVelocity(currentVelocity);
      }
      
      const deltaX = dragStart - clientX;
      const newScrollLeft = scrollStart + deltaX;
      
      console.log('🖱️ Moving:', {
        clientX,
        deltaX,
        newScrollLeft,
        oldScrollLeft: scrollContainerRef.current.scrollLeft,
        scrollWidth: scrollContainerRef.current.scrollWidth,
        clientWidth: scrollContainerRef.current.clientWidth
      });
      
      scrollContainerRef.current.scrollLeft = newScrollLeft;
      setLastMoveTime(currentTime);
      setLastMoveX(clientX);
    }
  }, [isDragging, dragStart, scrollStart, lastMoveTime, lastMoveX]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    handleMove(e.clientX);
  }, [handleMove]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      e.preventDefault();
      handleMove(e.touches[0].clientX);
    }
  }, [handleMove]);

  const handleEnd = useCallback(() => {
    console.log('🖱️ MouseEnd triggered:', {
      isDragging,
      velocity,
      finalScrollLeft: scrollContainerRef.current?.scrollLeft
    });
    
    if (isDragging && scrollContainerRef.current) {
      setIsDragging(false);
      
      // Инерционная прокрутка
      if (Math.abs(velocity) > 0.5) {
        const container = scrollContainerRef.current;
        const inertiaScroll = velocity * 200; // настраиваемый коэффициент
        const targetScroll = container.scrollLeft - inertiaScroll;
        
        console.log('🖱️ Applying inertia:', {
          velocity,
          inertiaScroll,
          targetScroll
        });
        
        container.scrollTo({
          left: Math.max(0, Math.min(targetScroll, container.scrollWidth - container.clientWidth)),
          behavior: 'smooth'
        });
      }
    }
  }, [isDragging, velocity]);

  const handleMouseUp = useCallback(() => {
    handleEnd();
  }, [handleEnd]);

  const handleTouchEnd = useCallback(() => {
    handleEnd();
  }, [handleEnd]);

  // Добавление глобальных обработчиков для drag
  useEffect(() => {
    if (isDragging) {
      const handleGlobalMouseMove = (e: MouseEvent) => handleMove(e.clientX);
      const handleGlobalTouchMove = (e: TouchEvent) => {
        if (e.touches.length === 1) {
          e.preventDefault();
          handleMove(e.touches[0].clientX);
        }
      };
      
      document.addEventListener('mousemove', handleGlobalMouseMove);
      document.addEventListener('touchmove', handleGlobalTouchMove, { passive: false });
      document.addEventListener('mouseup', handleEnd);
      document.addEventListener('touchend', handleEnd);
      
      return () => {
        document.removeEventListener('mousemove', handleGlobalMouseMove);
        document.removeEventListener('touchmove', handleGlobalTouchMove);
        document.removeEventListener('mouseup', handleEnd);
        document.removeEventListener('touchend', handleEnd);
      };
    }
  }, [isDragging, handleMove, handleEnd]);

  // Автоскролл к сегодняшнему дню при загрузке или изменении месяца
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const todayMonth = today.substring(0, 7);
    
    // Автоскролл только если отображается месяц с сегодняшним днем и еще не скроллили
    if (selectedMonth === todayMonth && !autoScrolled) {
      // Небольшая задержка для рендеринга элементов
      const timer = setTimeout(() => {
        scrollToToday();
      }, 100);
      
      return () => clearTimeout(timer);
    }
  }, [selectedMonth, monthDates, autoScrolled]);

  // Инициализация скроллбара при загрузке
  useEffect(() => {
    updateScrollbar();
    
    // Отладочная информация о состоянии overflow
    const checkOverflow = () => {
      if (scrollContainerRef.current) {
        const container = scrollContainerRef.current;
        const parentContainer = container.parentElement;
        console.log('📊 Timeline overflow status:', {
          scrollWidth: container.scrollWidth,
          clientWidth: container.clientWidth,
          offsetWidth: container.offsetWidth,
          parentWidth: parentContainer?.offsetWidth,
          hasOverflow: container.scrollWidth > container.clientWidth,
          monthDatesCount: monthDates.length,
          expectedWidth: monthDates.length * 320,
          timestamp: Date.now()
        });
      }
    };
    
    // Проверяем сразу и через короткую задержку
    checkOverflow();
    const timeout = setTimeout(checkOverflow, 200);
    return () => clearTimeout(timeout);
  }, [monthDates, updateScrollbar]);

  // Расчет общих сумм за месяц
  const monthTotals = transactions.reduce((acc, transaction) => {
    if (transaction.type === 'income') {
      acc.income += parseFloat(transaction.amount || "0");
    } else {
      acc.expense += parseFloat(transaction.amount || "0");
    }
    return acc;
  }, { income: 0, expense: 0 });

  return (
    <Card className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700">
      <CardHeader className="pb-4">
        {/* Навигация по месяцам */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={goToPreviousMonth}
              data-testid="button-previous-month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <h3 className="text-lg font-semibold min-w-[200px] text-center text-gray-900 dark:text-gray-100">
              {formatMonthName(selectedMonth)}
            </h3>
            <Button
              variant="outline"
              size="sm"
              onClick={goToNextMonth}
              data-testid="button-next-month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={goToCurrentMonth}
              data-testid="button-current-month"
            >
              Сегодня
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={scrollToToday}
              disabled={!monthDates.includes(new Date().toISOString().split('T')[0])}
              data-testid="button-scroll-to-today"
              title="Перейти к сегодняшнему дню"
            >
              <Target className="h-4 w-4" />
            </Button>
            
            {/* Итоги за месяц */}
            <div className="hidden md:flex text-sm space-x-4 ml-4 px-3 py-1 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <span className="text-green-600 dark:text-green-400">
                +{monthTotals.income.toLocaleString('ru-RU')} ₽
              </span>
              <span className="text-red-600 dark:text-red-400">
                -{monthTotals.expense.toLocaleString('ru-RU')} ₽
              </span>
              <span className={`font-medium ${
                monthTotals.income - monthTotals.expense > 0 
                  ? 'text-green-600 dark:text-green-400' 
                  : 'text-red-600 dark:text-red-400'
              }`}>
                {monthTotals.income - monthTotals.expense > 0 ? '+' : ''}{(monthTotals.income - monthTotals.expense).toLocaleString('ru-RU')} ₽
              </span>
            </div>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="px-6 pt-0">
        {/* Итоги за месяц для мобильных */}
        <div className="md:hidden mb-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <div className="flex justify-between text-sm">
            <span className="text-green-600 dark:text-green-400">
              Доходы: +{monthTotals.income.toLocaleString('ru-RU')} ₽
            </span>
            <span className="text-red-600 dark:text-red-400">
              Расходы: -{monthTotals.expense.toLocaleString('ru-RU')} ₽
            </span>
            <span className={`font-medium ${
              monthTotals.income - monthTotals.expense > 0 
                ? 'text-green-600 dark:text-green-400' 
                : 'text-red-600 dark:text-red-400'
            }`}>
              Итого: {monthTotals.income - monthTotals.expense > 0 ? '+' : ''}{(monthTotals.income - monthTotals.expense).toLocaleString('ru-RU')} ₽
            </span>
          </div>
        </div>
        
        {/* Кастомный скроллбар сверху */}
        <div className="mb-3 px-2">
          <div 
            className="relative h-2 bg-gray-200 dark:bg-gray-700 rounded-full cursor-pointer select-none"
            onMouseDown={handleScrollbarMouseDown}
            data-testid="custom-scrollbar-track"
          >
            <div 
              className="absolute h-full bg-gradient-to-r from-blue-500 to-blue-600 dark:from-blue-400 dark:to-blue-500 rounded-full transition-all duration-200 ease-out"
              style={{
                left: `${scrollPosition}%`,
                width: `${scrollbarWidth}%`,
                transform: isDragging ? 'scale(1.1)' : 'scale(1)'
              }}
              data-testid="custom-scrollbar-thumb"
            />
            
            {/* Индикатор сегодняшнего дня на скроллбаре */}
            {monthDates.includes(new Date().toISOString().split('T')[0]) && (
              <div 
                className="absolute top-0 bottom-0 w-0.5 bg-red-500 dark:bg-red-400 rounded-full"
                style={{
                  left: `${(monthDates.indexOf(new Date().toISOString().split('T')[0]) / (monthDates.length - 1)) * 100}%`
                }}
                data-testid="scrollbar-today-indicator"
              />
            )}
          </div>
        </div>
        
        {/* Горизонтальный скролл с днями */}
        <div className="calendar-timeline-container relative">
          <div 
            ref={scrollContainerRef}
            className="calendar-grid calendar-scroll scrollbar-none"
            style={{ 
              cursor: isDragging ? 'grabbing' : 'grab',
              userSelect: isDragging ? 'none' : 'auto'
            }}
            onScroll={handleScroll}
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            data-testid="calendar-timeline-scroll"
          >
            {monthDates.map((date) => (
              <DayColumn
                key={date}
                date={date}
                transactions={groupedTransactions[date] || []}
                partner={partner}
                onAddTransaction={onAddTransaction}
                onEditTransaction={onEditTransaction}
                onDeleteTransaction={onDeleteTransaction}
                isWeekend={isWeekend(date)}
                isToday={isToday(date)}
              />
            ))}
          </div>
          
          {/* Градиенты для показа скролла */}
          <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-white dark:from-gray-900 to-transparent pointer-events-none"></div>
          <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-white dark:from-gray-900 to-transparent pointer-events-none"></div>
          
          {/* Индикатор перетаскивания */}
          {isDragging && (
            <div className="absolute inset-0 bg-blue-100 dark:bg-blue-900 opacity-20 pointer-events-none rounded-lg" />
          )}
        </div>
      </CardContent>
    </Card>
  );
}