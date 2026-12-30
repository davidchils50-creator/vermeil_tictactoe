VERMEIL TIC-TAC-TOE — FRONTEND VERCEL

Isi:
- index.html: halaman permainan
- style.css: tampilan papan kayu dan simbol kapur
- game.js: interaksi, klaim sesi, notifikasi selesai
- vercel.json: konfigurasi static deployment

PENTING:
Game frontend ini menggunakan Game API global yang berjalan di Wispbyte.

1. Di game.js, isi API_BASE dengan alamat publik API Wispbyte.
2. Frontend menggunakan endpoint global Game API:
   POST /api/games/ttt/claim
   Body: { "sessionId": "...", "token": "..." }
   Berhasil: HTTP 200 dan { "status": "ok", "claimToken": "..." }
   Sudah diklaim: HTTP 409 dan { "status": "claimed" }

   POST /api/games/ttt/finish
   Body: { "sessionId": "...", "token": "...", "claimToken": "...", "result": "X" | "O" | "draw" }

3. Link permainan menggunakan format:
   https://DOMAIN-VERCEL/game?session=SESSION_ID&token=SESSION_TOKEN

   Untuk konfigurasi static ini, /game dapat diarahkan ke index.html
   melalui rewrite Vercel jika ingin URL tanpa nama file. Alternatifnya,
   gunakan URL root dengan query string: https://DOMAIN-VERCEL/?session=...&token=...

Catatan:
- Minimax berjalan di browser.
- Klaim sesi harus dilakukan dan divalidasi oleh Wispbyte.
- Jangan menganggap UI/frontend sebagai pengaman sesi.
- Jika notifikasi finish gagal (misalnya tab ditutup atau koneksi putus),
  Wispbyte tetap harus menghapus sesi lewat mekanisme expiry/TTL.
