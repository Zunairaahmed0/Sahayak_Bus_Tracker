import React, { useState, useEffect, useRef } from "react";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
} from "firebase/auth";
import { ref, set, get } from "firebase/database";
import { auth, db } from "../firebase/config";
import logoImg from "../assets/Home_screen_Logo.png";

export default function LoginScreen({ onLogin }) {
  const [step, setStep] = useState("phone"); // phone | otp | name
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [confirmResult, setConfirmResult] = useState(null);
  // eslint-disable-next-line no-unused-vars
  const recaptchaRef = useRef(null);
  const otpRefs = useRef([]);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startCountdown = () => {
    setCountdown(30);
    timerRef.current = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  };

  const clearRecaptcha = () => {
    if (window.recaptchaVerifier) {
      window.recaptchaVerifier.clear();
      window.recaptchaVerifier = null;
    }
  };

  const setupRecaptcha = () => {
    if (!window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(
        auth,
        "recaptcha-container",
        {
          size: "invisible",
          callback: () => {},
          "expired-callback": () => {
            clearRecaptcha();
          },
        },
      );
    }
    return window.recaptchaVerifier;
  };

  const sendOTP = async () => {
    const cleaned = phone.replace(/\s/g, "");
    if (cleaned.length < 10) {
      setError("Enter a valid 10-digit mobile number");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const verifier = setupRecaptcha();
      const fullPhone = cleaned.startsWith("+91") ? cleaned : `+91${cleaned}`;
      const result = await signInWithPhoneNumber(auth, fullPhone, verifier);
      setConfirmResult(result);
      setStep("otp");
      startCountdown();
    } catch (err) {
      console.error(err);
      setError(
        err.message.includes("invalid")
          ? "Invalid phone number"
          : err.message.includes("quota")
            ? "SMS quota exceeded. Try again later."
            : "Failed to send OTP. Try again.",
      );
      clearRecaptcha();
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async () => {
    const code = otp.join("");
    if (code.length < 6) {
      setError("Enter complete 6-digit OTP");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const result = await confirmResult.confirm(code);
      const user = result.user;
      // Check if user exists in DB
      const userSnap = await get(ref(db, `users/${user.uid}`));
      if (userSnap.exists()) {
        onLogin({ uid: user.uid, ...userSnap.val() });
      } else {
        setStep("name"); // New user — ask for name
      }
    } catch (err) {
      console.error(err);
      setError("Wrong OTP. Please check and try again.");
    } finally {
      setLoading(false);
    }
  };

  const saveName = async () => {
    if (!name.trim()) {
      setError("Please enter your name");
      return;
    }
    setLoading(true);
    try {
      const user = auth.currentUser;
      const userData = {
        name: name.trim(),
        phone: `+91${phone.replace(/\s/g, "")}`,
        ecoPoints: 0,
        co2Saved: 0,
        joinedAt: Date.now(),
      };
      await set(ref(db, `users/${user.uid}`), userData);
      onLogin({ uid: user.uid, ...userData });
    } catch (err) {
      setError("Failed to save profile. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
    if (!value && index > 0) otpRefs.current[index - 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0)
      otpRefs.current[index - 1]?.focus();
  };

  const inputStyle = {
    width: "100%",
    background: "#F5F7F5",
    border: "1.5px solid transparent",
    borderRadius: 12,
    padding: "14px 16px",
    fontSize: 16,
    outline: "none",
    color: "#1A1A1A",
    boxSizing: "border-box",
    transition: "border 0.2s",
  };

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "#fff",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div id="recaptcha-container" />

      {/* Green top decoration */}
      <div
        style={{
          background: "#2E7D32",
          height: 220,
          borderBottomLeftRadius: 40,
          borderBottomRightRadius: 40,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: 80,
            height: 80,
            background: "rgba(255,255,255,0.2)",
            borderRadius: 24,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <img src={logoImg} alt="Sahayak Logo" style={{ width: 64, height: 64, objectFit: "contain" }} />
        </div>
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: 26,
              fontWeight: 900,
              color: "#fff",
              letterSpacing: 1,
            }}
          >
            SAHAYAK
          </div>
          <div
            style={{
              fontSize: 13,
              color: "rgba(255,255,255,0.8)",
              marginTop: 2,
            }}
          >
            Smart Transport for Maharashtra
          </div>
        </div>
      </div>

      {/* Content */}
      <div
        style={{
          flex: 1,
          padding: "32px 24px",
          display: "flex",
          flexDirection: "column",
          gap: 20,
          overflowY: "auto",
        }}
      >
        {/* ── PHONE STEP ── */}
        {step === "phone" && (
          <>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#1A1A1A" }}>
                Enter Mobile Number
              </div>
              <div style={{ fontSize: 14, color: "#888", marginTop: 4 }}>
                We'll send a 6-digit OTP to verify
              </div>
            </div>
            <div>
              <div style={{ display: "flex", gap: 10 }}>
                <div
                  style={{
                    background: "#F5F7F5",
                    borderRadius: 12,
                    padding: "14px 14px",
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#1A1A1A",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    flexShrink: 0,
                  }}
                >
                  🇮🇳 +91
                </div>
                <input
                  value={phone}
                  onChange={(e) =>
                    setPhone(e.target.value.replace(/[^0-9]/g, "").slice(0, 10))
                  }
                  placeholder="98765 43210"
                  type="tel"
                  style={{ ...inputStyle, flex: 1 }}
                  onFocus={(e) =>
                    (e.target.style.border = "1.5px solid #2E7D32")
                  }
                  onBlur={(e) =>
                    (e.target.style.border = "1.5px solid transparent")
                  }
                  onKeyDown={(e) => e.key === "Enter" && sendOTP()}
                  maxLength={10}
                />
              </div>
              {error && (
                <div
                  style={{
                    fontSize: 12,
                    color: "#E53935",
                    marginTop: 8,
                    paddingLeft: 4,
                  }}
                >
                  ⚠️ {error}
                </div>
              )}
            </div>

            <button
              onClick={sendOTP}
              disabled={loading || phone.length < 10}
              style={{
                background: phone.length >= 10 ? "#2E7D32" : "#A5D6A7",
                color: "#fff",
                border: "none",
                borderRadius: 999,
                padding: "16px",
                fontSize: 16,
                fontWeight: 700,
                cursor: phone.length >= 10 ? "pointer" : "not-allowed",
                transition: "all 0.2s",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              {loading ? "⏳ Sending OTP..." : "Send OTP →"}
            </button>

            <div
              style={{
                textAlign: "center",
                fontSize: 12,
                color: "#888",
                lineHeight: 1.6,
              }}
            >
              By continuing, you agree to our Terms of Service.
              <br />
              Standard SMS rates may apply.
            </div>

            {/* Test mode hint */}
            <div
              style={{
                background: "#FFF8E1",
                borderRadius: 12,
                padding: "12px 16px",
                border: "1px solid #FFE082",
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#F57F17",
                  marginBottom: 4,
                }}
              >
                🧪 Test Mode
              </div>
              <div style={{ fontSize: 12, color: "#795548" }}>
                Use your Firebase test number and OTP to try without using SMS
                quota.
              </div>
            </div>
          </>
        )}

        {/* ── OTP STEP ── */}
        {step === "otp" && (
          <>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#1A1A1A" }}>
                Verify OTP
              </div>
              <div style={{ fontSize: 14, color: "#888", marginTop: 4 }}>
                Sent to +91 {phone}{" "}
                <button
                  onClick={() => setStep("phone")}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#2E7D32",
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: 14,
                  }}
                >
                  Change
                </button>
              </div>
            </div>

            {/* OTP boxes */}
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              {otp.map((digit, i) => (
                <input
                  key={i}
                  ref={(el) => (otpRefs.current[i] = el)}
                  value={digit}
                  onChange={(e) => handleOtpChange(i, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(i, e)}
                  type="tel"
                  maxLength={1}
                  style={{
                    width: 48,
                    height: 56,
                    textAlign: "center",
                    fontSize: 22,
                    fontWeight: 800,
                    borderRadius: 12,
                    border: digit ? "2px solid #2E7D32" : "2px solid #E0E0E0",
                    background: digit ? "#E8F5E9" : "#F5F7F5",
                    outline: "none",
                    color: "#1A1A1A",
                    transition: "all 0.2s",
                  }}
                />
              ))}
            </div>

            {error && (
              <div
                style={{ fontSize: 12, color: "#E53935", textAlign: "center" }}
              >
                ⚠️ {error}
              </div>
            )}

            <button
              onClick={verifyOTP}
              disabled={loading || otp.join("").length < 6}
              style={{
                background: otp.join("").length === 6 ? "#2E7D32" : "#A5D6A7",
                color: "#fff",
                border: "none",
                borderRadius: 999,
                padding: "16px",
                fontSize: 16,
                fontWeight: 700,
                cursor: otp.join("").length === 6 ? "pointer" : "not-allowed",
                transition: "all 0.2s",
              }}
            >
              {loading ? "⏳ Verifying..." : "Verify OTP ✓"}
            </button>

            <div style={{ textAlign: "center" }}>
              {countdown > 0 ? (
                <span style={{ fontSize: 13, color: "#888" }}>
                  Resend OTP in{" "}
                  <strong style={{ color: "#2E7D32" }}>{countdown}s</strong>
                </span>
              ) : (
                <button
                  onClick={() => {
                    setOtp(["", "", "", "", "", ""]);
                    setStep("phone");
                    setError("");
                  }}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#2E7D32",
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: 14,
                  }}
                >
                  ↩ Resend OTP
                </button>
              )}
            </div>
          </>
        )}

        {/* ── NAME STEP ── */}
        {step === "name" && (
          <>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#1A1A1A" }}>
                Welcome! 👋
              </div>
              <div style={{ fontSize: 14, color: "#888", marginTop: 4 }}>
                Tell us your name to complete setup
              </div>
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                Full Name
              </div>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                style={inputStyle}
                onFocus={(e) => (e.target.style.border = "1.5px solid #2E7D32")}
                onBlur={(e) =>
                  (e.target.style.border = "1.5px solid transparent")
                }
                onKeyDown={(e) => e.key === "Enter" && saveName()}
                autoFocus
              />
              {error && (
                <div style={{ fontSize: 12, color: "#E53935", marginTop: 8 }}>
                  ⚠️ {error}
                </div>
              )}
            </div>
            <button
              onClick={saveName}
              disabled={loading || !name.trim()}
              style={{
                background: name.trim() ? "#2E7D32" : "#A5D6A7",
                color: "#fff",
                border: "none",
                borderRadius: 999,
                padding: "16px",
                fontSize: 16,
                fontWeight: 700,
                cursor: name.trim() ? "pointer" : "not-allowed",
              }}
            >
              {loading ? "⏳ Saving..." : "Get Started 🚌"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
