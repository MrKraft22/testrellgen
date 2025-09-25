import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';

interface OnboardingState {
  hasSeenWelcomeTour: boolean;
  hasCreatedFirstPartner: boolean;
  hasSetupTelegram: boolean;
  hasCreatedFirstGoal: boolean;
  completedAt?: string;
}

export function useOnboarding() {
  const [shouldShowTour, setShouldShowTour] = useState(false);

  // Получаем состояние onboarding пользователя
  const { data: onboarding, isLoading } = useQuery<OnboardingState>({
    queryKey: ['/api/onboarding/status'],
    retry: false
  });

  // Обновляем состояние onboarding
  const updateOnboardingMutation = useMutation({
    mutationFn: async (updates: Partial<OnboardingState>) => {
      return apiRequest('PATCH', '/api/onboarding/update', updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/onboarding/status'] });
    }
  });

  // Проверяем нужно ли показать tour
  useEffect(() => {
    if (!isLoading && onboarding) {
      const isNewUser = !onboarding.hasSeenWelcomeTour;
      setShouldShowTour(isNewUser);
    }
  }, [onboarding, isLoading]);

  const markWelcomeTourCompleted = () => {
    updateOnboardingMutation.mutate({
      hasSeenWelcomeTour: true
    });
    setShouldShowTour(false);
  };

  const markPartnerCreated = () => {
    updateOnboardingMutation.mutate({
      hasCreatedFirstPartner: true
    });
  };

  const markTelegramSetup = () => {
    updateOnboardingMutation.mutate({
      hasSetupTelegram: true
    });
  };

  const markFirstGoalCreated = () => {
    updateOnboardingMutation.mutate({
      hasCreatedFirstGoal: true
    });
  };

  const markOnboardingCompleted = () => {
    updateOnboardingMutation.mutate({
      hasSeenWelcomeTour: true,
      hasCreatedFirstPartner: true,
      hasSetupTelegram: true,
      hasCreatedFirstGoal: true,
      completedAt: new Date().toISOString()
    });
  };

  // Определяем следующий шаг onboarding
  const getNextStep = (): { step: string; description: string; action: string } | null => {
    if (!onboarding) return null;

    if (!onboarding.hasSeenWelcomeTour) {
      return {
        step: 'welcome-tour',
        description: 'Знакомство с приложением',
        action: 'Пройти вводный тур'
      };
    }

    if (!onboarding.hasCreatedFirstPartner) {
      return {
        step: 'create-partner',
        description: 'Создание личного кабинета',
        action: 'Добавить свои финансовые данные'
      };
    }

    if (!onboarding.hasSetupTelegram) {
      return {
        step: 'setup-telegram',
        description: 'Подключение Telegram бота',
        action: 'Настроить автоматический учет трат'
      };
    }

    if (!onboarding.hasCreatedFirstGoal) {
      return {
        step: 'create-goal',
        description: 'Создание первой цели',
        action: 'Поставить финансовую цель'
      };
    }

    return null;
  };

  const getOnboardingProgress = (): number => {
    if (!onboarding) return 0;

    const completedSteps = [
      onboarding.hasSeenWelcomeTour,
      onboarding.hasCreatedFirstPartner,
      onboarding.hasSetupTelegram,
      onboarding.hasCreatedFirstGoal
    ].filter(Boolean).length;

    return (completedSteps / 4) * 100;
  };

  const isOnboardingCompleted = (): boolean => {
    return getOnboardingProgress() === 100;
  };

  return {
    onboarding,
    isLoading,
    shouldShowTour,
    setShouldShowTour,
    markWelcomeTourCompleted,
    markPartnerCreated,
    markTelegramSetup,
    markFirstGoalCreated,
    markOnboardingCompleted,
    getNextStep,
    getOnboardingProgress,
    isOnboardingCompleted,
    isUpdating: updateOnboardingMutation.isPending
  };
}