import rateLimit from "express-rate-limit";
import slowDown from "express-slow-down";

// Security: Rate limiting configuration for authentication endpoints
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 auth requests per windowMs
  message: {
    error: "Too many authentication attempts, please try again in 15 minutes"
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Skip successful requests from counting
  skipSuccessfulRequests: true,
});

// Security: Rate limiting configuration for general API endpoints
export const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes  
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    error: "Too many API requests, please try again later"
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Security: Slow down middleware for additional protection
export const authSlowDown = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 2, // allow 2 requests per 15 minutes, then...
  delayMs: () => 500, // begin adding 500ms of delay per request above 2
  maxDelayMs: 20000, // maximum delay of 20 seconds
  validate: { delayMs: false }, // disable warning
});