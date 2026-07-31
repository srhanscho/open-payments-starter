# op-hack — Open Payments / Interledger

App web mínima que hace un pago real en el testnet de Interledger:
formulario -> quote -> consentimiento en el navegador -> pago ejecutado.

Stack: Node.js + Express + HTML/CSS/JS (cumple las reglas del Grupo 3).

## Arranque

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edita .env con tus wallet addresses y tu KEY_ID
# copia private.key a la raíz del proyecto
npm start
```

Abre http://localhost:3000

## Los 8 pasos y dónde están

| Paso | Qué | Archivo |
|---|---|---|
| 0 | GET wallet address (payer y payee) | `src/payments.js` setupPayment |
| 1 | Grant incoming-payment (AS del receptor) | idem |
| 2 | Crear incoming payment (RS del receptor) | idem |
| 3 | Grant quote (AS del pagador) | idem |
| 4 | Crear quote (RS del pagador) | idem |
| 5 | Grant outgoing-payment INTERACTIVO | idem |
| 6 | Continuar grant con interact_ref | `src/payments.js` finishPayment |
| 7 | Crear outgoing payment | idem |

Rutas Express en `server.js`:
- `POST /api/pay` -> pasos 0-5, devuelve `{ redirectUrl, debit, receive }`
- `GET /callback/:paymentId` -> pasos 6-7 (aquí vuelve el navegador)
- `GET /api/wallet?url=` -> Wallet Address API

## Modo actual: fixed debit

El incoming payment se crea SIN `incomingAmount`, y el `debitAmount` va en el quote.
Tú defines cuánto sale; el quote dice cuánto llega tras la conversión.

Para cambiar a **fixed receive** (el receptor recibe exacto X):
1. En `incomingPayment.create` agrega `incomingAmount: { value, assetCode: payee.assetCode, assetScale: payee.assetScale }`
2. En `quote.create` quita `debitAmount`

## Errores comunes

- `assetScale`: 10.00 EUR con scale 2 es `"1000"`, no `"10"`.
- Grant al servidor equivocado: incoming-payment va al AS del RECEPTOR.
- `limits` menores que `quote.debitAmount` -> 403.
- `receiver` del quote es `incomingPayment.id`, no la wallet address.
- El quote expira: no lo dejes reposar.
