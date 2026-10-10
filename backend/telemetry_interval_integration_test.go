package main

import (
	"bytes"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"os"
	"testing"
	"time"

	paho "github.com/eclipse/paho.mqtt.golang"
)

// Real 30-second intervals; no clock simulation and no production database writes.
func TestIntegrationThirtySecondTelemetry(t *testing.T) {
	base, brokerURL := os.Getenv("EBII_E2E_HTTP"), os.Getenv("EBII_E2E_MQTT")
	if base == "" || brokerURL == "" {
		t.Skip("supply isolated loopback QA endpoints; this test takes 60 seconds")
	}
	for _, address := range []string{base, brokerURL} {
		parsed, err := url.Parse(address)
		if err != nil || (parsed.Hostname() != "127.0.0.1" && parsed.Hostname() != "localhost") {
			t.Fatal("interval test writes are restricted to loopback QA")
		}
	}
	checks := 0
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar, Timeout: 10 * time.Second}
	call := func(method, path, key string, input any) map[string]any {
		t.Helper()
		encoded, err := json.Marshal(input)
		if err != nil {
			t.Fatal(err)
		}
		request, _ := http.NewRequest(method, base+path, bytes.NewReader(encoded))
		request.Header.Set("Content-Type", "application/json")
		if key != "" {
			request.Header.Set("Authorization", "Bearer "+key)
		}
		response, err := client.Do(request)
		if err != nil {
			t.Fatal(err)
		}
		defer response.Body.Close()
		var result map[string]any
		if json.NewDecoder(response.Body).Decode(&result) != nil || response.StatusCode != 200 {
			t.Fatalf("interval request failed: %s %s HTTP %d", method, path, response.StatusCode)
		}
		checks++
		return result
	}
	call("POST", "/api/auth", "", map[string]string{"phoneNumber": "081234560001", "password": "Admin123!"})
	register := func(name string) (string, string) {
		device := call("POST", "/api/operations", "", map[string]any{
			"action": "device.save", "pondId": "pond-001", "kind": "water", "name": name,
			"enabled": true, "brushEnabled": false, "staleAfterSeconds": 120, "offlineAfterSeconds": 600,
		})["result"].(map[string]any)
		return device["id"].(string), device["apiKey"].(string)
	}
	httpID, httpKey := register("Virtual logger HTTP 30s QA")
	mqttID, mqttKey := register("Virtual logger MQTT 30s QA")
	roots := x509.NewCertPool()
	if !roots.AppendCertsFromPEM(callCA(t, base)) {
		t.Fatal("QA MQTT CA missing")
	}
	checks++
	options := paho.NewClientOptions().AddBroker(brokerURL).SetClientID(mqttID).SetUsername(mqttID).
		SetPassword(mqttKey).SetAutoReconnect(false).SetConnectTimeout(3 * time.Second)
	options.SetTLSConfig(&tls.Config{RootCAs: roots, ServerName: "ebii.sivia.web.id", MinVersion: tls.VersionTLS12})
	mqttClient := paho.NewClient(options)
	token := mqttClient.Connect()
	if !token.WaitTimeout(5*time.Second) || token.Error() != nil {
		t.Fatal("QA MQTT connection failed", token.Error())
	}
	checks++
	defer mqttClient.Disconnect(100)
	receipts := make(chan map[string]any, 8)
	token = mqttClient.Subscribe(topic(mqttID, "telemetry/ack"), 1, func(_ paho.Client, message paho.Message) {
		var receipt map[string]any
		if json.Unmarshal(message.Payload(), &receipt) == nil {
			select {
			case receipts <- receipt:
			default:
			}
		}
	})
	if !token.WaitTimeout(5*time.Second) || token.Error() != nil {
		t.Fatal("QA MQTT ACK subscription failed", token.Error())
	}
	checks++
	values := map[string]float64{"signalDbm": -65, "temperature": 28.5, "ph": 7.4, "ammonia": 0.12, "nitrate": 15, "nitrite": 0.08,
		"do": 6.2, "salinity": 15, "voltage": 220, "current": 0.5, "power": 99, "energy": 125.5, "powerFactor": 0.9}
	publish := func(payload []byte, timestamp string, inserted, duplicates float64) {
		t.Helper()
		token := mqttClient.Publish(topic(mqttID, "telemetry"), 1, false, payload)
		if !token.WaitTimeout(5*time.Second) || token.Error() != nil {
			t.Fatal("QA MQTT publish failed", token.Error())
		}
		select {
		case receipt := <-receipts:
			if receipt["accepted"] != true || receipt["httpStatus"] != float64(200) || receipt["inserted"] != inserted || receipt["duplicates"] != duplicates || receipt["timestamp"] != timestamp {
				t.Fatal("Incorrect MQTT application storage ACK")
			}
			checks++
		case <-time.After(5 * time.Second):
			t.Fatal("QA MQTT application storage ACK missing")
		}
	}
	start := time.Now().UTC().Truncate(time.Millisecond)
	var lastHTTP map[string]any
	var lastMQTT []byte
	for round := 0; round < 3; round++ {
		measurement := start.Add(time.Duration(round) * 30 * time.Second)
		if round > 0 {
			t.Logf("Waiting until sampling tick T+%d seconds for both HTTP and MQTT.", round*30)
			time.Sleep(time.Until(measurement))
		}
		lastHTTP = map[string]any{"deviceId": httpID, "timestamp": measurement.Format(time.RFC3339Nano), "values": values}
		receipt := call("POST", "/api/iot/telemetry", httpKey, lastHTTP)
		if receipt["accepted"] != true || receipt["inserted"] != float64(1) || receipt["duplicates"] != float64(0) {
			t.Fatal("Incorrect HTTP storage receipt at a 30-second sampling tick")
		}
		checks++
		lastMQTT, _ = json.Marshal(map[string]any{"deviceId": mqttID, "timestamp": measurement.Format(time.RFC3339Nano), "values": values})
		publish(lastMQTT, measurement.Format(time.RFC3339Nano), 1, 0)
		t.Logf("Stored both virtual logger frames at T+%d seconds.", round*30)
	}
	duplicate := call("POST", "/api/iot/telemetry", httpKey, lastHTTP)
	if duplicate["accepted"] != true || duplicate["inserted"] != float64(0) || duplicate["duplicates"] != float64(1) {
		t.Fatal("HTTP retry inserted a duplicate frame")
	}
	checks++
	publish(lastMQTT, start.Add(time.Minute).Format(time.RFC3339Nano), 0, 1)
	snapshot := call("GET", "/api/operations", "", nil)
	for _, id := range []string{httpID, mqttID} {
		rows := make(map[int64]map[string]any)
		for _, raw := range snapshot["readings"].([]any) {
			row := raw.(map[string]any)
			if row["deviceId"] != id {
				continue
			}
			measured, err := time.Parse(time.RFC3339Nano, row["timestamp"].(string))
			if err != nil {
				t.Fatal("Stored measurement timestamp invalid")
			}
			received, err := time.Parse(time.RFC3339Nano, row["receivedAt"].(string))
			if err != nil || received.Before(measured) || received.Sub(measured) > 10*time.Second || row["source"] != "device" {
				t.Fatal("Receipt time or device source incorrect")
			}
			checks++
			rows[measured.UnixMilli()] = row["values"].(map[string]any)
		}
		if len(rows) != 3 {
			t.Fatal("Expected exactly three persisted 30-second frames per logger, including after retries")
		}
		checks++
		for round := 0; round < 3; round++ {
			stored, ok := rows[start.Add(time.Duration(round)*30*time.Second).UnixMilli()]
			if !ok {
				t.Fatal("30-second measurement interval changed in persisted history")
			}
			for metric, expected := range values {
				if stored[metric] != expected {
					t.Fatalf("Stored parameter does not match real input: %s", metric)
				}
			}
			checks++
		}
		for _, raw := range snapshot["alarms"].([]any) {
			alarm := raw.(map[string]any)
			if alarm["deviceId"] == id && alarm["active"] == true && (alarm["code"] == "stale" || alarm["code"] == "offline") {
				t.Fatal("Regular 30-second deliveries produced a false connection alarm")
			}
		}
		checks++
	}
	call("DELETE", "/api/auth", "", nil)
	transport, _ := url.Parse(brokerURL)
	t.Logf("PASS %d interval checks: HTTP and MQTT %s, T+0/30/60 real send times, water sensors including DO/salinity and energy meter, SQLite history, receipt time, duplicate retries, and no false stale/offline alarms.", checks, transport.Scheme)
}
