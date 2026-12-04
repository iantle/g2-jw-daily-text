# JW Daily Text

Pieni Even Realities G2 -testisovellus, joka hakee tiedot osoitteesta
`https://ilev.in/daily/json.php` ja nayttaa laseilla kentat:

- `date`
- `title`
- `body`

Sovellus tukee 14 kielta: en, fi, ru, es, it, fr, de, nl, sv, no, zh, ja, ko
ja pt. Sama kielivalinta vaihtaa seka sovelluksen kayttoliittyman etta
JSON-haun `lang`-parametrin. Valinta muistetaan selaimen `localStorage`ssa.
Lasien kielivalikon alimmaisena on peruutusvalinta, joka palaa takaisin
paivan tekstiin kielta vaihtamatta.

Sovelluksen yksinkertainen mustavalkoinen kuvake on tiedostossa
`public/icon.svg`.

## 1. Asenna Node.js

Asenna Node.js 20 LTS tai uudempi:

https://nodejs.org/

Tarkista asennus uudessa PowerShellissa:

```powershell
node --version
npm --version
```

## 2. Asenna riippuvuudet

```powershell
npm install
```

## 3. Aja paikallisesti

```powershell
npm run dev
```

Sovellus kaynnistyy oletuksena osoitteeseen:

```text
http://localhost:5173
```

## 4. Aja G2-simulaattorissa

Asenna simulaattori:

```powershell
npm install -g @evenrealities/evenhub-simulator
```

Kun `npm run dev` on kaynnissa toisessa ikkunassa:

```powershell
evenhub-simulator http://localhost:5173
```

## 5. Testaa oikeilla laseilla

Asenna Even Hub CLI:

```powershell
npm install -g @evenrealities/evenhub-cli
```

Selvita tietokoneen paikallinen IP-osoite samassa Wi-Fi-verkossa kuin puhelin,
esimerkiksi `192.168.1.100`.

Kaynnista kehityspalvelin:

```powershell
npm run dev
```

Luo QR-koodi:

```powershell
evenhub qr --url "http://192.168.1.100:5173"
```

Skannaa QR-koodi Even Realities -puhelinsovelluksella.

## 6. Paketoi sovellus

```powershell
npm run pack
```

Tama luo tiedoston `jw-daily-text.ehpk`.

## Huomio CORSista

Sovellus tarvitsee `app.json`-tiedostossa verkkoluvan:

```json
"whitelist": ["https://ilev.in"]
```

Jos `ilev.in` ei palauta selaimelle sopivia CORS-headereita, fetch voi toimia
curlilla mutta epaonnistua G2:n WebViewssa.

Tassa projektissa kehitystila kayttaa Viten proxya osoitteessa `/api/daily`,
joten simulaattori ja QR-sideload toimivat paikallisen dev-palvelimen kautta.
Paketoitu `.ehpk` ei sisalla Viten dev-proxya. Jos haluat julkaistavan version,
tarvitaan pieni oma proxy-palvelin tai `ilev.in`-palvelimen CORS-headerit
taytyy saada sallimaan selaimesta tehty haku.

## Dashboard-widget (kokeellinen)

Kansiossa `public/widget/` on G2:n dashboard-widget, jonka Vite kopioi
kansioon `dist/widget/` ja `evenhub pack` paketoi `.ehpk`-tiedostoon.

- `manifest.json`: widget hakee 15 minuutin valein osoitteesta
  `https://ilev.in/daily/json.php` ja kayttaa kielta, jonka kayttaja on
  valinnut sovelluksessa (`g2-daily-language`). Oletuskieli on englanti.
  Sovellus tallentaa puhelimen aikavyohykkeen (`g2-daily-timezone`), ja widget
  lahettaa sen `tz`-parametrina, jotta palvelin palauttaa paikallisen paivan.
- `layout.json`: kortti (352 x 288) nayttaa paivamaaran ja paivan jakeen,
  laajennettu nakyma (576 x 288) lisaksi lyhennetyn selitystekstin
  (`bodyShort`, noin 220 merkkia). Widgetit eivat viela tue vieritysta.

Widgetin rakenne ei ole viela Even Hubin dokumentaatiossa. Se on paatelty
`evenhub-cli` 0.3.1:n paketointitarkistuksista, joten paketointiin tarvitaan
vahintaan tama versio:

```powershell
npm install -g @evenrealities/evenhub-cli@latest
npm run pack
```
