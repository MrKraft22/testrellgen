import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Settings, Repeat, Calendar } from "lucide-react";
import { Link } from "wouter";
import PartnerBudget from "@/components/partner-budget";
import SharedGoals from "@/components/shared-goals";
import GoalForm from "@/components/goal-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import type { Partner, GoalWithItems } from "@shared/schema";

export default function Dashboard() {
  const [isGoalFormOpen, setIsGoalFormOpen] = useState(false);

  const { data: partners = [], isLoading: partnersLoading } = useQuery<Partner[]>({
    queryKey: ["/api/partners"],
  });

  const { data: goals = [], isLoading: goalsLoading } = useQuery<GoalWithItems[]>({
    queryKey: ["/api/goals"],
  });

  const partnerA = partners.find(p => p.color === "blue");
  const partnerB = partners.find(p => p.color === "pink");

  const calculateFreeCapital = (partner: Partner) => {
    const totalIncome = Number(partner.activeIncome || 0) + 
                       Number(partner.passiveIncome || 0) + 
                       Number(partner.investmentReturns || 0);
    const totalExpenses = Number(partner.basicExpenses || 0) + 
                         Number(partner.personalExpenses || 0) + 
                         Number(partner.investments || 0);
    return totalIncome - totalExpenses;
  };

  const freeCapitalA = partnerA ? calculateFreeCapital(partnerA) : 0;
  const freeCapitalB = partnerB ? calculateFreeCapital(partnerB) : 0;
  const combinedFreeCapital = freeCapitalA + freeCapitalB;

  const totalIncome = (partnerA ? Number(partnerA.activeIncome || 0) + Number(partnerA.passiveIncome || 0) + Number(partnerA.investmentReturns || 0) : 0) +
                     (partnerB ? Number(partnerB.activeIncome || 0) + Number(partnerB.passiveIncome || 0) + Number(partnerB.investmentReturns || 0) : 0);

  const savingsRate = totalIncome > 0 ? ((combinedFreeCapital / totalIncome) * 100).toFixed(1) : "0.0";

  if (partnersLoading || goalsLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your budget...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1"></path>
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">TogetherBudget</h1>
                <p className="text-sm text-gray-500">Couples Financial Planning</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Link href="/personal-budget">
                <Button variant="ghost" size="sm" data-testid="button-personal-budget">
                  <Calendar className="w-5 h-5 mr-2" />
                  Персональный бюджет
                </Button>
              </Link>
              <Button variant="ghost" size="sm">
                <Repeat className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="sm">
                <Settings className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Partners Overview Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
          {partnerA && (
            <PartnerBudget 
              partner={partnerA} 
              partnerType="A" 
              freeCapital={freeCapitalA}
            />
          )}
          {partnerB && (
            <PartnerBudget 
              partner={partnerB} 
              partnerType="B" 
              freeCapital={freeCapitalB}
            />
          )}
        </div>

        {/* Combined Free Capital Summary */}
        <Card className="mb-8">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-gradient-to-r from-partner-a to-partner-b rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z"></path>
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">Combined Free Capital</h3>
                  <p className="text-gray-500">Available for shared goals</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-3xl font-bold bg-gradient-to-r from-partner-a to-partner-b bg-clip-text text-transparent">
                  ${combinedFreeCapital.toFixed(0)}
                </span>
                <p className="text-sm text-gray-500">Monthly Available</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Shared Goals Section */}
        <SharedGoals 
          goals={goals} 
          onAddGoal={() => setIsGoalFormOpen(true)}
        />

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2-2V7a2 2 0 012-2h2a2 2 0 002 2v2a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 00-2 2h-2a2 2 0 00-2 2v6"></path>
                  </svg>
                </div>
                <h3 className="font-semibold text-gray-900">Monthly Savings Rate</h3>
              </div>
              <p className="text-2xl font-bold text-blue-600">{savingsRate}%</p>
              <p className="text-sm text-gray-500 mt-1">${combinedFreeCapital.toFixed(0)} of ${totalIncome.toFixed(0)} income</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"></path>
                  </svg>
                </div>
                <h3 className="font-semibold text-gray-900">Active Goals</h3>
              </div>
              <p className="text-2xl font-bold text-green-600">{goals.length}</p>
              <p className="text-sm text-gray-500 mt-1">
                {goals.length === 0 ? "No goals yet" : `${goals.length} goal${goals.length > 1 ? 's' : ''} in progress`}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                  </svg>
                </div>
                <h3 className="font-semibold text-gray-900">Months to Save</h3>
              </div>
              <p className="text-2xl font-bold text-purple-600">
                {goals.length > 0 && combinedFreeCapital > 0 
                  ? Math.ceil(Number(goals[0].totalBudget) / combinedFreeCapital)
                  : "∞"
                }
              </p>
              <p className="text-sm text-gray-500 mt-1">
                {goals.length > 0 ? "For next goal" : "Add a goal to calculate"}
              </p>
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Goal Form Dialog */}
      <Dialog open={isGoalFormOpen} onOpenChange={setIsGoalFormOpen}>
        <DialogContent className="max-w-2xl">
          <GoalForm onClose={() => setIsGoalFormOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
