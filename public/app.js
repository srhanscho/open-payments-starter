const $ = (id) => document.getElementById(id);

// Mensajes de vuelta desde /callback
const params = new URLSearchParams(location.search);
if (params.get("ok")) {
  showAlert(`✅ Pago realizado. Debitado: ${params.get("debit")} · Recibido: ${params.get("receive")}`, "ok");
  history.replaceState({}, "", "/");
} else if (params.get("error")) {
  showAlert("❌ " + params.get("error"), "err");
  history.replaceState({}, "", "/");
}

function showAlert(msg, kind) {
  const el = $("alert");
  el.textContent = msg;
  el.className = "alert " + kind;
}

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("btn").disabled = true;
  $("btn").textContent = "Cotizando...";
  try {
    const res = await fetch("/api/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        receiver: $("receiver").value,
        amount: $("amount").value,
      }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    $("debit").textContent = data.debit;
    $("receive").textContent = data.receive;
    $("approve").href = data.redirectUrl;
    $("quote").classList.remove("hidden");
    $("alert").className = "alert hidden";
  } catch (err) {
    showAlert("❌ " + err.message, "err");
  } finally {
    $("btn").disabled = false;
    $("btn").textContent = "Cotizar pago";
  }
});
