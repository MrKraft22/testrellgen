import { Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";

interface NoApiKeyStateProps {
  provider: "anthropic" | "openai" | "telegram";
  feature: string;
  description?: string;
}

/**
 * Empty state component when API key is not configured
 * Shows user-friendly message and redirects to Settings
 */
export function NoApiKeyState({ provider, feature, description }: NoApiKeyStateProps) {
  const [, setLocation] = useLocation();

  const providerNames = {
    anthropic: "Anthropic (Claude AI)",
    openai: "OpenAI",
    telegram: "Telegram Bot"
  };

  const defaultDescriptions = {
    anthropic: "для AI анализа и автоматической категоризации транзакций",
    openai: "для распознавания голоса и обработки чеков",
    telegram: "для персонального бота и уведомлений"
  };

  return (
    <div className="flex items-center justify-center min-h-[400px] p-8">
      <div className="text-center max-w-md">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-100 mb-4">
          <Shield className="w-8 h-8 text-blue-600" />
        </div>
        
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          🔑 API ключ не настроен
        </h3>
        
        <p className="text-gray-600 mb-2">
          Для использования <strong>{feature}</strong> добавьте свой {providerNames[provider]} API ключ в настройках.
        </p>
        
        {description && (
          <p className="text-sm text-gray-500 mb-6">
            {description}
          </p>
        )}
        
        {!description && (
          <p className="text-sm text-gray-500 mb-6">
            Ключ используется {defaultDescriptions[provider]}.
          </p>
        )}
        
        <Button 
          onClick={() => setLocation('/settings')}
          className="bg-blue-600 hover:bg-blue-700"
        >
          Перейти в настройки
        </Button>
        
        <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-xs text-green-800">
            💡 <strong>Подсказка:</strong> После добавления ключа в настройках, он будет зашифрован с использованием AES-256-GCM. 
            Ваш ключ никогда не хранится в открытом виде.
          </p>
        </div>
      </div>
    </div>
  );
}
