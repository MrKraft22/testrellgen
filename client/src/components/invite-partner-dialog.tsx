import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, Check, UserPlus, Mail, Link, Clock } from "lucide-react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface InvitePartnerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inviterPartner: {
    id: number;
    name: string;
    color: "blue" | "pink";
  };
}

interface InviteData {
  inviterPartnerId: number;
  inviterName: string;
  inviteeEmail?: string;
  inviteeName?: string;
}

export default function InvitePartnerDialog({ 
  open, 
  onOpenChange, 
  inviterPartner 
}: InvitePartnerDialogProps) {
  const [formData, setFormData] = useState({
    inviteeName: "",
    inviteeEmail: "",
  });
  const [inviteLink, setInviteLink] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [step, setStep] = useState<"form" | "link">("form");

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // ✅ ИСПРАВЛЕНО: Улучшенная мутация с proper error handling и field mapping
  const createInviteMutation = useMutation({
    mutationFn: async (data: InviteData) => {
      // ✅ FIX: Правильное mapping полей для backend API
      const requestData = {
        name: data.inviteeName || "",  // Frontend: inviteeName -> Backend: name
        email: data.inviteeEmail || undefined,  // Frontend: inviteeEmail -> Backend: email
        inviterPartnerId: data.inviterPartnerId,
      };
      
      const response = await apiRequest("POST", "/api/invites", requestData);
      
      // ✅ ENHANCED ERROR HANDLING: Проверяем статус ответа
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: "Unknown error" }));
        throw new Error(errorData.message || `Server error: ${response.status}`);
      }
      
      return response.json();
    },
    onSuccess: (invite) => {
      // ✅ ИСПРАВЛЕНО: Правильная приоритизация inviteUrl vs token
      let link: string | undefined;
      
      if (invite.inviteUrl) {
        // Приоритет: используем готовую ссылку от сервера
        link = invite.inviteUrl;
      } else if (invite.token) {
        // Fallback: строим ссылку из токена
        link = `${window.location.origin}/invite/${invite.token}`;
      }
      
      if (!link) {
        console.error('No invite URL or token received from server:', invite);
        throw new Error('Server не вернул ссылку приглашения');
      }
      
      console.log('✅ Invite created successfully:', { inviteUrl: invite.inviteUrl, token: invite.token, finalLink: link });
      
      setInviteLink(link);
      setStep("link");
      
      toast({
        title: "Приглашение создано!",
        description: "Ссылка готова для отправки партнеру",
      });
    },
    onError: (error: Error) => {
      // ✅ ENHANCED ERROR HANDLING: Показываем специфичную ошибку пользователю
      console.error('Invite creation error:', error);
      
      let errorMessage = "Не удалось создать приглашение.";
      
      // Парсим специфичные ошибки сервера
      if (error.message.includes("Valid name is required")) {
        errorMessage = "Укажите корректное имя партнера (минимум 2 символа).";
      } else if (error.message.includes("Valid email format")) {
        errorMessage = "Укажите корректный email адрес.";
      } else if (error.message.includes("Invalid inviter partner")) {
        errorMessage = "Ошибка авторизации. Обновите страницу и попробуйте снова.";
      } else if (error.message.includes("Server error: 500")) {
        errorMessage = "Сервер временно недоступен. Попробуйте через несколько минут.";
      } else if (error.message) {
        errorMessage = error.message; // Используем сообщение от сервера
      }
      
      toast({
        title: "Ошибка создания приглашения",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createInviteMutation.mutate({
      inviterPartnerId: inviterPartner.id,
      inviterName: inviterPartner.name,
      inviteeEmail: formData.inviteeEmail || undefined,
      inviteeName: formData.inviteeName || undefined,
    });
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      toast({
        title: "Ссылка скопирована!",
        description: "Теперь можете отправить ее партнеру",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Ошибка копирования",
        description: "Попробуйте выделить и скопировать ссылку вручную",
        variant: "destructive",
      });
    }
  };

  const handleClose = () => {
    setStep("form");
    setFormData({ inviteeName: "", inviteeEmail: "" });
    setInviteLink("");
    setCopied(false);
    onOpenChange(false);
  };

  const colorScheme = inviterPartner.color === "blue" 
    ? { gradient: "from-blue-600 to-blue-700", bg: "bg-blue-50" }
    : { gradient: "from-pink-600 to-pink-700", bg: "bg-pink-50" };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <UserPlus className="w-5 h-5" />
            <span>Пригласить партнера</span>
          </DialogTitle>
        </DialogHeader>

        {step === "form" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Card className={`${colorScheme.bg} border-0`}>
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <div className={`w-10 h-10 bg-gradient-to-r ${colorScheme.gradient} rounded-full flex items-center justify-center text-white font-semibold`}>
                    {inviterPartner.name[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="font-medium">{inviterPartner.name}</p>
                    <Badge variant="secondary" className="text-xs">
                      Приглашающий
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <div>
                <Label htmlFor="inviteeName">Имя партнера (опционально)</Label>
                <Input
                  id="inviteeName"
                  placeholder="Например: Анна"
                  value={formData.inviteeName}
                  onChange={(e) => setFormData(prev => ({ ...prev, inviteeName: e.target.value }))}
                  data-testid="invite-name-input"
                />
              </div>

              <div>
                <Label htmlFor="inviteeEmail">Email партнера (опционально)</Label>
                <Input
                  id="inviteeEmail"
                  type="email"
                  placeholder="anna@example.com"
                  value={formData.inviteeEmail}
                  onChange={(e) => setFormData(prev => ({ ...prev, inviteeEmail: e.target.value }))}
                  data-testid="invite-email-input"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Email поможет идентифицировать приглашение
                </p>
              </div>
            </div>

            <div className="flex justify-end space-x-3">
              <Button type="button" variant="outline" onClick={handleClose}>
                Отмена
              </Button>
              <Button 
                type="submit" 
                disabled={createInviteMutation.isPending}
                className={`bg-gradient-to-r ${colorScheme.gradient}`}
                data-testid="create-invite-button"
              >
                {createInviteMutation.isPending ? "Создание..." : "Создать приглашение"}
              </Button>
            </div>
          </form>
        )}

        {step === "link" && (
          <div className="space-y-4">
            <div className="text-center space-y-2">
              <div className={`w-16 h-16 bg-gradient-to-r ${colorScheme.gradient} rounded-full flex items-center justify-center mx-auto`}>
                <Link className="w-8 h-8 text-white" />
              </div>
              <h3 className="font-semibold text-lg">Приглашение готово!</h3>
              <p className="text-gray-600">
                Отправьте эту ссылку вашему партнеру для присоединения к совместному бюджету
              </p>
            </div>

            <Card className="bg-gray-50">
              <CardContent className="p-4">
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-gray-500" />
                  <span className="text-sm text-gray-600">
                    Ссылка действительна 7 дней
                  </span>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-2">
              <Label>Ссылка приглашения</Label>
              <div className="flex space-x-2">
                <Input
                  value={inviteLink}
                  readOnly
                  className="font-mono text-sm"
                  data-testid="invite-link-input"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyLink}
                  className={copied ? "text-green-600" : ""}
                  data-testid="copy-invite-link"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm text-gray-600">Способы отправки:</p>
              <div className="flex space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const subject = encodeURIComponent(`Приглашение в TogetherBudget от ${inviterPartner.name}`);
                    const body = encodeURIComponent(`Привет!\n\n${inviterPartner.name} приглашает тебя присоединиться к совместному планированию бюджета в TogetherBudget.\n\nПерейди по ссылке для присоединения:\n${inviteLink}\n\nС уважением,\nКоманда TogetherBudget`);
                    window.open(`mailto:${formData.inviteeEmail}?subject=${subject}&body=${body}`);
                  }}
                  className="flex-1"
                  data-testid="send-email-button"
                >
                  <Mail className="w-4 h-4 mr-2" />
                  Email
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyLink}
                  className="flex-1"
                  data-testid="copy-link-button"
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Копировать
                </Button>
              </div>
            </div>

            <Button onClick={handleClose} className="w-full" data-testid="close-dialog-button">
              Готово
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}