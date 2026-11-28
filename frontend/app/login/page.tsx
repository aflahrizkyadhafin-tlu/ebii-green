"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Phone, ShieldCheck } from "lucide-react";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import PublicShell from "@/components/PublicShell";
import { authenticateAccount, startAuthenticatedSession } from "@/lib/authSession";
import { ROLE_ROUTES } from "@/lib/roleAccess";

export default function LoginPage() {
  const router = useRouter();
  const { t } = usePreferences();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const result = await authenticateAccount(phoneNumber, password);
      if (!result.user) {
        setError(result.error || "Nomor HP atau password tidak valid.");
        setLoading(false);
        return;
      }
      startAuthenticatedSession(result.user);
      router.replace(ROLE_ROUTES[result.user.role]);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server otentikasi. Coba lagi.");
      setLoading(false);
    }
  }

  return (
    <PublicShell>
      <section className="public-login-hero-band" aria-labelledby="login-title">
        <div className="public-hero-blue public-login-blue-stage">
          <div className="public-login-split-grid">
            {/* Left Column: Arched Aquaculture Aerial Card */}
            <figure className="public-login-arch-card">
              <Image
                src="/images/aquaculture-hero.webp"
                alt={t("Ilustrasi kolam budidaya dengan aerator dan lingkungan tropis")}
                width={960}
                height={1200}
                unoptimized
                fetchPriority="high"
                loading="eager"
              />
              <figcaption className="public-login-arch-overlay">
                <h2>
                  <Text>Data kolam Anda, peran Anda, akses yang aman.</Text>
                </h2>
                <p>
                  <Text>Akses operasional khusus akun mitra dan petambak terdaftar.</Text>
                </p>
              </figcaption>
            </figure>

            {/* Right Column: Floating White Login Card */}
            <div className="public-login-card">
              <span className="sr-only">
                <Text>Selamat datang kembali</Text>
              </span>

              <Link href="/guest" className="public-login-back-link">
                <ArrowLeft size={14} aria-hidden="true" />
                <span>
                  <Text>Kembali ke Guest Mode</Text>
                </span>
              </Link>

              <div className="public-login-head-row">
                <span className="public-login-shield-icon" aria-hidden="true">
                  <ShieldCheck size={20} />
                </span>
                <h1 id="login-title">
                  <Text>Masuk Dashboard</Text>
                </h1>
              </div>

              <p className="public-login-subtitle">
                <Text>Gunakan nomor telepon yang didaftarkan oleh admin mitra Anda.</Text>
              </p>

              <form className="public-login-form" onSubmit={handleLogin} aria-busy={loading}>
                <div>
                  <label htmlFor="login-phone">
                    <Text>Nomor telepon</Text>
                  </label>
                  <div className="public-input-wrap">
                    <Phone aria-hidden="true" />
                    <input
                      id="login-phone"
                      name="phoneNumber"
                      type="tel"
                      inputMode="tel"
                      autoComplete="username"
                      value={phoneNumber}
                      onChange={(event) => {
                        setPhoneNumber(event.target.value);
                        setError("");
                      }}
                      placeholder="0812 3456 7890"
                      className="public-input"
                      aria-describedby={error ? "login-error" : undefined}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password">
                    <Text>Kata sandi</Text>
                  </label>
                  <div className="public-input-wrap">
                    <LockKeyhole aria-hidden="true" />
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setError("");
                      }}
                      className="public-input"
                      aria-describedby={error ? "login-error" : undefined}
                      required
                    />
                    <button
                      type="button"
                      className="public-password-toggle"
                      aria-label={t(showPassword ? "Sembunyikan password" : "Tampilkan password")}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((visible) => !visible)}
                    >
                      {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p id="login-error" role="alert" className="public-login-error">
                    <Text>{error}</Text>
                  </p>
                )}

                <button type="submit" className="public-button public-login-submit" disabled={loading}>
                  {loading ? (
                    <span role="status">
                      <Text>Memproses login...</Text>
                    </span>
                  ) : (
                    <Text>Masuk</Text>
                  )}
                </button>
              </form>

              <p className="public-login-card-foot">
                <Text>Belum terdaftar?</Text>{" "}
                <Link href="/tentang#kemitraan">
                  <Text>Ajukan kemitraan</Text>
                </Link>{" "}
                <Text>atau</Text>{" "}
                <Link href="/monitoring/sensor">
                  <Text>jelajahi demo</Text>
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
