import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { User, Plus } from "lucide-react";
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

interface CreatePartnerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  partnerType: "A" | "B";
}

interface CreatePartnerData {
  name: string;
  color: string;
}

export default function CreatePartnerDialog({ 
  open, 
  onOpenChange, 
  partnerType 
}: CreatePartnerDialogProps) {
  const [formData, setFormData] = useState({
    name: "",
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const colorScheme = partnerType === "A" 
    ? { 
        primary: "text-blue-700", 
        bg: "bg-blue-50", 
        border: "border-blue-200",
        gradient: "from-blue-600 to-blue-700",
        color: "blue"
      }
    : { 
        primary: "text-pink-700", 
        bg: "bg-pink-50", 
        border: "border-pink-200",
        gradient: "from-pink-600 to-pink-700",
        color: "pink"
      };

  const createPartnerMutation = useMutation({
    mutationFn: async (data: CreatePartnerData) => {
      const response = await apiRequest("POST", "/api/partners", data);
      return response.json();
    },
    onSuccess: (partner) => {
      queryClient.invalidateQueries({ queryKey: ["/api/partners"] });
      handleClose();
      
      toast({
        title: "Партнер создан!",
        description: `${partner.name} успешно добавлен как Partner ${partnerType}`,
      });
    },
    onError: (error) => {
      toast({
        title: "Ошибка",
        description: "Не удалось создать партнера. Попробуйте еще раз.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast({
        title: "Ошибка",
        description: "Введите имя партнера",
        variant: "destructive",
      });
      return;
    }

    createPartnerMutation.mutate({
      name: formData.name.trim(),
      color: colorScheme.color,
    });
  };

  const handleClose = () => {
    setFormData({ name: "" });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <User className="w-5 h-5" />
            <span>Создать партнера {partnerType}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card className={`${colorScheme.bg} border-0`}>
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className={`w-12 h-12 bg-gradient-to-r ${colorScheme.gradient} rounded-full flex items-center justify-center text-white font-bold text-lg`}>
                  {partnerType}
                </div>
                <div>
                  <p className={`font-medium ${colorScheme.primary}`}>Partner {partnerType}</p>
                  <p className="text-gray-600 text-sm">
                    {partnerType === "A" ? "Первый партнер" : "Второй партнер"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <div>
              <Label htmlFor="partnerName">Имя партнера *</Label>
              <Input
                id="partnerName"
                placeholder="Например: Анна"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                data-testid="partner-name-input"
                required
                className="mt-1"
              />
              <p className="text-sm text-gray-500 mt-1">
                Это имя будет отображаться в приложении
              </p>
            </div>
          </div>

          <div className="flex justify-end space-x-3">
            <Button type="button" variant="outline" onClick={handleClose}>
              Отмена
            </Button>
            <Button 
              type="submit" 
              disabled={createPartnerMutation.isPending}
              className={`bg-gradient-to-r ${colorScheme.gradient}`}
              data-testid="create-partner-button"
            >
              {createPartnerMutation.isPending ? "Создание..." : `Создать Partner ${partnerType}`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}