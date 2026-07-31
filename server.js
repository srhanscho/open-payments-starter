import express from "express";
import { config } from "./src/client.js";
import { setupPayment, finishPayment, fmt } from "./src/payments.js";

const app = express();
app.use(express.json());
app.use(express.static("public"));

// Wallet Address API: datos públicos de cualquier wallet address.
app.get("/api/wallet", async (req, res) => {
  try {
    const { client } = await import("./src/client.js");
    const wa = await client.walletAddress.get({ url: req.query.url });
    res.json(wa);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Pasos 0-5: prepara el pago y devuelve el quote + la URL de consentimiento.
app.post("/api/pay", async (req, res) => {
  try {
    const { receiver, amount } = req.body;
    const result = await setupPayment({
      receiverWallet: receiver || config.receiverWallet,
      amount,
    });
    res.json(result);
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: e.message });
  }
});

// Pasos 6-7: aquí regresa el navegador después de aprobar en el test wallet.
app.get("/callback/:paymentId", async (req, res) => {
  try {
    const { interact_ref } = req.query;
    if (!interact_ref) return res.redirect("/?error=Pago+rechazado");
    const payment = await finishPayment(req.params.paymentId, interact_ref);
    const enviado = fmt(payment.debitAmount);
    const recibido = fmt(payment.receiveAmount);
    res.redirect(`/?ok=1&debit=${encodeURIComponent(enviado)}&receive=${encodeURIComponent(recibido)}`);
  } catch (e) {
    console.error(e);
    res.redirect("/?error=" + encodeURIComponent(e.message));
  }
});

app.listen(config.port, () => {
  console.log(`\n  ➜  http://localhost:${config.port}\n`);
});
