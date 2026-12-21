# Gym aplikacija – opis

## Zašto
Osobna aplikacija za teretanu, samo za mene. Želim na jednom mjestu imati svoje
vježbe (podijeljene na Push / Pull / Legs), vidjeti kako se koja vježba izvodi,
zapisivati treninge i jednom mjesečno spremiti progress sliku da vidim napredak.

## Ciljevi
- Radi **bez interneta** na Android mobitelu, instalira se na početni zaslon.
- Crni interface s crvenim naglascima.
- Vježbe podijeljene na **Push / Pull / Legs**.
- Dodir na vježbu → **animirani stickman** koji pokazuje izvođenje + kratke upute.
- **Dodavanje vježbi u samoj aplikaciji** (kao tekst), i nakon instalacije.
- **Praćenje težine po vježbi**: na tabu Vježbe svaka vježba ima moju trenutnu
  težinu koju sam upisujem i mijenjam, s poviješću promjena.
- **Zapisivanje treninga**: serije, ponavljanja, kilaža; prikaz zadnjeg rezultata.
- **Progress slike** s datumom, vremenska linija i usporedba dvije slike.

## Što NIJE cilj
- Nema računa, prijave, oblaka ni dijeljenja – samo moj mobitel.
- Nema Play Storea ni iOS verzije.
- Nema automatskog generiranja animacija za nove vježbe.

## Što bi je pokvarilo (anti-ciljevi)
- Gubitak podataka (treninga ili slika) pri ažuriranju aplikacije.
- Da ne radi u teretani bez signala.
- Da je spora ili nezgodna za korištenje jednom rukom između serija.

## Ekrani

Tri taba na dnu: **Vježbe · Trening · Progress**, plus postavke (ikona gore desno).

```
┌──────────────────────────────┐
│ VJEŽBE                   ⚙   │
│  ( PUSH | PULL | LEGS )      │  ← staklena pilula, crveni klizač ispod odabranog
│ ╭──────────╮  ╭──────────╮   │
│ │   🏋     │  │   🏋     │   │  ← ikona vježbe
│ │  Bench   │  │   Dips   │   │  ← ime ispod ikone
│ │ ╭──────╮ │  │ ╭──────╮ │   │
│ │ │60 kg │ │  │ │+10 kg│ │   │  ← težina: staklena pilula na dnu kartice
│ ╰─┴──────┴─╯  ╰─┴──────┴─╯   │
│ ╭──────────╮                 │
│ │    ＋    │                 │  ← nova vježba
│ ╰──────────╯                 │
│ ╭────────────────────────╮   │
│ │ Vježbe  Trening Progres│   │  ← plutajuća staklena traka s tabovima
│ ╰────────────────────────╯   │
└──────────────────────────────┘
```

### Kartica vježbe (prema mojoj skici)
- Zaobljeni kvadrat (2 kartice u redu).
- Gore: ikona vježbe (mali statični stickman u položaju te vježbe).
- Ispod ikone: ime vježbe.
- Na dnu kartice, centrirano: **pilula s težinom** (npr. "60 kg"). Dodir na
  pilulu → uređivanje težine; dodir na ostatak kartice → ekran vježbe.
- Boje ne moraju biti kao na skici – sve u crno-crvenoj temi.

### Vježbe
- Prekidač Push / Pull / Legs, ispod mreža ikona vježbi.
- Dodir na vježbu → ekran s animacijom stickmana (u petlji), uputama i čestim
  greškama. Gumb "Uredi" / "Obriši" za vježbe koje sam sam dodao.
- Vježba bez animacije prikazuje oznaku **"bez animacije"** umjesto stickmana.
- **Moja težina**: svaka vježba ima polje s težinom koju trenutno koristim
  (npr. "60 kg"). Vidi se ispod ikone u mreži i na ekranu vježbe.
  - Dodir na težinu → upišem novu vrijednost (brzi gumbi −2.5 / +2.5 kg).
  - Svaka promjena sprema se s datumom → na ekranu vježbe je **povijest težina**
    (lista + mali graf kroz vrijeme).
  - Polje je opcionalno; vježba bez težine prikazuje "—" (npr. zgibovi).
- **"+ Nova vježba"**: naziv, kategorija (Push/Pull/Legs), upute (opcionalno).

### Trening
- "Započni trening" → odaberem dan (Push/Pull/Legs) i vježbe.
- Za svaku vježbu dodajem serije: ponavljanja × kg.
- Uz vježbu piše što sam zadnji put radio (npr. "Zadnje: 3×8 @ 60 kg").
- Polje za kg je unaprijed popunjeno mojom težinom s taba Vježbe. Završen
  trening **ne mijenja** tu težinu automatski – mijenjam je samo ja.
- "Završi" sprema trening; povijest treninga po datumima.

### Progress
- "Dodaj sliku" → kamera ili galerija; datum se sprema automatski.
- Vremenska linija slika (najnovija gore).
- Usporedba: odaberem dvije slike i vidim ih jednu pored druge.
- Ako je zadnja slika starija od 30 dana → podsjetnik unutar aplikacije
  (bez push obavijesti).

### Postavke
- **Izvezi vježbe** – datoteka s vježbama koje sam dodao (za slanje Claudeu
  da napravi animacije).
- **Backup** – izvoz svih podataka (vježbe, treninzi, slike) u jednu datoteku.
- **Vrati backup** – uvoz te datoteke.

## Izgled: liquid glass i animacije

### Liquid glass
- Pozadina nije ravna crna: duboka crna s nekoliko mutnih tamnocrvenih "mrlja"
  svjetla koje se polako pomiču – staklo treba nešto iza sebe da bi se vidjelo.
- Stakleni elementi (prozirni, zamućuju pozadinu, tanki svijetli rub, blagi
  odsjaj gore): traka s tabovima, prekidač Push/Pull/Legs, kartice vježbi,
  pilula s težinom, prozori za uređivanje i dodavanje.
- Crvena za naglaske: odabrani tab, klizač, gumbi, graf težine.

### Animacije (glatko, ~60 fps)
- **Promjena taba**: sadržaj klizi i pretapa se; crveni indikator "teče" do
  novog taba.
- **Push/Pull/Legs**: klizač se pomiče, kartice ulaze jedna za drugom
  (kratki kaskadni efekt).
- **Kartica → ekran vježbe**: kartica se raširi u cijeli ekran (ikona i ime
  "prelete" na svoje mjesto); natrag se skupi u karticu.
- **Dodir kartice/gumba**: blago udubljenje (skaliranje) – osjećaj pritiska.
- **Promjena težine**: broj se "odbroji" do nove vrijednosti.
- **Prozori** (nova vježba, uredi težinu): izlaze odozdo kao staklena ploča,
  pozadina se zamuti.
- **Progress slike**: otvaranje slike preko cijelog ekrana iz minijature.
- Ako je na mobitelu uključeno "smanji animacije", animacije se skraćuju na
  jednostavno pretapanje.

## Kako se dodaju animacije za nove vježbe
1. U teretani dodam vježbu kao tekst.
2. Doma izvezem vježbe i pošaljem ih Claudeu.
3. Claude nacrta stickman animaciju i ubaci je u kod.
4. Nova verzija se objavi; mobitel je povuče kad sljedeći put ima internet.
5. Aplikacija spoji animaciju s mojom vježbom po nazivu. Moji podaci ostaju.

## Pristupi (razmotreni)
| Pristup | Za | Protiv |
|---|---|---|
| **PWA** (web aplikacija instalirana na zaslon) – **odabrano** | jednostavan HTML/JS, bez Android Studija, lako ažuriranje, radi offline | podaci u pregledniku se mogu obrisati ako očistim podatke Chromea → zato backup |
| Native APK (Flutter / Capacitor) | prava aplikacija, sigurnija pohrana | treba Android Studio, svako ažuriranje = nova instalacija APK-a |
| Samo web stranica bez offlinea | najjednostavnije | ne radi bez signala – otpada |

Za animacije nove vježbe razmotreni su i gotov set pokreta i vlastiti video;
odabrano je **samo tekst, a Claude naknadno crta animaciju**. Set pokreta se
može dodati kasnije ako zatreba.

## Tehničke odluke (Claudeova odluka)
- Čisti HTML, CSS i JavaScript, bez frameworka i build alata.
- Service worker za offline rad i automatsko ažuriranje.
- Podaci i slike u IndexedDB-u; slike se pri spremanju smanje (~1080 px) da ne
  zauzimaju previše mjesta.
- Animacije su SVG stickmani animirani u kodu (ključni položaji zglobova po vježbi).
- Liquid glass preko CSS `backdrop-filter` (blur + saturacija), prijelazi preko
  View Transitions API-ja i CSS animacija; samo `transform`/`opacity` da ostane
  glatko i na slabijem mobitelu.
- Hosting: GitHub Pages (besplatno, HTTPS – potrebno za instalaciju PWA).
- Vježbe iz koda i moje vježbe se spajaju po nazivu (neosjetljivo na velika/mala slova).

## Otvoreno / prepušteno izvođaču
- **Popis početnih vježbi** – šaljem ga ja; dok ga nema, aplikacija se gradi s
  nekoliko primjera (npr. bench press, zgib, čučanj).
- **GitHub račun** za hosting – trebam ga ja napraviti (ili koristiti postojeći).
- Točan izgled ikona vježbi, font i animacije prijelaza – izvođačeva odluka,
  unutar crno-crvene teme.
