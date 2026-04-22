# BenchPress Live Scoring

Lokální web aplikace pro live řízení benchpress turnaje.

## Funkce

- 2 routy:
	- `/` = ovládání závodu (vkládání závodníků, výsledky pokusů, změny vah)
	- `/board` = veřejná tabule (aktuální pořadí + matice potřebné váhy na překonání soupeře)
- Lokální databáze v souboru SQLite: `data/tournament.sqlite`
- Volba režimu hodnocení:
	- `WEIGHT` = jen zvednutá váha
	- `IPF` = IPF GL body (bench press koeficient)
- Export výsledků do CSV přes tlačítko v administraci
- Kontrola nakládání osy: povolené váhy pouze po 2.5 kg
- Implementovaná pravidla změn pokusů:
	- 1. pokus: 1 změna do uzamčení 1. pokusů
	- 2. pokus: nahlášení do 60 s po pokusu, pak fixní
	- 3. pokus: nahlášení do 60 s po pokusu + 1 změna do Top 3 lock

## IPF GL výpočet

Aplikace používá GoodLift/IPF GL styl lineárního přepočtu:

- `score = lift * (100 / (A - B * exp(-C * bodyweight)))`
- Koeficienty jsou pro bench press (M/F) zabudované v `src/lib/scoring.ts`.
- Potřebná váha v matici se zaokrouhluje nahoru po 2.5 kg (reálně naložitelný pokus).

## Spuštění

```bash
npm install
npm run dev
```

Otevři:

- `http://localhost:3000` (ovládání)
- `http://localhost:3000/board` (veřejná tabule)

## Build kontrola

```bash
npm run lint
npm run build
```

zavod:
```
npm run build
npm start
```

