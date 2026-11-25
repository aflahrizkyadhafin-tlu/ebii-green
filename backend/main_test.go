package main

import (
	"bufio"
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/http/httputil"
	"net/url"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	paho "github.com/eclipse/paho.mqtt.golang"
	mqtt "github.com/mochi-mqtt/server/v2"
	"github.com/mochi-mqtt/server/v2/listeners"
)

const testKey = "0123456789012345678901234567890123456789012345678901234567890123"
const testSecret = "integration-test-private-token-01234567890123456789"

func TestDashboardDeliveryAndRevocation(t *testing.T) {
	var revoked atomic.Bool
	storage := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var input map[string]any
		_ = json.NewDecoder(r.Body).Decode(&input)
		if bearer(r) != testSecret || revoked.Load() || input["key"] != "unit-dashboard-ticket" {
			reply(w, 401, []byte(`{}`))
			return
		}
		if input["action"] == "dashboard.snapshot" {
			payload, _ := json.Marshal(map[string]any{"user": map[string]string{"id": "admin"}, "readings": []any{}, "largeHistory": strings.Repeat("x", maxBody+1000)})
			reply(w, 200, payload)
			return
		}
		reply(w, 200, []byte(`{"authorized":true}`))
	}))
	defer storage.Close()
	app := newApplication(storage.URL, testSecret)
	app.broker = mqtt.New(&mqtt.Options{InlineClient: true})
	if err := app.broker.AddHook(&deviceHook{app: app}, nil); err != nil {
		t.Fatal(err)
	}
	listener := listeners.NewTCP(listeners.Config{ID: "dashboard-test", Address: "127.0.0.1:0"})
	if err := app.broker.AddListener(listener); err != nil {
		t.Fatal(err)
	}
	if err := app.broker.Serve(); err != nil {
		t.Fatal(err)
	}
	defer app.broker.Close()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	go app.dashboardWorker(ctx)
	client := paho.NewClient(paho.NewClientOptions().AddBroker("tcp://" + listener.Address()).SetClientID("dashboard-unit").SetUsername("ebii-dashboard").SetPassword("unit-dashboard-ticket").SetAutoReconnect(false))
	token := client.Connect()
	if !token.WaitTimeout(3*time.Second) || token.Error() != nil {
		t.Fatal("dashboard connect", token.Error())
	}
	defer client.Disconnect(0)
	received := make(chan []byte, 4)
	token = client.Subscribe(dashboardTopic("dashboard-unit"), 0, func(_ paho.Client, message paho.Message) { received <- append([]byte(nil), message.Payload()...) })
	if !token.WaitTimeout(3*time.Second) || token.Error() != nil {
		t.Fatal("dashboard subscribe", token.Error())
	}
	select {
	case payload := <-received:
		if len(payload) <= maxBody || !json.Valid(payload) {
			t.Fatal("large snapshot truncated")
		}
	case <-time.After(3 * time.Second):
		t.Fatal("initial MQTT snapshot missing")
	}
	token = client.Subscribe("ebii/v1/dashboard/#", 0, nil)
	if !token.WaitTimeout(3 * time.Second) {
		t.Fatal("wildcard timeout")
	}
	if code := token.(*paho.SubscribeToken).Result()["ebii/v1/dashboard/#"]; code != 128 {
		t.Fatal("wildcard allowed")
	}
	revoked.Store(true)
	app.requestDashboardUpdate()
	deadline := time.Now().Add(3 * time.Second)
	for client.IsConnected() && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	if client.IsConnected() {
		t.Fatal("revoked dashboard not disconnected")
	}
	select {
	case <-received:
		t.Fatal("data leaked after revocation")
	default:
	}
}

func fakeStorage(t *testing.T) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var input map[string]any
		_ = json.NewDecoder(r.Body).Decode(&input)
		if r.URL.Path == "/api/health" {
			reply(w, 200, []byte(`{"storage":"sqlite"}`))
			return
		}
		if r.URL.Path == "/api/integrations/iot" {
			if bearer(r) != testSecret {
				reply(w, 401, []byte(`{}`))
				return
			}
			if input["action"] == "authenticate" && (input["deviceId"] != "device-a" || input["key"] != testKey) {
				reply(w, 401, []byte(`{}`))
				return
			}
			if input["action"] == "mqtt.authenticate" && (input["clientId"] != "device-a" || input["username"] != "device-a" || input["key"] != testKey) {
				reply(w, 401, []byte(`{}`))
				return
			}
			reply(w, 200, []byte(`{"deviceId":"device-a","pondId":"pond-a","commands":[]}`))
			return
		}
		if bearer(r) != testKey {
			reply(w, 401, []byte(`{"error":"bad device key"}`))
			return
		}
		if input["deviceId"] != "device-a" {
			reply(w, 403, []byte(`{}`))
			return
		}
		if input["note"] == "unavailable" {
			reply(w, 503, []byte(`{"error":"storage down"}`))
			return
		}
		values, _ := input["values"].(map[string]any)
		if r.URL.Path == "/api/telemetry" && values["signalDbm"] != float64(-65) {
			reply(w, 400, []byte(`{"error":"bad metric"}`))
			return
		}
		reply(w, 200, []byte(`{"accepted":true,"inserted":1,"duplicates":0,"pondId":"pond-a"}`))
	}))
}
func TestTopicIsolation(t *testing.T) {
	for _, kind := range []string{"telemetry", "brush/ack", "brush/state"} {
		if !allowedTopic("device-a", topic("device-a", kind), true) {
			t.Fatal(kind)
		}
	}
	for _, name := range []string{"#", "ebii/v1/devices/+/telemetry", topic("device-b", "telemetry"), topic("device-a", "brush/command")} {
		if allowedTopic("device-a", name, true) {
			t.Fatalf("unauthorized write allowed: %s", name)
		}
	}
	for _, name := range []string{"#", "$SYS/#", topic("device-b", "brush/command"), topic("device-a", "telemetry")} {
		if allowedTopic("device-a", name, false) {
			t.Fatalf("unauthorized subscribe allowed: %s", name)
		}
	}
	if validID("a/../b") || validID("a+") || validID("") {
		t.Fatal("invalid device ID accepted")
	}
	if _, err := decode([]byte(`{"deviceId":"device-b"}`), "device-a"); err == nil {
		t.Fatal("payload identity override accepted")
	}
	if _, err := decode([]byte(`[]`), "device-a"); err == nil {
		t.Fatal("array accepted")
	}
}
func TestHTTPAndRealtime(t *testing.T) {
	storage := fakeStorage(t)
	defer storage.Close()
	app := newApplication(storage.URL, testSecret)
	service := httptest.NewServer(app.handler())
	defer service.Close()
	tests := []struct {
		payload, key string
		want         int
	}{
		{`{"deviceId":"device-a","values":{"signalDbm":-65}}`, testKey, 200},
		{`{"deviceId":"device-a","values":{"signalDbm":-65,"do":6.2,"salinity":15,"voltage":220,"current":0.5,"power":99,"energy":125.5,"powerFactor":0.9}}`, testKey, 200},
		{`{"deviceId":"device-a","values":{"signalDbm":-65}}`, "", 401},
		{`{"deviceId":"device-a","values":{"signalDbm":87}}`, testKey, 400},
		{`{"deviceId":"device-a","note":"unavailable"}`, testKey, 503},
		{`[]`, testKey, 400},
		{strings.Repeat("x", maxBody+1), testKey, 413},
	}
	for _, test := range tests {
		request, _ := http.NewRequest(http.MethodPost, service.URL+"/v1/telemetry", strings.NewReader(test.payload))
		request.Header.Set("Authorization", "Bearer "+test.key)
		response, err := http.DefaultClient.Do(request)
		if err != nil {
			t.Fatal(err)
		}
		response.Body.Close()
		if response.StatusCode != test.want {
			t.Fatalf("got %d want %d", response.StatusCode, test.want)
		}
	}
	denied, _ := http.Get(service.URL + "/v1/events?ponds=pond-a")
	denied.Body.Close()
	if denied.StatusCode != 401 {
		t.Fatal("anonymous stream accepted")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	request, _ := http.NewRequestWithContext(ctx, "GET", service.URL+"/v1/events?ponds=pond-a", nil)
	request.Header.Set("Authorization", "Bearer "+testSecret)
	stream, err := http.DefaultClient.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	defer stream.Body.Close()
	reader := bufio.NewReader(stream.Body)
	_, _ = reader.ReadString('\n')
	_, _ = reader.ReadString('\n')
	app.notify([]byte(`{"pondId":"pond-b"}`), "telemetry")
	app.notify([]byte(`{"pondId":"pond-a"}`), "telemetry")
	line, _ := reader.ReadString('\n')
	if line != "event: update\n" {
		t.Fatal("SSE event missing")
	}
	line, _ = reader.ReadString('\n')
	if !strings.Contains(line, "pond-a") || strings.Contains(line, "pond-b") {
		t.Fatal("pond isolation failed")
	}
}
func TestMQTTStorageAcknowledgement(t *testing.T) {
	t.Run("TCP compatibility", func(t *testing.T) { testMQTTStorageAcknowledgement(t, false) })
	t.Run("WSS domain transport", func(t *testing.T) { testMQTTStorageAcknowledgement(t, true) })
}
func testMQTTStorageAcknowledgement(t *testing.T, secureWebsocket bool) {
	storage := fakeStorage(t)
	defer storage.Close()
	app := newApplication(storage.URL, testSecret)
	app.broker = mqtt.New(&mqtt.Options{InlineClient: true})
	if err := app.broker.AddHook(&deviceHook{app: app}, nil); err != nil {
		t.Fatal(err)
	}
	var listener listeners.Listener = listeners.NewTCP(listeners.Config{ID: "test", Address: "127.0.0.1:0"})
	if secureWebsocket {
		binding, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			t.Fatal(err)
		}
		address := binding.Addr().String()
		binding.Close()
		listener = listeners.NewWebsocket(listeners.Config{ID: "test-ws", Address: address})
	}
	if err := app.broker.AddListener(listener); err != nil {
		t.Fatal(err)
	}
	if err := app.broker.Serve(); err != nil {
		t.Fatal(err)
	}
	defer app.broker.Close()
	brokerURL := "tcp://" + listener.Address()
	var tlsConfig *tls.Config
	if secureWebsocket {
		deadline := time.Now().Add(2 * time.Second)
		for {
			connection, err := net.DialTimeout("tcp", listener.Address(), 100*time.Millisecond)
			if err == nil {
				connection.Close()
				break
			}
			if time.Now().After(deadline) {
				t.Fatal("WebSocket listener did not start", err)
			}
			time.Sleep(10 * time.Millisecond)
		}
		target, _ := url.Parse("http://" + listener.Address())
		proxy := httptest.NewTLSServer(httputil.NewSingleHostReverseProxy(target))
		defer proxy.Close()
		roots := x509.NewCertPool()
		roots.AddCert(proxy.Certificate())
		tlsConfig = &tls.Config{RootCAs: roots, MinVersion: tls.VersionTLS12}
		brokerURL = "wss" + strings.TrimPrefix(proxy.URL, "https") + "/mqtt"
	}
	connect := func(key string) paho.Client {
		return paho.NewClient(paho.NewClientOptions().AddBroker(brokerURL).SetTLSConfig(tlsConfig).SetClientID("device-a").SetUsername("device-a").SetPassword(key).SetAutoReconnect(false).SetConnectTimeout(time.Second))
	}
	bad := connect(strings.Repeat("z", 64))
	token := bad.Connect()
	token.WaitTimeout(3 * time.Second)
	if token.Error() == nil {
		bad.Disconnect(0)
		t.Fatal("wrong MQTT password accepted")
	}
	client := connect(testKey)
	token = client.Connect()
	if !token.WaitTimeout(3*time.Second) || token.Error() != nil {
		t.Fatal("valid MQTT connection failed", token.Error())
	}
	defer client.Disconnect(100)
	receipts := make(chan map[string]any, 4)
	token = client.Subscribe(topic("device-a", "telemetry/ack"), 1, func(_ paho.Client, message paho.Message) {
		var receipt map[string]any
		_ = json.Unmarshal(message.Payload(), &receipt)
		receipts <- receipt
	})
	if !token.WaitTimeout(3*time.Second) || token.Error() != nil {
		t.Fatal("ACK subscription failed")
	}
	for _, test := range []struct {
		payload  string
		accepted bool
	}{
		{`{"deviceId":"device-a","timestamp":"2026-10-09T00:00:00Z","values":{"signalDbm":-65}}`, true},
		{`{"deviceId":"device-a","timestamp":"2026-10-10T00:00:00Z","values":{"signalDbm":-65,"do":6.2,"salinity":15,"voltage":220,"current":0.5,"power":99,"energy":125.5,"powerFactor":0.9}}`, true},
		{`{"timestamp":"2026-10-05T00:00:00Z","values":{"signalDbm":-65}}`, true},
		{`{"deviceId":"device-b","values":{"signalDbm":-65}}`, false},
		{`{"note":"unavailable","values":{"signalDbm":-65}}`, false},
	} {
		_ = client.Publish(topic("device-a", "telemetry"), 1, false, test.payload)
		select {
		case receipt := <-receipts:
			if receipt["accepted"] != test.accepted {
				t.Fatalf("incorrect application receipt: %v", receipt)
			}
			if test.accepted && (receipt["httpStatus"] != float64(200) || receipt["inserted"] != float64(1) || receipt["duplicates"] != float64(0)) {
				t.Fatalf("storage result missing from ACK: %v", receipt)
			}
		case <-time.After(3 * time.Second):
			t.Fatal("MQTT application ACK missing")
		}
	}
}
func TestUnavailableUpstream(t *testing.T) {
	app := newApplication("http://127.0.0.1:1", testSecret)
	service := httptest.NewServer(app.handler())
	defer service.Close()
	request, _ := http.NewRequest("POST", service.URL+"/v1/telemetry", strings.NewReader(`{"deviceId":"device-a","values":{"signalDbm":-65}}`))
	request.Header.Set("Authorization", "Bearer "+testKey)
	response, err := http.DefaultClient.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	body, _ := io.ReadAll(response.Body)
	if response.StatusCode != 503 || strings.Contains(string(body), "accepted\":true") {
		t.Fatal("unavailable database reported success")
	}
}
