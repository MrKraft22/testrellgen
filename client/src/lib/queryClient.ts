import { QueryClient, QueryFunction } from "@tanstack/react-query";

// Типы для API ошибок
export interface ApiError extends Error {
  statusCode: number;
  code?: string;
  details?: any;
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    try {
      const errorData = await res.json();
      
      // Новый формат ошибок от нашего API
      if (errorData.success === false && errorData.error) {
        const error = new Error(errorData.error.message) as ApiError;
        error.statusCode = res.status;
        error.code = errorData.error.code;
        error.details = errorData.error.details;
        throw error;
      }
      
      // Старый формат ошибок (для обратной совместимости)
      if (errorData.message) {
        const error = new Error(errorData.message) as ApiError;
        error.statusCode = res.status;
        throw error;
      }
      
      // Fallback
      const error = new Error(`HTTP ${res.status}: ${JSON.stringify(errorData)}`) as ApiError;
      error.statusCode = res.status;
      throw error;
      
    } catch (parseError) {
      // Если не удалось распарсить JSON, используем текст
      const text = (await res.text()) || res.statusText;
      const error = new Error(`HTTP ${res.status}: ${text}`) as ApiError;
      error.statusCode = res.status;
      throw error;
    }
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey[0] as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
