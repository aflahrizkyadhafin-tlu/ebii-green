import assert from "node:assert/strict";

// Read-only transport check: no registered credentials, publish, or device/database writes.
const target = new URL(process.env.EBII_PROBE_MQTT_URL || "wss://ebii.sivia.web.id/mqtt");
assert((target.protocol === "wss:" && target.hostname === "ebii.sivia.web.id") ||
  (["localhost", "127.0.0.1"].includes(target.hostname) && target.protocol === "ws:"),
  "Only the EBII domain or an isolated local candidate may be probed");
assert(target.pathname === "/mqtt" && !target.username && !target.password && !target.search);
const field = (value) => {
  const text = Buffer.from(value);
  const size = Buffer.alloc(2);
  size.writeUInt16BE(text.length);
  return Buffer.concat([size, text]);
};
const identity = "guide-domain-probe";
const body = Buffer.concat([
  Buffer.from([0, 4, 77, 81, 84, 84, 4, 194, 0, 30]),
  field(identity), field(identity), field("x".repeat(64)),
]);
assert(body.length < 128);
const packet = Buffer.concat([Buffer.from([16, body.length]), body]);
await new Promise((resolve, reject) => {
  const connection = new WebSocket(target, "mqtt");
  connection.binaryType = "arraybuffer";
  let complete = false;
  const finish = (error) => {
    if (complete) return;
    complete = true;
    clearTimeout(timer);
    connection.close();
    if (error) reject(error); else resolve();
  };
  const timer = setTimeout(() => finish(new Error("MQTT domain probe timed out")), 10000);
  connection.onopen = () => {
    if (connection.protocol !== "mqtt") return finish(new Error("MQTT subprotocol was not negotiated"));
    connection.send(packet);
  };
  connection.onmessage = ({ data }) => {
    const reply = Buffer.from(data);
    if (reply.length !== 4 || reply[0] !== 32 || reply[1] !== 2 || ![4, 5].includes(reply[3]))
      return finish(new Error("Broker did not reject the unregistered MQTT identity"));
    finish();
  };
  connection.onerror = () => finish(new Error("Secure MQTT domain transport failed"));
  connection.onclose = () => {
    if (!complete) finish(new Error("Connection closed before MQTT authentication reply"));
  };
});
console.log("PASS: domain path reaches MQTT, mqtt subprotocol is negotiated, unknown credentials are rejected; no telemetry or brush commands sent.");
