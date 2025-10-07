import rateLimit from "express-rate-limit";
import slowDown from "express-slow-down";

/**
 * Security: Rate limiting configuration for authentication endpoints
 * 
 * Multi-layer protection strategy:
 * 1. IP-based rate limiting (this implementation)
 * 2. Progressive slowdown for suspicious activity
 * 
 * Note: This is IP-based protection. For production systems handling sensitive data,
 * consider adding:
 * - Email/username-based rate limiting (requires Redis or similar distributed store)
 * - CAPTCHA after multiple failed attempts
 * - Account lockout policies
 * - Monitoring and alerting for brute-force patterns
 */
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 failed auth requests per window
  message: {
    error: "Too many authentication attempts from this IP, please try again in 15 minutes"
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Skip successful requests - only count failures for brute-force detection
  skipSuccessfulRequests: true,
  // Return rate limit info in headers
  headers: true,
});

// Security: Rate limiting configuration for general API endpoints
export const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes  
  max: 200, // limit each IP to 200 requests per window (increased for better UX)
  message: {
    error: "Too many API requests from this IP, please try again later"
  },
  standardHeaders: true,
  legacyHeaders: false,
  headers: true,
});

/**
 * Security: Progressive slowdown for authentication attempts
 * 
 * Adds incremental delays to slow down brute-force attacks:
 * - First 3 attempts: no delay
 * - 4th attempt: 1 second delay
 * - 5th attempt: 2 seconds delay
 * - Each subsequent attempt: +1 second (max 30 seconds)
 * 
 * This makes brute-force attacks exponentially slower while
 * minimally impacting legitimate users who make occasional typos.
 */
export const authSlowDown = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 3, // allow 3 requests without delay, then start slowing down
  delayMs: (hits) => (hits - 3) * 1000, // 1s, 2s, 3s... incremental delay
  maxDelayMs: 30000, // maximum delay of 30 seconds
  skipSuccessfulRequests: true, // only count failures
  validate: { delayMs: false }, // disable warning
});