import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  getCurrentUser,
  googleAuthSchema,
  googleLogin,
  login,
  loginSchema,
  logout,
  otpSendSchema,
  otpVerifySchema,
  sendOtp,
  verifyOtp,
} from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { validateBody } from "../utils/validate.js";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    code: "RATE_LIMITED",
    error: "Too many login attempts. Please try again later.",
  },
});

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    code: "OTP_RATE_LIMITED",
    error: "Too many OTP requests. Please wait before trying again.",
  },
});

router.post("/login", loginLimiter, validateBody(loginSchema), login);
router.post("/google", loginLimiter, validateBody(googleAuthSchema), googleLogin);

router.use("/otp", otpLimiter);
router.post("/otp/send", validateBody(otpSendSchema), sendOtp);
router.post("/otp/verify", validateBody(otpVerifySchema), verifyOtp);

router.post("/logout", logout);
router.get("/me", authenticate, getCurrentUser);

export default router;
