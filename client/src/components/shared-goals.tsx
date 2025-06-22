import { useState } from "react";
import { Plus, MoreVertical, Plane, Building, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import GoalItemForm from "@/components/goal-item-form";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { GoalWithItems } from "@shared/schema";

interface SharedGoalsProps {
  goals: GoalWithItems[];
  onAddGoal: () => void;
}

const getIconForItem = (name: string) => {
  const lowerName = name.toLowerCase();
  if (lowerName.includes("flight") || lowerName.includes("ticket")) {
    return <Plane className="w-4 h-4 text-blue-600" />;
  }
  if (lowerName.includes("hotel") || lowerName.includes("accommodation")) {
    return <Building className="w-4 h-4 text-green-600" />;
  }
  if (lowerName.includes("food") || lowerName.includes("restaurant") || lowerName.includes("dining")) {
    return <Utensils className="w-4 h-4 text-orange-600" />;
  }
  return (
    <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
    </svg>
  );
};

export default function SharedGoals({ goals, onAddGoal }: SharedGoalsProps) {
  const [selectedGoalId, setSelectedGoalId] = useState<number | null>(null);
  const [isItemFormOpen, setIsItemFormOpen] = useState(false);

  const calculateGoalProgress = (goal: GoalWithItems) => {
    const totalSaved = goal.items.reduce((sum, item) => 
      sum + Number(item.partnerAContribution || 0) + Number(item.partnerBContribution || 0), 0
    );
    const progress = Number(goal.totalBudget) > 0 ? (totalSaved / Number(goal.totalBudget)) * 100 : 0;
    return { totalSaved, progress: Math.min(progress, 100) };
  };

  const calculateItemProgress = (item: any) => {
    const totalContributed = Number(item.partnerAContribution || 0) + Number(item.partnerBContribution || 0);
    const progress = Number(item.cost) > 0 ? (totalContributed / Number(item.cost)) * 100 : 0;
    return { totalContributed, progress: Math.min(progress, 100) };
  };

  return (
    <Card className="overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Shared Goals</h2>
          <p className="text-gray-500">Plan and track your financial goals together</p>
        </div>
        <Button onClick={onAddGoal} className="flex items-center space-x-2">
          <Plus className="w-4 h-4" />
          <span>Add Goal</span>
        </Button>
      </div>

      <CardContent className="p-6">
        {goals.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z"></path>
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No goals yet</h3>
            <p className="text-gray-500 mb-6">Create your first shared goal to start planning together</p>
            <Button onClick={onAddGoal}>Create Your First Goal</Button>
          </div>
        ) : (
          <div className="space-y-6">
            {goals.map((goal) => {
              const { totalSaved, progress } = calculateGoalProgress(goal);
              const remaining = Number(goal.totalBudget) - totalSaved;

              return (
                <div key={goal.id} className="bg-gray-50 rounded-xl p-6 border border-gray-100">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-start space-x-4">
                      {goal.imageUrl && (
                        <img 
                          src={goal.imageUrl} 
                          alt={goal.name}
                          className="w-16 h-16 rounded-lg object-cover" 
                        />
                      )}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">{goal.name}</h3>
                        {goal.description && (
                          <p className="text-gray-500 text-sm">{goal.description}</p>
                        )}
                        <div className="flex items-center space-x-4 mt-2">
                          <span className="text-sm text-gray-600">
                            Target: <span className="font-medium">{goal.targetDate}</span>
                          </span>
                          <span className="text-sm text-gray-600">
                            Budget: <span className="font-medium">${Number(goal.totalBudget).toLocaleString()}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm">
                      <MoreVertical className="w-5 h-5" />
                    </Button>
                  </div>

                  {/* Progress Bar */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-700">Overall Progress</span>
                      <span className="text-sm text-gray-600">{progress.toFixed(0)}% Complete</span>
                    </div>
                    <Progress value={progress} className="h-3" />
                    <div className="flex items-center justify-between mt-2 text-sm text-gray-600">
                      <span>${totalSaved.toLocaleString()} saved</span>
                      <span>${remaining.toLocaleString()} remaining</span>
                    </div>
                  </div>

                  {/* Goal Items */}
                  <div className="space-y-3">
                    {goal.items.map((item) => {
                      const { totalContributed, progress: itemProgress } = calculateItemProgress(item);

                      return (
                        <div key={item.id} className="bg-white rounded-lg p-4 border border-gray-200">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                                {getIconForItem(item.name)}
                              </div>
                              <div>
                                <h4 className="font-medium text-gray-900">{item.name}</h4>
                                <p className="text-sm text-gray-500">${Number(item.cost).toLocaleString()}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-medium text-gray-900">
                                ${totalContributed.toLocaleString()} / ${Number(item.cost).toLocaleString()}
                              </div>
                              <div className="text-xs text-gray-500">{itemProgress.toFixed(0)}% complete</div>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-4 mb-3">
                            <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                              <span className="text-sm text-gray-600">Partner A contributes</span>
                              <span className="font-medium text-partner-a">
                                ${Number(item.partnerAContribution || 0).toLocaleString()}
                              </span>
                            </div>
                            <div className="flex items-center justify-between p-3 bg-pink-50 rounded-lg">
                              <span className="text-sm text-gray-600">Partner B contributes</span>
                              <span className="font-medium text-partner-b">
                                ${Number(item.partnerBContribution || 0).toLocaleString()}
                              </span>
                            </div>
                          </div>
                          <Progress value={itemProgress} className="h-2" />
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Item Button */}
                  <Button
                    variant="outline"
                    className="w-full mt-4 border-2 border-dashed"
                    onClick={() => {
                      setSelectedGoalId(goal.id);
                      setIsItemFormOpen(true);
                    }}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Expense Item
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      {/* Goal Item Form Dialog */}
      <Dialog open={isItemFormOpen} onOpenChange={setIsItemFormOpen}>
        <DialogContent className="max-w-2xl">
          {selectedGoalId && (
            <GoalItemForm 
              goalId={selectedGoalId}
              onClose={() => {
                setIsItemFormOpen(false);
                setSelectedGoalId(null);
              }} 
            />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
