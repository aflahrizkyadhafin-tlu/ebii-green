#!/usr/bin/env bash
# =============================================================================
# EBII Green System — skrip development lokal
# Menjalankan frontend Next.js dan/atau backend Go (MQTT + HTTP) di komputer.
#
# Pemakaian: ./dev.sh [all|backend|frontend|reset|help]
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EBII_TOOLS="${EBII_TOOLS:-$HOME/ebii-tools}"
GO_BIN="$EBII_TOOLS/go/bin/go"
TOKEN_FILE="$EBII_TOOLS/ebii-config/iot/token"
DB_PATH="$ROOT/frontend/data/ebii.sqlite"
BACKEND_PID=""

info() { printf '\033[1;34m[ebii]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[ebii]\033[0m %s\n' "$*" >&2; }
die() {
  printf '\033[1;31m[ebii]\033[0m %s\n' "$*" >&2
  exit 1
}

usage() {
  cat <<EOF
EBII Green System — development lokal

Pemakaian:
  ./dev.sh [perintah]

Perintah:
  all        Jalankan backend Go lalu frontend Next.js (default)
  backend    Jalankan backend Go saja (MQTT :1883, WebSocket :8081, HTTP :8080)
  frontend   Jalankan frontend Next.js saja (http://localhost:3000)
  reset      Hapus database lokal (default frontend/data/ebii.sqlite) lalu seed ulang saat dijalankan lagi
  help       Tampilkan bantuan ini

Variabel opsional:
  EBII_TOOLS   Lokasi tool lokal Go/token (default: $EBII_TOOLS)

Contoh:
  ./dev.sh all
  ./dev.sh backend
  EBII_TOOLS=/path/lain ./dev.sh all
EOF
}

preflight_base() {
  command -v node >/dev/null 2>&1 ||
    die "Node.js tidak ditemukan di PATH. Pasang Node 22+ dari https://nodejs.org, lalu buka ulang terminal."
  command -v npm >/dev/null 2>&1 ||
    die "npm tidak ditemukan di PATH. npm biasanya terpasang bersama Node.js 22+ dari https://nodejs.org."
}

preflight_backend() {
  if [[ ! -x "$GO_BIN" ]]; then
    die "Go tidak ditemukan di $GO_BIN
Pasang Go 1.27.3 (sekali saja):
  mkdir -p \"$EBII_TOOLS\"
  curl -fL -o /tmp/go1.27.3.linux-amd64.tar.gz https://go.dev/dl/go1.27.3.linux-amd64.tar.gz
  echo \"65efbc80fdc1fa2cd2631cad5b481777a68e8725f34e89f50fc6ac714e379b40  /tmp/go1.27.3.linux-amd64.tar.gz\" | sha256sum -c -
  rm -rf \"$EBII_TOOLS/go\"
  tar -C \"$EBII_TOOLS\" -xzf /tmp/go1.27.3.linux-amd64.tar.gz
  \"$GO_BIN\" version
Jika Go dipasang di lokasi lain, jalankan ulang dengan: EBII_TOOLS=/lokasi/tools ./dev.sh ..."
  fi

  if [[ ! -r "$TOKEN_FILE" ]]; then
    die "Token internal IoT tidak ditemukan di $TOKEN_FILE
Buat sekali saja (JANGAN pakai token produksi di lokal):
  mkdir -p \"$(dirname "$TOKEN_FILE")\"
  openssl rand -hex 32 > \"$TOKEN_FILE\"
  chmod 600 \"$TOKEN_FILE\""
  fi

  local token_length
  token_length="$(tr -d '[:space:]' <"$TOKEN_FILE" | wc -c | tr -d ' ')"
  if ((token_length < 32)); then
    die "Token di $TOKEN_FILE terlalu pendek ($token_length karakter, minimal 32).
Buat ulang dengan:
  openssl rand -hex 32 > \"$TOKEN_FILE\"
  chmod 600 \"$TOKEN_FILE\""
  fi
}

backend_env() {
  export GOCACHE="$EBII_TOOLS/go-cache"
  export GOMODCACHE="$EBII_TOOLS/go-modules"
  export GOTMPDIR="$EBII_TOOLS/go-tmp"
  export EBII_IOT_INTERNAL_TOKEN_FILE="$TOKEN_FILE"
  export EBII_TEST_PLAIN_MQTT=true
  export EBII_MQTT_ADDR="127.0.0.1:1883"
  export EBII_MQTT_WS_ADDR="127.0.0.1:8081"
  export EBII_HTTP_ADDR="127.0.0.1:8080"
  export EBII_FRONTEND_URL="http://127.0.0.1:3000"
  mkdir -p "$GOCACHE" "$GOMODCACHE" "$GOTMPDIR"
}

cleanup() {
  local pid="${BACKEND_PID:-}"
  BACKEND_PID=""
  [[ -n "$pid" ]] || return 0
  if kill -0 "$pid" 2>/dev/null; then
    info "Menghentikan backend Go (PID $pid) ..."
    # Matikan dulu anak 'go run' (binary hasil kompilasi), lalu proses go run-nya.
    pkill -TERM -P "$pid" 2>/dev/null || true
    kill -TERM "$pid" 2>/dev/null || true
    local _i
    for _i in 1 2 3 4 5; do
      kill -0 "$pid" 2>/dev/null || break
      sleep 0.2
    done
    if kill -0 "$pid" 2>/dev/null; then
      kill -KILL "$pid" 2>/dev/null || true
    fi
    wait "$pid" 2>/dev/null || true
  fi
}

run_all() {
  trap cleanup EXIT
  trap 'exit 130' INT TERM
  trap 'exit 129' HUP
  backend_env

  printf '\n'
  printf '=====================================================================\n'
  printf ' EBII Green System — development lokal\n'
  printf '%s\n' '---------------------------------------------------------------------'
  printf ' Frontend     : http://localhost:3000   (login: /login)\n'
  printf ' Backend      : http://127.0.0.1:8080/v1/health\n'
  printf ' MQTT plain   : 127.0.0.1:1883   (loopback-only, hanya untuk dev)\n'
  printf ' MQTT WS      : 127.0.0.1:8081   (dipakai browser lewat proxy /mqtt)\n'
  printf ' Akun admin   : lihat frontend/.env.local (default 081234560001 / Admin123!)\n'
  printf ' Catatan      : /v1/health baru hijau setelah frontend siap.\n'
  printf ' Berhenti     : Ctrl+C (backend ikut dimatikan otomatis)\n'
  printf '=====================================================================\n\n'

  info "Menjalankan backend Go di latar belakang ..."
  (cd "$ROOT/backend" && exec "$GO_BIN" run .) &
  BACKEND_PID=$!

  info "Menjalankan frontend Next.js di depan ..."
  cd "$ROOT/frontend"
  npm run dev
}

run_backend() {
  backend_env
  info "Backend Go: http://127.0.0.1:8080/v1/health (MQTT 127.0.0.1:1883, WS 127.0.0.1:8081)"
  cd "$ROOT/backend"
  exec "$GO_BIN" run .
}

run_frontend() {
  info "Frontend Next.js: http://localhost:3000"
  info "Mode frontend saja: bila backend tidak berjalan, Realtime MQTT, ingest telemetry, dan kontrol brush tidak tersedia (fallback polling HTTPS 30 detik)."
  cd "$ROOT/frontend"
  npm run dev
}

resolve_db_path() {
  local raw="" line file quote body closing

  # 1) Env var yang di-export menang atas semua file .env (urutan prioritas Next.js).
  if [[ -n "${EBII_DB_PATH:-}" ]]; then
    raw="$EBII_DB_PATH"
    raw="${raw%$'\r'}"
    while [[ "$raw" == [[:space:]]* ]]; do raw="${raw#?}"; done
    while [[ "$raw" == *[[:space:]] ]]; do raw="${raw%?}"; done
    if [[ "$raw" == \"*\" && ${#raw} -ge 2 ]]; then raw="${raw:1:${#raw}-2}"; fi
    if [[ "$raw" == \'*\' && ${#raw} -ge 2 ]]; then raw="${raw:1:${#raw}-2}"; fi
  fi

  # 2) File .env sesuai urutan prioritas Next.js (tertinggi lebih dulu).
  for file in \
    "$ROOT/frontend/.env.development.local" \
    "$ROOT/frontend/.env.local" \
    "$ROOT/frontend/.env.development" \
    "$ROOT/frontend/.env"; do
    if [[ -n "$raw" ]]; then
      break
    fi
    if [[ ! -r "$file" ]]; then
      continue
    fi
    line="$(grep -E '^[[:space:]]*(export[[:space:]]+)?EBII_DB_PATH[[:space:]]*=' "$file" | tail -n 1 || true)"
    if [[ -z "$line" ]]; then
      continue
    fi
    raw="${line#*=}"
    raw="${raw%$'\r'}"
    while [[ "$raw" == [[:space:]]* ]]; do raw="${raw#?}"; done
    while [[ "$raw" == *[[:space:]] ]]; do raw="${raw%?}"; done
    if [[ "$raw" == \"* || "$raw" == \'* ]]; then
      # Nilai dikutip: ambil isi sampai kutip penutup pertama (komentar setelahnya dibuang).
      quote="${raw:0:1}"
      body="${raw:1}"
      if [[ "$quote" == '"' ]]; then
        closing='"'
      else
        closing="'"
      fi
      if [[ "$body" == *"$closing"* ]]; then
        body="${body%%"$closing"*}"
        raw="$body"
      fi
    else
      # Nilai tanpa kutip: dotenv memotong komentar mulai karakter '#' pertama.
      raw="${raw%%#*}"
      while [[ "$raw" == [[:space:]]* ]]; do raw="${raw#?}"; done
      while [[ "$raw" == *[[:space:]] ]]; do raw="${raw%?}"; done
    fi
  done

  # 3) Default + resolusi relative terhadap frontend/.
  case "$raw" in
    "") DB_PATH="$ROOT/frontend/data/ebii.sqlite" ;;
    /*) DB_PATH="$raw" ;;
    *) DB_PATH="$ROOT/frontend/$raw" ;;
  esac

  # 4) Normalisasi lalu pastikan target berada di dalam frontend/ (mencegah traversal).
  local frontend_real db_real
  frontend_real="$(realpath -m -- "$ROOT/frontend")"
  db_real="$(realpath -m -- "$DB_PATH")"
  case "$db_real" in
    "$frontend_real"/*) DB_PATH="$db_real" ;;
    *)
      die "Path database berada di luar folder frontend: $db_real
'./dev.sh reset' hanya menghapus database yang berada DI DALAM folder frontend/ repo ini.
Untuk database di lokasi lain, hapus file database tersebut secara manual dengan hati-hati."
      ;;
  esac
}

reset_database() {
  resolve_db_path
  local files=("$DB_PATH" "$DB_PATH-wal" "$DB_PATH-shm" "$DB_PATH-journal")
  local answer

  info "Database target: $DB_PATH"
  warn "PERINGATAN: semua data lokal akan dihapus permanen — pembacaan sensor, perangkat, pengguna, dan pengaturan."
  warn "Pastikan kedua service (backend dan frontend) sudah dihentikan (Ctrl+C) sebelum reset — file database yang masih terbuka tidak aman dihapus."
  warn "Akun serta data default akan di-seed ulang saat aplikasi dijalankan lagi."
  printf 'Lanjutkan? Ketik y untuk menghapus [y/N]: '
  read -r answer || answer=""

  case "$answer" in
    y | Y | yes | YES) ;;
    *)
      info "Dibatalkan. Tidak ada file yang dihapus."
      return 0
      ;;
  esac

  local removed=0
  local file
  for file in "${files[@]}"; do
    if [[ -e "$file" ]]; then
      rm -f -- "$file"
      removed=$((removed + 1))
      info "Dihapus: $file"
    fi
  done

  if ((removed > 0)); then
    info "Database lokal berhasil dihapus. Jalankan './dev.sh all' untuk seed ulang data default."
  else
    warn "Tidak ada file database yang ditemukan di $DB_PATH (tidak ada yang dihapus)."
  fi
}

case "${1:-all}" in
  all)
    preflight_base
    preflight_backend
    run_all
    ;;
  backend)
    preflight_base
    preflight_backend
    run_backend
    ;;
  frontend)
    preflight_base
    run_frontend
    ;;
  reset)
    reset_database
    ;;
  help | -h | --help)
    usage
    ;;
  *)
    warn "Perintah tidak dikenal: $1"
    usage >&2
    exit 2
    ;;
esac
