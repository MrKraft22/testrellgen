import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { UserPlus, CheckCircle, XCircle, Clock, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface InviteData {
  id: number;
  token: string;
  inviterPartnerId: number;
  inviterName: string;
  inviteeEmail?: string;
  inviteeName?: string;
  status: string;
  expiresAt: string;
  createdAt: string;
}

export default function InvitePage() {
  const { token } = useParams();
  const [, navigate] = useLocation();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch invite data
  const { data: invite, isLoading, error } = useQuery<InviteData>({
    queryKey: ["/api/invites", token],
    queryFn: async () => {
      const response = await fetch(`/api/invites/${token}`);
      if (!response.ok) {
        throw new Error("Invite not found or expired");
      }
      return response.json();
    },
    enabled: !!token,
  });

  // Accept invite mutation
  const acceptInviteMutation = useMutation({
    mutationFn: async (data: { name: string; email?: string }) => {
      const response = await apiRequest("POST", `/api/invites/${token}/accept`, data);
      return response.json();
    },
    onSuccess: (partner) => {
      queryClient.invalidateQueries({ queryKey: ["/api/partners"] });
      toast({
        title: "Приглашение принято!",
        description: `Добро пожаловать, ${partner.name}! Вы успешно присоединились к совместному бюджету.`,
      });
      // Redirect to dashboard after a short delay
      setTimeout(() => navigate("/"), 2000);
    },
    onError: (error) => {
      toast({
        title: "Ошибка",
        description: "Не удалось принять приглашение. Попробуйте еще раз.",
        variant: "destructive",
      });
    },
  });

  const handleAcceptInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast({
        title: "Ошибка",
        description: "Введите ваше имя",
        variant: "destructive",
      });
      return;
    }

    acceptInviteMutation.mutate({
      name: formData.name.trim(),
      email: formData.email.trim() || undefined,
    });
  };

  // Pre-fill form with invite data
  useEffect(() => {
    if (invite) {
      setFormData({
        name: invite.inviteeName || "",
        email: invite.inviteeEmail || "",
      });
    }
  }, [invite]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Загрузка приглашения...</p>
        </div>
      </div>
    );
  }

  if (error || !invite) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="max-w-md mx-auto">
          <CardContent className="p-8 text-center">
            <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Приглашение недействительно</h2>
            <p className="text-gray-600 mb-6">
              Ссылка приглашения недействительна или истекла. Обратитесь к партнеру за новой ссылкой.
            </p>
            <Button onClick={() => navigate("/")}>
              Перейти к главной странице
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (invite.status !== "pending") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="max-w-md mx-auto">
          <CardContent className="p-8 text-center">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Приглашение уже использовано</h2>
            <p className="text-gray-600 mb-6">
              Это приглашение уже было принято. Вы можете перейти к совместному бюджету.
            </p>
            <Button onClick={() => navigate("/")}>
              Перейти к бюджету
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isExpired = new Date(invite.expiresAt) < new Date();

  if (isExpired) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="max-w-md mx-auto">
          <CardContent className="p-8 text-center">
            <Clock className="w-16 h-16 text-orange-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Приглашение истекло</h2>
            <p className="text-gray-600 mb-6">
              Срок действия этого приглашения истек. Попросите {invite.inviterName} отправить новое приглашение.
            </p>
            <Button onClick={() => navigate("/")}>
              Перейти к главной странице
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-md mx-auto px-4">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-r from-blue-600 to-pink-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <UserPlus className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Приглашение в TogetherBudget</h1>
          <p className="text-gray-600">
            {invite.inviterName} приглашает вас к совместному планированию бюджета
          </p>
        </div>

        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-12 h-12 bg-gradient-to-r from-blue-600 to-pink-600 rounded-full flex items-center justify-center">
                <Users className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">{invite.inviterName}</h3>
                <Badge variant="secondary">Приглашающий партнер</Badge>
              </div>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <Clock className="w-4 h-4" />
                <span>
                  Действительно до {new Date(invite.expiresAt).toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit"
                  })}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <h3 className="font-semibold text-gray-900 mb-4">Присоединиться к бюджету</h3>
            <form onSubmit={handleAcceptInvite} className="space-y-4">
              <div>
                <Label htmlFor="name">Ваше имя *</Label>
                <Input
                  id="name"
                  placeholder="Как вас зовут?"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  data-testid="accept-invite-name"
                  required
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="email">Email (опционально)</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="your@email.com"
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  data-testid="accept-invite-email"
                  className="mt-1"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Для уведомлений и восстановления доступа
                </p>
              </div>

              <Button 
                type="submit" 
                disabled={acceptInviteMutation.isPending}
                className="w-full bg-gradient-to-r from-blue-600 to-pink-600"
                data-testid="accept-invite-button"
              >
                {acceptInviteMutation.isPending ? "Присоединение..." : "Присоединиться к бюджету"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="text-center mt-6">
          <p className="text-sm text-gray-500">
            Присоединившись, вы сможете совместно планировать бюджет, 
            ставить цели и отслеживать финансовые показатели.
          </p>
        </div>
      </div>
    </div>
  );
}