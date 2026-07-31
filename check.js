import "dotenv/config";
import { createPrivateKey, createPublicKey } from "node:crypto";
import { readFileSync } from "node:fs";

const KEY_ID = process.env.KEY_ID;
const WALLET = process.env.SENDER_WALLET;

console.log("KEY_ID en .env :", JSON.stringify(KEY_ID));
console.log("SENDER_WALLET  :", JSON.stringify(WALLET));

const priv = createPrivateKey(readFileSync("./private.key"));
const jwkLocal = createPublicKey(priv).export({ format: "jwk" });
console.log("x de tu private.key :", jwkLocal.x);

const res = await fetch(`${WALLET}/jwks.json`);
const { keys } = await res.json();
console.log("kid publicado       :", keys[0]?.kid);
console.log("x publicado         :", keys[0]?.x);

console.log("\n¿kid coincide? ", KEY_ID === keys[0]?.kid);
console.log("¿llave coincide?", jwkLocal.x === keys[0]?.x);