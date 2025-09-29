import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2, Edit3, Plus, Package, Settings, Star, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface Category {
  id: number;
  name: string;
  description?: string;
  type: 'income' | 'expense' | 'both';
  color: string;
  icon: string;
  isSystem: boolean;
  isActive: boolean;
  usageCount: number;
}

interface CategoryFormData {
  name: string;
  description: string;
  type: 'income' | 'expense' | 'both';
  color: string;
  icon: string;
}

interface CategoryManagementProps {
  partnerId: number;
}

const defaultColors = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
  '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
  '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
  '#ec4899', '#f43f5e', '#64748b', '#374151', '#111827'
];

const defaultIcons = [
  'Package', 'ShoppingBag', 'Car', 'Utensils', 'Coffee',
  'Heart', 'Home', 'Gamepad2', 'Laptop', 'Smartphone',
  'Banknote', 'CreditCard', 'Wallet', 'Gift', 'Star',
  'Music', 'Camera', 'Plane', 'Train', 'Bicycle'
];

export default function CategoryManagement({ partnerId }: CategoryManagementProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState<CategoryFormData>({
    name: '',
    description: '',
    type: 'expense',
    color: '#3b82f6',
    icon: 'Package'
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Загружаем категории
  const { data: categoriesResponse, isLoading } = useQuery<{ categories: Category[] }>({
    queryKey: ['/api/categories']
  });

  const categories = categoriesResponse?.categories || [];

  // Мутация для создания категории
  const createCategoryMutation = useMutation({
    mutationFn: async (data: CategoryFormData) => {
      await apiRequest("POST", "/api/categories", {
        ...data,
        partnerId: partnerId
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/categories'] });
      setIsAddDialogOpen(false);
      resetForm();
      toast({
        title: "Категория создана",
        description: "Новая категория успешно добавлена.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message || "Не удалось создать категорию",
        variant: "destructive"
      });
    }
  });

  // Мутация для обновления категории
  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<CategoryFormData> }) => {
      await apiRequest("PUT", `/api/categories/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/categories'] });
      setEditingCategory(null);
      resetForm();
      toast({
        title: "Категория обновлена",
        description: "Изменения успешно сохранены.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message || "Не удалось обновить категорию",
        variant: "destructive"
      });
    }
  });

  // Мутация для удаления категории
  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/categories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/categories'] });
      toast({
        title: "Категория удалена",
        description: "Категория была деактивирована.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message || "Не удалось удалить категорию",
        variant: "destructive"
      });
    }
  });

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      type: 'expense',
      color: '#3b82f6',
      icon: 'Package'
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingCategory) {
      updateCategoryMutation.mutate({
        id: editingCategory.id,
        data: formData
      });
    } else {
      createCategoryMutation.mutate(formData);
    }
  };

  const handleEdit = (category: Category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      description: category.description || '',
      type: category.type,
      color: category.color,
      icon: category.icon
    });
  };

  const handleDelete = (category: Category) => {
    if (category.isSystem) {
      toast({
        title: "Нельзя удалить",
        description: "Системные категории нельзя удалять",
        variant: "destructive"
      });
      return;
    }

    if (confirm(`Вы уверены, что хотите удалить категорию "${category.name}"?`)) {
      deleteCategoryMutation.mutate(category.id);
    }
  };

  const handleCloseDialog = () => {
    setIsAddDialogOpen(false);
    setEditingCategory(null);
    resetForm();
  };

  // Группируем категории
  const systemCategories = categories.filter(cat => cat.isSystem && cat.isActive);
  const userCategories = categories.filter(cat => !cat.isSystem && cat.isActive);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Управление категориями</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4">
                <div className="h-4 bg-gray-200 rounded mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-3/4"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Заголовок и кнопка добавления */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Управление категориями
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Создавайте и редактируйте категории для лучшей организации ваших транзакций
          </p>
        </div>
        
        <Dialog open={isAddDialogOpen || !!editingCategory} onOpenChange={handleCloseDialog}>
          <DialogTrigger asChild>
            <Button 
              onClick={() => setIsAddDialogOpen(true)}
              className="bg-blue-600 hover:bg-blue-700"
              data-testid="button-add-category"
            >
              <Plus className="h-4 w-4 mr-2" />
              Добавить категорию
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editingCategory ? 'Редактировать категорию' : 'Добавить новую категорию'}
              </DialogTitle>
            </DialogHeader>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="category-name">Название</Label>
                <Input
                  id="category-name"
                  placeholder="Название категории"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  data-testid="input-category-name"
                />
              </div>
              
              <div>
                <Label htmlFor="category-description">Описание (опционально)</Label>
                <Input
                  id="category-description"
                  placeholder="Краткое описание"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  data-testid="input-category-description"
                />
              </div>
              
              <div>
                <Label htmlFor="category-type">Тип</Label>
                <Select 
                  value={formData.type} 
                  onValueChange={(value) => setFormData({ ...formData, type: value as 'income' | 'expense' | 'both' })}
                >
                  <SelectTrigger data-testid="select-category-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="income">Доходы</SelectItem>
                    <SelectItem value="expense">Расходы</SelectItem>
                    <SelectItem value="both">Доходы и расходы</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="category-color">Цвет</Label>
                <div className="grid grid-cols-10 gap-2 mt-2">
                  {defaultColors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`w-6 h-6 rounded-full border-2 ${
                        formData.color === color ? 'border-gray-900 dark:border-gray-100' : 'border-gray-300'
                      }`}
                      style={{ backgroundColor: color }}
                      onClick={() => setFormData({ ...formData, color })}
                      data-testid={`color-${color}`}
                    />
                  ))}
                </div>
              </div>
              
              <div>
                <Label htmlFor="category-icon">Иконка</Label>
                <div className="grid grid-cols-10 gap-2 mt-2">
                  {defaultIcons.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      className={`w-8 h-8 rounded border-2 flex items-center justify-center ${
                        formData.icon === icon 
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950' 
                          : 'border-gray-300 hover:border-gray-400'
                      }`}
                      onClick={() => setFormData({ ...formData, icon })}
                      data-testid={`icon-${icon}`}
                    >
                      <Package className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="flex gap-2 pt-4">
                <Button 
                  type="submit" 
                  disabled={createCategoryMutation.isPending || updateCategoryMutation.isPending}
                  className="flex-1"
                  data-testid="button-save-category"
                >
                  {(createCategoryMutation.isPending || updateCategoryMutation.isPending) 
                    ? "Сохранение..." 
                    : (editingCategory ? "Обновить" : "Создать")
                  }
                </Button>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={handleCloseDialog}
                  data-testid="button-cancel-category"
                >
                  Отмена
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Системные категории */}
      {systemCategories.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <Settings className="h-5 w-5 text-blue-600" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Системные категории
            </h3>
            <Badge variant="secondary" className="text-xs">
              {systemCategories.length}
            </Badge>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {systemCategories.map((category) => (
              <Card key={category.id} className="relative group hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3 flex-1">
                      <div 
                        className="w-10 h-10 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: category.color + '20' }}
                      >
                        <Package 
                          className="h-5 w-5" 
                          style={{ color: category.color }}
                        />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-gray-900 dark:text-gray-100 truncate">
                          {category.name}
                        </h4>
                        {category.description && (
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {category.description}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="outline" className="text-xs">
                            {category.type === 'income' ? 'Доходы' : 
                             category.type === 'expense' ? 'Расходы' : 'Универсальная'}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            <Star className="h-3 w-3 mr-1" />
                            Системная
                          </Badge>
                          {category.usageCount > 0 && (
                            <Badge variant="outline" className="text-xs">
                              {category.usageCount} использований
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Пользовательские категории */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <User className="h-5 w-5 text-green-600" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Ваши категории
          </h3>
          <Badge variant="secondary" className="text-xs">
            {userCategories.length}
          </Badge>
        </div>
        
        {userCategories.length === 0 ? (
          <Card className="p-8">
            <div className="text-center">
              <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h4 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
                Нет пользовательских категорий
              </h4>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                Создайте свои собственные категории для лучшей организации транзакций
              </p>
              <Button 
                onClick={() => setIsAddDialogOpen(true)}
                data-testid="button-create-first-category"
              >
                <Plus className="h-4 w-4 mr-2" />
                Создать первую категорию
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {userCategories.map((category) => (
              <Card key={category.id} className="relative group hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3 flex-1">
                      <div 
                        className="w-10 h-10 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: category.color + '20' }}
                      >
                        <Package 
                          className="h-5 w-5" 
                          style={{ color: category.color }}
                        />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-gray-900 dark:text-gray-100 truncate">
                          {category.name}
                        </h4>
                        {category.description && (
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {category.description}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="outline" className="text-xs">
                            {category.type === 'income' ? 'Доходы' : 
                             category.type === 'expense' ? 'Расходы' : 'Универсальная'}
                          </Badge>
                          {category.usageCount > 0 && (
                            <Badge variant="outline" className="text-xs">
                              {category.usageCount} использований
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    {/* Кнопки действий */}
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(category)}
                        className="h-8 w-8 p-0"
                        data-testid={`button-edit-category-${category.id}`}
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(category)}
                        className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                        data-testid={`button-delete-category-${category.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}