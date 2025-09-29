import { QueryClient, QueryFunction } from "@tanstack/react-query";

// Типы для API ошибок
export interface ApiError extends Error {
  statusCode: number;
  code?: string;
  details?: any;
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    // Читаем response как текст сразу, чтобы избежать "body stream already read"
    const responseText = await res.text();
    let errorData: any;
    
    try {
      // Пытаемся распарсить как JSON
      errorData = JSON.parse(responseText);
      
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
      
      // Fallback с JSON данными
      const error = new Error(`HTTP ${res.status}: ${JSON.stringify(errorData)}`) as ApiError;
      error.statusCode = res.status;
      throw error;
      
    } catch (parseError) {
      // Если не удалось распарсить JSON, используем текст как есть
      const error = new Error(`HTTP ${res.status}: ${responseText || res.statusText}`) as ApiError;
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
