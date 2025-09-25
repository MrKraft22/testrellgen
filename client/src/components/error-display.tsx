import { AlertTriangle, Wifi, RefreshCw, X } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Alert, AlertDescription } from './ui/alert';

// Типы для API ошибок
export interface ApiError {
  message: string;
  code?: string;
  details?: any;
  statusCode?: number;
}

interface ErrorDisplayProps {
  error: ApiError | Error | string;
  onRetry?: () => void;
  onClose?: () => void;
  variant?: 'inline' | 'modal' | 'banner';
  showDetails?: boolean;
}

// Маппинг кодов ошибок на пользовательские сообщения
const ERROR_MESSAGES: Record<string, { title: string; description: string; icon: any }> = {
  'AUTH_REQUIRED': {
    title: 'Требуется авторизация',
    description: 'Пожалуйста, войдите в систему для продолжения',
    icon: AlertTriangle
  },
  'USER_NOT_FOUND': {
    title: 'Пользователь не найден',
    description: 'Вашe аккаунт может быть удален. Обратитесь в поддержку',
    icon: AlertTriangle
  },
  'USER_EXISTS': {
    title: 'Пользователь уже существует',
    description: 'Аккаунт с таким email уже зарегистрирован',
    icon: AlertTriangle
  },
  'PASSWORD_TOO_SHORT': {
    title: 'Слишком короткий пароль',
    description: 'Пароль должен содержать минимум 6 символов',
    icon: AlertTriangle
  },
  'PARTNER_NOT_FOUND': {
    title: 'Партнер не найден',
    description: 'Запрашиваемый партнер не существует или был удален',
    icon: AlertTriangle
  },
  'PARTNER_ACCESS_DENIED': {
    title: 'Доступ запрещен',
    description: 'У вас нет прав для доступа к этому партнеру',
    icon: AlertTriangle
  },
  'TRANSACTION_NOT_FOUND': {
    title: 'Транзакция не найдена',
    description: 'Запрашиваемая транзакция не существует или была удалена',
    icon: AlertTriangle
  },
  'VALIDATION_ERROR': {
    title: 'Ошибка валидации',
    description: 'Проверьте правильность введенных данных',
    icon: AlertTriangle
  },
  'ENDPOINT_NOT_FOUND': {
    title: 'Функция недоступна',
    description: 'Запрашиваемая функция не найдена или временно недоступна',
    icon: AlertTriangle
  },
  'NETWORK_ERROR': {
    title: 'Проблемы с подключением',
    description: 'Проверьте интернет-соединение и попробуйте снова',
    icon: Wifi
  }
};

// Определение типа ошибки из объекта
function parseError(error: ApiError | Error | string): {
  message: string;
  code?: string;
  statusCode?: number;
  details?: any;
} {
  if (typeof error === 'string') {
    return { message: error };
  }
  
  if (error instanceof Error) {
    return {
      message: error.message,
      code: (error as any).code,
      statusCode: (error as any).statusCode,
      details: (error as any).details
    };
  }
  
  return error;
}

// Получение пользовательского сообщения
function getUserFriendlyMessage(error: ReturnType<typeof parseError>) {
  // Проверяем сетевые ошибки
  if (error.message.includes('fetch') || error.message.includes('network') || error.statusCode === 0) {
    return ERROR_MESSAGES['NETWORK_ERROR'];
  }
  
  // Используем код ошибки если есть
  if (error.code && ERROR_MESSAGES[error.code]) {
    return ERROR_MESSAGES[error.code];
  }
  
  // Fallback на основе HTTP статуса
  if (error.statusCode) {
    if (error.statusCode === 401) {
      return ERROR_MESSAGES['AUTH_REQUIRED'];
    }
    if (error.statusCode === 403) {
      return { title: 'Доступ запрещен', description: 'У вас нет прав для выполнения этого действия', icon: AlertTriangle };
    }
    if (error.statusCode === 404) {
      return { title: 'Не найдено', description: 'Запрашиваемый ресурс не найден', icon: AlertTriangle };
    }
    if (error.statusCode >= 500) {
      return { title: 'Ошибка сервера', description: 'Произошла внутренняя ошибка. Попробуйте позже', icon: AlertTriangle };
    }
  }
  
  // Общее сообщение
  return {
    title: 'Произошла ошибка',
    description: error.message || 'Неизвестная ошибка',
    icon: AlertTriangle
  };
}

export function ErrorDisplay({ 
  error, 
  onRetry, 
  onClose, 
  variant = 'inline',
  showDetails = false 
}: ErrorDisplayProps) {
  const parsedError = parseError(error);
  const userMessage = getUserFriendlyMessage(parsedError);
  const IconComponent = userMessage.icon;

  if (variant === 'banner') {
    return (
      <Alert className="border-red-200 bg-red-50" data-testid="error-banner">
        <IconComponent className="h-4 w-4 text-red-600" />
        <AlertDescription className="text-red-800">
          <div className="flex items-center justify-between">
            <div>
              <strong>{userMessage.title}:</strong> {userMessage.description}
            </div>
            <div className="flex gap-2 ml-4">
              {onRetry && (
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={onRetry}
                  data-testid="button-retry-banner"
                >
                  <RefreshCw className="w-3 h-3 mr-1" />
                  Повторить
                </Button>
              )}
              {onClose && (
                <Button 
                  size="sm" 
                  variant="ghost" 
                  onClick={onClose}
                  data-testid="button-close-banner"
                >
                  <X className="w-3 h-3" />
                </Button>
              )}
            </div>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  if (variant === 'modal') {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50" data-testid="error-modal">
        <Card className="max-w-md w-full">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
              <IconComponent className="w-6 h-6 text-red-600" />
            </div>
            <CardTitle className="text-xl text-red-900">
              {userMessage.title}
            </CardTitle>
            <CardDescription className="text-gray-600">
              {userMessage.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {showDetails && process.env.NODE_ENV === 'development' && (
              <div className="bg-gray-100 p-3 rounded text-sm font-mono text-gray-800 max-h-32 overflow-auto">
                <strong>Детали:</strong><br />
                Код: {parsedError.code || 'N/A'}<br />
                Статус: {parsedError.statusCode || 'N/A'}<br />
                Сообщение: {parsedError.message}
                {parsedError.details && (
                  <>
                    <br />Дополнительно: {JSON.stringify(parsedError.details, null, 2)}
                  </>
                )}
              </div>
            )}
            
            <div className="flex gap-2">
              {onClose && (
                <Button 
                  onClick={onClose}
                  variant="outline"
                  className="flex-1"
                  data-testid="button-close-modal"
                >
                  Закрыть
                </Button>
              )}
              {onRetry && (
                <Button 
                  onClick={onRetry}
                  className="flex-1"
                  data-testid="button-retry-modal"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Повторить
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // variant === 'inline'
  return (
    <Alert className="border-red-200 bg-red-50" data-testid="error-inline">
      <IconComponent className="h-4 w-4 text-red-600" />
      <AlertDescription className="text-red-800">
        <div className="space-y-2">
          <div>
            <strong>{userMessage.title}:</strong> {userMessage.description}
          </div>
          
          {showDetails && process.env.NODE_ENV === 'development' && (
            <details className="text-xs">
              <summary className="cursor-pointer text-red-600">Технические детали</summary>
              <div className="mt-1 p-2 bg-red-100 rounded text-gray-700">
                Код: {parsedError.code || 'N/A'}<br />
                Статус: {parsedError.statusCode || 'N/A'}<br />
                Сообщение: {parsedError.message}
              </div>
            </details>
          )}
          
          {(onRetry || onClose) && (
            <div className="flex gap-2 pt-2">
              {onRetry && (
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={onRetry}
                  data-testid="button-retry-inline"
                >
                  <RefreshCw className="w-3 h-3 mr-1" />
                  Повторить
                </Button>
              )}
              {onClose && (
                <Button 
                  size="sm" 
                  variant="ghost" 
                  onClick={onClose}
                  data-testid="button-close-inline"
                >
                  Закрыть
                </Button>
              )}
            </div>
          )}
        </div>
      </AlertDescription>
    </Alert>
  );
}

// Hook для обработки API ошибок
export function useApiErrorHandler() {
  const handleError = (error: any): ApiError => {
    // Если это ответ от fetch API
    if (error.response) {
      return {
        message: error.response.data?.error?.message || error.response.statusText || 'API Error',
        code: error.response.data?.error?.code,
        statusCode: error.response.status,
        details: error.response.data?.error?.details
      };
    }
    
    // Если это сетевая ошибка
    if (error.request) {
      return {
        message: 'Не удалось связаться с сервером',
        code: 'NETWORK_ERROR',
        statusCode: 0
      };
    }
    
    // Другие ошибки
    return {
      message: error.message || 'Неизвестная ошибка',
      code: error.code,
      statusCode: error.statusCode
    };
  };

  return { handleError };
}