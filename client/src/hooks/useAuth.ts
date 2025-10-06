import { useQuery } from "@tanstack/react-query";
import { getQueryFn } from "@/lib/queryClient";
import type { User, Partner } from "@shared/schema";

interface AuthResponse {
  user: {
    id: number;
    email: string;
    authToken: string;
  };
  partner: {
    id: number;
    name: string;
    color: string;
  };
}

export function useAuth() {
  const { data, isLoading, error } = useQuery<AuthResponse | null>({
    queryKey: ["/api/auth/me"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    retry: false,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
  });

  return {
    user: data?.user || null,
    partner: data?.partner || null,
    isLoading,
    isAuthenticated: !!data?.user,
    error: error && error.message !== "401" ? error : null,
  };
}