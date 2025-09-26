import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Shield, Settings as SettingsIcon, Bell, Save, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { UserSettings, UpdateUserSettings } from "../../../shared/schema";

export default function SettingsPage() {
  const { toast } = useToast();
  const [hasChanges, setHasChanges] = useState(false);

  // Получаем текущие настройки пользователя
  const { data: settings, isLoading } = useQuery({
    queryKey: ["/api/settings"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/settings");
      return response as UserSettings;
    },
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
      return response as UserSettings;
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

  const handleSettingChange = (key: keyof UpdateUserSettings, value: boolean) => {
    setLocalSettings((prev: Partial<UpdateUserSettings>) => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const handleSave = () => {
    updateSettingsMutation.mutate(localSettings as UpdateUserSettings);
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
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-3">
            <SettingsIcon className="w-8 h-8 text-blue-600" />
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Настройки</h1>
              <p className="text-gray-600">Управление приватностью и уведомлениями</p>
            </div>
          </div>
          
          {hasChanges && (
            <Button 
              onClick={handleSave}
              disabled={updateSettingsMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700"
              data-testid="button-save-settings"
            >
              {updateSettingsMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Сохранить изменения
            </Button>
          )}
        </div>

        <div className="space-y-6">
          {/* Настройки приватности */}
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
        </div>
      </div>
    </div>
  );
}