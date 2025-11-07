import { QueryClient, QueryFunction } from "@tanstack/react-query";

/**
 * Unified API Error interface
 * Matches the error format returned by the backend errorHandler
 */
export interface ApiError extends Error {
  statusCode: number;
  code?: string;
}

/**
 * Backend error response format
 */
interface ErrorResponse {
  success: false;
  error: {
    message: string;
    code?: string;
  };
}

/**
 * Unified error handler for API responses
 * Expects backend to return: { success: false, error: { message, code } }
 */
async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    // Read response as text to avoid "body stream already read" errors
    const responseText = await res.text();
    
    try {
      // Parse as JSON
      const errorData: ErrorResponse = JSON.parse(responseText);
      
      // Standard API error format
      if (errorData.success === false && errorData.error) {
        const error = new Error(errorData.error.message) as ApiError;
        error.statusCode = res.status;
        error.code = errorData.error.code;
        throw error;
      }
      
      // Unexpected JSON format - create generic error
      const error = new Error(`HTTP ${res.status}: ${responseText}`) as ApiError;
      error.statusCode = res.status;
      throw error;
      
    } catch (parseError) {
      // Non-JSON response - use status text
      const error = new Error(`HTTP ${res.status}: ${res.statusText}`) as ApiError;
      error.statusCode = res.status;
      throw error;
    }
  }
}

// Get CSRF token from cookie
function getCsrfTokenFromCookie(): string | null {
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split('=');
    if (name === 'x-csrf-token') {
      return decodeURIComponent(value);
    }
  }
  return null;
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const headers: HeadersInit = data ? { "Content-Type": "application/json" } : {};
  
  // CSRF exempt paths (matching server configuration)
  const csrfExemptPaths = [
    '/api/auth/register',
    '/api/auth/login',
    '/api/auth/telegram',
    '/api/invites/'
  ];
  
  // Add CSRF token to header for state-changing requests (except exempt paths)
  const needsCsrf = !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) &&
                    !csrfExemptPaths.some(path => url.startsWith(path));
  
  if (needsCsrf) {
    const csrfToken = getCsrfTokenFromCookie();
    if (csrfToken) {
      headers['x-csrf-token'] = csrfToken;
    }
  }
  
  const res = await fetch(url, {
    method,
    headers,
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
