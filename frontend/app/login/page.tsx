"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, ArrowRight, Eye, EyeOff, Globe, LockKeyhole, Phone, ShieldCheck, Waves } from "lucide-react";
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
        return;
      }
      startAuthenticatedSession(result.user);
      router.push(ROLE_ROUTES[result.user.role]);
    } catch {
      setError("Tidak dapat terhubung ke server otentikasi. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PublicShell login hideFooter mainClassName="public-login-main">
      <section className="public-login-story public-wave-bg" aria-labelledby="login-story-title">
        <div className="public-eyebrow">
          <Waves size={18} aria-hidden="true" />
          <Text>Pemantauan budidaya</Text>
        </div>
        <p id="login-story-title" className="public-login-story-title">
          <Text>Lebih dekat dengan kolam.</Text>{" "}
          <span className="public-accent">
            <Text>Lebih siap mengambil langkah.</Text>
          </span>
        </p>
        <p>
          <Text>Kualitas air, penggunaan energi, dan informasi operasional terhubung dalam dashboard EBII Green System dari PT Sivia Teknologi Indonesia.</Text>
        </p>
        <figure className="public-login-photo">
          <Image
            src="/images/aquaculture-hero.webp"
            alt={t("Ilustrasi kolam budidaya dengan aerator dan lingkungan tropis")}
            width={1280}
            height={960}
            unoptimized
            fetchPriority="high"
            loading="eager"
          />
          <figcaption>
            <span>
              <Text>Ilustrasi budidaya</Text>
            </span>
            <span>MQTT WSS · HTTPS 30s</span>
          </figcaption>
        </figure>
        <div className="public-login-points">
          <span>
            <Activity size={17} aria-hidden="true" />
            <Text>Data kolam terhubung</Text>
          </span>
          <span>
            <ShieldCheck size={17} aria-hidden="true" />
            <Text>Akses sesuai akun</Text>
          </span>
        </div>
      </section>

      <section className="public-login-form-section" aria-labelledby="login-title">
        <div className="public-login-form-wrap">
          <span className="public-login-welcome">
            <Text>Selamat datang kembali</Text>
          </span>
          <h1 id="login-title">
            <Text>Masuk ke dashboard</Text>
          </h1>
          <p>
            <Text>Gunakan nomor HP terdaftar dan password untuk mengakses monitoring kolam/tambak Anda.</Text>
          </p>

          <form className="public-login-form" onSubmit={handleLogin} aria-busy={loading}>
            <div>
              <label htmlFor="login-phone">
                <Text>Nomor HP</Text>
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
                  placeholder={t("Contoh: 081234560002")}
                  className="public-input"
                  aria-describedby={error ? "login-error" : undefined}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password">
                <Text>Password</Text>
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
                  placeholder={t("Masukkan password")}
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
                  {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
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
                <>
                  <Text>Masuk Dashboard</Text>
                  <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <p className="public-login-help">
            <Text>Belum punya akses? Hubungi admin mitra untuk mendaftarkan nomor HP Anda.</Text>
          </p>
          <Link href="/guest" className="public-login-guest">
            <Globe size={17} aria-hidden="true" />
            <Text>Lihat sebagai tamu</Text>
          </Link>
          <p className="public-login-security">
            <ShieldCheck size={16} aria-hidden="true" />
            <Text>Data yang ditampilkan mengikuti akses akun dan kolam yang terdaftar.</Text>
          </p>
        </div>
      </section>
    </PublicShell>
  );
}
