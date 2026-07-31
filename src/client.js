import "dotenv/config";
import { createAuthenticatedClient } from "@interledger/open-payments";

export const config = {
  senderWallet: process.env.SENDER_WALLET,
  receiverWallet: process.env.RECEIVER_WALLET,
  keyId: process.env.KEY_ID,
  privateKey: process.env.PRIVATE_KEY_PATH || "./private.key",
  baseUrl: process.env.BASE_URL || "http://localhost:3000",
  port: Number(process.env.PORT || 3000),
};

for (const k of ["senderWallet", "keyId"]) {
  if (!config[k]) throw new Error(`Falta ${k} en el archivo .env`);
}

// El cliente se autentica como el EMISOR: firma cada request con tu llave privada.
export const client = await createAuthenticatedClient({
  walletAddressUrl: config.senderWallet,
  privateKey: config.privateKey,
  keyId: config.keyId,
  validateResponses: false,
});

console.log("Cliente Open Payments listo como", config.senderWallet);
