import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Smartphone, Share, Plus, Home, CheckCircle2, Download } from "lucide-react";

export function InstallPWA() {
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const userAgent = window.navigator.userAgent.toLowerCase();
    const iOS = /iphone|ipad|ipod/.test(userAgent);
    
    // Check standalone mode: iOS Safari uses navigator.standalone, other browsers use matchMedia
    const isIOSStandalone = (window.navigator as any).standalone === true;
    const isMatchMediaStandalone = window.matchMedia('(display-mode: standalone)').matches;
    const standalone = isIOSStandalone || isMatchMediaStandalone;
    
    setIsIOS(iOS);
    setIsStandalone(standalone);
  }, []);

  if (isStandalone) {
    return (
      <Card className="border-green-200 bg-green-50/50">
        <CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="font-medium text-green-900">Приложение установлено</p>
              <p className="text-sm text-green-700">TogetherBudget работает как нативное приложение</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!isIOS) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-blue-600" />
            Установить приложение
          </CardTitle>
          <CardDescription>
            Добавьте TogetherBudget на главный экран iPhone для быстрого доступа
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg bg-blue-50 p-4 border border-blue-200">
            <p className="text-sm text-blue-800">
              📱 <strong>Для пользователей iPhone:</strong> Откройте этот сайт в Safari на iPhone, 
              чтобы увидеть инструкцию по установке приложения на главный экран
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-blue-600" />
          Установить приложение
        </CardTitle>
        <CardDescription>
          Добавьте TogetherBudget на главный экран iPhone для быстрого доступа
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Dialog>
          <DialogTrigger asChild>
            <Button className="w-full" data-testid="install-pwa-button">
              <Download className="mr-2 h-4 w-4" />
              Как установить на iPhone
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Smartphone className="h-5 w-5" />
                Установка на iPhone
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-600 font-semibold text-sm flex-shrink-0">
                    1
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">Откройте меню Safari</p>
                    <p className="text-sm text-gray-600 mt-1">
                      Нажмите кнопку <Share className="inline h-4 w-4 mx-1" /> (Поделиться) внизу экрана
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-600 font-semibold text-sm flex-shrink-0">
                    2
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">Найдите "На экран Домой"</p>
                    <p className="text-sm text-gray-600 mt-1">
                      Прокрутите и выберите <Plus className="inline h-4 w-4 mx-1" /> "На экран «Домой»"
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-600 font-semibold text-sm flex-shrink-0">
                    3
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">Добавьте приложение</p>
                    <p className="text-sm text-gray-600 mt-1">
                      Нажмите "Добавить" в правом верхнем углу
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100 text-green-600 font-semibold text-sm flex-shrink-0">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">Готово!</p>
                    <p className="text-sm text-gray-600 mt-1">
                      Иконка <Home className="inline h-4 w-4 mx-1" /> TogetherBudget появится на главном экране
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-blue-50 p-3 border border-blue-200">
                <p className="text-sm text-blue-800">
                  <strong>Совет:</strong> После установки приложение будет работать как нативное - без адресной строки браузера и с быстрым запуском!
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <div className="flex items-center gap-2 text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">
          <Smartphone className="h-4 w-4 flex-shrink-0" />
          <p>
            После установки откройте приложение с главного экрана для лучшего опыта
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
