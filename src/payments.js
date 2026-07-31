import { randomUUID } from "node:crypto";
import { client, config } from "./client.js";

// Pagos a la espera de que el usuario apruebe en el navegador.
// En memoria: suficiente para un hackathon.
export const pending = new Map();

// --- Helpers de montos -------------------------------------------------
// Open Payments SIEMPRE usa enteros en la unidad mínima + assetScale.
// 10.00 EUR con assetScale 2  ->  value "1000"
export function toMinor(human, assetScale) {
  return String(Math.round(Number(human) * 10 ** assetScale));
}

export function fmt(amount) {
  const v = Number(amount.value) / 10 ** amount.assetScale;
  return `${v.toLocaleString("es-CO", {
    minimumFractionDigits: amount.assetScale,
    maximumFractionDigits: amount.assetScale,
  })} ${amount.assetCode}`;
}

// Algunas versiones del wallet no devuelven resourceServer: lo derivamos.
const rsOf = (wa) => wa.resourceServer ?? new URL(wa.id).origin;

// --- PASOS 0 a 5 -------------------------------------------------------
export async function setupPayment({ receiverWallet, amount }) {
  // PASO 0: info pública de ambas wallet addresses (Wallet Address API)
  const payer = await client.walletAddress.get({ url: config.senderWallet });
  const payee = await client.walletAddress.get({ url: receiverWallet });
  console.log("Pagador:", payer.assetCode, "scale", payer.assetScale);
  console.log("Receptor:", payee.assetCode, "scale", payee.assetScale);

  // PASO 1: grant de incoming-payment -> AUTH SERVER DEL RECEPTOR
  const incomingGrant = await client.grant.request(
    { url: payee.authServer },
    {
      access_token: {
        access: [{ type: "incoming-payment", actions: ["create", "read", "complete"] }],
      },
    }
  );

  // PASO 2: crear incoming payment -> RESOURCE SERVER DEL RECEPTOR
  // Sin incomingAmount = "fixed debit": el emisor define cuánto paga,
  // y el quote calcula cuánto llega tras la conversión EUR -> COP.
  const incomingPayment = await client.incomingPayment.create(
    { url: rsOf(payee), accessToken: incomingGrant.access_token.value },
    {
      walletAddress: payee.id,
      expiresAt: new Date(Date.now() + 1000 * 60 * 15).toISOString(),
    }
  );

  // PASO 3: grant de quote -> AUTH SERVER DEL PAGADOR
  const quoteGrant = await client.grant.request(
    { url: payer.authServer },
    { access_token: { access: [{ type: "quote", actions: ["create", "read"] }] } }
  );

  // PASO 4: crear quote -> RESOURCE SERVER DEL PAGADOR
  // receiver = la URL del incoming payment, NO la wallet address.
  const quote = await client.quote.create(
    { url: rsOf(payer), accessToken: quoteGrant.access_token.value },
    {
      walletAddress: payer.id,
      receiver: incomingPayment.id,
      method: "ilp",
      debitAmount: {
        value: toMinor(amount, payer.assetScale),
        assetCode: payer.assetCode,
        assetScale: payer.assetScale,
      },
    }
  );

  // PASO 5: grant de outgoing-payment -> INTERACTIVO
  // Los limits DEBEN venir del quote, si no el pago falla con 403.
  const paymentId = randomUUID();
  const nonce = randomUUID();

  const outgoingGrant = await client.grant.request(
    { url: payer.authServer },
    {
      access_token: {
        access: [
          {
            type: "outgoing-payment",
            actions: ["create", "read"],
            identifier: payer.id,
            limits: {
              debitAmount: quote.debitAmount,
            },
          },
        ],
      },
      interact: {
        start: ["redirect"],
        finish: {
          method: "redirect",
          uri: `${config.baseUrl}/callback/${paymentId}`,
          nonce,
        },
      },
    }
  );

  pending.set(paymentId, {
    quote,
    payerId: payer.id,
    payerRS: rsOf(payer),
    continueUri: outgoingGrant.continue.uri,
    continueToken: outgoingGrant.continue.access_token.value,
    createdAt: Date.now(),
  });

  return {
    paymentId,
    redirectUrl: outgoingGrant.interact.redirect,
    debit: fmt(quote.debitAmount),
    receive: fmt(quote.receiveAmount),
    raw: { debitAmount: quote.debitAmount, receiveAmount: quote.receiveAmount },
  };
}

// --- PASOS 6 y 7 -------------------------------------------------------
export async function finishPayment(paymentId, interactRef) {
  const p = pending.get(paymentId);
  if (!p) throw new Error("Pago no encontrado o ya procesado");

  // PASO 6: continuar el grant con el interact_ref que devolvió el AS
  const finalized = await client.grant.continue(
    { url: p.continueUri, accessToken: p.continueToken },
    { interact_ref: interactRef }
  );

  if (!finalized.access_token) {
    throw new Error("El usuario no aprobó el pago");
  }

  // PASO 7: crear el outgoing payment -> ¡se ejecuta el pago!
  const outgoingPayment = await client.outgoingPayment.create(
    { url: p.payerRS, accessToken: finalized.access_token.value },
    { walletAddress: p.payerId, quoteId: p.quote.id }
  );

  pending.delete(paymentId);
  return outgoingPayment;
}
