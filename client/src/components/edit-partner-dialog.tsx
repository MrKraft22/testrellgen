import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Edit, User, Building, Home, TrendingUp, Target } from "lucide-react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import type { Partner } from "@shared/schema";

interface EditPartnerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  partner: Partner;
}

interface PartnerFormData {
  name: string;
  activeIncome: string;
  passiveIncome: string;
  investmentReturns: string;
  basicExpenses: string;
  personalExpenses: string;
  investments: string;
}

export default function EditPartnerDialog({ 
  open, 
  onOpenChange, 
  partner 
}: EditPartnerDialogProps) {
  const [formData, setFormData] = useState<PartnerFormData>({
    name: partner.name,
    activeIncome: partner.activeIncome || "0",
    passiveIncome: partner.passiveIncome || "0",
    investmentReturns: partner.investmentReturns || "0",
    basicExpenses: partner.basicExpenses || "0",
    personalExpenses: partner.personalExpenses || "0",
    investments: partner.investments || "0",
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const colorScheme = partner.color === "blue" 
    ? { 
        primary: "text-blue-700", 
        bg: "bg-blue-50", 
        gradient: "from-blue-600 to-blue-700"
      }
    : { 
        primary: "text-pink-700", 
        bg: "bg-pink-50", 
        gradient: "from-pink-600 to-pink-700"
      };

  const updatePartnerMutation = useMutation({
    mutationFn: async (data: PartnerFormData) => {
      const response = await apiRequest("PUT", `/api/partners/${partner.id}`, data);
      return response.json();
    },
    onSuccess: (updatedPartner) => {
      queryClient.invalidateQueries({ queryKey: ["/api/partners"] });
      handleClose();
      
      toast({
        title: "Данные обновлены!",
        description: `Информация о ${updatedPartner.name} успешно сохранена`,
      });
    },
    onError: (error) => {
      toast({
        title: "Ошибка",
        description: "Не удалось обновить данные. Попробуйте еще раз.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updatePartnerMutation.mutate(formData);
  };

  const handleClose = () => {
    setFormData({
      name: partner.name,
      activeIncome: partner.activeIncome || "0",
      passiveIncome: partner.passiveIncome || "0",
      investmentReturns: partner.investmentReturns || "0",
      basicExpenses: partner.basicExpenses || "0",
      personalExpenses: partner.personalExpenses || "0",
      investments: partner.investments || "0",
    });
    onOpenChange(false);
  };

  const updateField = (field: keyof PartnerFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const totalIncome = Number(formData.activeIncome) + 
                     Number(formData.passiveIncome) + 
                     Number(formData.investmentReturns);

  const totalExpenses = Number(formData.basicExpenses) + 
                       Number(formData.personalExpenses) + 
                       Number(formData.investments);

  const freeCapital = totalIncome - totalExpenses;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Edit className="w-5 h-5" />
            <span>Редактировать профиль {partner.name}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Partner Info Card */}
          <Card className={`${colorScheme.bg} border-0`}>
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className={`w-12 h-12 bg-gradient-to-r ${colorScheme.gradient} rounded-full flex items-center justify-center text-white font-bold text-lg`}>
                  {partner.name[0].toUpperCase()}
                </div>
                <div>
                  <p className={`font-medium ${colorScheme.primary}`}>{partner.name}</p>
                  <p className="text-gray-600 text-sm">
                    Partner {partner.color === "blue" ? "A" : "B"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Basic Info */}
            <div>
              <Label htmlFor="partnerName">Имя партнера</Label>
              <Input
                id="partnerName"
                value={formData.name}
                onChange={(e) => updateField("name", e.target.value)}
                data-testid="edit-partner-name"
                required
                className="mt-1"
              />
            </div>

            {/* Free Capital Preview */}
            <Card className={`${freeCapital >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
              <CardContent className="p-4">
                <div className="text-center">
                  <p className="text-sm text-gray-600">Свободный капитал</p>
                  <p className={`text-2xl font-bold ${freeCapital >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    ${Math.abs(freeCapital).toLocaleString()}
                  </p>
                  {freeCapital < 0 && (
                    <p className="text-sm text-red-500">Дефицит</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Income Section */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <div className="w-5 h-5 bg-green-500 rounded mr-2"></div>
              Доходы
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="activeIncome" className="flex items-center space-x-1">
                  <Building className="w-4 h-4" />
                  <span>Активный доход</span>
                </Label>
                <Input
                  id="activeIncome"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.activeIncome}
                  onChange={(e) => updateField("activeIncome", e.target.value)}
                  data-testid="edit-active-income"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="passiveIncome" className="flex items-center space-x-1">
                  <Home className="w-4 h-4" />
                  <span>Пассивный доход</span>
                </Label>
                <Input
                  id="passiveIncome"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.passiveIncome}
                  onChange={(e) => updateField("passiveIncome", e.target.value)}
                  data-testid="edit-passive-income"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="investmentReturns" className="flex items-center space-x-1">
                  <TrendingUp className="w-4 h-4" />
                  <span>Доходы с инвестиций</span>
                </Label>
                <Input
                  id="investmentReturns"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.investmentReturns}
                  onChange={(e) => updateField("investmentReturns", e.target.value)}
                  data-testid="edit-investment-returns"
                  className="mt-1"
                />
              </div>
            </div>
            <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-medium text-gray-700">Общий доход</span>
                <span className="text-lg font-bold text-green-600">
                  ${totalIncome.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Expenses Section */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <div className="w-5 h-5 bg-red-500 rounded mr-2"></div>
              Расходы
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="basicExpenses" className="flex items-center space-x-1">
                  <Home className="w-4 h-4" />
                  <span>Базовые расходы</span>
                </Label>
                <Input
                  id="basicExpenses"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.basicExpenses}
                  onChange={(e) => updateField("basicExpenses", e.target.value)}
                  data-testid="edit-basic-expenses"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="personalExpenses" className="flex items-center space-x-1">
                  <User className="w-4 h-4" />
                  <span>Личные расходы</span>
                </Label>
                <Input
                  id="personalExpenses"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.personalExpenses}
                  onChange={(e) => updateField("personalExpenses", e.target.value)}
                  data-testid="edit-personal-expenses"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="investments" className="flex items-center space-x-1">
                  <Target className="w-4 h-4" />
                  <span>Инвестиции</span>
                </Label>
                <Input
                  id="investments"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.investments}
                  onChange={(e) => updateField("investments", e.target.value)}
                  data-testid="edit-investments"
                  className="mt-1"
                />
              </div>
            </div>
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-medium text-gray-700">Общие расходы</span>
                <span className="text-lg font-bold text-red-600">
                  ${totalExpenses.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end space-x-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={handleClose}>
              Отмена
            </Button>
            <Button 
              type="submit" 
              disabled={updatePartnerMutation.isPending}
              className={`bg-gradient-to-r ${colorScheme.gradient}`}
              data-testid="save-partner-button"
            >
              {updatePartnerMutation.isPending ? "Сохранение..." : "Сохранить изменения"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}