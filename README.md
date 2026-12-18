# aragames.it

Sito dello studio ARA Games: HTML statico servito da GitHub Pages, senza build.

```
index.html                 home dello studio
chromimic/index.html       pagina del gioco (link in bio delle pagine social)
chromimic/privacy/         privacy policy di Chromimic
assets/                    CSS, icona, screenshot
CNAME                      aragames.it (dominio personalizzato di GitHub Pages)
```

Copia di partenza: la pagina di Chromimic su `ares9323.it/apps/chromimic` (repo Ares9323_GithubPages), il 2026-12-18.

## Messa online

1. Crea la repo su GitHub e fai il push di `master`.
2. Nella repo: Settings > Pages > Build and deployment > Source: **Deploy from a branch**, branch `master`, cartella `/ (root)`. Custom domain: `aragames.it`.
3. Nel pannello DNS del registrar di aragames.it:
   - quattro record **A** sul dominio nudo (`@`): `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - (facoltativi) quattro **AAAA**: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`
   - un **CNAME** `www` verso `<utente-github>.github.io`
   - togli eventuali record A o CNAME di parcheggio messi dal registrar.
4. Quando GitHub dice che il DNS è corretto (può volerci qualche ora), spunta **Enforce HTTPS**.
5. Consigliato: in GitHub, Settings > Pages del tuo account, **verifica il dominio** aragames.it (record TXT) così nessun altro può agganciarlo a una sua repo.

## Dopo la messa online

- Il link in bio delle 5 pagine social diventa `https://aragames.it/chromimic/`.
- La privacy su `ares9323.it/apps/chromimic/privacy/` è quella registrata in Google Play: resta viva finché in Play Console non c'è il nuovo indirizzo `https://aragames.it/chromimic/privacy/`.
- La pagina `ares9323.it/apps/chromimic/` può diventare un redirect verso `https://aragames.it/chromimic/`.
## Email

Il sito usa `support@aragames.it` (home, pagina del gioco, privacy). È un inoltro verso `aragamesstudio@gmail.com`, la casella dello studio, così non serve una casella a pagamento. Marco l'ha impostato dal registrar il 2026-12-18; quel giorno il DNS pubblico non risolveva ancora aragames.it (nessun record MX), quindi l'inoltro va provato quando il dominio è attivo.

1. Controllo: `nslookup -type=MX aragames.it 8.8.8.8` deve mostrare i server MX del registrar.
2. Prova: scrivi a `support@aragames.it` da un'altra casella e controlla che arrivi in Gmail (anche nello spam).
3. Per rispondere come `support@aragames.it` invece che dal Gmail: Gmail > Settings > Accounts > Send mail as, con l'SMTP del registrar o di ImprovMX. Senza questo passo le risposte partono da `aragamesstudio@gmail.com`.

## Logo

`assets/aragames-logo.svg` è l'ara giacinto (sorgente vettoriale di Marco, `Artboard-1.svg`): testata di tutte le pagine e favicon della home. Le pagine di Chromimic tengono l'icona del gioco come favicon. `assets/aragames-touch-180.png` è l'icona per iPhone, su fondo crema `#f6f1e6`. Avatar per i social e copia del logo: `D:\Git\ProductMarketing\pages\ara-games\brand\`.

## Team

Ogni membro è un `<article class="member">` in `index.html`, con il suo colore (`--c`). Ruoli e link personali vanno messi solo come li danno Andrea e Luca. L'avatar per ora mostra le iniziali; un ritratto o una caricatura va in `assets/team/<handle>.webp` (quadrato, 320x320) al posto dello `<span class="avatar">`, come dice il commento nel file.
