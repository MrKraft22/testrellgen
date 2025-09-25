import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Target, Users, UserPlus } from "lucide-react";
import SharedGoals from "@/components/shared-goals";
import GoalForm from "@/components/goal-form";
import InvitePartnerDialog from "@/components/invite-partner-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import type { Partner, GoalWithItems } from "@shared/schema";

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

  if (partnersLoading || goalsLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading goals...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="font-sans bg-gray-50 min-h-screen">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center">
                <Target className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Общие цели</h1>
                <p className="text-gray-600 mt-1">Планируйте и достигайте финансовых целей вместе</p>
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