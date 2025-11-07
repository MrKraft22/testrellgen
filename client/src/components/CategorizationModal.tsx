import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader } from 'lucide-react';
import { format } from 'date-fns';

interface Transaction {
  id: string;
  date: string | Date;
  description: string;
  amount: number;
  currency: string;
  originalAmount?: number;
  originalCurrency?: string;
  type: 'income' | 'expense';
  suggestedCategory?: string;
  confidence: number;
  merchantName?: string;
}

interface CategorizationModalProps {
  open: boolean;
  onClose: () => void;
  uploadId: number;
  transactions: Transaction[];
  onImportComplete: () => void;
}

export function CategorizationModal({
  open,
  onClose,
  uploadId,
  transactions,
  onImportComplete
}: CategorizationModalProps) {
  const { toast } = useToast();
  
  // State для выбранных категорий
  const [selectedCategories, setSelectedCategories] = useState<Record<number, string>>(
    () => {
      const initial: Record<number, string> = {};
      transactions.forEach((tx, idx) => {
        initial[idx] = tx.suggestedCategory || 'other';
      });
      return initial;
    }
  );
  
  // State для "Запомнить правило"
  const [rememberRules, setRememberRules] = useState<Record<number, boolean>>({});
  
  // Получить категории пользователя
  const { data: categoriesData } = useQuery({
    queryKey: ['/api/categories'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/categories');
      return res.json();
    }
  });
  
  const userCategories = categoriesData?.data?.filter((c: any) => c.type === 'expense') || [];
  
  // Import mutation
  const importMutation = useMutation({
    mutationFn: async () => {
      // Подготовить данные
      const transactionsToImport = transactions.map((tx, idx) => ({
        ...tx,
        category: selectedCategories[idx],
      }));
      
      // Собрать правила для сохранения
      const rules = transactions
        .map((tx, idx) => ({
          merchantPattern: tx.merchantName,
          category: selectedCategories[idx],
          shouldRemember: rememberRules[idx] || false
        }))
        .filter(rule => rule.shouldRemember);
      
      const res = await apiRequest('POST', `/api/statements/${uploadId}/import`, {
        transactions: transactionsToImport,
        rules
      });
      
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "✅ Импортировано!",
        description: `Успешно импортировано ${data.imported || transactions.length} транзакций` 
      });
      onImportComplete();
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка импорта",
        description: error.message || 'Произошла ошибка при импорте',
        variant: "destructive"
      });
    }
  });
  
  const handleCategoryChange = (txIndex: number, newCategory: string) => {
    setSelectedCategories(prev => ({ ...prev, [txIndex]: newCategory }));
  };
  
  const handleRememberChange = (txIndex: number, checked: boolean) => {
    setRememberRules(prev => ({ ...prev, [txIndex]: checked }));
  };
  
  const handleImport = () => {
    importMutation.mutate();
  };
  
  // Only show expenses (income is already filtered on backend)
  const expenses = transactions.filter(tx => tx.type === 'expense');
  
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle>📝 Категоризация транзакций</DialogTitle>
          <DialogDescription>
            Проверьте и подтвердите категории для {expenses.length} расходов.
            Отметьте "Запомнить" чтобы в будущем автоматически применять категорию.
          </DialogDescription>
        </DialogHeader>
        
        <ScrollArea className="h-[500px] pr-4">
          <div className="space-y-4">
            {/* Expenses */}
            {expenses.length > 0 && (
              <div>
                <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
                  🔄 Расходы ({expenses.length})
                </h3>
                <div className="space-y-3">
                  {expenses.map((tx, globalIdx) => {
                    const idx = transactions.indexOf(tx);
                    return (
                      <div 
                        key={idx} 
                        className="border rounded-lg p-4 space-y-3 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
                      >
                        {/* Transaction Info */}
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="font-semibold text-base">
                              {tx.merchantName || tx.description}
                            </div>
                            <div className="text-sm text-gray-600 dark:text-gray-400">
                              {typeof tx.date === 'string' ? tx.date : format(new Date(tx.date), 'dd.MM.yyyy')}
                            </div>
                            {tx.merchantName && tx.description !== tx.merchantName && (
                              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                {tx.description}
                              </div>
                            )}
                          </div>
                          <div className="text-right">
                            {/* Display amount with correct currency symbol */}
                            <div className="text-xl font-bold text-red-600 dark:text-red-400">
                              {tx.currency === 'USD' ? '-$' : '-'}
                              {Math.abs(tx.amount).toLocaleString(undefined, {
                                minimumFractionDigits: tx.currency === 'USD' ? 2 : 0,
                                maximumFractionDigits: tx.currency === 'USD' ? 2 : 0
                              })}
                              {tx.currency !== 'USD' ? ` ${tx.currency}` : ''}
                            </div>
                          </div>
                        </div>
                        
                        {/* Category Selection */}
                        <div className="flex items-center gap-3">
                          <div className="flex-1">
                            <Select
                              value={selectedCategories[idx]}
                              onValueChange={(value) => handleCategoryChange(idx, value)}
                            >
                              <SelectTrigger className="w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {userCategories.length > 0 ? (
                                  userCategories.map((cat: any) => (
                                    <SelectItem key={cat.id} value={cat.name}>
                                      {cat.icon} {cat.name}
                                    </SelectItem>
                                  ))
                                ) : (
                                  <SelectItem value="other">Другое</SelectItem>
                                )}
                              </SelectContent>
                            </Select>
                          </div>
                          
                          {/* Confidence Badge */}
                          {tx.confidence > 0 && (
                            <Badge 
                              variant={tx.confidence > 0.8 ? "default" : tx.confidence > 0.5 ? "secondary" : "outline"}
                              className="whitespace-nowrap"
                            >
                              {(tx.confidence * 100).toFixed(0)}%
                            </Badge>
                          )}
                        </div>
                        
                        {/* Remember Rule Checkbox */}
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id={`remember-${idx}`}
                            checked={rememberRules[idx] || false}
                            onCheckedChange={(checked) => handleRememberChange(idx, checked as boolean)}
                          />
                          <label
                            htmlFor={`remember-${idx}`}
                            className="text-sm text-gray-700 dark:text-gray-300 cursor-pointer"
                          >
                            Запомнить для "{tx.merchantName || tx.description}"
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
        
        <DialogFooter className="flex justify-between items-center">
          <div className="text-sm text-gray-600 dark:text-gray-400">
            {Object.values(rememberRules).filter(Boolean).length} правил будет сохранено
          </div>
          <div className="space-x-2">
            <Button variant="outline" onClick={onClose} disabled={importMutation.isPending}>
              Отмена
            </Button>
            <Button 
              onClick={handleImport}
              disabled={importMutation.isPending}
            >
              {importMutation.isPending ? (
                <>
                  <Loader className="w-4 h-4 mr-2 animate-spin" />
                  Импортирую...
                </>
              ) : (
                `✓ Импортировать ${transactions.length}`
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
