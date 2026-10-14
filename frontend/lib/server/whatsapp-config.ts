import { readFileSync } from "node:fs";
import { InputError } from "./operations";

export function whatsappSecret(name: string) {
  const file = process.env[name + "_FILE"];
  const value = file ? readFileSync(file, "utf8").trim() : process.env[name];
  if (!value) throw new InputError("Integrasi chatbot belum dikonfigurasi.", 503);
  return value;
}
