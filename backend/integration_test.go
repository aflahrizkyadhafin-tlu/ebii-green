package main

import (
	"bufio"
	"bytes"
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	paho "github.com/eclipse/paho.mqtt.golang"
)

// All writes in this suite require explicitly supplied loopback QA targets.
func TestIntegration(t *testing.T) {
	base, brokerURL := os.Getenv("EBII_E2E_HTTP"), os.Getenv("EBII_E2E_MQTT")
	if base == "" || brokerURL == "" {
		t.Skip("supply isolated loopback QA endpoints")
	}
	for _, address := range []string{base, brokerURL} {
		parsed, err := url.Parse(address)
		if err != nil || (parsed.Hostname() != "127.0.0.1" && parsed.Hostname() != "localhost") {
			t.Fatal("integration writes are restricted to loopback")
		}
	}
	checks := 0
	lookup := func(rows any, id string) map[string]any {
		t.Helper()
		for _, row := range rows.([]any) {
			record := row.(map[string]any)
			if record["id"] == id {
				return record
			}
		}
		t.Fatalf("expected virtual QA record %s is missing", id)
		return nil
	}
	call := func(client *http.Client, method, path, key string, input any, want int) map[string]any {
		t.Helper()
		encoded, _ := json.Marshal(input)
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
		_ = json.NewDecoder(response.Body).Decode(&result)
		if response.StatusCode != want {
			t.Fatalf("%s %s returned %d not %d: %v", method, path, response.StatusCode, want, result["error"])
		}
		checks++
		return result
	}
	session := func(phone, password string) *http.Client {
		jar, _ := cookiejar.New(nil)
		client := &http.Client{Jar: jar, Timeout: 10 * time.Second}
		call(client, "POST", "/api/auth", "", map[string]string{"phoneNumber": phone, "password": password}, 200)
		return client
	}
	admin, farmer := session("081234560001", "Admin123!"), session("081234560002", "Budi123!")
	partnerID := lookup(call(admin, "GET", "/api/operations", "", nil, 200)["ponds"], "pond-001")["partnerId"]
	tag := time.Now().Format("20060102150405.000000000")
	device := call(admin, "POST", "/api/operations", "", map[string]any{"action": "device.save", "pondId": "pond-001", "kind": "water", "name": "Virtual MQTT + HTTP + Brush QA", "enabled": true, "brushEnabled": true,
		"mqttClientId": "logger_" + tag, "mqttUsername": "field." + tag, "password": "FieldLogger123!"}, 200)["result"].(map[string]any)
	id, key := device["id"].(string), device["apiKey"].(string)
	ca := callCA(t, base)
	roots := x509.NewCertPool()
	if !roots.AppendCertsFromPEM(ca) {
		t.Fatal("CA missing")
	}
	checks++
	options := paho.NewClientOptions().AddBroker(brokerURL).SetClientID(device["clientId"].(string)).SetUsername(device["username"].(string)).SetPassword(key).SetAutoReconnect(false).SetConnectTimeout(3 * time.Second)
	options.SetTLSConfig(&tls.Config{RootCAs: roots, ServerName: "ebii.sivia.web.id", MinVersion: tls.VersionTLS12})
	mqttClient := paho.NewClient(options)
	token := mqttClient.Connect()
	if !token.WaitTimeout(5*time.Second) || token.Error() != nil {
		t.Fatal("MQTT connection failed", token.Error())
	}
	checks++
	defer mqttClient.Disconnect(100)
	receipts := make(chan map[string]any, 16)
	commands := make(chan command, 16)
	token = mqttClient.Subscribe(topic(id, "telemetry/ack"), 1, func(_ paho.Client, message paho.Message) {
		var value map[string]any
		_ = json.Unmarshal(message.Payload(), &value)
		receipts <- value
	})
	if !token.WaitTimeout(5*time.Second) || token.Error() != nil {
		t.Fatal("telemetry ACK subscribe failed")
	}
	checks++
	token = mqttClient.Subscribe(topic(id, "brush/command"), 1, func(_ paho.Client, message paho.Message) {
		var item command
		_ = json.Unmarshal(message.Payload(), &item)
		commands <- item
	})
	if !token.WaitTimeout(5*time.Second) || token.Error() != nil {
		t.Fatal("brush subscribe failed")
	}
	checks++
	token = mqttClient.Subscribe("ebii/v1/devices/+/brush/command", 1, nil)
	if !token.WaitTimeout(5 * time.Second) {
		t.Fatal("ACL subscribe did not complete")
	}
	if granted, ok := token.(*paho.SubscribeToken).Result()["ebii/v1/devices/+/brush/command"]; ok && granted != 128 {
		t.Fatal("wildcard command access granted")
	}
	checks++
	timestamp := func() string { return time.Now().UTC().Format(time.RFC3339Nano) }
	values := map[string]any{"signalDbm": -65, "temperature": 28.5, "ph": 7.4, "ammonia": 0.12, "nitrate": 15, "nitrite": 0.08}
	payload, _ := json.Marshal(map[string]any{"timestamp": timestamp(), "values": values})
	for index := 0; index < 2; index++ {
		mqttClient.Publish(topic(id, "telemetry"), 1, false, payload)
		select {
		case receipt := <-receipts:
			if receipt["accepted"] != true || receipt["inserted"] != float64(1-index) {
				t.Fatalf("MQTT ingest/dedup receipt incorrect: %v", receipt)
			}
			checks++
		case <-time.After(5 * time.Second):
			t.Fatal("storage application ACK missing")
		}
	}
	snapshot := call(farmer, "GET", "/api/operations", "", nil, 200)
	stored := snapshot["readings"].([]any)
	found := false
	for _, raw := range stored {
		row := raw.(map[string]any)
		if row["deviceId"] == id {
			found = row["values"].(map[string]any)["signalDbm"] == float64(-65)
		}
	}
	if !found {
		t.Fatal("MQTT dBm missing from farmer database snapshot")
	}
	checks++
	call(farmer, "POST", "/api/brush", "", map[string]any{"deviceId": id, "desired": "ON", "durationSeconds": 10}, 409)
	call(admin, "POST", "/api/iot/telemetry", key, map[string]any{"deviceId": id, "timestamp": timestamp(), "values": values}, 200)
	call(admin, "POST", "/api/iot/telemetry", key, map[string]any{"deviceId": id, "timestamp": timestamp(), "values": map[string]any{"ph": 15}}, 400)
	call(admin, "POST", "/api/iot/telemetry", "invalid", map[string]any{"deviceId": id, "timestamp": timestamp(), "values": values}, 401)
	call(admin, "POST", "/api/integrations/iot", "", map[string]string{"action": "pending"}, 401)
	call(admin, "POST", "/api/iot/brush", key, map[string]any{"deviceId": id, "state": "OFF", "timestamp": timestamp(), "acknowledgement": false}, 200)
	on := call(farmer, "POST", "/api/brush", "", map[string]any{"deviceId": id, "desired": "ON", "durationSeconds": 10}, 202)["command"].(map[string]any)
	call(admin, "POST", "/api/brush", "", map[string]any{"deviceId": id, "desired": "ON", "durationSeconds": 10}, 409)
	awaitCommand := func(expected string) command {
		t.Helper()
		limit := time.NewTimer(7 * time.Second)
		defer limit.Stop()
		for {
			select {
			case item := <-commands:
				if item.ID == expected {
					checks++
					return item
				}
			case <-limit.C:
				t.Fatal("brush MQTT command missing")
			}
		}
	}
	first := awaitCommand(on["id"].(string))
	if first.Desired != "ON" || first.Duration != 10 {
		t.Fatal("command contract wrong")
	}
	checks++
	ackPayload, _ := json.Marshal(map[string]any{"commandId": first.ID, "success": true, "state": "ON", "timestamp": timestamp()})
	reportAck := make(chan map[string]any, 8)
	token = mqttClient.Subscribe(topic(id, "brush/report-ack"), 1, func(_ paho.Client, message paho.Message) {
		var value map[string]any
		_ = json.Unmarshal(message.Payload(), &value)
		reportAck <- value
	})
	if !token.WaitTimeout(5*time.Second) || token.Error() != nil {
		t.Fatal("brush ACK subscribe failed")
	}
	mqttClient.Publish(topic(id, "brush/ack"), 1, false, ackPayload)
	select {
	case value := <-reportAck:
		if value["accepted"] != true {
			t.Fatal("MQTT brush acknowledgement rejected")
		}
		checks++
	case <-time.After(5 * time.Second):
		t.Fatal("brush report application ACK missing")
	}
	brush := call(farmer, "GET", "/api/brush", "", nil, 200)
	if lookup(brush["devices"], id)["state"] != "ON" || lookup(brush["commands"], first.ID)["status"] != "confirmed" {
		t.Fatal("reported brush status does not match device ACK")
	}
	checks++
	second := call(farmer, "POST", "/api/brush", "", map[string]any{"deviceId": id, "desired": "ON", "durationSeconds": 5}, 202)["command"].(map[string]any)
	off := call(farmer, "POST", "/api/brush", "", map[string]any{"deviceId": id, "desired": "OFF"}, 202)["command"].(map[string]any)
	if off["sequence"].(float64) <= second["sequence"].(float64) {
		t.Fatal("command sequencing regressed")
	}
	checks++
	call(admin, "POST", "/api/iot/brush", key, map[string]any{"deviceId": id, "commandId": second["id"], "success": true, "state": "ON", "timestamp": timestamp(), "acknowledgement": true}, 409)
	awaitCommand(off["id"].(string))
	offReport := map[string]any{"deviceId": id, "commandId": off["id"], "success": true, "state": "OFF", "timestamp": timestamp(), "acknowledgement": true}
	call(admin, "POST", "/api/iot/brush", key, offReport, 200)
	call(admin, "POST", "/api/iot/brush", key, offReport, 200)
	old := time.Now().Add(-30 * time.Second).UTC().Format(time.RFC3339Nano)
	call(admin, "POST", "/api/iot/brush", key, map[string]any{"deviceId": id, "state": "ON", "timestamp": old, "acknowledgement": false}, 409)
	foreignPond := call(admin, "POST", "/api/operations", "", map[string]any{"action": "pond.save", "partnerId": partnerID, "name": "Foreign virtual QA " + tag, "location": "Isolated QA", "userId": "user-003"}, 200)["result"].(map[string]any)
	foreign := call(admin, "POST", "/api/operations", "", map[string]any{"action": "device.save", "pondId": foreignPond["id"], "kind": "water", "name": "Foreign virtual QA", "brushEnabled": true}, 200)["result"].(map[string]any)
	call(farmer, "POST", "/api/brush", "", map[string]any{"deviceId": foreign["id"], "desired": "OFF"}, 403)
	// SSE is authenticated and only forwards events from the farmer's assigned pond.
	ctx, cancel := context.WithTimeout(context.Background(), 7*time.Second)
	streamRequest, _ := http.NewRequestWithContext(ctx, "GET", base+"/api/iot/events", nil)
	stream, err := farmer.Do(streamRequest)
	if err != nil {
		cancel()
		t.Fatal(err)
	}
	events := make(chan string, 16)
	go func() {
		reader := bufio.NewReader(stream.Body)
		for {
			line, err := reader.ReadString('\n')
			if err != nil {
				return
			}
			if strings.HasPrefix(line, "data:") && strings.Contains(line, `"type":"telemetry"`) {
				events <- line
			}
		}
	}()
	call(admin, "POST", "/api/iot/telemetry", foreign["apiKey"].(string), map[string]any{"deviceId": foreign["id"], "timestamp": timestamp(), "values": values}, 200)
	select {
	case event := <-events:
		t.Fatalf("foreign pond leaked into farmer SSE: %s", event)
	case <-time.After(300 * time.Millisecond):
		checks++
	}
	call(admin, "POST", "/api/iot/telemetry", key, map[string]any{"deviceId": id, "timestamp": timestamp(), "values": values}, 200)
	select {
	case event := <-events:
		if !strings.Contains(event, "pond-001") {
			t.Fatal("own pond realtime update missing")
		}
		checks++
	case <-time.After(3 * time.Second):
		t.Fatal("realtime stream did not update")
	}
	cancel()
	stream.Body.Close()
	expired := call(farmer, "POST", "/api/brush", "", map[string]any{"deviceId": id, "desired": "ON", "durationSeconds": 1}, 202)["command"].(map[string]any)
	t.Log("Checking command expiry on isolated virtual brush; waiting 31 seconds.")
	time.Sleep(31 * time.Second)
	after := call(farmer, "GET", "/api/brush", "", nil, 200)
	if lookup(after["commands"], expired["id"].(string))["status"] != "expired" {
		t.Fatal("unacknowledged command did not expire")
	}
	checks++
	call(admin, "POST", "/api/iot/brush", key, map[string]any{"deviceId": id, "commandId": expired["id"], "success": true, "state": "ON", "timestamp": timestamp(), "acknowledgement": true}, 409)
	rotated := call(admin, "POST", "/api/operations", "", map[string]any{"action": "device.rotate", "deviceId": id}, 200)["result"].(map[string]any)
	call(admin, "POST", "/api/iot/telemetry", key, map[string]any{"deviceId": id, "timestamp": timestamp(), "values": values}, 401)
	call(admin, "POST", "/api/iot/telemetry", rotated["apiKey"].(string), map[string]any{"deviceId": id, "timestamp": timestamp(), "values": values}, 200)
	call(farmer, "DELETE", "/api/auth", "", nil, 200)
	call(farmer, "GET", "/api/brush", "", nil, 401)
	transport, _ := url.Parse(brokerURL)
	t.Logf("PASS %d integrated checks: MQTT %s, HTTP, SQLite, six sensors, duplicate protection, scoped realtime, brush command/ACK, OFF supersession, stale state, expiry, key rotation and RBAC.", checks, transport.Scheme)
}
func callCA(t *testing.T, base string) []byte {
	t.Helper()
	response, err := http.Get(base + "/api/iot/certificate")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	payload, err := io.ReadAll(response.Body)
	if err != nil || response.StatusCode != 200 {
		t.Fatal("MQTT CA route failed")
	}
	return payload
}
