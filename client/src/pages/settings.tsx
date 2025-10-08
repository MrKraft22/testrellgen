import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AlertTriangle, Shield, Settings as SettingsIcon, Bell, Save, Loader2, Globe, Trash2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { changeLanguage } from "../i18n";
import { InstallPWA } from "@/components/install-pwa";
import type { UserSettings, UpdateUserSettings } from "../../../shared/schema";

export default function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const [hasChanges, setHasChanges] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  // Получаем текущие настройки пользователя
  const { data: settings, isLoading } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
  });

  // Локальное состояние для редактирования
  const [localSettings, setLocalSettings] = useState<Partial<UpdateUserSettings>>({});

  // Обновляем локальное состояние при загрузке данных
  useEffect(() => {
    if (settings && Object.keys(localSettings).length === 0) {
      setLocalSettings({
        hideIncomeFromPartner: settings.hideIncomeFromPartner ?? false,
        showOnlyExpensesToPartner: settings.showOnlyExpensesToPartner ?? false,
        enableTelegramNotifications: settings.enableTelegramNotifications ?? true,
        enableEmailNotifications: settings.enableEmailNotifications ?? true,
      });
    }
  }, [settings, localSettings]);

  // Мутация для сохранения настроек
  const updateSettingsMutation = useMutation({
    mutationFn: async (data: UpdateUserSettings) => {
      const response = await apiRequest("PUT", "/api/settings", data);
      return await response.json() as UserSettings;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      setHasChanges(false);
      toast({
        title: "Настройки сохранены",
        description: "Ваши настройки приватности обновлены",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка сохранения",
        description: error.message || "Не удалось сохранить настройки",
        variant: "destructive",
      });
    },
  });

  // Мутация для изменения tier
  const updateTierMutation = useMutation({
    mutationFn: async (tier: "basic" | "advanced") => {
      const response = await apiRequest("PUT", "/api/settings", { tier } as UpdateUserSettings);
      return await response.json() as UserSettings;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      const tierName = data.tier === "basic" ? "Базовый" : "Продвинутый";
      toast({
        title: `Тариф изменён на ${tierName}`,
        description: data.tier === "basic" 
          ? "Показаны только основные функции"
          : "Доступен весь функционал приложения",
      });
    },
  });

  const handleSettingChange = (key: keyof UpdateUserSettings, value: boolean) => {
    setLocalSettings((prev: Partial<UpdateUserSettings>) => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const handleSave = () => {
    updateSettingsMutation.mutate(localSettings as UpdateUserSettings);
  };

  // Мутация для удаления аккаунта
  const deleteAccountMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("DELETE", "/api/auth/account", {});
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Аккаунт удален",
        description: "Ваш аккаунт был успешно удален",
      });
      // Перенаправляем на страницу входа после удаления
      window.location.href = "/login";
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка удаления",
        description: error.message || "Не удалось удалить аккаунт",
        variant: "destructive",
      });
    },
  });

  const handleDeleteAccount = () => {
    deleteAccountMutation.mutate();
    setDeleteDialogOpen(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center space-x-3 mb-8">
            <SettingsIcon className="w-8 h-8 text-blue-600" />
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Настройки</h1>
              <p className="text-gray-600">Управление приватностью и уведомлениями</p>
            </div>
          </div>
          
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                  <div className="h-8 bg-gray-200 rounded"></div>
                  <div className="h-4 bg-gray-200 rounded w-2/3"></div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-2 sm:px-4 lg:px-6 py-3 sm:py-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-8">
          <div className="flex items-center gap-2 sm:gap-3">
            <SettingsIcon className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600" />
            <div>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900">Настройки</h1>
              <p className="text-xs sm:text-sm lg:text-base text-gray-600">Управление приватностью и уведомлениями</p>
            </div>
          </div>
          
          {hasChanges && (
            <Button 
              onClick={handleSave}
              disabled={updateSettingsMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto h-9 sm:h-10"
              data-testid="button-save-settings"
              size="sm"
            >
              {updateSettingsMutation.isPending ? (
                <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-3 h-3 sm:w-4 sm:h-4 mr-2" />
              )}
              <span className="text-xs sm:text-sm">Сохранить изменения</span>
            </Button>
          )}
        </div>

        <div className="space-y-3 sm:space-y-6">
          {/* Тарифный план */}
          <Card data-testid="card-tier-plan">
            <CardHeader className="p-3 sm:p-4 lg:p-6">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <SettingsIcon className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600" />
                <span>Тарифный план</span>
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Выберите тариф, который подходит для вашего использования
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 sm:space-y-6 p-3 sm:p-4 lg:p-6">
              {/* Tier Switcher */}
              <div className="flex items-center justify-center gap-3 sm:gap-4 p-4 sm:p-6 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border-2 border-dashed border-gray-300">
                <div className="text-center">
                  <Label 
                    htmlFor="tier-switch-settings" 
                    className={`text-lg font-semibold cursor-pointer transition-all ${
                      settings?.tier === "basic" ? "text-blue-600 scale-110" : "text-gray-500"
                    }`}
                  >
                    Базовый
                  </Label>
                  {settings?.tier === "basic" && (
                    <Badge variant="secondary" className="mt-1 bg-blue-100 text-blue-700">Активен</Badge>
                  )}
                </div>
                <Switch
                  id="tier-switch-settings"
                  checked={settings?.tier === "advanced"}
                  onCheckedChange={(checked) => updateTierMutation.mutate(checked ? "advanced" : "basic")}
                  disabled={updateTierMutation.isPending}
                  data-testid="tier-switch"
                  className="data-[state=checked]:bg-purple-600"
                />
                <div className="text-center">
                  <Label 
                    htmlFor="tier-switch-settings" 
                    className={`text-lg font-semibold cursor-pointer transition-all ${
                      settings?.tier === "advanced" ? "text-purple-600 scale-110" : "text-gray-500"
                    }`}
                  >
                    Продвинутый
                  </Label>
                  {settings?.tier === "advanced" && (
                    <Badge variant="secondary" className="mt-1 bg-purple-100 text-purple-700">Активен</Badge>
                  )}
                </div>
              </div>

              <Separator />

              {/* Описание тарифов */}
              <div className="grid md:grid-cols-2 gap-4">
                {/* Базовый тариф */}
                <div className={`p-4 rounded-lg border-2 transition-all ${
                  settings?.tier === "basic" 
                    ? "border-blue-500 bg-blue-50" 
                    : "border-gray-200 bg-gray-50"
                }`}>
                  <h3 className="font-semibold text-blue-900 mb-2">📊 Базовый тариф</h3>
                  <ul className="text-sm text-gray-700 space-y-1">
                    <li>✓ Учет личных расходов</li>
                    <li>✓ Telegram бот (фото/голос/текст)</li>
                    <li>✓ Управление кошельками</li>
                    <li>✓ Калибровка капитала</li>
                    <li>✓ График роста капитала</li>
                    <li>✓ Повторяющиеся платежи</li>
                    <li>✓ AI анализ финансов</li>
                  </ul>
                </div>

                {/* Продвинутый тариф */}
                <div className={`p-4 rounded-lg border-2 transition-all ${
                  settings?.tier === "advanced" 
                    ? "border-purple-500 bg-purple-50" 
                    : "border-gray-200 bg-gray-50"
                }`}>
                  <h3 className="font-semibold text-purple-900 mb-2">💑 Продвинутый тариф</h3>
                  <ul className="text-sm text-gray-700 space-y-1">
                    <li>✓ Всё из Базового</li>
                    <li>✓ Приглашение партнера</li>
                    <li>✓ Общий семейный бюджет</li>
                    <li>✓ Совместные финансовые цели</li>
                    <li>✓ Синхронизация данных пары</li>
                    <li>✓ Настройки приватности</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Language Settings */}
          <Card data-testid="card-language">
            <CardHeader className="p-3 sm:p-4 lg:p-6">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Globe className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
                <span>{t('settings.language')}</span>
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Choose your preferred language
              </CardDescription>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 lg:p-6">
              <div className="flex items-center justify-center gap-3 sm:gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="text-center">
                  <Label 
                    htmlFor="language-switch" 
                    className={`text-base sm:text-lg font-semibold cursor-pointer transition-all ${
                      i18n.language === "ru" ? "text-blue-600 scale-110" : "text-gray-500"
                    }`}
                  >
                    🇷🇺 Русский
                  </Label>
                  {i18n.language === "ru" && (
                    <Badge variant="secondary" className="mt-1 bg-blue-100 text-blue-700">Active</Badge>
                  )}
                </div>
                <Switch
                  id="language-switch"
                  checked={i18n.language === "en"}
                  onCheckedChange={(checked) => changeLanguage(checked ? "en" : "ru")}
                  data-testid="language-switch"
                  className="data-[state=checked]:bg-blue-600"
                />
                <div className="text-center">
                  <Label 
                    htmlFor="language-switch" 
                    className={`text-base sm:text-lg font-semibold cursor-pointer transition-all ${
                      i18n.language === "en" ? "text-blue-600 scale-110" : "text-gray-500"
                    }`}
                  >
                    🇬🇧 English
                  </Label>
                  {i18n.language === "en" && (
                    <Badge variant="secondary" className="mt-1 bg-blue-100 text-blue-700">Active</Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Установка PWA для iPhone */}
          <InstallPWA />

          {/* Настройки приватности - только для Advanced тарифа */}
          {settings?.tier === "advanced" && (
            <Card data-testid="card-privacy-settings">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Shield className="w-5 h-5 text-green-600" />
                  <span>Настройки приватности</span>
                  <Badge variant="outline" className="ml-2">Безопасность</Badge>
                </CardTitle>
                <CardDescription>
                  Контролируйте какую информацию видит ваш партнер в общем бюджете
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Скрытие доходов */}
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex-1">
                    <Label htmlFor="hide-income" className="text-base font-medium">
                      Скрыть доходы от партнера
                    </Label>
                    <p className="text-sm text-gray-600 mt-1">
                      Партнер не будет видеть ваши доходы в общем бюджете, только расходы
                    </p>
                    {localSettings.hideIncomeFromPartner && (
                      <div className="flex items-center space-x-2 mt-2">
                        <AlertTriangle className="w-4 h-4 text-orange-500" />
                        <span className="text-sm text-orange-600">
                          Доходы скрыты от партнера
                        </span>
                      </div>
                    )}
                  </div>
                  <Switch
                    id="hide-income"
                    checked={localSettings.hideIncomeFromPartner || false}
                    onCheckedChange={(checked) => handleSettingChange('hideIncomeFromPartner', checked)}
                    data-testid="switch-hide-income"
                  />
                </div>

                <Separator />

                {/* Показ только расходов */}
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex-1">
                    <Label htmlFor="expenses-only" className="text-base font-medium">
                      Показывать только расходы в общем бюджете
                    </Label>
                    <p className="text-sm text-gray-600 mt-1">
                      В общем бюджете партнер увидит только ваши расходы, без доходов и инвестиций
                    </p>
                    {localSettings.showOnlyExpensesToPartner && (
                      <div className="flex items-center space-x-2 mt-2">
                        <Shield className="w-4 h-4 text-blue-500" />
                        <span className="text-sm text-blue-600">
                          Показываются только расходы
                        </span>
                      </div>
                    )}
                  </div>
                  <Switch
                    id="expenses-only"
                    checked={localSettings.showOnlyExpensesToPartner || false}
                    onCheckedChange={(checked) => handleSettingChange('showOnlyExpensesToPartner', checked)}
                    data-testid="switch-expenses-only"
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Настройки уведомлений */}
          <Card data-testid="card-notification-settings">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Bell className="w-5 h-5 text-blue-600" />
                <span>Уведомления</span>
              </CardTitle>
              <CardDescription>
                Управление способами получения уведомлений
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Telegram уведомления */}
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex-1">
                  <Label htmlFor="telegram-notifications" className="text-base font-medium">
                    Telegram уведомления
                  </Label>
                  <p className="text-sm text-gray-600 mt-1">
                    Получать уведомления о целях и важных событиях в Telegram
                  </p>
                </div>
                <Switch
                  id="telegram-notifications"
                  checked={localSettings.enableTelegramNotifications ?? true}
                  onCheckedChange={(checked) => handleSettingChange('enableTelegramNotifications', checked)}
                  data-testid="switch-telegram-notifications"
                />
              </div>

              <Separator />

              {/* Email уведомления */}
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex-1">
                  <Label htmlFor="email-notifications" className="text-base font-medium">
                    Email уведомления
                  </Label>
                  <p className="text-sm text-gray-600 mt-1">
                    Получать еженедельные отчеты и важные уведомления на email
                  </p>
                </div>
                <Switch
                  id="email-notifications"
                  checked={localSettings.enableEmailNotifications ?? true}
                  onCheckedChange={(checked) => handleSettingChange('enableEmailNotifications', checked)}
                  data-testid="switch-email-notifications"
                />
              </div>
            </CardContent>
          </Card>

          {/* Информационная карточка */}
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="p-6">
              <div className="flex items-start space-x-3">
                <Shield className="w-6 h-6 text-blue-600 mt-1" />
                <div>
                  <h3 className="font-semibold text-blue-900 mb-2">Безопасность данных</h3>
                  <p className="text-blue-800 text-sm">
                    Все ваши настройки приватности защищены и применяются только к вашему аккаунту. 
                    Партнер может настроить свою приватность независимо от ваших настроек.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Опасная зона - Удаление аккаунта */}
          <Card className="border-red-200 bg-red-50" data-testid="card-danger-zone">
            <CardHeader className="p-3 sm:p-4 lg:p-6">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg text-red-700">
                <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>Опасная зона</span>
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm text-red-600">
                Необратимые действия с вашим аккаунтом
              </CardDescription>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 lg:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border border-red-300 rounded-lg bg-white">
                <div className="flex-1">
                  <h3 className="font-semibold text-red-900 mb-1">Удалить аккаунт</h3>
                  <p className="text-sm text-red-700">
                    Это действие нельзя отменить. Все ваши данные, включая расходы, цели, партнеров и настройки будут безвозвратно удалены.
                  </p>
                </div>
                <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                  <AlertDialogTrigger asChild>
                    <Button 
                      variant="destructive" 
                      className="w-full sm:w-auto"
                      data-testid="button-delete-account"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Удалить аккаунт
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent data-testid="dialog-delete-account-confirm">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Вы уверены?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Это действие нельзя отменить. Ваш аккаунт и все связанные данные будут безвозвратно удалены:
                        <ul className="list-disc list-inside mt-2 space-y-1">
                          <li>Все расходы и доходы</li>
                          <li>Все финансовые цели</li>
                          <li>Партнеры и пары</li>
                          <li>Настройки и предпочтения</li>
                        </ul>
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel data-testid="button-cancel-delete">Отмена</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDeleteAccount}
                        disabled={deleteAccountMutation.isPending}
                        className="bg-red-600 hover:bg-red-700"
                        data-testid="button-confirm-delete"
                      >
                        {deleteAccountMutation.isPending ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Удаление...
                          </>
                        ) : (
                          "Да, удалить аккаунт"
                        )}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}