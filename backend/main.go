package main

import (
	"bytes"
	"context"
	"crypto/subtle"
	"crypto/tls"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"sync"
	"syscall"
	"time"

	mqtt "github.com/mochi-mqtt/server/v2"
	"github.com/mochi-mqtt/server/v2/listeners"
	"github.com/mochi-mqtt/server/v2/packets"
)

const maxBody = 100000
const maxSnapshot = 64 * 1024 * 1024

type connectionCredentials struct {
	deviceID, username, key string
	dashboard               bool
}

type command struct {
	ID        string `json:"id"`
	Sequence  int64  `json:"sequence"`
	DeviceID  string `json:"deviceId"`
	PondID    string `json:"pondId"`
	Desired   string `json:"desired"`
	Duration  int    `json:"durationSeconds"`
	CreatedAt string `json:"createdAt"`
	ExpiresAt string `json:"expiresAt"`
}
type update struct {
	PondID string `json:"pondId"`
	Type   string `json:"type"`
}
type application struct {
	frontend, secret, caFile string
	client                   *http.Client
	broker                   *mqtt.Server
	mu                       sync.Mutex
	subscribers              map[chan update]map[string]bool
	keys                     sync.Map // Connection-scoped credentials; discarded on disconnect and never logged.
	dashboardUpdates         chan struct{}
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
func newApplication(frontend, secret string) *application {
	return &application{frontend: strings.TrimRight(frontend, "/"), secret: secret,
		client: &http.Client{Timeout: 15 * time.Second}, subscribers: make(map[chan update]map[string]bool), dashboardUpdates: make(chan struct{}, 1)}
}
func (a *application) call(ctx context.Context, path, token string, data []byte) (int, []byte, error) {
	return a.callLimit(ctx, path, token, data, maxBody)
}
func (a *application) callLimit(ctx context.Context, path, token string, data []byte, limit int64) (int, []byte, error) {
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, a.frontend+path, bytes.NewReader(data))
	if err != nil {
		return 0, nil, err
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Authorization", "Bearer "+token)
	response, err := a.client.Do(request)
	if err != nil {
		return 0, nil, err
	}
	defer response.Body.Close()
	payload, err := io.ReadAll(io.LimitReader(response.Body, limit+1))
	if int64(len(payload)) > limit {
		return 0, nil, errors.New("upstream response too large")
	}
	return response.StatusCode, payload, err
}
func (a *application) integration(ctx context.Context, data any, result any) error {
	encoded, err := json.Marshal(data)
	if err != nil {
		return err
	}
	status, payload, err := a.call(ctx, "/api/integrations/iot", a.secret, encoded)
	if err != nil {
		return err
	}
	if status != http.StatusOK {
		return fmt.Errorf("integration rejected (%d)", status)
	}
	if result != nil {
		return json.Unmarshal(payload, result)
	}
	return nil
}
func (a *application) authenticate(ctx context.Context, id, key string) bool {
	if !validID(id) || len(key) < 12 || len(key) > 200 {
		return false
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	return a.integration(ctx, map[string]string{"action": "authenticate", "deviceId": id, "key": key}, nil) == nil
}
func (a *application) authenticateMQTT(ctx context.Context, clientID, username, key string) (string, bool) {
	if len(clientID) == 0 || len(clientID) > 100 || len(username) == 0 || len(username) > 100 || len(key) < 12 || len(key) > 200 {
		return "", false
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	var device struct {
		DeviceID string `json:"deviceId"`
	}
	err := a.integration(ctx, map[string]string{"action": "mqtt.authenticate", "clientId": clientID, "username": username, "key": key}, &device)
	return device.DeviceID, err == nil && validID(device.DeviceID)
}
func (a *application) credentials(client *mqtt.Client) connectionCredentials {
	stored, _ := a.keys.Load(client)
	value, _ := stored.(connectionCredentials)
	return value
}
func (a *application) key(client *mqtt.Client) string {
	return a.credentials(client).key
}
func dashboardTopic(id string) string { return "ebii/v1/dashboard/" + id + "/snapshot" }
func (a *application) dashboardAuthorized(client *mqtt.Client) bool {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	return a.integration(ctx, map[string]string{"action": "dashboard.authenticate", "clientId": client.ID, "key": a.key(client)}, nil) == nil
}
func (a *application) requestDashboardUpdate() {
	select {
	case a.dashboardUpdates <- struct{}{}:
	default:
	}
}
func (a *application) broadcastDashboards(ctx context.Context) {
	if a.broker == nil {
		return
	}
	a.keys.Range(func(entry, value any) bool {
		client, credentials := entry.(*mqtt.Client), value.(connectionCredentials)
		if !credentials.dashboard || client.Closed() || client.State.Subscriptions.Len() == 0 {
			return true
		}
		request, _ := json.Marshal(map[string]string{"action": "dashboard.snapshot", "clientId": client.ID, "key": credentials.key})
		deadline, cancel := context.WithTimeout(ctx, 10*time.Second)
		// shortcut: full scoped snapshots preserve existing charts/history; use indexed deltas for larger fleets.
		status, payload, err := a.callLimit(deadline, "/api/integrations/iot", a.secret, request, maxSnapshot)
		cancel()
		if err != nil || status != 200 || !json.Valid(payload) {
			_ = a.broker.DisconnectClient(client, packets.ErrNotAuthorized)
			return true
		}
		// No retained history or QoS retry queue containing an old authorization scope.
		_ = a.broker.Publish(dashboardTopic(client.ID), payload, false, 0)
		return true
	})
}
func (a *application) dashboardWorker(ctx context.Context) {
	heartbeat := time.NewTicker(30 * time.Second)
	defer heartbeat.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-heartbeat.C:
			a.broadcastDashboards(ctx)
		case <-a.dashboardUpdates:
			delay := time.NewTimer(250 * time.Millisecond)
			select {
			case <-ctx.Done():
				delay.Stop()
				return
			case <-delay.C:
			}
			// Coalesce concurrent sensor packets instead of sending one full snapshot for each.
			select {
			case <-a.dashboardUpdates:
			default:
			}
			a.broadcastDashboards(ctx)
		}
	}
}
func validID(id string) bool {
	if len(id) == 0 || len(id) > 100 {
		return false
	}
	for _, c := range id {
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '-') {
			return false
		}
	}
	return true
}
func topic(id, kind string) string { return "ebii/v1/devices/" + id + "/" + kind }
func allowedTopic(id, name string, write bool) bool {
	if !validID(id) {
		return false
	}
	if write {
		return name == topic(id, "telemetry") || name == topic(id, "brush/ack") || name == topic(id, "brush/state")
	}
	return name == topic(id, "telemetry/ack") || name == topic(id, "brush/command") || name == topic(id, "brush/report-ack")
}
func decode(payload []byte, id string) (map[string]json.RawMessage, error) {
	if len(payload) > maxBody || len(payload) == 0 {
		return nil, errors.New("payload size invalid")
	}
	var data map[string]json.RawMessage
	if json.Unmarshal(payload, &data) != nil || data == nil {
		return nil, errors.New("JSON object required")
	}
	if existing, ok := data["deviceId"]; ok {
		var supplied string
		if json.Unmarshal(existing, &supplied) != nil || supplied != id {
			return nil, errors.New("device identity mismatch")
		}
	}
	data["deviceId"], _ = json.Marshal(id)
	return data, nil
}
func (a *application) notify(payload []byte, kind string) {
	var stored struct {
		PondID string `json:"pondId"`
	}
	if json.Unmarshal(payload, &stored) != nil || stored.PondID == "" {
		return
	}
	a.requestDashboardUpdate()
	a.mu.Lock()
	defer a.mu.Unlock()
	for channel, ponds := range a.subscribers {
		if ponds[stored.PondID] {
			select {
			case channel <- update{stored.PondID, kind}:
			default:
			}
		}
	}
}
func (a *application) submit(ctx context.Context, kind, id, key string, payload []byte) (int, []byte, error) {
	if !validID(id) {
		return 400, []byte(`{"error":"deviceId invalid"}`), nil
	}
	data, err := decode(payload, id)
	if err != nil {
		return 400, []byte(`{"error":"Invalid JSON or device identity"}`), nil
	}
	path := "/api/telemetry"
	if kind != "telemetry" {
		path = "/api/brush/report"
		data["acknowledgement"], _ = json.Marshal(kind == "brush/ack")
	}
	encoded, _ := json.Marshal(data)
	status, response, err := a.call(ctx, path, key, encoded)
	if err == nil && status >= 200 && status < 300 {
		a.notify(response, kind)
	}
	return status, response, err
}

type deviceHook struct {
	mqtt.HookBase
	app *application
}

func (h *deviceHook) ID() string { return "ebii-device-auth-and-storage" }
func (h *deviceHook) Provides(value byte) bool {
	return value == mqtt.OnConnectAuthenticate || value == mqtt.OnACLCheck || value == mqtt.OnPublish || value == mqtt.OnDisconnect || value == mqtt.OnSubscribed
}
func (h *deviceHook) OnConnectAuthenticate(client *mqtt.Client, packet packets.Packet) bool {
	key := string(packet.Connect.Password)
	username := string(client.Properties.Username)
	if packet.Connect.WillFlag {
		return false
	}
	if username == "ebii-dashboard" {
		if !strings.HasPrefix(client.ID, "dashboard-") || len(key) > 1000 {
			return false
		}
		h.app.keys.Store(client, connectionCredentials{username: username, key: key, dashboard: true})
		if !h.app.dashboardAuthorized(client) {
			h.app.keys.Delete(client)
			return false
		}
		return true
	}
	id, authorized := h.app.authenticateMQTT(context.Background(), client.ID, username, key)
	if !authorized {
		return false
	}
	h.app.keys.Store(client, connectionCredentials{deviceID: id, username: username, key: key})
	return true
}
func (h *deviceHook) OnSubscribed(client *mqtt.Client, _ packets.Packet, codes []byte) {
	if h.app.credentials(client).dashboard {
		for _, code := range codes {
			if code <= 1 {
				h.app.requestDashboardUpdate()
				break
			}
		}
	}
}
func (h *deviceHook) OnDisconnect(client *mqtt.Client, _ error, _ bool) { h.app.keys.Delete(client) }
func (h *deviceHook) OnACLCheck(client *mqtt.Client, name string, write bool) bool {
	if client.Net.Inline {
		return true
	}
	credentials := h.app.credentials(client)
	if credentials.dashboard {
		return !write && name == dashboardTopic(client.ID) && h.app.dashboardAuthorized(client)
	}
	if !allowedTopic(credentials.deviceID, name, write) {
		return false
	}
	id, authorized := h.app.authenticateMQTT(context.Background(), client.ID, credentials.username, credentials.key)
	return authorized && id == credentials.deviceID
}
func (h *deviceHook) OnPublish(client *mqtt.Client, packet packets.Packet) (packets.Packet, error) {
	if client.Net.Inline {
		return packet, nil
	}
	id := h.app.credentials(client).deviceID
	if packet.FixedHeader.Retain || !allowedTopic(id, packet.TopicName, true) {
		return packet, packets.ErrNotAuthorized
	}
	kind := strings.TrimPrefix(packet.TopicName, topic(id, ""))
	status, response, err := h.app.submit(context.Background(), kind, id, h.app.key(client), packet.Payload)
	if err != nil {
		status = 503
		response = []byte(`{"error":"Storage unavailable; retry with the same measurement timestamp"}`)
	}
	ackTopic := "telemetry/ack"
	if kind != "telemetry" {
		ackTopic = "brush/report-ack"
	}
	// A transport PUBACK is not a storage receipt. Devices must wait for this application ACK.
	var result map[string]any
	if json.Unmarshal(response, &result) != nil {
		result = map[string]any{"error": "Invalid storage response"}
	}
	result["httpStatus"] = status
	result["accepted"] = status >= 200 && status < 300
	if data, err := decode(packet.Payload, id); err == nil {
		for _, key := range []string{"timestamp", "commandId"} {
			if value, ok := data[key]; ok {
				result[key] = value
			}
		}
	}
	ack, _ := json.Marshal(result)
	if err := h.app.broker.Publish(topic(id, ackTopic), ack, false, 1); err != nil {
		slog.Warn("application ack publish failed", "device", id)
	}
	if status < 200 || status >= 300 {
		return packet, packets.ErrImplementationSpecificError
	}
	return packet, nil
}
func bearer(request *http.Request) string {
	return strings.TrimPrefix(request.Header.Get("Authorization"), "Bearer ")
}
func (a *application) trusted(request *http.Request) bool {
	actual := bearer(request)
	return len(a.secret) >= 32 && len(actual) == len(a.secret) && subtle.ConstantTimeCompare([]byte(actual), []byte(a.secret)) == 1
}
func reply(writer http.ResponseWriter, status int, payload []byte) {
	writer.Header().Set("Content-Type", "application/json")
	writer.Header().Set("Cache-Control", "no-store")
	writer.WriteHeader(status)
	_, _ = writer.Write(payload)
}
func (a *application) dataHTTP(kind string) http.HandlerFunc {
	return func(writer http.ResponseWriter, request *http.Request) {
		payload, err := io.ReadAll(http.MaxBytesReader(writer, request.Body, maxBody))
		if err != nil {
			reply(writer, 413, []byte(`{"error":"Maximum body size is 100 KB"}`))
			return
		}
		var identity struct {
			DeviceID string `json:"deviceId"`
		}
		if json.Unmarshal(payload, &identity) != nil {
			reply(writer, 400, []byte(`{"error":"Invalid JSON"}`))
			return
		}
		key := bearer(request)
		if len(key) < 12 || len(key) > 200 {
			reply(writer, 401, []byte(`{"error":"Device API key required"}`))
			return
		}
		status, response, err := a.submit(request.Context(), kind, identity.DeviceID, key, payload)
		if err != nil {
			reply(writer, 503, []byte(`{"error":"Storage unavailable; retry with the same timestamp"}`))
			return
		}
		reply(writer, status, response)
	}
}
func (a *application) pending(ctx context.Context) ([]command, error) {
	var response struct {
		Commands []command `json:"commands"`
	}
	err := a.integration(ctx, map[string]string{"action": "pending"}, &response)
	return response.Commands, err
}
func (a *application) sent(ctx context.Context, item command) {
	if a.integration(ctx, map[string]string{"action": "published", "id": item.ID}, nil) != nil {
		slog.Warn("command receipt update failed", "command", item.ID)
	}
	payload, _ := json.Marshal(map[string]string{"pondId": item.PondID})
	a.notify(payload, "brush/command")
}
func (a *application) commandsHTTP(writer http.ResponseWriter, request *http.Request) {
	id, key := request.URL.Query().Get("deviceId"), bearer(request)
	if !a.authenticate(request.Context(), id, key) {
		reply(writer, 401, []byte(`{"error":"Device authentication failed"}`))
		return
	}
	pending, err := a.pending(request.Context())
	if err != nil {
		reply(writer, 503, []byte(`{"error":"Command storage unavailable"}`))
		return
	}
	own := make([]command, 0)
	for _, item := range pending {
		if item.DeviceID == id {
			own = append(own, item)
			a.sent(request.Context(), item)
		}
	}
	encoded, _ := json.Marshal(map[string]any{"commands": own})
	reply(writer, 200, encoded)
}
func (a *application) events(writer http.ResponseWriter, request *http.Request) {
	if !a.trusted(request) {
		reply(writer, 401, []byte(`{"error":"Integration authentication required"}`))
		return
	}
	flusher, ok := writer.(http.Flusher)
	if !ok {
		http.Error(writer, "Streaming unavailable", 500)
		return
	}
	ponds := map[string]bool{}
	for _, id := range strings.Split(request.URL.Query().Get("ponds"), ",") {
		if validID(id) {
			ponds[id] = true
		}
	}
	events := make(chan update, 16)
	a.mu.Lock()
	a.subscribers[events] = ponds
	a.mu.Unlock()
	defer func() { a.mu.Lock(); delete(a.subscribers, events); a.mu.Unlock() }()
	writer.Header().Set("Content-Type", "text/event-stream")
	writer.Header().Set("Cache-Control", "no-store, no-transform")
	writer.Header().Set("X-Accel-Buffering", "no")
	_, _ = io.WriteString(writer, ": connected\n\n")
	flusher.Flush()
	heartbeat := time.NewTicker(10 * time.Second)
	defer heartbeat.Stop()
	deadline := time.NewTimer(40 * time.Second)
	defer deadline.Stop() // Reauthenticate web sessions and pond assignment on every reconnect.
	for {
		select {
		case event := <-events:
			encoded, _ := json.Marshal(event)
			if _, err := fmt.Fprintf(writer, "event: update\ndata: %s\n\n", encoded); err != nil {
				return
			}
			flusher.Flush()
		case <-heartbeat.C:
			if _, err := io.WriteString(writer, ": heartbeat\n\n"); err != nil {
				return
			}
			flusher.Flush()
		case <-deadline.C:
			return
		case <-request.Context().Done():
			return
		}
	}
}
func (a *application) handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /v1/telemetry", a.dataHTTP("telemetry"))
	mux.HandleFunc("POST /v1/brush/state", a.dataHTTP("brush/state"))
	mux.HandleFunc("POST /v1/brush/ack", a.dataHTTP("brush/ack"))
	mux.HandleFunc("GET /v1/brush/commands", a.commandsHTTP)
	mux.HandleFunc("GET /v1/events", a.events)
	mux.HandleFunc("GET /v1/certificate", func(writer http.ResponseWriter, request *http.Request) {
		pem, err := os.ReadFile(a.caFile)
		if err != nil {
			http.Error(writer, "CA unavailable", 503)
			return
		}
		writer.Header().Set("Content-Type", "application/x-pem-file")
		_, _ = writer.Write(pem)
	})
	mux.HandleFunc("GET /v1/health", func(writer http.ResponseWriter, request *http.Request) {
		ctx, cancel := context.WithTimeout(request.Context(), 2*time.Second)
		defer cancel()
		upstream, err := http.NewRequestWithContext(ctx, http.MethodGet, a.frontend+"/api/health", nil)
		if err != nil {
			reply(writer, 503, []byte(`{"status":"unavailable"}`))
			return
		}
		response, err := a.client.Do(upstream)
		if err != nil {
			reply(writer, 503, []byte(`{"status":"storage_unavailable"}`))
			return
		}
		defer response.Body.Close()
		if response.StatusCode != 200 {
			reply(writer, 503, []byte(`{"status":"storage_unavailable"}`))
			return
		}
		reply(writer, 200, []byte(`{"status":"ok","service":"ebii-iot-go","protocols":["mqtt","http"],"storage":"existing-sqlite"}`))
	})
	return mux
}
func (a *application) worker(ctx context.Context) {
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			items, err := a.pending(ctx)
			if err != nil {
				slog.Warn("command storage not ready")
				continue
			}
			for _, item := range items {
				expires, err := time.Parse(time.RFC3339Nano, item.ExpiresAt)
				if err != nil || !time.Now().Before(expires) {
					continue
				}
				var client *mqtt.Client
				a.keys.Range(func(entry, value any) bool {
					credentials := value.(connectionCredentials)
					candidate := entry.(*mqtt.Client)
					if credentials.dashboard || credentials.deviceID != item.DeviceID || candidate.Closed() {
						return true
					}
					id, authorized := a.authenticateMQTT(ctx, candidate.ID, credentials.username, credentials.key)
					if !authorized || id != item.DeviceID {
						_ = a.broker.DisconnectClient(candidate, packets.ErrNotAuthorized)
						return true
					}
					client = candidate
					return false
				})
				if client == nil || client.Closed() {
					continue
				}
				// Never retain actuator commands. Firmware checks sequence, command ID, expiry, and the ON lease.
				encoded, _ := json.Marshal(item)
				if err := a.broker.Publish(topic(item.DeviceID, "brush/command"), encoded, false, 1); err != nil {
					slog.Warn("brush command publish failed", "command", item.ID)
					continue
				}
				a.sent(ctx, item)
			}
		}
	}
}
func main() {
	if len(os.Args) == 2 && os.Args[1] == "healthcheck" {
		client := http.Client{Timeout: 3 * time.Second}
		response, err := client.Get("http://127.0.0.1:8080/v1/health")
		if err != nil {
			os.Exit(1)
		}
		response.Body.Close()
		if response.StatusCode != 200 {
			os.Exit(1)
		}
		return
	}
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelWarn,
		ReplaceAttr: func(_ []string, value slog.Attr) slog.Attr {
			if value.Key == "packet" {
				return slog.String("packet", "[redacted]")
			}
			return value
		},
	})))
	secret := os.Getenv("EBII_IOT_INTERNAL_TOKEN")
	if secret == "" {
		value, err := os.ReadFile(os.Getenv("EBII_IOT_INTERNAL_TOKEN_FILE"))
		if err == nil {
			secret = strings.TrimSpace(string(value))
		}
	}
	if len(secret) < 32 {
		slog.Error("EBII_IOT_INTERNAL_TOKEN must contain at least 32 characters")
		os.Exit(1)
	}
	app := newApplication(env("EBII_FRONTEND_URL", "http://frontend:3000"), secret)
	app.caFile = env("EBII_TLS_CA", "/tls/ca.crt")
	capabilities := mqtt.NewDefaultServerCapabilities()
	capabilities.MaximumClients = 500
	capabilities.MaximumPacketSize = maxBody + 1024
	capabilities.MaximumSessionExpiryInterval = 0
	capabilities.MaximumQos = 1
	capabilities.MaximumClientWritesPending = 32
	capabilities.MaximumInflight = 64
	capabilities.ReceiveMaximum = 32
	app.broker = mqtt.New(&mqtt.Options{InlineClient: true, Capabilities: capabilities, Logger: slog.Default()})
	if err := app.broker.AddHook(&deviceHook{app: app}, nil); err != nil {
		slog.Error("MQTT hook initialization failed")
		os.Exit(1)
	}
	address := env("EBII_MQTT_ADDR", ":8883")
	config := listeners.Config{ID: "ebii-mqtt", Address: address}
	if os.Getenv("EBII_TEST_PLAIN_MQTT") == "true" {
		host, _, err := net.SplitHostPort(address)
		if err != nil || (host != "127.0.0.1" && host != "::1") {
			slog.Error("Plain MQTT is restricted to loopback tests")
			os.Exit(1)
		}
	} else {
		cert, key := env("EBII_TLS_CERT", "/tls/server.crt"), env("EBII_TLS_KEY", "/tls/server.key")
		if _, err := tls.LoadX509KeyPair(cert, key); err != nil {
			slog.Error("MQTT TLS certificate not readable")
			os.Exit(1)
		}
		config.TLSConfig = &tls.Config{MinVersion: tls.VersionTLS12, GetCertificate: func(*tls.ClientHelloInfo) (*tls.Certificate, error) {
			certificate, err := tls.LoadX509KeyPair(cert, key)
			return &certificate, err
		}}
	}
	if err := app.broker.AddListener(listeners.NewTCP(config)); err != nil {
		slog.Error("MQTT listener initialization failed", "error", err)
		os.Exit(1)
	}
	// Internal-only WebSocket listener; public TLS terminates at the web domain.
	if address := os.Getenv("EBII_MQTT_WS_ADDR"); address != "" {
		if err := app.broker.AddListener(listeners.NewWebsocket(listeners.Config{ID: "ebii-mqtt-ws", Address: address})); err != nil {
			slog.Error("MQTT WebSocket listener initialization failed", "error", err)
			os.Exit(1)
		}
	}
	if err := app.broker.Serve(); err != nil {
		slog.Error("MQTT startup failed")
		os.Exit(1)
	}
	ctx, cancel := signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)
	defer cancel()
	go app.worker(ctx)
	go app.dashboardWorker(ctx)
	server := &http.Server{Addr: env("EBII_HTTP_ADDR", ":8080"), Handler: app.handler(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 20 * time.Second, WriteTimeout: 50 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16 * 1024}
	go func() {
		if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("HTTP service failed", "error", err)
			cancel()
		}
	}()
	<-ctx.Done()
	shutdown, stop := context.WithTimeout(context.Background(), 5*time.Second)
	defer stop()
	_ = server.Shutdown(shutdown)
	_ = app.broker.Close()
}
