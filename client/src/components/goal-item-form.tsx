import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface GoalItemFormProps {
  goalId: number;
  onClose: () => void;
}

interface GoalItemFormData {
  name: string;
  cost: string;
  partnerAContribution: string;
  partnerBContribution: string;
}

export default function GoalItemForm({ goalId, onClose }: GoalItemFormProps) {
  const [formData, setFormData] = useState<GoalItemFormData>({
    name: "",
    cost: "",
    partnerAContribution: "",
    partnerBContribution: "",
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createGoalItemMutation = useMutation({
    mutationFn: async (data: GoalItemFormData) => {
      await apiRequest("POST", `/api/goals/${goalId}/items`, {
        name: data.name,
        cost: data.cost,
        partnerAContribution: data.partnerAContribution || "0",
        partnerBContribution: data.partnerBContribution || "0",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals"] });
      toast({
        title: "Item Added",
        description: "Expense item has been added to the goal.",
      });
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to add item. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.cost) {
      toast({
        title: "Missing Fields",
        description: "Please fill in item name and cost.",
        variant: "destructive",
      });
      return;
    }

    const totalContributions = Number(formData.partnerAContribution || 0) + Number(formData.partnerBContribution || 0);
    const cost = Number(formData.cost);
    
    if (totalContributions > cost) {
      toast({
        title: "Invalid Contributions",
        description: "Total contributions cannot exceed the item cost.",
        variant: "destructive",
      });
      return;
    }

    createGoalItemMutation.mutate(formData);
  };

  const totalContributed = Number(formData.partnerAContribution || 0) + Number(formData.partnerBContribution || 0);
  const remainingAmount = Number(formData.cost || 0) - totalContributed;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Add Expense Item</DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="name">Item Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Flight Tickets"
              required
            />
          </div>

          <div>
            <Label htmlFor="cost">Cost * ($)</Label>
            <Input
              id="cost"
              type="number"
              step="0.01"
              value={formData.cost}
              onChange={(e) => setFormData(prev => ({ ...prev, cost: e.target.value }))}
              placeholder="e.g., 2400"
              required
            />
          </div>

          <div>
            <Label htmlFor="partnerAContribution">Partner A Contribution ($)</Label>
            <Input
              id="partnerAContribution"
              type="number"
              step="0.01"
              value={formData.partnerAContribution}
              onChange={(e) => setFormData(prev => ({ ...prev, partnerAContribution: e.target.value }))}
              placeholder="0"
            />
          </div>

          <div>
            <Label htmlFor="partnerBContribution">Partner B Contribution ($)</Label>
            <Input
              id="partnerBContribution"
              type="number"
              step="0.01"
              value={formData.partnerBContribution}
              onChange={(e) => setFormData(prev => ({ ...prev, partnerBContribution: e.target.value }))}
              placeholder="0"
            />
          </div>
        </div>

        {formData.cost && (
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex justify-between text-sm">
              <span>Total Contributed:</span>
              <span className="font-medium">${totalContributed.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Remaining:</span>
              <span className="font-medium">${remainingAmount.toFixed(2)}</span>
            </div>
            {remainingAmount < 0 && (
              <p className="text-red-600 text-xs mt-1">Contributions exceed the item cost!</p>
            )}
          </div>
        )}

        <div className="flex justify-end space-x-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={createGoalItemMutation.isPending}>
            {createGoalItemMutation.isPending ? "Adding..." : "Add Item"}
          </Button>
        </div>
      </form>
    </>
  );
}
