import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Target, Users, UserPlus, Sparkles } from "lucide-react";
import { Link } from "wouter";
import SharedGoals from "@/components/shared-goals";
import GoalForm from "@/components/goal-form";
import InvitePartnerDialog from "@/components/invite-partner-dialog";
import { GoalsSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import type { Partner, GoalWithItems, UserSettings } from "@shared/schema";

export default function GoalsPage() {
  const [isGoalFormOpen, setIsGoalFormOpen] = useState(false);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [invitingPartner, setInvitingPartner] = useState<{ id: number; name: string; color: "blue" | "pink" } | null>(null);

  const { data: partners = [], isLoading: partnersLoading } = useQuery<Partner[]>({
    queryKey: ["/api/partners"],
  });

  const { data: goals = [], isLoading: goalsLoading } = useQuery<GoalWithItems[]>({
    queryKey: ["/api/goals"],
  });

  const { data: settings, isLoading: settingsLoading } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
  });

  // Определяем партнеров
  const partnerA = partners.find(p => p.color === "blue");
  const partnerB = partners.find(p => p.color === "pink");
  const hasBothPartners = partnerA && partnerB;

  // Обработчик для invite button
  const handleInvitePartner = () => {
    const existingPartner = partnerA || partnerB;
    if (existingPartner) {
      setInvitingPartner({
        id: existingPartner.id,
        name: existingPartner.name,
        color: existingPartner.color === "blue" ? "blue" : "pink"
      });
      setInviteDialogOpen(true);
    }
  };

  if (partnersLoading || goalsLoading || settingsLoading) {
    return <GoalsSkeleton />;
  }

  if (settings?.tier === "basic") {
    return (
      <div className="font-sans bg-gray-50 min-h-screen">
        <main className="max-w-4xl mx-auto px-3 sm:px-4 lg:px-8 py-6 sm:py-12 lg:py-16">
          <Card className="bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200">
            <CardContent className="p-4 sm:p-8 lg:p-12 text-center">
              <div className="w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 bg-gradient-to-r from-purple-600 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
                <Sparkles className="w-6 h-6 sm:w-8 sm:h-8 lg:w-10 lg:h-10 text-white" />
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 mb-3 sm:mb-4">Общие цели доступны в Продвинутом тарифе</h2>
              <p className="text-sm sm:text-base lg:text-lg text-gray-600 mb-6 sm:mb-8 max-w-2xl mx-auto">
                Функция совместного планирования целей с партнёром доступна только в Продвинутом тарифе. 
                Переключитесь на Продвинутый тариф, чтобы создавать общие финансовые цели и достигать их вместе.
              </p>
              <div className="flex justify-center space-x-4">
                <Link href="/settings">
                  <Button className="bg-gradient-to-r from-purple-600 to-blue-600">
                    <Sparkles className="w-4 h-4 mr-2" />
                    Перейти на Продвинутый тариф
                  </Button>
                </Link>
                <Link href="/">
                  <Button variant="outline">
                    Вернуться на главную
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="font-sans bg-gray-50 min-h-screen">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-3 sm:py-4 lg:py-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center">
                <Target className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900">Общие цели</h1>
                <p className="text-xs sm:text-sm lg:text-base text-gray-600 mt-1">Планируйте и достигайте финансовых целей вместе</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Badge variant="outline" className="flex items-center space-x-1">
                <Users className="w-4 h-4" />
                <span>{partners.length}/2 Partners</span>
              </Badge>
              {hasBothPartners && (
                <Button 
                  onClick={() => setIsGoalFormOpen(true)}
                  className="bg-gradient-to-r from-blue-600 to-purple-600"
                >
                  <Target className="w-4 h-4 mr-2" />
                  Создать цель
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* No Partners State */}
        {partners.length === 0 && (
          <Card className="mb-8 bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Target className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Начните планировать цели вместе!</h2>
              <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                Создайте профили партнеров на главной странице, чтобы начать планировать общие финансовые цели.
              </p>
              <Button 
                onClick={() => window.location.href = '/'}
                className="bg-gradient-to-r from-blue-600 to-purple-600"
              >
                Перейти на главную
              </Button>
            </CardContent>
          </Card>
        )}

        {/* One Partner State */}
        {partners.length === 1 && !hasBothPartners && (
          <Card className="mb-8 bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Пригласите партнера для совместных целей!</h2>
              <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                Для создания общих целей необходимо иметь двух партнеров. Пригласите своего партнера на главной странице.
              </p>
              <Button 
                onClick={handleInvitePartner}
                className="bg-gradient-to-r from-blue-600 to-purple-600"
                data-testid="button-invite-partner"
              >
                <UserPlus className="w-4 h-4 mr-2" />
                Пригласить партнера
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Goals Section - Only when both partners exist */}
        {hasBothPartners && (
          <SharedGoals 
            goals={goals} 
            onAddGoal={() => setIsGoalFormOpen(true)}
          />
        )}

      </main>

      {/* Goal Form Dialog */}
      <Dialog open={isGoalFormOpen} onOpenChange={setIsGoalFormOpen}>
        <DialogContent className="max-w-2xl">
          <GoalForm onClose={() => setIsGoalFormOpen(false)} />
        </DialogContent>
      </Dialog>

      {/* Invite Partner Dialog */}
      {invitingPartner && (
        <InvitePartnerDialog
          open={inviteDialogOpen}
          onOpenChange={setInviteDialogOpen}
          inviterPartner={invitingPartner}
        />
      )}
    </div>
  );
}