import { useQuery } from "@tanstack/react-query";

export interface Subscription {
  id: number;
  userId: number;
  plan: 'basic' | 'premium';
  status: 'active' | 'cancelled' | 'expired' | 'past_due';
  paymentProvider?: string;
  paymentId?: string;
  amount?: string;
  currency?: string;
  startDate: string;
  endDate?: string;
  nextBillingDate?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  metadata?: string;
  createdAt: string;
  updatedAt: string;
}

export function useSubscription() {
  const { data: subscription, isLoading, refetch } = useQuery<Subscription | null>({
    queryKey: ['/api/subscription'],
    enabled: true,
  });

  const isPremium = subscription?.plan === 'premium' && subscription?.status === 'active';
  const isBasic = subscription?.plan === 'basic' || !subscription;

  return {
    subscription,
    isPremium,
    isBasic,
    isLoading,
    refetch,
  };
}
