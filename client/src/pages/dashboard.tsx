import { useQuery } from "@tanstack/react-query";
import { useState, useMemo, useCallback } from "react";
import { Plus, Users, Target, TrendingUp, Calendar, UserPlus } from "lucide-react";
import { Link } from "wouter";
import PartnerCard from "@/components/partner-card";
import FinancialSummary from "@/components/financial-summary";
import TrendChart from "@/components/trend-chart";
import InvitePartnerDialog from "@/components/invite-partner-dialog";
import CreatePartnerDialog from "@/components/create-partner-dialog";
import EditPartnerDialog from "@/components/edit-partner-dialog";
import { WelcomeTour } from "@/components/welcome-tour";
import { DashboardSkeleton } from "@/components/skeletons";
import { useOnboarding } from "@/hooks/useOnboarding";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import type { Partner } from "@shared/schema";

export default function Dashboard() {
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [invitingPartner, setInvitingPartner] = useState<{ id: number; name: string; color: "blue" | "pink" } | null>(null);
  const [createPartnerDialogOpen, setCreatePartnerDialogOpen] = useState(false);
  const [creatingPartnerType, setCreatingPartnerType] = useState<"A" | "B">("A");
  const [editPartnerDialogOpen, setEditPartnerDialogOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);

  // Onboarding hooks
  const { user } = useAuth();
  const {
    shouldShowTour,
    setShouldShowTour,
    markWelcomeTourCompleted,
    getNextStep,
    getOnboardingProgress
  } = useOnboarding();

  const { data: partners = [], isLoading: partnersLoading } = useQuery<Partner[]>({
    queryKey: ["/api/partners"],
  });

  // 🚀 OPTIMIZATION: Memoize partner finding to prevent searching on every render
  const { partnerA, partnerB } = useMemo(() => ({
    partnerA: partners.find(p => p.color === "blue"),
    partnerB: partners.find(p => p.color === "pink")
  }), [partners]);

  // 🚀 OPTIMIZATION: Memoize calculateFreeCapital function 
  const calculateFreeCapital = useCallback((partner: Partner) => {
    const totalIncome = Number(partner.activeIncome || 0) + 
                       Number(partner.passiveIncome || 0) + 
                       Number(partner.investmentReturns || 0);
    const totalExpenses = Number(partner.basicExpenses || 0) + 
                         Number(partner.personalExpenses || 0) + 
                         Number(partner.investments || 0);
    return totalIncome - totalExpenses;
  }, []);

  // 🚀 OPTIMIZATION: Memoize all financial calculations
  const financialMetrics = useMemo(() => {
    const freeCapitalA = partnerA ? calculateFreeCapital(partnerA) : 0;
    const freeCapitalB = partnerB ? calculateFreeCapital(partnerB) : 0;
    const combinedFreeCapital = freeCapitalA + freeCapitalB;

    const totalIncome = (partnerA ? Number(partnerA.activeIncome || 0) + Number(partnerA.passiveIncome || 0) + Number(partnerA.investmentReturns || 0) : 0) +
                       (partnerB ? Number(partnerB.activeIncome || 0) + Number(partnerB.passiveIncome || 0) + Number(partnerB.investmentReturns || 0) : 0);

    const savingsRate = totalIncome > 0 ? ((combinedFreeCapital / totalIncome) * 100).toFixed(1) : "0.0";
    
    return { freeCapitalA, freeCapitalB, combinedFreeCapital, totalIncome, savingsRate };
  }, [partnerA, partnerB, calculateFreeCapital]);

  const { freeCapitalA, freeCapitalB, combinedFreeCapital, totalIncome, savingsRate } = financialMetrics;

  // ✅ ИСПРАВЛЕНО: Логика приглашения только для ОТСУТСТВУЮЩИХ партнеров
  const handleInvitePartner = (partnerType: "A" | "B") => {
    const existingPartner = partnerType === "A" ? partnerA : partnerB;
    
    // 🔍 ПРАВИЛЬНАЯ ЛОГИКА: Приглашать только если партнер ОТСУТСТВУЕТ
    if (!existingPartner) {
      // Case: Partner missing, create invite with current user as inviter
      const currentUserPartner = partnerType === "A" ? partnerB : partnerA; // Get the OTHER partner
      if (currentUserPartner) {
        setInvitingPartner({
          id: currentUserPartner.id,
          name: currentUserPartner.name, 
          color: partnerType === "A" ? "blue" : "pink" // Target color for missing partner
        });
        setInviteDialogOpen(true);
      } else {
        // No existing partner to create invite from - should not happen in normal flow
        console.warn('Cannot create invite: no existing partner found');
      }
    } else {
      // ✅ ИСПРАВЛЕНО: Существующий партнер НЕ может быть приглашен снова
      console.log('Partner already exists, no invitation needed');
    }
  };

  const handleCreatePartner = (partnerType: "A" | "B") => {
    setCreatingPartnerType(partnerType);
    setCreatePartnerDialogOpen(true);
  };

  const handleEditPartner = (partner: Partner) => {
    setEditingPartner(partner);
    setEditPartnerDialogOpen(true);
  };

  // Определяем текущее состояние системы
  const hasNoPartners = !partnerA && !partnerB;
  const hasOnePartner = (partnerA && !partnerB) || (!partnerA && partnerB);
  const hasBothPartners = partnerA && partnerB;

  if (partnersLoading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="font-sans bg-gray-50 min-h-screen">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">TogetherBudget</h1>
              <p className="text-gray-600 mt-1">Совместное планирование бюджета</p>
            </div>
            <div className="flex items-center space-x-4">
              <Badge variant="outline" className="flex items-center space-x-1">
                <Users className="w-4 h-4" />
                <span>{partners.length}/2 Partners</span>
              </Badge>
              {!hasBothPartners && (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => handleInvitePartner(!partnerA ? "A" : "B")}
                  data-testid="button-invite-partner"
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Invite Partner
                </Button>
              )}
              <Link href="/calendar">
                <Button variant="outline" size="sm">
                  <Calendar className="w-4 h-4 mr-2" />
                  Calendar
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Welcome Message for New Users */}
        {hasNoPartners && (
          <Card className="mb-8 bg-gradient-to-r from-blue-50 to-pink-50 border-blue-200">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 bg-gradient-to-r from-blue-600 to-pink-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Добро пожаловать в TogetherBudget!</h2>
              <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                Создайте профили партнеров для начала совместного планирования бюджета. 
                Вы сможете отслеживать доходы, расходы и планировать общие цели.
              </p>
              <div className="flex justify-center space-x-4">
                <Button 
                  className="bg-gradient-to-r from-blue-600 to-blue-700"
                  onClick={() => handleCreatePartner("A")}
                  data-testid="create-partner-a"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Создать партнера A
                </Button>
                <Button 
                  className="bg-gradient-to-r from-pink-600 to-pink-700"
                  onClick={() => handleCreatePartner("B")}
                  data-testid="create-partner-b"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Создать партнера B
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Partners Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          <PartnerCard
            partner={partnerA || null}
            partnerType="A"
            onInvite={() => handleInvitePartner("A")}
            onSettings={() => partnerA && handleEditPartner(partnerA)}
          />
          <PartnerCard
            partner={partnerB || null}
            partnerType="B"
            onInvite={() => handleInvitePartner("B")}
            onSettings={() => partnerB && handleEditPartner(partnerB)}
          />
        </div>

        {/* Combined Statistics */}
        {hasBothPartners && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
            {/* Combined Free Capital */}
            <Card className="bg-gradient-to-r from-blue-50 to-pink-50 border-blue-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-gradient-to-r from-blue-600 to-pink-600 rounded-full flex items-center justify-center">
                      <Users className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">Combined Capital</h3>
                      <p className="text-sm text-gray-600">Available for goals</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-pink-600 bg-clip-text text-transparent">
                      ${Math.abs(combinedFreeCapital).toLocaleString()}
                    </p>
                    {combinedFreeCapital < 0 && (
                      <p className="text-sm text-red-500">Deficit</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Savings Rate */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">Savings Rate</h3>
                    <p className="text-sm text-gray-600">Monthly efficiency</p>
                  </div>
                </div>
                <p className="text-3xl font-bold text-green-600">{savingsRate}%</p>
                <p className="text-sm text-gray-500 mt-1">
                  ${Math.abs(combinedFreeCapital).toLocaleString()} of ${totalIncome.toLocaleString()}
                </p>
              </CardContent>
            </Card>

            {/* Budget Status */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                    <Target className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">Budget Status</h3>
                    <p className="text-sm text-gray-600">Overall health</p>
                  </div>
                </div>
                <p className="text-3xl font-bold text-purple-600">
                  {combinedFreeCapital >= 0 ? "Surplus" : "Deficit"}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  Monthly financial position
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Financial Details and Charts */}
        {(partnerA || partnerB) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {/* Financial Summary */}
            {partnerA && (
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                  <div className="w-6 h-6 bg-blue-600 rounded mr-3"></div>
                  {partnerA.name}'s Finances
                </h2>
                <FinancialSummary partner={partnerA} />
              </div>
            )}
            
            {partnerB && (
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                  <div className="w-6 h-6 bg-pink-600 rounded mr-3"></div>
                  {partnerB.name}'s Finances
                </h2>
                <FinancialSummary partner={partnerB} />
              </div>
            )}
          </div>
        )}

        {/* Trend Charts */}
        {(partnerA || partnerB) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {partnerA && (
              <TrendChart
                partner={{ 
                  name: partnerA.name, 
                  color: "blue",
                  activeIncome: partnerA.activeIncome,
                  passiveIncome: partnerA.passiveIncome,
                  investmentReturns: partnerA.investmentReturns,
                  basicExpenses: partnerA.basicExpenses,
                  personalExpenses: partnerA.personalExpenses,
                  investments: partnerA.investments
                }}
                className="h-full"
              />
            )}
            {partnerB && (
              <TrendChart
                partner={{ 
                  name: partnerB.name, 
                  color: "pink",
                  activeIncome: partnerB.activeIncome,
                  passiveIncome: partnerB.passiveIncome,
                  investmentReturns: partnerB.investmentReturns,
                  basicExpenses: partnerB.basicExpenses,
                  personalExpenses: partnerB.personalExpenses,
                  investments: partnerB.investments
                }}
                className="h-full"
              />
            )}
          </div>
        )}

      </main>

      {/* Invite Partner Dialog */}
      {invitingPartner && (
        <InvitePartnerDialog
          open={inviteDialogOpen}
          onOpenChange={setInviteDialogOpen}
          inviterPartner={invitingPartner}
        />
      )}

      {/* Create Partner Dialog */}
      <CreatePartnerDialog
        open={createPartnerDialogOpen}
        onOpenChange={setCreatePartnerDialogOpen}
        partnerType={creatingPartnerType}
      />

      {/* Edit Partner Dialog */}
      {editingPartner && (
        <EditPartnerDialog
          open={editPartnerDialogOpen}
          onOpenChange={setEditPartnerDialogOpen}
          partner={editingPartner}
        />
      )}

      {/* Welcome Tour */}
      <WelcomeTour
        isOpen={shouldShowTour}
        onClose={markWelcomeTourCompleted}
        onComplete={markWelcomeTourCompleted}
        userName={user?.email?.split('@')[0] || 'друг'}
      />
    </div>
  );
}