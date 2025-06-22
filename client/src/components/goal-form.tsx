import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface GoalFormProps {
  onClose: () => void;
}

interface GoalFormData {
  name: string;
  description: string;
  targetDate: string;
  totalBudget: string;
  imageUrl: string;
}

export default function GoalForm({ onClose }: GoalFormProps) {
  const [formData, setFormData] = useState<GoalFormData>({
    name: "",
    description: "",
    targetDate: "",
    totalBudget: "",
    imageUrl: "",
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createGoalMutation = useMutation({
    mutationFn: async (data: GoalFormData) => {
      await apiRequest("POST", "/api/goals", {
        name: data.name,
        description: data.description,
        targetDate: data.targetDate,
        totalBudget: data.totalBudget,
        imageUrl: data.imageUrl || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals"] });
      toast({
        title: "Goal Created",
        description: "Your shared goal has been created successfully.",
      });
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to create goal. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.targetDate || !formData.totalBudget) {
      toast({
        title: "Missing Fields",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }
    createGoalMutation.mutate(formData);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Create New Goal</DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Label htmlFor="name">Goal Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Philippines Vacation"
              required
            />
          </div>

          <div>
            <Label htmlFor="targetDate">Target Date *</Label>
            <Input
              id="targetDate"
              value={formData.targetDate}
              onChange={(e) => setFormData(prev => ({ ...prev, targetDate: e.target.value }))}
              placeholder="e.g., Dec 2024"
              required
            />
          </div>

          <div>
            <Label htmlFor="totalBudget">Total Budget * ($)</Label>
            <Input
              id="totalBudget"
              type="number"
              step="0.01"
              value={formData.totalBudget}
              onChange={(e) => setFormData(prev => ({ ...prev, totalBudget: e.target.value }))}
              placeholder="e.g., 8500"
              required
            />
          </div>

          <div className="md:col-span-2">
            <Label htmlFor="imageUrl">Image URL (optional)</Label>
            <Input
              id="imageUrl"
              type="url"
              value={formData.imageUrl}
              onChange={(e) => setFormData(prev => ({ ...prev, imageUrl: e.target.value }))}
              placeholder="https://example.com/image.jpg"
            />
          </div>

          <div className="md:col-span-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="e.g., 10-day tropical getaway"
              rows={3}
            />
          </div>
        </div>

        <div className="flex justify-end space-x-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={createGoalMutation.isPending}>
            {createGoalMutation.isPending ? "Creating..." : "Create Goal"}
          </Button>
        </div>
      </form>
    </>
  );
}
