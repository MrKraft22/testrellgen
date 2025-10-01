import { useState, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { Upload, Camera, FileImage, CheckCircle2, AlertCircle, Clock, Receipt } from 'lucide-react';

interface ReceiptData {
  amount: number;
  description: string;
  merchant?: string;
  date?: string;
  category?: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  currency?: string;
  rawText?: string;
}

interface AnalysisResult {
  success: boolean;
  receiptData: ReceiptData;
  processingTime: number;
}

interface ReceiptUploadProps {
  onTransactionCreated?: (transaction: any) => void;
}

export function ReceiptUpload({ onTransactionCreated }: ReceiptUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [editableData, setEditableData] = useState<Partial<ReceiptData>>({});
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // OCR Analysis Mutation
  const analyzeReceiptMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('receipt', file);
      
      const response = await fetch('/api/ocr/analyze-receipt', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        throw new Error('Failed to analyze receipt');
      }
      
      return response.json();
    },
    onSuccess: (data: AnalysisResult) => {
      setAnalysisResult(data);
      setEditableData({
        amount: data.receiptData.amount,
        description: data.receiptData.description,
        merchant: data.receiptData.merchant,
        category: data.receiptData.category,
        date: data.receiptData.date
      });
      
      toast({
        title: "🎉 Чек распознан!",
        description: `Обработано за ${data.processingTime}мс с уровнем ${getConfidenceText(data.receiptData.confidence)}`,
      });
    },
    onError: (error) => {
      console.error('OCR analysis failed:', error);
      toast({
        title: "Ошибка анализа",
        description: "Не удалось распознать чек. Попробуйте другое фото.",
        variant: "destructive",
      });
    }
  });

  // Create Transaction Mutation
  const createTransactionMutation = useMutation({
    mutationFn: async (receiptData: ReceiptData) => {
      return await apiRequest('POST', '/api/ocr/create-transaction', { receiptData });
    },
    onSuccess: (data: any) => {
      toast({
        title: "✅ Транзакция создана!",
        description: "Расход добавлен в ваш бюджет",
      });
      
      // Reset form
      setSelectedFile(null);
      setPreviewUrl('');
      setAnalysisResult(null);
      setEditableData({});
      
      // Refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/partners'] });
      
      if (onTransactionCreated && data.transaction) {
        onTransactionCreated(data.transaction);
      }
    },
    onError: (error) => {
      console.error('Transaction creation failed:', error);
      toast({
        title: "Ошибка создания",
        description: "Не удалось создать транзакцию",
        variant: "destructive",
      });
    }
  });

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast({
          title: "Неверный тип файла",
          description: "Пожалуйста, выберите изображение",
          variant: "destructive",
        });
        return;
      }

      // Validate file size (10MB max)
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: "Файл слишком большой",
          description: "Максимальный размер: 10MB",
          variant: "destructive",
        });
        return;
      }

      setSelectedFile(file);
      
      // Create preview URL
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      
      // Reset previous results
      setAnalysisResult(null);
      setEditableData({});
    }
  }, [toast]);

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    
    setIsAnalyzing(true);
    try {
      await analyzeReceiptMutation.mutateAsync(selectedFile);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCreateTransaction = async () => {
    if (!analysisResult) return;

    const finalReceiptData: ReceiptData = {
      ...analysisResult.receiptData,
      ...editableData,
      amount: editableData.amount || analysisResult.receiptData.amount,
      description: editableData.description || analysisResult.receiptData.description,
    };

    await createTransactionMutation.mutateAsync(finalReceiptData);
  };

  const getConfidenceColor = (confidence: string) => {
    switch (confidence) {
      case 'HIGH': return 'bg-green-100 text-green-800';
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-800';
      case 'LOW': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getConfidenceText = (confidence: string) => {
    switch (confidence) {
      case 'HIGH': return 'высокой точностью';
      case 'MEDIUM': return 'средней точностью';
      case 'LOW': return 'низкой точностью';
      default: return 'неопределенной точностью';
    }
  };

  const getConfidenceIcon = (confidence: string) => {
    switch (confidence) {
      case 'HIGH': return <CheckCircle2 className="w-4 h-4 text-green-600" />;
      case 'MEDIUM': return <AlertCircle className="w-4 h-4 text-yellow-600" />;
      case 'LOW': return <AlertCircle className="w-4 h-4 text-red-600" />;
      default: return <Clock className="w-4 h-4 text-gray-600" />;
    }
  };

  return (
    <Card className="w-full max-w-2xl mx-auto" data-testid="receipt-upload-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Receipt className="w-5 h-5" />
          Загрузка чека
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* File Upload Section */}
        <div className="space-y-4">
          <div>
            <Label htmlFor="receipt-upload" className="text-sm font-medium">
              Выберите фото чека
            </Label>
            <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed border-gray-300 rounded-md hover:border-gray-400 transition-colors">
              <div className="space-y-1 text-center">
                {previewUrl ? (
                  <div className="space-y-2">
                    <img 
                      src={previewUrl} 
                      alt="Receipt preview" 
                      className="mx-auto h-32 w-auto object-contain rounded-md"
                    />
                    <p className="text-xs text-gray-500">{selectedFile?.name}</p>
                  </div>
                ) : (
                  <>
                    <FileImage className="mx-auto h-12 w-12 text-gray-400" />
                    <div className="flex text-sm text-gray-600">
                      <label
                        htmlFor="receipt-upload"
                        className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500"
                      >
                        <span>Загрузить файл</span>
                        <Input
                          id="receipt-upload"
                          type="file"
                          accept="image/*"
                          onChange={handleFileSelect}
                          className="sr-only"
                          data-testid="receipt-file-input"
                        />
                      </label>
                      <p className="pl-1">или перетащите сюда</p>
                    </div>
                    <p className="text-xs text-gray-500">PNG, JPG, WEBP до 10MB</p>
                  </>
                )}
              </div>
            </div>
          </div>

          {selectedFile && !analysisResult && (
            <Button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="w-full"
              data-testid="analyze-receipt-button"
            >
              {isAnalyzing ? (
                <>
                  <Clock className="w-4 h-4 mr-2 animate-spin" />
                  Анализируем чек...
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4 mr-2" />
                  Распознать чек
                </>
              )}
            </Button>
          )}
        </div>

        {/* Analysis Results */}
        {analysisResult && (
          <div className="space-y-4" data-testid="analysis-results">
            <Separator />
            
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Результаты распознавания</h3>
              <Badge className={getConfidenceColor(analysisResult.receiptData.confidence)}>
                {getConfidenceIcon(analysisResult.receiptData.confidence)}
                <span className="ml-1">{analysisResult.receiptData.confidence}</span>
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="amount">Сумма ($)</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  value={editableData.amount || analysisResult.receiptData.amount}
                  onChange={(e) => setEditableData(prev => ({ ...prev, amount: parseFloat(e.target.value) }))}
                  data-testid="receipt-amount-input"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="merchant">Магазин</Label>
                <Input
                  id="merchant"
                  value={editableData.merchant || analysisResult.receiptData.merchant || ''}
                  onChange={(e) => setEditableData(prev => ({ ...prev, merchant: e.target.value }))}
                  placeholder="Название магазина"
                  data-testid="receipt-merchant-input"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">Категория</Label>
                <Input
                  id="category"
                  value={editableData.category || analysisResult.receiptData.category || ''}
                  onChange={(e) => setEditableData(prev => ({ ...prev, category: e.target.value }))}
                  placeholder="Категория трат"
                  data-testid="receipt-category-input"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="date">Дата</Label>
                <Input
                  id="date"
                  type="date"
                  value={editableData.date || analysisResult.receiptData.date || ''}
                  onChange={(e) => setEditableData(prev => ({ ...prev, date: e.target.value }))}
                  data-testid="receipt-date-input"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Описание</Label>
              <Textarea
                id="description"
                value={editableData.description || analysisResult.receiptData.description}
                onChange={(e) => setEditableData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Описание покупки"
                rows={2}
                data-testid="receipt-description-input"
              />
            </div>

            {/* Processing Stats */}
            <div className="bg-gray-50 p-3 rounded-md text-sm text-gray-600">
              <p>Обработано за {analysisResult.processingTime}мс • Уровень доверия: {getConfidenceText(analysisResult.receiptData.confidence)}</p>
              {analysisResult.receiptData.rawText && (
                <details className="mt-2">
                  <summary className="cursor-pointer hover:text-gray-800">Распознанный текст</summary>
                  <p className="mt-1 text-xs font-mono bg-white p-2 rounded border">
                    {analysisResult.receiptData.rawText}
                  </p>
                </details>
              )}
            </div>

            {/* Create Transaction Button */}
            <Button
              onClick={handleCreateTransaction}
              disabled={createTransactionMutation.isPending || !analysisResult.receiptData.amount}
              className="w-full"
              data-testid="create-transaction-button"
            >
              {createTransactionMutation.isPending ? (
                <>
                  <Clock className="w-4 h-4 mr-2 animate-spin" />
                  Создаем транзакцию...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-2" />
                  Создать транзакцию
                </>
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}