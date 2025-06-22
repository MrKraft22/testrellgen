import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Edit3, Plus, DollarSign, TrendingUp, Building, Home, User, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Partner } from "@shared/schema";

interface PartnerBudgetProps {
  partner: Partner;
  partnerType: "A" | "B";
  freeCapital: number;
}

interface BudgetFormData {
  activeIncome: string;
  passiveIncome: string;
  investmentReturns: string;
  basicExpenses: string;
  personalExpenses: string;
  investments: string;
}

export default function PartnerBudget({ partner, partnerType, freeCapital }: PartnerBudgetProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<BudgetFormData>({
    activeIncome: partner.activeIncome || "0",
    passiveIncome: partner.passiveIncome || "0",
    investmentReturns: partner.investmentReturns || "0",
    basicExpenses: partner.basicExpenses || "0",
    personalExpenses: partner.personalExpenses || "0",
    investments: partner.investments || "0",
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const updatePartnerMutation = useMutation({
    mutationFn: async (data: BudgetFormData) => {
      await apiRequest("PUT", `/api/partners/${partner.id}`, {
        activeIncome: data.activeIncome,
        passiveIncome: data.passiveIncome,
        investmentReturns: data.investmentReturns,
        basicExpenses: data.basicExpenses,
        personalExpenses: data.personalExpenses,
        investments: data.investments,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/partners"] });
      setIsEditing(false);
      toast({
        title: "Budget Updated",
        description: `${partner.name}'s budget has been updated successfully.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update budget. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updatePartnerMutation.mutate(formData);
  };

  const totalIncome = Number(partner.activeIncome || 0) + 
                     Number(partner.passiveIncome || 0) + 
                     Number(partner.investmentReturns || 0);

  const totalExpenses = Number(partner.basicExpenses || 0) + 
                       Number(partner.personalExpenses || 0) + 
                       Number(partner.investments || 0);

  const colorClass = partnerType === "A" ? "partner-a" : "partner-b";
  const bgGradient = partnerType === "A" 
    ? "from-partner-a to-blue-600" 
    : "from-partner-b to-pink-600";

  return (
    <Card className="overflow-hidden">
      <div className={`bg-gradient-to-r ${bgGradient} px-6 py-4`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
              <span className="text-white font-semibold text-lg">{partner.name[0]}</span>
            </div>
            <div>
              <h2 className="text-white font-semibold text-lg">{partner.name}</h2>
              <p className={`${partnerType === "A" ? "text-blue-100" : "text-pink-100"} text-sm`}>
                Partner {partnerType}
              </p>
            </div>
          </div>
          <Dialog open={isEditing} onOpenChange={setIsEditing}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="sm" className="text-white/80 hover:text-white">
                <Edit3 className="w-5 h-5" />
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Edit {partner.name}'s Budget</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                    <Plus className="w-5 h-5 text-green-500 mr-2" />
                    Income
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="activeIncome">Active Income</Label>
                      <Input
                        id="activeIncome"
                        type="number"
                        step="0.01"
                        value={formData.activeIncome}
                        onChange={(e) => setFormData(prev => ({ ...prev, activeIncome: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="passiveIncome">Passive Income</Label>
                      <Input
                        id="passiveIncome"
                        type="number"
                        step="0.01"
                        value={formData.passiveIncome}
                        onChange={(e) => setFormData(prev => ({ ...prev, passiveIncome: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="investmentReturns">Investment Returns</Label>
                      <Input
                        id="investmentReturns"
                        type="number"
                        step="0.01"
                        value={formData.investmentReturns}
                        onChange={(e) => setFormData(prev => ({ ...prev, investmentReturns: e.target.value }))}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                    <svg className="w-5 h-5 text-red-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 12H4"></path>
                    </svg>
                    Expenses
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="basicExpenses">Basic Expenses</Label>
                      <Input
                        id="basicExpenses"
                        type="number"
                        step="0.01"
                        value={formData.basicExpenses}
                        onChange={(e) => setFormData(prev => ({ ...prev, basicExpenses: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="personalExpenses">Personal Expenses</Label>
                      <Input
                        id="personalExpenses"
                        type="number"
                        step="0.01"
                        value={formData.personalExpenses}
                        onChange={(e) => setFormData(prev => ({ ...prev, personalExpenses: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="investments">Investments</Label>
                      <Input
                        id="investments"
                        type="number"
                        step="0.01"
                        value={formData.investments}
                        onChange={(e) => setFormData(prev => ({ ...prev, investments: e.target.value }))}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end space-x-3">
                  <Button type="button" variant="outline" onClick={() => setIsEditing(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={updatePartnerMutation.isPending}>
                    {updatePartnerMutation.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <CardContent className="p-6 space-y-6">
        {/* Income Section */}
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <Plus className="w-5 h-5 text-green-500 mr-2" />
            Income
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-green-50 border border-green-100 rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <Building className="w-4 h-4 text-green-600" />
                </div>
                <span className="font-medium text-gray-700">Active Income</span>
              </div>
              <span className="font-semibold text-green-600">${Number(partner.activeIncome || 0).toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-green-50 border border-green-100 rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <Home className="w-4 h-4 text-green-600" />
                </div>
                <span className="font-medium text-gray-700">Passive Income</span>
              </div>
              <span className="font-semibold text-green-600">${Number(partner.passiveIncome || 0).toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-green-50 border border-green-100 rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-green-600" />
                </div>
                <span className="font-medium text-gray-700">Investment Returns</span>
              </div>
              <span className="font-semibold text-green-600">${Number(partner.investmentReturns || 0).toLocaleString()}</span>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-gray-900">Total Income</span>
              <span className="font-bold text-lg text-green-600">${totalIncome.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Expenses Section */}
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <svg className="w-5 h-5 text-red-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 12H4"></path>
            </svg>
            Expenses
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-red-50 border border-red-100 rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                  <Home className="w-4 h-4 text-red-600" />
                </div>
                <span className="font-medium text-gray-700">Basic Expenses</span>
              </div>
              <span className="font-semibold text-red-600">${Number(partner.basicExpenses || 0).toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-red-50 border border-red-100 rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                  <User className="w-4 h-4 text-red-600" />
                </div>
                <span className="font-medium text-gray-700">Personal Expenses</span>
              </div>
              <span className="font-semibold text-red-600">${Number(partner.personalExpenses || 0).toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-red-50 border border-red-100 rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                  <Target className="w-4 h-4 text-red-600" />
                </div>
                <span className="font-medium text-gray-700">Investments</span>
              </div>
              <span className="font-semibold text-red-600">${Number(partner.investments || 0).toLocaleString()}</span>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-gray-900">Total Expenses</span>
              <span className="font-bold text-lg text-red-600">${totalExpenses.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Free Capital */}
        <div className={`bg-gradient-to-r ${partnerType === "A" ? "from-partner-a/10 to-blue-100" : "from-partner-b/10 to-pink-100"} p-4 rounded-lg border ${partnerType === "A" ? "border-partner-a/20" : "border-partner-b/20"}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <DollarSign className={`w-5 h-5 ${partnerType === "A" ? "text-partner-a" : "text-partner-b"}`} />
              <span className="font-semibold text-gray-900">Free Capital</span>
            </div>
            <span className={`font-bold text-xl ${partnerType === "A" ? "text-partner-a" : "text-partner-b"}`}>
              ${freeCapital.toLocaleString()}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
