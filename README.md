# aragames.it

Sito dello studio ARA Games: Jekyll costruito da GitHub Pages (nessun plugin). Anteprima offline con `preview.bat`.

```
_config.yml, _data/, _layouts/, _includes/   Jekyll: lingue, testi, giochi, team, social, layout
index.html                 home dello studio (solo front matter)
about/index.html           pagina Studio: chi siamo, esperienza, team, collaboratori
chromimic/index.html       pagina del gioco (link in bio delle pagine social)
chromimic/privacy/         privacy policy di Chromimic
assets/                    CSS, font, immagini, js/ (scene 3D), lib/ (three.js), games/<slug>/ (materiale dei giochi)
CNAME                      aragames.it (dominio personalizzato di GitHub Pages)
preview.bat, Gemfile       anteprima offline (solo in locale, esclusi dalla build)
```

Copia di partenza: la pagina di Chromimic su `ares9323.it/apps/chromimic` (repo Ares9323_GithubPages), il 2026-12-18.

## Messa online

1. Crea la repo su GitHub e fai il push di `master`.
2. Nella repo: Settings > Pages > Build and deployment > Source: **Deploy from a branch**, branch `master`, cartella `/ (root)`. Custom domain: `aragames.it`.
3. Nel pannello DNS del registrar di aragames.it:
   - quattro record **A** sul dominio nudo (`@`): `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - (facoltativi) quattro **AAAA**: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`
   - un **CNAME** `www` verso `amp-ita.github.io` (la repo è AMP-ita/AraGames-Site)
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

## Giochi

Ogni gioco è una voce in `_data/games.yml` (ordine, colori, immagini, pagina sì o no) più i suoi testi in `_data/i18n/en.yml`: `games.<slug>` per la home e, se ha una pagina, un blocco con il nome dello slug. Per aggiungerne uno:
1. aggiungi la voce in `_data/games.yml` (i campi sono spiegati in testa al file) e i testi;
2. se `page: true`, crea `<slug>/index.html` con `layout: game`, `lang: en`, `ref: <slug>`;
3. `emblem` è un'immagine con sfondo trasparente: in home le piume ne prendono forma e colori. Senza `emblem` restano uno sciame sciolto.

## Scene 3D

- `assets/js/flock.js`: lo stormo di piume in home e nella pagina Studio. Ogni sezione `.chapter` indica la forma con `data-shape`.
- `assets/js/spot-the-mimic.js`: la demo giocabile nella pagina di Chromimic. Il personaggio (`assets/games/chromimic/runner.glb`) è esportato da `CharacterV4.blend` del gioco; stanza, pozioni e lingua sono generate dal codice.
- Senza WebGL 2 la home mostra le immagini ferme e la demo non compare. Con "riduci movimento" le scene restano ferme.
- `assets/lib/three.min.js` contiene solo le parti di three.js usate dal sito: per rifarlo vedi la testa di `assets/lib/three.entry.js`. I font sono nel sito (nessuna richiesta a servizi esterni).

## Lingue

Il sito è costruito da GitHub Pages con Jekyll (nessun plugin, nessuna build locale necessaria). Tutti i testi visibili stanno in `_data/i18n/en.yml`; i layout in `_layouts/` (base, home, about, game) li leggono. Team e social sono in `_data/team.yml` e `_data/socials.yml`. La privacy resta HTML statico in inglese.

Per aggiungere una lingua (es. italiano), solo quando il testo inglese è approvato:
1. copia `_data/i18n/en.yml` in `_data/i18n/it.yml` e traduci i valori (le chiavi restano uguali);
2. crea `it/index.html`, `it/about/index.html` e `it/chromimic/index.html` con lo stesso front matter delle pagine inglesi, cambiando `lang: it`;
3. in `_config.yml` metti `languages: [en, it]`.
Il selettore EN/IT in testata e i tag hreflang compaiono da soli quando le lingue sono più di una.

Anteprima locale: doppio clic su `preview.bat`. Installa le gem la prima volta, apre http://localhost:4001 e ricarica la pagina a ogni salvataggio. Risponde anche dal telefono sulla stessa rete, all'IP del PC sulla porta 4001. Porta 4001 per poterla tenere aperta insieme all'anteprima di ares9323.it (4000).

## Team e collaboratori

Il team sta in `_data/team.yml` ed è mostrato nella pagina Studio (`/about/`), con un riassunto in home. Ruoli e link personali vanno messi solo come li danno Andrea e Luca. La caricatura va in `assets/team/<handle>.webp` (figura intera, trasparente, 540x910), con il campo `image:` del membro.

I collaboratori esterni (sound design, musica, artisti) stanno in `_data/collaborators.yml`: nome, ruolo, lavoro e link facoltativi. La sezione compare nella pagina Studio solo quando la lista non è vuota. Finché manca la caricatura, la scheda mostra un personaggio "Locked" da videogioco (`shape: peacock` o `candy` per una sagoma a tema); per sbloccarlo basta il campo `image:` con un mezzobusto trasparente 480x600 in `assets/team/`. Prima di pubblicare un nome, chiedere l'ok alla persona.
