#!/bin/sh
set -eu
umask 077
configuration=${EBII_IOT_CONFIG_DIR:-./ebii-config/iot}
domain=${EBII_TLS_DOMAIN:-ebii.sivia.id}
san=${EBII_TLS_SAN:-DNS:${domain}}
mkdir -p "$configuration/tls"
chmod 700 "$configuration" "$configuration/tls"
if [ ! -f "$configuration/ca.key" ]; then
  test ! -f "$configuration/tls/ca.crt"
  openssl req -x509 -newkey rsa:3072 -nodes -days 3650 \
    -keyout "$configuration/ca.key" -out "$configuration/tls/ca.crt" \
    -subj "/CN=EBII MQTT Device CA" \
    -addext "basicConstraints=critical,CA:TRUE" \
    -addext "keyUsage=critical,keyCertSign,cRLSign"
fi
if [ -f "$configuration/tls/server.crt" ] && \
  openssl x509 -checkend 2592000 -noout -in "$configuration/tls/server.crt" && \
  openssl x509 -checkhost "$domain" -noout -in "$configuration/tls/server.crt"; then
  exit 0
fi
certificate_work=$(mktemp -d "$configuration/issue.XXXXXX")
cat >"$certificate_work/tls-server.cnf" <<EOF
basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = ${san}
EOF
openssl req -new -newkey rsa:2048 -nodes \
  -keyout "$certificate_work/server.key" -out "$certificate_work/server.csr" \
  -subj "/CN=${domain}"
openssl x509 -req -in "$certificate_work/server.csr" \
  -CA "$configuration/tls/ca.crt" -CAkey "$configuration/ca.key" \
  -CAcreateserial -CAserial "$configuration/ca.srl" -days 90 \
  -extfile "$certificate_work/tls-server.cnf" \
  -out "$certificate_work/server.crt"
openssl verify -CAfile "$configuration/tls/ca.crt" "$certificate_work/server.crt"
install -m 600 -o 1000 -g 1000 "$certificate_work/server.key" "$configuration/tls/server.key"
install -m 644 -o 1000 -g 1000 "$certificate_work/server.crt" "$configuration/tls/server.crt"
chown 1000:1000 "$configuration/tls" "$configuration/tls/ca.crt"
chmod 644 "$configuration/tls/ca.crt"
# Keep the private issuance directory for recovery; it is never mounted into the service.
