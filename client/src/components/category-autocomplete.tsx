import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Tag, Sparkles, X } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface Category {
  id: number;
  name: string;
  type: 'income' | 'expense' | 'both';
  color: string;
  icon: string;
  isSystem: boolean;
  isActive: boolean;
}

interface CategorySuggestion {
  category: string;
  confidence: number;
  suggestions: Array<{
    name: string;
    score: number;
    isExisting: boolean;
  }>;
}

interface CategoryAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  transactionDescription: string;
  transactionType: 'income' | 'expense';
  partnerId: number;
  placeholder?: string;
  disabled?: boolean;
}

export default function CategoryAutocomplete({
  value,
  onChange,
  transactionDescription,
  transactionType,
  partnerId,
  placeholder = "Выберите или введите категорию",
  disabled = false
}: CategoryAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [lastSuggestedCategory, setLastSuggestedCategory] = useState<string | null>(null);
  const [lastSuggestionDescription, setLastSuggestionDescription] = useState<string>('');
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Загружаем категории пользователя
  const { data: categoriesResponse } = useQuery<{ categories: Category[] }>({
    queryKey: ['/api/categories'],
    enabled: !disabled
  });

  const categories = categoriesResponse?.categories || [];

  // Фильтруем категории по типу транзакции
  const relevantCategories = categories.filter(cat => 
    cat.isActive && (cat.type === transactionType || cat.type === 'both')
  );

  // Мутация для получения умных предложений
  const suggestionMutation = useMutation({
    mutationFn: async (description: string): Promise<CategorySuggestion> => {
      const response = await apiRequest("POST", "/api/categories/suggest", {
        description
      });
      return response as unknown as CategorySuggestion;
    }
  });

  // Мутация для отправки feedback системе обучения
  const learningMutation = useMutation({
    mutationFn: async ({ categoryId, keyword, isCorrect }: { 
      categoryId: number; 
      keyword: string; 
      isCorrect: boolean 
    }) => {
      await apiRequest("POST", `/api/categories/${categoryId}/learn`, {
        keyword,
        isCorrect
      });
    }
  });

  // Получаем умные предложения при изменении описания
  useEffect(() => {
    if (transactionDescription && transactionDescription.length > 3 && !disabled) {
      const timer = setTimeout(() => {
        setLastSuggestionDescription(transactionDescription);
        suggestionMutation.mutate(transactionDescription);
      }, 500); // Debounce 500ms

      return () => clearTimeout(timer);
    }
  }, [transactionDescription, disabled]);

  // Обновляем последнее предложение когда приходят новые данные
  useEffect(() => {
    if (suggestionMutation.data?.category) {
      setLastSuggestedCategory(suggestionMutation.data.category);
    }
  }, [suggestionMutation.data]);

  // Синхронизируем внутреннее значение с внешним
  useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Закрываем выпадающий список при клике вне
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Обработчик изменения значения в поле ввода
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputValue(newValue);
    onChange(newValue);
    setIsOpen(true);
  };

  // Функция отправки feedback для обучения
  const sendLearningFeedback = (selectedCategory: string, isCorrect: boolean) => {
    // Находим ID выбранной категории
    const category = categories.find(cat => cat.name === selectedCategory);
    if (!category || !lastSuggestionDescription) return;

    // Извлекаем ключевые слова из описания для обучения
    const keywords = lastSuggestionDescription
      .toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 3); // Берем первые 3 значимых слова

    // Отправляем feedback для каждого ключевого слова
    keywords.forEach(keyword => {
      learningMutation.mutate({
        categoryId: category.id,
        keyword,
        isCorrect
      });
    });
  };

  // Обработчик выбора категории
  const handleSelectCategory = (categoryName: string) => {
    // Если пользователь выбрал предложенную категорию - это положительный feedback
    if (lastSuggestedCategory && categoryName === lastSuggestedCategory) {
      sendLearningFeedback(categoryName, true);
    } 
    // Если пользователь выбрал другую категорию вместо предложенной - негативный feedback
    else if (lastSuggestedCategory && categoryName !== lastSuggestedCategory) {
      sendLearningFeedback(lastSuggestedCategory, false);
      // И положительный feedback для фактически выбранной категории
      sendLearningFeedback(categoryName, true);
    }
    // Если не было предложения, но пользователь выбрал категорию - положительный feedback
    else if (!lastSuggestedCategory) {
      sendLearningFeedback(categoryName, true);
    }

    setInputValue(categoryName);
    onChange(categoryName);
    setIsOpen(false);
    inputRef.current?.blur();
    
    // Сбрасываем состояние предложения после выбора
    setLastSuggestedCategory(null);
    setLastSuggestionDescription('');
  };

  // Обработчик фокуса на поле ввода
  const handleInputFocus = () => {
    setIsOpen(true);
  };

  // Фильтруем категории для отображения
  const filteredCategories = relevantCategories.filter(cat =>
    cat.name.toLowerCase().includes(inputValue.toLowerCase())
  );

  // Получаем умные предложения
  const smartSuggestions = suggestionMutation.data?.suggestions || [];
  const smartCategory = suggestionMutation.data?.category;
  const confidence = suggestionMutation.data?.confidence || 0;

  return (
    <div className="relative">
      <Label htmlFor="category-autocomplete">
        Категория 
        {smartCategory && confidence > 0.7 && (
          <Badge variant="secondary" className="ml-2 text-xs">
            <Sparkles className="h-3 w-3 mr-1" />
            Умное предложение
          </Badge>
        )}
      </Label>
      
      <div className="relative">
        <Input
          ref={inputRef}
          id="category-autocomplete"
          type="text"
          placeholder={placeholder}
          value={inputValue}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          disabled={disabled}
          className="pr-10"
          data-testid="input-category-autocomplete"
        />
        
        {/* Индикатор загрузки */}
        {suggestionMutation.isPending && (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
            <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
          </div>
        )}

        {/* Кнопка очистки */}
        {inputValue && !disabled && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="absolute right-2 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0 hover:bg-gray-100"
            onClick={() => {
              setInputValue('');
              onChange('');
              inputRef.current?.focus();
            }}
            data-testid="button-clear-category"
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>

      {/* Выпадающий список */}
      {isOpen && !disabled && (
        <Card
          ref={dropdownRef}
          className="absolute z-50 w-full mt-1 max-h-64 overflow-y-auto shadow-lg border"
          data-testid="category-dropdown"
        >
          <CardContent className="p-0">
            {/* Умные предложения */}
            {smartCategory && confidence > 0.5 && (
              <div className="border-b border-gray-200 dark:border-gray-700">
                <div className="p-2 bg-blue-50 dark:bg-blue-950/30">
                  <div className="flex items-center gap-2 text-xs text-blue-700 dark:text-blue-300 font-medium mb-2">
                    <Sparkles className="h-3 w-3" />
                    Умные предложения (точность: {Math.round(confidence * 100)}%)
                  </div>
                  
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start h-8 text-left p-2 hover:bg-blue-100 dark:hover:bg-blue-900/50"
                    onClick={() => handleSelectCategory(smartCategory)}
                    data-testid={`suggestion-${smartCategory}`}
                  >
                    <Tag className="h-3 w-3 mr-2 text-blue-500" />
                    <span className="font-medium">{smartCategory}</span>
                    <Badge variant="outline" className="ml-auto text-xs">
                      {Math.round(confidence * 100)}%
                    </Badge>
                  </Button>
                </div>
              </div>
            )}

            {/* Дополнительные предложения */}
            {smartSuggestions.length > 0 && smartSuggestions.some(s => s.name !== smartCategory) && (
              <div className="border-b border-gray-200 dark:border-gray-700">
                <div className="p-2 bg-gray-50 dark:bg-gray-900/50">
                  <div className="text-xs text-gray-600 dark:text-gray-400 font-medium mb-1">
                    Другие варианты:
                  </div>
                  {smartSuggestions
                    .filter(s => s.name !== smartCategory)
                    .slice(0, 3)
                    .map((suggestion, index) => (
                      <Button
                        key={index}
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start h-7 text-left p-2 hover:bg-gray-100 dark:hover:bg-gray-800"
                        onClick={() => handleSelectCategory(suggestion.name)}
                        data-testid={`additional-suggestion-${suggestion.name}`}
                      >
                        <Tag className="h-3 w-3 mr-2 text-gray-500" />
                        <span className="text-sm">{suggestion.name}</span>
                        {suggestion.isExisting && (
                          <Badge variant="outline" className="ml-auto text-xs">
                            Ваша
                          </Badge>
                        )}
                      </Button>
                    ))}
                </div>
              </div>
            )}

            {/* Существующие категории пользователя */}
            {filteredCategories.length > 0 && (
              <div>
                <div className="p-2 bg-gray-50 dark:bg-gray-900/50">
                  <div className="text-xs text-gray-600 dark:text-gray-400 font-medium mb-1">
                    Ваши категории:
                  </div>
                  {filteredCategories.slice(0, 8).map((category) => (
                    <Button
                      key={category.id}
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start h-8 text-left p-2 hover:bg-gray-100 dark:hover:bg-gray-800"
                      onClick={() => handleSelectCategory(category.name)}
                      data-testid={`existing-category-${category.name}`}
                    >
                      <div 
                        className="h-3 w-3 rounded-full mr-2" 
                        style={{ backgroundColor: category.color }}
                      />
                      <span className="text-sm">{category.name}</span>
                      {category.isSystem && (
                        <Badge variant="outline" className="ml-auto text-xs">
                          Системная
                        </Badge>
                      )}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Сообщение о том, что ничего не найдено */}
            {filteredCategories.length === 0 && !smartCategory && !suggestionMutation.isPending && (
              <div className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">
                {inputValue ? (
                  <>
                    Категория не найдена. Нажмите Enter, чтобы создать <br />
                    <span className="font-medium">"{inputValue}"</span>
                  </>
                ) : (
                  "Начните вводить название категории"
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}