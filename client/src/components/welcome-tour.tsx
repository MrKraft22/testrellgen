import { useState, useEffect } from 'react';
import { X, ArrowLeft, ArrowRight, Check, Heart, Users, Calculator, Target, MessageCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';

interface WelcomeTourProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
  userName?: string;
}

interface TourStep {
  id: string;
  title: string;
  description: string;
  icon: any;
  content: {
    title: string;
    points: string[];
    image?: string;
    example?: any;
  };
}

const tourSteps: TourStep[] = [
  {
    id: 'welcome',
    title: 'Добро пожаловать!',
    description: 'Знакомство с TogetherBudget',
    icon: Heart,
    content: {
      title: 'Добро пожаловать в TogetherBudget! 🎉',
      points: [
        'TogetherBudget поможет вам и вашему партнеру планировать финансы вместе',
        'Отслеживайте доходы и расходы каждого партнера отдельно',
        'Ставьте общие финансовые цели и достигайте их вместе',
        'Используйте Telegram бота для быстрого учета трат'
      ]
    }
  },
  {
    id: 'personal-cabinet',
    title: 'Личный кабинет',
    description: 'Управление вашими финансами',
    icon: Calculator,
    content: {
      title: 'Личный кабинет - ваш финансовый центр',
      points: [
        'Вводите свои доходы: зарплата, пассивный доход, инвестиции',
        'Отслеживайте расходы по категориям: основные, личные, инвестиции',
        'Система автоматически рассчитает ваш свободный капитал',
        'Анализируйте тренды доходов и расходов'
      ],
      example: {
        income: '$3,500',
        expenses: '$2,800',
        freeCapital: '$700',
        savingsRate: '20%'
      }
    }
  },
  {
    id: 'partner-system',
    title: 'Партнерская система',
    description: 'Планирование вдвоем',
    icon: Users,
    content: {
      title: 'Пригласите партнера для совместного планирования',
      points: [
        'Создайте уникальную ссылку-приглашение для партнера',
        'Каждый ведет свой бюджет отдельно - полная приватность',
        'Видите общую картину: совместный свободный капитал и норму сбережений',
        'Планируйте крупные покупки исходя из общих возможностей'
      ]
    }
  },
  {
    id: 'shared-goals',
    title: 'Общие цели',
    description: 'Планирование будущего',
    icon: Target,
    content: {
      title: 'Ставьте и достигайте финансовые цели вместе',
      points: [
        'Создавайте цели: отпуск, квартира, машина, свадьба',
        'Разбивайте крупные траты на конкретные пункты',
        'Каждый партнер может вносить свой вклад в любую цель',
        'Отслеживайте прогресс в реальном времени'
      ],
      example: {
        goal: 'Отпуск в Европе',
        target: '$4,000',
        current: '$1,200',
        progress: '30%'
      }
    }
  },
  {
    id: 'telegram-bot',
    title: 'Telegram интеграция',
    description: 'Быстрый учет расходов',
    icon: MessageCircle,
    content: {
      title: 'Telegram бот - ваш финансовый помощник',
      points: [
        'Отправляйте траты прямо в Telegram: "Продукты 1500₽"',
        'Бот автоматически конвертирует рубли в доллары',
        'Все транзакции сохраняются в вашем личном календаре',
        'Никаких лишних действий - просто пишите суммы как обычно'
      ]
    }
  }
];

export function WelcomeTour({ isOpen, onClose, onComplete, userName }: WelcomeTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isCompleting, setIsCompleting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentStep(0);
      setIsCompleting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const step = tourSteps[currentStep];
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === tourSteps.length - 1;
  const IconComponent = step.icon;

  const handleNext = () => {
    if (isLastStep) {
      setIsCompleting(true);
      setTimeout(() => {
        onComplete();
        setIsCompleting(false);
      }, 1000);
    } else {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (!isFirstStep) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSkip = () => {
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50" data-testid="welcome-tour">
      <div className="w-full max-w-2xl">
        <Card className="relative">
          {/* Кнопка закрытия */}
          <button
            onClick={handleSkip}
            className="absolute top-4 right-4 p-2 hover:bg-gray-100 rounded-full transition-colors"
            data-testid="button-skip-tour"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>

          <CardHeader className="text-center pb-4">
            {/* Прогресс-бар */}
            <div className="mb-6">
              <div className="flex justify-center space-x-2 mb-2">
                {tourSteps.map((_, index) => (
                  <div
                    key={index}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      index <= currentStep ? 'bg-blue-500' : 'bg-gray-200'
                    }`}
                  />
                ))}
              </div>
              <p className="text-sm text-gray-500">
                Шаг {currentStep + 1} из {tourSteps.length}
              </p>
            </div>

            {/* Иконка и заголовок */}
            <div className="mb-4">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full mb-4">
                <IconComponent className="w-8 h-8 text-white" />
              </div>
              {userName && currentStep === 0 && (
                <p className="text-lg text-gray-600 mb-2">Привет, {userName}!</p>
              )}
              <CardTitle className="text-2xl">{step.content.title}</CardTitle>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Основной контент */}
            <div className="space-y-4">
              {step.content.points.map((point, index) => (
                <div key={index} className="flex items-start space-x-3">
                  <div className="flex-shrink-0 w-6 h-6 bg-green-100 rounded-full flex items-center justify-center mt-0.5">
                    <Check className="w-3 h-3 text-green-600" />
                  </div>
                  <p className="text-gray-700">{point}</p>
                </div>
              ))}
            </div>

            {/* Пример (если есть) */}
            {step.content.example && (
              <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-4 border border-blue-200">
                <h4 className="font-semibold text-gray-800 mb-3">Пример:</h4>
                {step.id === 'personal-cabinet' && (
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p><strong>Доходы:</strong> {step.content.example.income}</p>
                      <p><strong>Расходы:</strong> {step.content.example.expenses}</p>
                    </div>
                    <div>
                      <p><strong>Свободно:</strong> <span className="text-green-600 font-medium">{step.content.example.freeCapital}</span></p>
                      <p><strong>Норма сбережений:</strong> <span className="text-blue-600 font-medium">{step.content.example.savingsRate}</span></p>
                    </div>
                  </div>
                )}
                {step.id === 'shared-goals' && (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-medium">{step.content.example.goal}</span>
                      <Badge variant="outline">{step.content.example.progress}</Badge>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div className="bg-blue-500 h-2 rounded-full" style={{ width: '30%' }}></div>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>{step.content.example.current}</span>
                      <span>{step.content.example.target}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Навигация */}
            <div className="flex justify-between items-center pt-6 border-t border-gray-200">
              <div className="flex items-center space-x-2">
                {!isFirstStep && (
                  <Button
                    variant="outline"
                    onClick={handlePrevious}
                    data-testid="button-previous-step"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Назад
                  </Button>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <Button
                  variant="ghost"
                  onClick={handleSkip}
                  className="text-gray-500 hover:text-gray-700"
                  data-testid="button-skip-tour-bottom"
                >
                  Пропустить
                </Button>
                <Button
                  onClick={handleNext}
                  disabled={isCompleting}
                  data-testid="button-next-step"
                >
                  {isCompleting ? (
                    "Готово! 🎉"
                  ) : isLastStep ? (
                    "Начать пользоваться"
                  ) : (
                    <>
                      Далее
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}