import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { Upload, FileText, CheckCircle, AlertCircle, Clock, Loader } from "lucide-react";
import type { StatementUpload } from "@shared/schema";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function StatementUploads() {
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: uploads, isLoading } = useQuery<StatementUpload[]>({
    queryKey: ["/api/statements"],
    select: (data: any) => data?.data || [],
    refetchInterval: (query) => {
      // Auto-refresh while any upload is processing
      const rawData = query.state.data as any;
      const uploadsArray = rawData?.data || [];
      const hasProcessing = Array.isArray(uploadsArray) && uploadsArray.some((u: any) => u.status === 'pending' || u.status === 'processing');
      return hasProcessing ? 3000 : false;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      setUploading(true);
      const formData = new FormData();
      formData.append('statement', file);
      
      const response = await fetch('/api/statements/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || 'Upload failed');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Файл загружен",
        description: "Анализ начат. Это может занять несколько минут.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/statements"] });
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка загрузки",
        description: error.message,
        variant: "destructive",
      });
    },
    onSettled: () => {
      setUploading(false);
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadMutation.mutate(file);
    }
  };

  const stats = {
    total: uploads?.length || 0,
    completed: uploads?.filter(u => u.status === 'completed').length || 0,
    processing: uploads?.filter(u => u.status === 'pending' || u.status === 'processing').length || 0,
    failed: uploads?.filter(u => u.status === 'failed').length || 0,
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" /> Готово</Badge>;
      case 'processing':
        return <Badge className="bg-blue-500"><Loader className="w-3 h-3 mr-1 animate-spin" /> Обработка</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-500"><Clock className="w-3 h-3 mr-1" /> Ожидание</Badge>;
      case 'failed':
        return <Badge variant="destructive"><AlertCircle className="w-3 h-3 mr-1" /> Ошибка</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <div className="container mx-auto p-4 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold dark:text-white">Загрузка выписок</h1>
          <p className="text-gray-500 dark:text-gray-400">
            Загрузите банковские выписки для автоматического импорта транзакций
          </p>
        </div>
      </div>

      {/* Upload Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5" />
            Загрузить выписку
          </CardTitle>
          <CardDescription>
            Поддерживаются форматы: PDF, CSV, Excel
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="border-2 border-dashed rounded-lg p-8 text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.csv,.txt,.xls,.xlsx"
              onChange={handleFileSelect}
              className="hidden"
              id="file-upload"
              data-testid="input-file-upload"
              disabled={uploading}
            />
            <label
              htmlFor="file-upload"
              className={`cursor-pointer ${uploading ? 'opacity-50' : ''}`}
            >
              <FileText className="w-12 h-12 mx-auto mb-4 text-gray-400" />
              <p className="text-lg font-medium mb-2">
                {uploading ? 'Загрузка...' : 'Нажмите для выбора файла'}
              </p>
              <p className="text-sm text-gray-500">
                PDF, CSV или Excel до 10 МБ
              </p>
            </label>
          </div>

          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Что произойдёт?</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                <strong>CSV файлы:</strong> Обрабатываются мгновенно без использования AI. 
                Просто загрузите файл с колонками Date, Description, Amount, Currency.
              </p>
              <p>
                <strong>PDF и Excel:</strong> Требуют AI-анализ (Anthropic Claude). 
                Если API ключ не настроен, обработка завершится с ошибкой. 
                Рекомендуем использовать CSV формат.
              </p>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card data-testid="stats-total">
          <CardHeader className="pb-2">
            <CardDescription>Всего загрузок</CardDescription>
            <CardTitle className="text-3xl">{stats.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card data-testid="stats-completed">
          <CardHeader className="pb-2">
            <CardDescription>Обработано</CardDescription>
            <CardTitle className="text-3xl text-green-600">{stats.completed}</CardTitle>
          </CardHeader>
        </Card>
        <Card data-testid="stats-processing">
          <CardHeader className="pb-2">
            <CardDescription>В обработке</CardDescription>
            <CardTitle className="text-3xl text-blue-600">{stats.processing}</CardTitle>
          </CardHeader>
        </Card>
        <Card data-testid="stats-failed">
          <CardHeader className="pb-2">
            <CardDescription>Ошибки</CardDescription>
            <CardTitle className="text-3xl text-red-600">{stats.failed}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Uploads List */}
      <Card>
        <CardHeader>
          <CardTitle>История загрузок</CardTitle>
          <CardDescription>
            {stats.total === 0 ? 'Загрузок пока нет' : `Показано ${stats.total} загрузок`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : uploads && uploads.length > 0 ? (
            <div className="space-y-3">
              {uploads.map((upload) => (
                <div
                  key={upload.id}
                  className="border rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                  data-testid={`upload-${upload.id}`}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <FileText className="w-5 h-5 text-gray-400" />
                        <h3 className="font-medium">{upload.fileName}</h3>
                        {getStatusBadge(upload.status)}
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm text-gray-500">
                        <div>
                          <span className="font-medium">Размер:</span> {formatFileSize(upload.fileSize)}
                        </div>
                        {upload.bankName && (
                          <div>
                            <span className="font-medium">Банк:</span> {upload.bankName}
                          </div>
                        )}
                        {upload.statementPeriod && (
                          <div>
                            <span className="font-medium">Период:</span> {upload.statementPeriod}
                          </div>
                        )}
                        <div>
                          <span className="font-medium">Загружено:</span>{' '}
                          {format(new Date(upload.createdAt!), 'dd.MM.yyyy HH:mm')}
                        </div>
                      </div>

                      {upload.status === 'completed' && (
                        <div className="mt-2 text-sm">
                          <span className="font-medium text-green-600">
                            ✓ Создано транзакций: {upload.createdTransactionsCount}
                          </span>
                          {upload.skippedTransactionsCount > 0 && (
                            <span className="ml-4 text-gray-500">
                              (пропущено {upload.skippedTransactionsCount} дубликатов)
                            </span>
                          )}
                        </div>
                      )}

                      {upload.status === 'failed' && upload.errorMessage && (
                        <div className="mt-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                          <div className="text-sm font-medium text-red-800 dark:text-red-200 mb-1">
                            ❌ Ошибка обработки
                          </div>
                          <div className="text-sm text-red-600 dark:text-red-300">
                            {upload.errorMessage.includes('authentication_error') || upload.errorMessage.includes('invalid x-api-key') 
                              ? 'AI анализ недоступен (не настроен API ключ). Пожалуйста, используйте CSV формат для мгновенной обработки без AI.'
                              : upload.errorMessage}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <FileText className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p>Загрузок пока нет</p>
              <p className="text-sm mt-1">Загрузите банковскую выписку выше</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
