# TicketApp_JaimePintus

Web application di ticketing SecureCorp con controlli di sicurezza su frontend, backend, autenticazione e database.

## Requisiti
- Node.js 20+
- MySQL 8+

## Setup rapido
1. Copia `.env.example` in `.env` e configura i valori.
2. Crea schema/tabelle/procedure: esegui `sql/schema.sql` su MySQL.
3. Installa dipendenze: `npm install`
4. Avvia app: `npm start`
5. Apri `http://localhost:3000/login.html`

## Sicurezza implementata
- **Frontend**: rendering utente con `textContent`/`safeText`, validazioni client-side, nessuna password in localStorage/cookie JS.
- **Auth**: login/register/refresh/logout solo POST, password hashate con `crypto.scrypt`, JWT access+refresh, refresh token in cookie HttpOnly, messaggi login generici.
- **Brute force**: rate limiting su `/api/auth/login` e `/api/auth/refresh` + lock temporaneo dopo 5 tentativi falliti per username.
- **Backend/API**: validazioni server-side per id/title/description/status, access control USER/ADMIN, prepared statements (`pool.execute`) e stored procedure.
- **Database**: utente applicativo dedicato (`ticket_app_user`), privilegi minimi e refresh token salvato come hash SHA-256.
- **Hardening**: `helmet()` e global error handler senza stack trace al client.

## Pagine frontend richieste
- `register.html`
- `login.html`
- `dashboard.html`
- `new-ticket.html`
- `ticket-detail.html`
- `admin.html`
