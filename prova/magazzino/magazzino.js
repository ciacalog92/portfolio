/* Ordine ricambi al magazzino (prova): catalogo ricambi per iPhone, iPad e Mac,
   carrello con quantità e invio su WhatsApp al magazzino. */
(function () {
  'use strict';

  var NUMERO_MAGAZZINO = '3471226485';
  var KEY_CART = 'mag_carrello_v1';
  var KEY_SENT = 'mag_inviati_v1';

  /* ---------- modelli ---------- */
  var MODELLI = {
    iPhone: ['iPhone 8', 'iPhone 8 Plus', 'iPhone X', 'iPhone XR', 'iPhone XS', 'iPhone XS Max', 'iPhone SE 2020', 'iPhone SE 2022',
        'iPhone 11', 'iPhone 11 Pro', 'iPhone 11 Pro Max', 'iPhone 12 Mini', 'iPhone 12', 'iPhone 12 Pro', 'iPhone 12 Pro Max',
        'iPhone 13 Mini', 'iPhone 13', 'iPhone 13 Pro', 'iPhone 13 Pro Max', 'iPhone 14', 'iPhone 14 Plus', 'iPhone 14 Pro', 'iPhone 14 Pro Max',
        'iPhone 15', 'iPhone 15 Plus', 'iPhone 15 Pro', 'iPhone 15 Pro Max', 'iPhone 16e', 'iPhone 16', 'iPhone 16 Plus', 'iPhone 16 Pro', 'iPhone 16 Pro Max',
        'iPhone 17e', 'iPhone 17', 'iPhone Air', 'iPhone 17 Pro', 'iPhone 17 Pro Max'],
    iPad: ['iPad (1ª gen, 2010)', 'iPad 2 (2011)', 'iPad (3ª gen, 2012)', 'iPad (4ª gen, 2012)', 'iPad (5ª gen, 2017)', 'iPad (6ª gen, 2018)',
        'iPad (7ª gen, 2019)', 'iPad (8ª gen, 2020)', 'iPad (9ª gen, 2021)', 'iPad (10ª gen, 2022)', 'iPad A16 (11ª gen, 2025)',
        'iPad mini (1ª gen, 2012)', 'iPad mini 2 (2013)', 'iPad mini 3 (2014)', 'iPad mini 4 (2015)', 'iPad mini (5ª gen, 2019)',
        'iPad mini (6ª gen, 2021)', 'iPad mini A17 Pro (7ª gen, 2024)',
        'iPad Air (1ª gen, 2013)', 'iPad Air 2 (2014)', 'iPad Air (3ª gen, 2019)', 'iPad Air (4ª gen, 2020)', 'iPad Air (5ª gen, M1, 2022)',
        'iPad Air 11" M2 (2024)', 'iPad Air 13" M2 (2024)', 'iPad Air 11" M3 (2025)', 'iPad Air 13" M3 (2025)',
        'iPad Pro 12,9" (1ª gen, 2015)', 'iPad Pro 9,7" (2016)', 'iPad Pro 10,5" (2017)', 'iPad Pro 12,9" (2ª gen, 2017)',
        'iPad Pro 11" (1ª gen, 2018)', 'iPad Pro 12,9" (3ª gen, 2018)', 'iPad Pro 11" (2ª gen, 2020)', 'iPad Pro 12,9" (4ª gen, 2020)',
        'iPad Pro 11" (3ª gen, M1, 2021)', 'iPad Pro 12,9" (5ª gen, M1, 2021)', 'iPad Pro 11" (4ª gen, M2, 2022)', 'iPad Pro 12,9" (6ª gen, M2, 2022)',
        'iPad Pro 11" M4 (2024)', 'iPad Pro 13" M4 (2024)', 'iPad Pro 11" M5 (2025)', 'iPad Pro 13" M5 (2025)'],
    Mac: ['MacBook 12" (2015)', 'MacBook 12" (2016)', 'MacBook 12" (2017)',
        'MacBook Air 11" (2010-2015)', 'MacBook Air 13" (2010-2017)', 'MacBook Air 13" Retina (2018)', 'MacBook Air 13" Retina (2019)',
        'MacBook Air 13" Retina (2020, Intel)', 'MacBook Air 13" M1 (2020)', 'MacBook Air 13" M2 (2022)', 'MacBook Air 15" M2 (2023)',
        'MacBook Air 13" M3 (2024)', 'MacBook Air 15" M3 (2024)', 'MacBook Air 13" M4 (2025)', 'MacBook Air 15" M4 (2025)',
        'MacBook Pro 13" Retina (2012-2015)', 'MacBook Pro 15" Retina (2012-2015)', 'MacBook Pro 13" (2016-2017, 2 porte)',
        'MacBook Pro 13" Touch Bar (2016-2019)', 'MacBook Pro 15" Touch Bar (2016-2019)', 'MacBook Pro 16" (2019, Intel)',
        'MacBook Pro 13" (2020, Intel)', 'MacBook Pro 13" M1 (2020)', 'MacBook Pro 13" M2 (2022)',
        'MacBook Pro 14" M1 Pro/Max (2021)', 'MacBook Pro 16" M1 Pro/Max (2021)', 'MacBook Pro 14" M2 Pro/Max (2023)', 'MacBook Pro 16" M2 Pro/Max (2023)',
        'MacBook Pro 14" M3 (2023)', 'MacBook Pro 14" M3 Pro/Max (2023)', 'MacBook Pro 16" M3 Pro/Max (2023)',
        'MacBook Pro 14" M4 (2024)', 'MacBook Pro 14" M4 Pro/Max (2024)', 'MacBook Pro 16" M4 Pro/Max (2024)', 'MacBook Pro 14" M5 (2025)'].concat([
      'iMac 21,5" (2012-2019, Intel)', 'iMac 27" (2012-2020, Intel)', 'iMac Pro 27" (2017)', 'iMac 24" M1 (2021)', 'iMac 24" M3 (2023)', 'iMac 24" M4 (2024)',
      'Mac mini (2014, Intel)', 'Mac mini (2018, Intel)', 'Mac mini M1 (2020)', 'Mac mini M2 (2023)', 'Mac mini M4 (2024)'
    ])
  };

  /* Codici modello Apple (A1234) -> dispositivo e modello. Se un codice non e in elenco
     il modello si scrive a mano. */
  var CODICI = {};
  [
    ['iPhone', 'iPhone 8', 'A1863 A1905 A1906'], ['iPhone', 'iPhone 8 Plus', 'A1864 A1897 A1898'],
    ['iPhone', 'iPhone X', 'A1865 A1901 A1902'], ['iPhone', 'iPhone XR', 'A1984 A2105 A2106 A2108'],
    ['iPhone', 'iPhone XS', 'A1920 A2097 A2098 A2100'], ['iPhone', 'iPhone XS Max', 'A1921 A2101 A2102 A2104'],
    ['iPhone', 'iPhone 11', 'A2111 A2221 A2223'], ['iPhone', 'iPhone 11 Pro', 'A2160 A2215 A2217'],
    ['iPhone', 'iPhone 11 Pro Max', 'A2161 A2218 A2220'], ['iPhone', 'iPhone SE 2020', 'A2275 A2296 A2298'],
    ['iPhone', 'iPhone 12 Mini', 'A2176 A2398 A2399 A2400'], ['iPhone', 'iPhone 12', 'A2172 A2402 A2403 A2404'],
    ['iPhone', 'iPhone 12 Pro', 'A2341 A2406 A2407 A2408'], ['iPhone', 'iPhone 12 Pro Max', 'A2342 A2410 A2411 A2412'],
    ['iPhone', 'iPhone 13 Mini', 'A2481 A2626 A2628 A2629 A2630'], ['iPhone', 'iPhone 13', 'A2482 A2631 A2633 A2634 A2635'],
    ['iPhone', 'iPhone 13 Pro', 'A2483 A2636 A2638 A2639 A2640'], ['iPhone', 'iPhone 13 Pro Max', 'A2484 A2641 A2643 A2644 A2645'],
    ['iPhone', 'iPhone SE 2022', 'A2595 A2782 A2783 A2784 A2785'],
    ['iPhone', 'iPhone 14', 'A2649 A2881 A2882 A2883 A2884'], ['iPhone', 'iPhone 14 Plus', 'A2632 A2885 A2886 A2887 A2888'],
    ['iPhone', 'iPhone 14 Pro', 'A2650 A2889 A2890 A2891 A2892'], ['iPhone', 'iPhone 14 Pro Max', 'A2651 A2893 A2894 A2895 A2896'],
    ['iPhone', 'iPhone 15', 'A2846 A3089 A3090 A3092'], ['iPhone', 'iPhone 15 Plus', 'A2847 A3093 A3094 A3096'],
    ['iPhone', 'iPhone 15 Pro', 'A2848 A3101 A3102 A3104'], ['iPhone', 'iPhone 15 Pro Max', 'A2849 A3105 A3106 A3108'],
    ['iPhone', 'iPhone 16', 'A3081 A3286 A3287 A3288'], ['iPhone', 'iPhone 16 Plus', 'A3082 A3289 A3290 A3291'],
    ['iPhone', 'iPhone 16 Pro', 'A3083 A3292 A3293 A3294'], ['iPhone', 'iPhone 16 Pro Max', 'A3084 A3295 A3296 A3297'],

    ['iPad', 'iPad (5ª gen, 2017)', 'A1822 A1823'], ['iPad', 'iPad (6ª gen, 2018)', 'A1893 A1954'],
    ['iPad', 'iPad (7ª gen, 2019)', 'A2197 A2198 A2200'], ['iPad', 'iPad (8ª gen, 2020)', 'A2270 A2428 A2429 A2430'],
    ['iPad', 'iPad (9ª gen, 2021)', 'A2602 A2603 A2604 A2605'], ['iPad', 'iPad (10ª gen, 2022)', 'A2696 A2757 A2777'],
    ['iPad', 'iPad mini 4 (2015)', 'A1538 A1550'], ['iPad', 'iPad mini (5ª gen, 2019)', 'A2124 A2125 A2126 A2133'],
    ['iPad', 'iPad mini (6ª gen, 2021)', 'A2567 A2568 A2569'],
    ['iPad', 'iPad Air 2 (2014)', 'A1566 A1567'], ['iPad', 'iPad Air (3ª gen, 2019)', 'A2123 A2152 A2153 A2154'],
    ['iPad', 'iPad Air (4ª gen, 2020)', 'A2072 A2316 A2324 A2325'], ['iPad', 'iPad Air (5ª gen, M1, 2022)', 'A2588 A2589 A2591'],
    ['iPad', 'iPad Air 11" M2 (2024)', 'A2902 A2903 A2904'], ['iPad', 'iPad Air 13" M2 (2024)', 'A2898 A2899 A2900'],
    ['iPad', 'iPad Pro 12,9" (1ª gen, 2015)', 'A1584 A1652'], ['iPad', 'iPad Pro 9,7" (2016)', 'A1673 A1674 A1675'],
    ['iPad', 'iPad Pro 10,5" (2017)', 'A1701 A1709 A1852'], ['iPad', 'iPad Pro 12,9" (2ª gen, 2017)', 'A1670 A1671 A1821'],
    ['iPad', 'iPad Pro 11" (1ª gen, 2018)', 'A1934 A1979 A1980 A2013'], ['iPad', 'iPad Pro 12,9" (3ª gen, 2018)', 'A1876 A1895 A1983 A2014'],
    ['iPad', 'iPad Pro 11" (2ª gen, 2020)', 'A2068 A2228 A2230 A2231'], ['iPad', 'iPad Pro 12,9" (4ª gen, 2020)', 'A2069 A2229 A2232 A2233'],
    ['iPad', 'iPad Pro 11" (3ª gen, M1, 2021)', 'A2301 A2377 A2459 A2460'], ['iPad', 'iPad Pro 12,9" (5ª gen, M1, 2021)', 'A2378 A2379 A2461 A2462'],
    ['iPad', 'iPad Pro 11" (4ª gen, M2, 2022)', 'A2435 A2759 A2761 A2762'], ['iPad', 'iPad Pro 12,9" (6ª gen, M2, 2022)', 'A2436 A2437 A2764 A2766'],
    ['iPad', 'iPad Pro 11" M4 (2024)', 'A2836 A2837 A3006'], ['iPad', 'iPad Pro 13" M4 (2024)', 'A2925 A2926 A3007'],

    ['MacBook', 'MacBook 12" (2015)', 'A1534'],
    ['MacBook', 'MacBook Air 11" (2010-2015)', 'A1370 A1465'], ['MacBook', 'MacBook Air 13" (2010-2017)', 'A1369 A1466'],
    ['MacBook', 'MacBook Air 13" Retina (2018)', 'A1932'], ['MacBook', 'MacBook Air 13" Retina (2020, Intel)', 'A2179'],
    ['MacBook', 'MacBook Air 13" M1 (2020)', 'A2337'], ['MacBook', 'MacBook Air 13" M2 (2022)', 'A2681'],
    ['MacBook', 'MacBook Air 15" M2 (2023)', 'A2941'], ['MacBook', 'MacBook Air 13" M3 (2024)', 'A3113'],
    ['MacBook', 'MacBook Air 15" M3 (2024)', 'A3114'], ['MacBook', 'MacBook Air 13" M4 (2025)', 'A3240'],
    ['MacBook', 'MacBook Air 15" M4 (2025)', 'A3241'],
    ['MacBook', 'MacBook Pro 13" Retina (2012-2015)', 'A1425 A1502'], ['MacBook', 'MacBook Pro 15" Retina (2012-2015)', 'A1398'],
    ['MacBook', 'MacBook Pro 13" (2016-2017, 2 porte)', 'A1708'], ['MacBook', 'MacBook Pro 13" Touch Bar (2016-2019)', 'A1706 A1989 A2159'],
    ['MacBook', 'MacBook Pro 15" Touch Bar (2016-2019)', 'A1707 A1990'], ['MacBook', 'MacBook Pro 16" (2019, Intel)', 'A2141'],
    ['MacBook', 'MacBook Pro 13" (2020, Intel)', 'A2251 A2289'], ['MacBook', 'MacBook Pro 13" M1 (2020)', 'A2338'],
    ['MacBook', 'MacBook Pro 14" M1 Pro/Max (2021)', 'A2442'], ['MacBook', 'MacBook Pro 16" M1 Pro/Max (2021)', 'A2485'],
    ['MacBook', 'MacBook Pro 14" M2 Pro/Max (2023)', 'A2779'], ['MacBook', 'MacBook Pro 16" M2 Pro/Max (2023)', 'A2780'],
    ['MacBook', 'MacBook Pro 14" M3 (2023)', 'A2918'], ['MacBook', 'MacBook Pro 14" M3 Pro/Max (2023)', 'A2992'],
    ['MacBook', 'MacBook Pro 16" M3 Pro/Max (2023)', 'A2991']
  ].forEach(function (r) { r[2].split(' ').forEach(function (c) { CODICI[c] = [r[0], r[1]]; }); });
  /* A1932 copre Air Retina 2018 e 2019; A2338 copre MacBook Pro 13" M1 (2020) e M2 (2022) */
  var CODICI_NOTA = { A1932: 'anche 2019', A2338: 'anche M2 (2022)' };

  /* ---------- catalogo ricambi ----------
     Ogni ricambio: [nome, categoria, opzioni qualità (chiave), colore? (true/false)]
     Le voci dipendono dalle caratteristiche del modello. */
  var Q = {
    std: [],
    oled: [],
    lcd: [],
    batt: [],
    nessuna: [],  // ricambi: nessuna scelta di qualità
    cover: ['Silicone', 'Trasparente', 'MagSafe trasparente', 'Rinforzata antiurto', 'A libro (flip)'],
    vetro: ['Vetro temperato', 'Vetro temperato privacy', 'Vetro full cover', 'Pellicola idrogel'],
    camera: ['Vetrino', 'Anello in metallo'],
    coverIpad: ['Smart Folio', 'Custodia rinforzata', 'Custodia con tastiera', 'Trasparente'],
    coverMac: ['Guscio rigido trasparente', 'Guscio rigido opaco', 'Custodia in neoprene'],
    pellMac: ['Pellicola schermo', 'Pellicola schermo antiriflesso', 'Copritastiera in silicone'],
    lung: ['1 m', '2 m'],
    lung2: ['2 m'],
    mah: ['5.000 mAh', '10.000 mAh'],
    tipoAcc: ['Originale Apple', 'Compatibile']
  };
  var CAT = ['Schermo', 'Batteria e ricarica', 'Fotocamere', 'Sblocco', 'Audio', 'Tasti e flex', 'Scocca e vetri', 'Scheda e connettività', 'Interni', 'Consumabili', 'Accessori per il modello', 'Cavi', 'Alimentatori', 'Ricarica wireless', 'Audio e adattatori', 'Altri accessori'];

  function num(m) { var x = /iPhone (\d+)/.exec(m); if (x) return +x[1]; if (/iPhone X/.test(m)) return 10; if (/SE 2022/.test(m)) return 9; if (/SE/.test(m)) return 8; if (/Air/.test(m)) return 17; return 0; }

  function partiIphone(m) {
    var n = num(m), home = /iPhone (8|SE)/.test(m), pro = /Pro/.test(m), single = /XR|SE|16e|17e|Air|iPhone 8$/.test(m);
    var oled = !(home || /XR/.test(m) || m === 'iPhone 11'), usbc = n >= 15 || /Air/.test(m);
    var p = [
      ['Display completo', 'Schermo', oled ? 'oled' : 'lcd', false],
      ['Batteria', 'Batteria e ricarica', 'batt', false],
      ['Connettore di ricarica ' + (usbc ? 'USB-C' : 'Lightning') + ' (flex)', 'Batteria e ricarica', 'std', true],
      ['Bobina ricarica wireless / MagSafe', 'Batteria e ricarica', 'std', false],
      ['Fotocamera posteriore principale', 'Fotocamere', 'std', false],
      ['Fotocamera frontale', 'Fotocamere', 'std', false],
      ['Vetrino fotocamera posteriore', 'Fotocamere', 'nessuna', true],
      ['Altoparlante inferiore', 'Audio', 'std', false],
      ['Capsula auricolare', 'Audio', 'std', false],
      ['Microfono', 'Audio', 'std', false],
      ['Flex tasto accensione', 'Tasti e flex', 'std', false],
      ['Flex tasti volume', 'Tasti e flex', 'std', false],
      ['Motore vibrazione (Taptic Engine)', 'Tasti e flex', 'std', false],
      ['Vetro posteriore (back glass)', 'Scocca e vetri', 'std', true],
      ['Scocca completa (telaio)', 'Scocca e vetri', 'std', true],
      ['Carrello SIM', 'Scocca e vetri', 'nessuna', true],
      ['Scheda madre', 'Scheda e connettività', 'std', false],
      ['Antenna / flex antenna', 'Scheda e connettività', 'std', false],
      ['Lettore SIM', 'Scheda e connettività', 'std', false],
      ['Adesivo display', 'Consumabili', 'nessuna', false],
      ['Adesivo batteria', 'Consumabili', 'nessuna', false],
      ['Kit viti', 'Consumabili', 'nessuna', false]
    ];
    if (!single) p.splice(5, 0, [n >= 11 && !/XS/.test(m) ? 'Fotocamera grandangolo (ultra-wide)' : 'Teleobiettivo', 'Fotocamere', 'std', false]);
    if (pro) p.splice(5, 0, ['Teleobiettivo', 'Fotocamere', 'std', false]);
    if (/8 Plus/.test(m)) p.splice(5, 0, ['Teleobiettivo', 'Fotocamere', 'std', false]);
    if (pro && n >= 12) p.splice(5, 0, ['Sensore LiDAR', 'Fotocamere', 'std', false]);
    if (home) p.push(['Tasto Home con Touch ID', 'Sblocco', 'std', true]);
    else p.push(['Modulo Face ID (proiettore punti / flood)', 'Sblocco', 'std', false], ['Sensore di prossimità (flex)', 'Sblocco', 'std', false]);
    if ((n === 15 && pro) || n >= 16 || /Air/.test(m)) p.push(['Flex tasto Azione', 'Tasti e flex', 'std', false]);
    if ((n >= 16 && !/16e|17e/.test(m)) || /Air/.test(m)) p.push(['Flex tasto Controllo fotocamera', 'Tasti e flex', 'std', false]);
    return dedupe(p);
  }

  function partiIpad(m) {
    var base = /^iPad \(|^iPad A16/.test(m), pro = /Pro/.test(m), mini = /mini/.test(m), air = /Air/.test(m);
    var oldGen = /(1ª|3ª|4ª|5ª|6ª|7ª|8ª|9ª) gen|iPad 2 |mini \(1ª|mini 2|mini 3|mini 4|mini \(5ª|Air \(1ª|Air 2|Air \(3ª|9,7|10,5|12,9" \(1ª|12,9" \(2ª/.test(m);
    var home = oldGen, faceId = pro && !/9,7|10,5|\(1ª gen, 2015\)|\(2ª gen, 2017\)/.test(m), topTouch = !home && !faceId;
    var usbc = !home && !/iPad \(9ª/.test(m);
    var separateGlass = base && home;   // iPad base non laminati: vetro touch e LCD separati
    var oled = /M4|M5/.test(m) && pro;
    var p = separateGlass ? [
      ['Vetro touch (digitizer)', 'Schermo', 'std', true],
      ['Display LCD', 'Schermo', 'lcd', false]
    ] : [['Display completo (vetro + ' + (oled ? 'OLED' : 'LCD') + ')', 'Schermo', oled ? 'oled' : 'lcd', false]];
    p = p.concat([
      ['Batteria', 'Batteria e ricarica', 'batt', false],
      ['Connettore di ricarica ' + (usbc ? 'USB-C' : 'Lightning') + ' (flex)', 'Batteria e ricarica', 'std', false],
      ['Fotocamera posteriore', 'Fotocamere', 'std', false],
      ['Fotocamera frontale', 'Fotocamere', 'std', false],
      ['Vetrino fotocamera', 'Fotocamere', 'nessuna', false],
      ['Altoparlanti', 'Audio', 'std', false],
      ['Microfono', 'Audio', 'std', false],
      ['Flex tasti volume', 'Tasti e flex', 'std', false],
      ['Flex tasto accensione', 'Tasti e flex', 'std', false],
      ['Scocca posteriore', 'Scocca e vetri', 'std', true],
      ['Scheda madre', 'Scheda e connettività', 'std', false],
      ['Antenna Wi-Fi / cellulare', 'Scheda e connettività', 'std', false],
      ['Adesivo display', 'Consumabili', 'nessuna', false],
      ['Caricatore USB-C 20W', 'Accessori per il modello', 'tipoAcc', false]
    ]);
    if (home) p.push(['Tasto Home' + (/(1ª|2 |3ª|4ª) gen|iPad 2 |mini \(1ª|mini 2|Air \(1ª/.test(m) ? '' : ' con Touch ID'), 'Sblocco', 'std', true]);
    if (topTouch) p.push(['Tasto superiore con Touch ID', 'Sblocco', 'std', true]);
    if (faceId) p.push(['Modulo Face ID', 'Sblocco', 'std', false]);
    if (pro && !/9,7|10,5/.test(m) && !/1ª gen, 2015|2ª gen, 2017/.test(m)) p.push(['Sensore LiDAR', 'Fotocamere', 'std', false]);
    if (pro || (air && !/1ª|Air 2/.test(m)) || (base && !/(1ª|3ª|4ª|5ª|6ª) gen|iPad 2 /.test(m))) p.push(['Smart Connector (flex)', 'Scheda e connettività', 'std', false]);
    if (mini || air || pro || base) p.push(['Flex SIM / lettore SIM (modelli cellular)', 'Scheda e connettività', 'std', false]);
    return dedupe(p);
  }

  function partiMac(m) {
    var as = /M\d/.test(m), touchBar = /Touch Bar/.test(m);
    if (/iMac/.test(m)) {
      return dedupe([
        ['Display (pannello completo)', 'Schermo', 'std', false],
        ['Vetro frontale', 'Schermo', 'nessuna', false],
        ['Alimentatore interno / esterno', 'Batteria e ricarica', 'std', false],
        ['Webcam FaceTime', 'Fotocamere', 'std', false],
        ['Altoparlanti', 'Audio', 'std', false],
        ['Microfoni', 'Audio', 'std', false],
        ['Scheda madre', 'Scheda e connettività', 'std', false],
        [as ? 'Modulo Wi-Fi / Bluetooth (antenne)' : 'Scheda Wi-Fi / Bluetooth', 'Scheda e connettività', 'std', false],
        [as ? 'Archiviazione (SSD saldato: ricambio scheda)' : 'SSD / Fusion Drive / HDD', 'Interni', 'std', false],
        ['Ventola', 'Interni', 'std', false],
        ['Cavi e flex interni', 'Interni', 'std', false],
        ['Piede / supporto', 'Scocca e vetri', 'nessuna', true],
        ['Adesivo display', 'Consumabili', 'nessuna', false],
        ['Magic Keyboard / Mouse', 'Accessori per il modello', 'tipoAcc', true]
      ]);
    }
    if (/Mac mini/.test(m)) {
      return dedupe([
        ['Alimentatore interno', 'Batteria e ricarica', 'std', false],
        ['Scheda madre', 'Scheda e connettività', 'std', false],
        ['Modulo Wi-Fi / Bluetooth (antenne)', 'Scheda e connettività', 'std', false],
        [as ? 'Archiviazione (SSD saldato: ricambio scheda)' : 'SSD / HDD', 'Interni', 'std', false],
        ['Ventola', 'Interni', 'std', false],
        ['Scheda porte I/O', 'Scheda e connettività', 'std', false],
        ['Coperchio inferiore', 'Scocca e vetri', 'nessuna', false],
        ['Cavo di alimentazione', 'Accessori per il modello', 'nessuna', false]
      ]);
    }
    var p = [
      ['Display completo (assemblato)', 'Schermo', 'std', true],
      ['Pannello LCD', 'Schermo', 'lcd', false],
      ['Cavo flex display', 'Schermo', 'std', false],
      ['Batteria', 'Batteria e ricarica', 'batt', false],
      [/MagSafe|M2|M3|M4|M5|14"|16"|2010-2015|2010-2017|Retina \(2012-2015\)/.test(m) && !/13" M1|13" M2 \(2022\)/.test(m) ? 'Scheda / connettore MagSafe' : 'Scheda porte USB-C', 'Batteria e ricarica', 'std', false],
      ['Alimentatore / caricatore', 'Batteria e ricarica', 'std', false],
      ['Webcam FaceTime', 'Fotocamere', 'std', false],
      ['Tastiera', 'Tasti e flex', 'std', false],
      ['Top case (con tastiera)', 'Scocca e vetri', 'std', true],
      ['Trackpad', 'Tasti e flex', 'std', false],
      ['Flex trackpad', 'Tasti e flex', 'std', false],
      ['Altoparlanti', 'Audio', 'std', false],
      ['Microfoni', 'Audio', 'std', false],
      ['Scocca inferiore (bottom case)', 'Scocca e vetri', 'std', true],
      ['Cerniere display', 'Scocca e vetri', 'std', false],
      ['Scheda madre (logic board)', 'Scheda e connettività', 'std', false],
      ['Antenne Wi-Fi / Bluetooth', 'Scheda e connettività', 'std', false],
      ['Ventola', 'Interni', 'std', false],
      ['Dissipatore', 'Interni', 'std', false],
      ['Pasta termica / pad termici', 'Consumabili', 'nessuna', false],
      ['Adesivo batteria', 'Consumabili', 'nessuna', false],
      ['Piedini in gomma', 'Consumabili', 'nessuna', false],
      ['Kit viti', 'Consumabili', 'nessuna', false]
    ];
    if (!as) p.push(['SSD', 'Interni', 'std', false]);
    if (touchBar) p.push(['Touch Bar', 'Tasti e flex', 'std', false]);
    if (touchBar || as) p.push(['Sensore Touch ID (tasto accensione)', 'Sblocco', 'std', false]);
    if (/Air 13" M1/.test(m)) p = p.filter(function (x) { return x[0] !== 'Ventola'; });
    return dedupe(p);
  }

  function dedupe(p) { var seen = {}; return p.filter(function (x) { if (seen[x[0]]) return false; seen[x[0]] = 1; return true; }); }
  function accModello(tipo, m) {
    if (tipo === 'iPhone') return [['Cover', 'Accessori per il modello', 'cover', true], ['Vetro / pellicola schermo', 'Accessori per il modello', 'vetro', false], ['Protezione fotocamera', 'Accessori per il modello', 'camera', true]];
    if (tipo === 'iPad') return [['Cover / custodia', 'Accessori per il modello', 'coverIpad', true], ['Vetro / pellicola schermo', 'Accessori per il modello', 'vetro', false]];
    if (/MacBook/.test(m)) return [['Cover', 'Accessori per il modello', 'coverMac', true], ['Pellicola / copritastiera', 'Accessori per il modello', 'pellMac', false]];
    return [];
  }
  var ACC_GENERICI = [
    ['Cavo USB-C → Lightning', 'Cavi', 'lung', false], ['Cavo USB-C → USB-C', 'Cavi', 'lung', false], ['Cavo USB-A → Lightning', 'Cavi', 'lung', false],
    ['Cavo USB-C intrecciato 240W', 'Cavi', 'lung2', false], ['Cavo MagSafe 3 (Mac)', 'Cavi', 'lung2', true],
    ['Alimentatore USB-C 20W', 'Alimentatori', 'tipoAcc', false], ['Alimentatore USB-C 30W', 'Alimentatori', 'tipoAcc', false],
    ['Alimentatore doppia porta USB-C 35W', 'Alimentatori', 'tipoAcc', false], ['Alimentatore USB-C 70W (Mac)', 'Alimentatori', 'tipoAcc', false],
    ['Alimentatore USB-C 96W / 140W (Mac)', 'Alimentatori', 'tipoAcc', false],
    ['Caricatore MagSafe', 'Ricarica wireless', 'tipoAcc', false], ['Base di ricarica 3 in 1', 'Ricarica wireless', 'nessuna', false], ['Power bank MagSafe', 'Ricarica wireless', 'mah', true],
    ['Auricolari USB-C', 'Audio e adattatori', 'tipoAcc', false], ['Auricolari Lightning', 'Audio e adattatori', 'tipoAcc', false],
    ['Adattatore Lightning → jack 3,5 mm', 'Audio e adattatori', 'tipoAcc', false], ['Adattatore USB-C → jack 3,5 mm', 'Audio e adattatori', 'tipoAcc', false],
    ['Adattatore USB-C → USB-A', 'Audio e adattatori', 'nessuna', false], ['Hub USB-C multiporta', 'Audio e adattatori', 'nessuna', false],
    ['Supporto auto magnetico', 'Altri accessori', 'nessuna', false], ['Pennino capacitivo / compatibile Pencil', 'Altri accessori', 'nessuna', false],
    ['Panno e kit pulizia', 'Altri accessori', 'nessuna', false]
  ];
  var ACCESSORI = 'Accessori (tutti i modelli)';
  function parti(tipo, m) {
    if (tipo === 'Accessori') return ACC_GENERICI;
    return (tipo === 'iPhone' ? partiIphone(m) : tipo === 'iPad' ? partiIpad(m) : partiMac(m)).concat(accModello(tipo, m));
  }

  /* ---------- stato ---------- */
  var ui = { tipo: 'iPhone', modello: '', q: '', note: '' };
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var cart = load(KEY_CART, []);   // [{tipo, modello, pezzo, qualita, colore, qty}]
  function saveCart() { store(KEY_CART, cart); }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function today() { var d = new Date(); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function toast(t) { var old = document.querySelectorAll('.toast'); for (var i = 0; i < old.length; i++) old[i].remove(); var el = document.createElement('div'); el.className = 'toast'; el.textContent = t; document.body.appendChild(el); requestAnimationFrame(function () { el.classList.add('show'); }); setTimeout(function () { el.classList.remove('show'); setTimeout(function () { el.remove(); }, 300); }, 2200); }
  function totPezzi() { return cart.reduce(function (a, x) { return a + x.qty; }, 0); }
  /* ---------- codici magazzino (condivisi nel database) ---------- */
  var REST_COD = 'https://veirkdcidicngnbomgel.supabase.co/rest/v1/codici_magazzino';
  var KEY_COD = 'mag_codici_v1';
  var COD = load(KEY_COD, {});            // "modello|pezzo" -> codice
  function ck(modello, pezzo) { return modello + '|' + pezzo; }
  function codiceDi(modello, pezzo) { return COD[ck(modello, pezzo)] || ''; }
  function canDb() { return !!(window.IGAuth && window.IGAuth.ready && window.IGAuth.ready()); }
  function caricaCodici() {
    if (!canDb()) return;
    window.IGAuth.fetch(REST_COD + '?select=modello,pezzo,codice&limit=10000', { headers: {} })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        if (!rows) return;
        var m = {}; rows.forEach(function (r) { m[ck(r.modello, r.pezzo)] = r.codice; });
        COD = m; store(KEY_COD, COD);
        cart.forEach(function (x) { if (!x.codice && COD[ck(x.modello, x.pezzo)]) x.codice = COD[ck(x.modello, x.pezzo)]; });
        saveCart(); renderParti(); renderCart();
      }).catch(function () {});
  }
  function salvaCodice(tipo, modello, pezzo, codice) {
    codice = String(codice || '').trim().toUpperCase().replace(/\s+/g, '');
    var k = ck(modello, pezzo), prima = COD[k];
    if (codice) COD[k] = codice; else delete COD[k];
    store(KEY_COD, COD);
    cart.forEach(function (x) { if (x.modello === modello && x.pezzo === pezzo) x.codice = codice; });
    saveCart(); renderParti(); renderCart();
    if (!canDb()) { toast('Codice salvato su questo dispositivo'); return; }
    var req = codice
      ? window.IGAuth.fetch(REST_COD + '?on_conflict=modello,pezzo', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ tipo: tipo, modello: modello, pezzo: pezzo, codice: codice, updated_at: new Date().toISOString() }]) })
      : window.IGAuth.fetch(REST_COD + '?modello=eq.' + encodeURIComponent(modello) + '&pezzo=eq.' + encodeURIComponent(pezzo), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    req.then(function (r) { if (!r.ok) throw new Error(); toast(codice ? 'Codice ' + codice + ' salvato per tutti i negozi' : 'Codice rimosso'); })
      .catch(function () { if (prima) COD[k] = prima; else delete COD[k]; store(KEY_COD, COD); renderParti(); renderCart(); toast('Codice non salvato: controlla la connessione'); });
  }
  function trovaPerCodice(c) {
    c = String(c || '').trim().toUpperCase();
    for (var k in COD) if (COD[k] === c) { var i = k.indexOf('|'); return { modello: k.slice(0, i), pezzo: k.slice(i + 1) }; }
    return null;
  }
  function tipoDi(modello) {
    if (modello === ACCESSORI) return 'Accessori';
    for (var t in MODELLI) if (MODELLI[t].indexOf(modello) >= 0) return t;
    return 'iPhone';
  }
  function codHtml(modello, pezzo, where) {
    var c = codiceDi(modello, pezzo);
    return '<button type="button" class="cod' + (c ? '' : ' none') + '" data-codedit="' + where + '" title="' + (c ? 'Modifica codice magazzino' : 'Aggiungi codice magazzino') + '">' + (c ? esc(c) : '+ codice') + '</button>';
  }

  function key(x) { return [x.modello, x.pezzo, x.qualita || '', x.colore || ''].join('|'); }

  /* ---------- modelli ---------- */
  function serie(tipo, m) {
    if (tipo === 'iPhone') { var n = /iPhone (\d+)/.exec(m); if (n) return 'iPhone ' + n[1]; if (/Air/.test(m)) return 'iPhone 17'; if (/SE/.test(m)) return 'iPhone SE'; return 'iPhone 8 / X'; }
    if (tipo === 'iPad') { if (/Pro/.test(m)) return 'iPad Pro'; if (/Air/.test(m)) return 'iPad Air'; if (/mini/.test(m)) return 'iPad mini'; return 'iPad'; }
    if (/iMac/.test(m)) return 'iMac'; if (/Mac mini/.test(m)) return 'Mac mini'; if (/MacBook Pro/.test(m)) return 'MacBook Pro'; if (/MacBook Air/.test(m)) return 'MacBook Air'; return 'MacBook';
  }
  function compatto() { return window.matchMedia('(max-width:900px)').matches && ui.modello && ui.tipo !== 'Accessori' && !ui.pick; }
  function renderModelli() {
    var pk = $('picked');
    if (pk) {
      pk.hidden = !compatto();
      if (compatto()) pk.innerHTML = '<div><small>' + esc(ui.tipo) + '</small><b>' + esc(ui.modello) + '</b></div><button type="button" class="chg" id="chg">Cambia</button>';
      $('modelli').hidden = compatto(); $('q').hidden = compatto() || ui.tipo === 'Accessori'; document.querySelector('.seg').hidden = compatto(); $('code-hint').hidden = compatto();
      if (compatto()) return;
    }
    if (ui.tipo === 'Accessori') {
      $('modelli').innerHTML = '<p class="muted" style="margin-top:12px">Cavi, alimentatori, ricarica wireless e adattatori validi per tutti i modelli. Cover, vetri e pellicole li trovi dentro ogni modello.</p>';
      $('q').hidden = true; return;
    }
    $('q').hidden = false;
    var q = ui.q.toLowerCase();
    var list = MODELLI[ui.tipo].slice().reverse().filter(function (m) { return !q || m.toLowerCase().indexOf(q) >= 0; });
    var groups = {}, order = [];
    list.forEach(function (m) { var s = serie(ui.tipo, m); if (!groups[s]) { groups[s] = []; order.push(s); } groups[s].push(m); });
    $('modelli').innerHTML = order.length ? order.map(function (s) {
      return '<div class="grp"><div class="grp-t">' + esc(s) + '</div><div class="chips">' + groups[s].map(function (m) {
        return '<button type="button" class="chip' + (m === ui.modello ? ' on' : '') + '" data-modello="' + esc(m) + '">' + esc(m.replace(/^iPhone |^iPad |^MacBook /, function (x) { return x === 'MacBook ' ? 'MacBook ' : ''; })) + '</button>';
      }).join('') + '</div></div>';
    }).join('') : '<p class="muted">Nessun modello trovato. Controlla il nome o il codice.</p>';
  }

  function renderParti() {
    var box = $('parti');
    if (ui.tipo === 'Accessori') ui.modello = ACCESSORI;
    if (!ui.modello) { box.innerHTML = '<div class="empty"><b>Scegli un modello</b>Tocca un modello qui a fianco, oppure scrivi il codice A (es. A2650).</div>'; $('parti-t').textContent = 'Ricambi'; return; }
    $('parti-t').textContent = ui.tipo === 'Accessori' ? 'Accessori' : 'Ricambi e accessori · ' + ui.modello;
    var ps = parti(ui.tipo, ui.modello);
    var byCat = {};
    ps.forEach(function (p) { (byCat[p[1]] = byCat[p[1]] || []).push(p); });
    box.innerHTML = CAT.filter(function (c) { return byCat[c]; }).map(function (c) {
      return '<div class="cat"><div class="cat-t">' + esc(c) + '</div>' + byCat[c].map(function (p) {
        var inCart = cart.filter(function (x) { return x.modello === ui.modello && x.pezzo === p[0]; }).reduce(function (a, x) { return a + x.qty; }, 0);
        var qs = Q[p[2]] || [];
        var sel = qs.length ? '<select class="sel-q" aria-label="Tipo di ' + esc(p[0]) + '">' + qs.map(function (q) { return '<option>' + esc(q) + '</option>'; }).join('') + '</select>' : '';
        var col = p[3] ? '<input class="inp-c" placeholder="Colore" aria-label="Colore di ' + esc(p[0]) + '" autocomplete="off">' : '';
        return '<div class="part' + (inCart ? ' has' : '') + (sel || col ? '' : ' noopt') + '" data-pezzo="' + esc(p[0]) + '">'
          + '<div class="part-n"><span class="pn">' + esc(p[0]) + '</span>' + codHtml(ui.modello, p[0], 'part') + (inCart ? '<span class="in">' + inCart + ' nell\'ordine</span>' : '') + (sel && col ? col : '') + '</div>'
          + '<div class="part-o">' + (sel || col) + '</div>'
          + '<div class="step"><button type="button" data-d="-1" aria-label="Meno">−</button><span class="qv">1</span><button type="button" data-d="1" aria-label="Più">+</button></div>'
          + '<button type="button" class="add" aria-label="Aggiungi ' + esc(p[0]) + '"><span class="add-t">Aggiungi</span></button>'
          + '</div>';
      }).join('') + '</div>';
    }).join('') + '<div class="cat"><div class="cat-t">Non in elenco</div>'
      + (ui.tipo === 'Accessori' ? '' : altroRow('Ricambio non in elenco, es. Flex NFC'))
      + altroRow('Accessorio non in elenco, es. Cover a portafoglio rossa') + '</div>';
  }

  function altroRow(ph) {
    return '<div class="part altro"><div class="part-n wide"><input class="inp-altro" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '" autocomplete="off"></div>'
      + '<div class="step"><button type="button" data-d="-1" aria-label="Meno">−</button><span class="qv">1</span><button type="button" data-d="1" aria-label="Più">+</button></div>' + '<button type="button" class="add"><span class="add-t">Aggiungi</span></button></div>';
  }

  /* ---------- carrello ---------- */
  function renderCart() {
    var n = totPezzi();
    $('cart-n').textContent = n ? n + (n === 1 ? ' pezzo' : ' pezzi') : '';
    $('bar-n').textContent = n + (n === 1 ? ' pezzo' : ' pezzi');
    $('bar').hidden = !n;
    if (!cart.length) { $('cart').innerHTML = '<div class="empty small"><b>Ordine vuoto</b>Aggiungi i ricambi da ordinare al magazzino.</div>'; $('send').disabled = true; updatePreview(); return; }
    $('send').disabled = false;
    var byModel = {}, order = [];
    cart.forEach(function (x, i) { if (!byModel[x.modello]) { byModel[x.modello] = []; order.push(x.modello); } byModel[x.modello].push([x, i]); });
    $('cart').innerHTML = order.map(function (m) {
      return '<div class="cm"><div class="cm-t">' + esc(m === ACCESSORI ? 'Accessori' : m) + '</div>' + byModel[m].map(function (r) {
        var x = r[0], i = r[1];
        return '<div class="ci" data-mod="' + esc(x.modello) + '" data-pez="' + esc(x.pezzo) + '"><div class="ci-n">' + esc(x.pezzo) + '<span>' + esc([x.qualita, x.colore].filter(Boolean).join(' · ')) + '</span>' + codHtml(x.modello, x.pezzo, 'cart') + '</div>'
          + '<div class="step sm"><button type="button" data-ci="' + i + '" data-d="-1" aria-label="Meno">−</button><span class="qv">' + x.qty + '</span><button type="button" data-ci="' + i + '" data-d="1" aria-label="Più">+</button></div></div>';
      }).join('') + '</div>';
    }).join('');
    updatePreview();
  }

  function message() {
    var byModel = {}, order = [];
    cart.forEach(function (x) { if (!byModel[x.modello]) { byModel[x.modello] = []; order.push(x.modello); } byModel[x.modello].push(x); });
    order.sort(function (a, b) { return (a === ACCESSORI) - (b === ACCESSORI); });
    var lines = ['📦 *ORDINE MAGAZZINO*', 'Data: ' + today(), ''];
    order.forEach(function (m) {
      lines.push('*' + (m === ACCESSORI ? 'Accessori' : m) + '*');
      byModel[m].forEach(function (x) { var c = x.codice || codiceDi(x.modello, x.pezzo); lines.push('• ' + x.qty + '× ' + x.pezzo + (x.qualita ? ' (' + x.qualita + ')' : '') + (x.colore ? ' · ' + x.colore : '') + (c ? ' — cod. ' + c : '')); });
      lines.push('');
    });
    lines.push('Totale pezzi: ' + totPezzi());
    var note = ($('note').value || '').trim();
    if (note) lines.push('Note: ' + note);
    return lines.join('\n');
  }
  function updatePreview() { $('preview').textContent = cart.length ? message() : '—'; }

  function addToCart(item) {
    var k = key(item);
    var ex = cart.filter(function (x) { return key(x) === k; })[0];
    if (ex) ex.qty += item.qty; else cart.push(item);
    saveCart(); renderCart(); renderParti();
    var row = document.querySelector('.part[data-pezzo="' + (window.CSS && CSS.escape ? CSS.escape(item.pezzo) : item.pezzo) + '"] .add');
    if (row) { row.classList.add('ok'); row.querySelector('.add-t').textContent = 'Aggiunto'; setTimeout(function () { if (row.isConnected) { row.classList.remove('ok'); row.querySelector('.add-t').textContent = 'Aggiungi'; } }, 1400); }
    toast(item.qty + '× ' + item.pezzo + ' nell\'ordine');
    ['cart-n', 'bar-n'].forEach(function (id) { var el = $(id); if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
    var ci = document.querySelector('#cart .ci[data-mod="' + (window.CSS && CSS.escape ? CSS.escape(item.modello) : item.modello) + '"][data-pez="' + (window.CSS && CSS.escape ? CSS.escape(item.pezzo) : item.pezzo) + '"]');
    if (ci) { ci.classList.add('new'); setTimeout(function () { ci.classList.remove('new'); }, 1200); }
  }

  function send() {
    if (!cart.length) return;
    var text = message();
    window.open('https://wa.me/39' + NUMERO_MAGAZZINO + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
    var sent = load(KEY_SENT, []);
    sent.unshift({ ts: new Date().toISOString(), items: cart, note: ($('note').value || '').trim(), pezzi: totPezzi() });
    store(KEY_SENT, sent.slice(0, 30));
    cart = []; saveCart(); $('note').value = '';
    renderCart(); renderParti(); renderSent();
    toast('Ordine inviato al magazzino');
  }

  function renderSent() {
    var sent = load(KEY_SENT, []);
    $('sent').innerHTML = sent.length ? sent.slice(0, 10).map(function (o, i) {
      var d = new Date(o.ts);
      var models = {}; o.items.forEach(function (x) { models[x.modello] = 1; });
      return '<div class="si"><div><div class="si-t">' + d.toLocaleDateString('it-IT') + ' ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) + ' · ' + o.pezzi + (o.pezzi === 1 ? ' pezzo' : ' pezzi') + '</div>'
        + '<div class="si-s">' + esc(Object.keys(models).join(', ')) + '</div></div><button type="button" class="lnk" data-reuse="' + i + '">Riusa</button></div>';
    }).join('') : '<p class="muted">Gli ordini inviati da questo dispositivo compaiono qui.</p>';
  }

  /* ---------- codice A ---------- */
  function cercaCodice(v) {
    var c = (v || '').trim().toUpperCase();
    var hint = $('code-hint');
    if (!/^A\d{4}$/.test(c)) { hint.textContent = ''; return false; }
    var hit = CODICI[c];
    if (!hit) { hint.textContent = 'Codice non in elenco: scegli il modello a mano.'; hint.className = 'hint'; return false; }
    var tipo = hit[0] === 'MacBook' ? 'Mac' : hit[0];
    setTipo(tipo); ui.modello = hit[1]; ui.q = ''; ui.pick = false;
    $('q').value = '';
    hint.textContent = '✓ ' + hit[1]; hint.className = 'hint ok';
    renderModelli(); renderParti();
    if (window.matchMedia('(max-width:900px)').matches) $('parti-box').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }
  function cercaMagazzino(v) {
    var c = String(v || '').trim().toUpperCase();
    if (c.length < 4) return false;
    var hit = trovaPerCodice(c);
    if (!hit) return false;
    setTipo(tipoDi(hit.modello)); ui.modello = hit.modello; ui.q = ''; ui.pick = false; $('q').value = '';
    $('code-hint').textContent = '✓ ' + c + ' · ' + hit.pezzo + (hit.modello === ACCESSORI ? '' : ' · ' + hit.modello); $('code-hint').className = 'hint ok';
    renderModelli(); renderParti();
    var row = document.querySelector('.part[data-pezzo="' + (window.CSS && CSS.escape ? CSS.escape(hit.pezzo) : hit.pezzo) + '"]');
    if (row) { row.scrollIntoView({ behavior: 'smooth', block: 'center' }); row.classList.add('flash'); setTimeout(function () { row.classList.remove('flash'); }, 1800); }
    return true;
  }
  function setTipo(t) {
    ui.tipo = t;
    document.querySelectorAll('.seg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tipo') === t); });
  }

  function apriEditor(btn) {
    var where = btn.getAttribute('data-codedit');
    var modello, pezzo;
    if (where === 'cart') { var ci = btn.closest('.ci'); modello = ci.getAttribute('data-mod'); pezzo = ci.getAttribute('data-pez'); }
    else { modello = ui.modello; pezzo = btn.closest('.part').getAttribute('data-pezzo'); }
    var wrap = document.createElement('span');
    wrap.className = 'cod-ed';
    wrap.innerHTML = '<input class="cod-in" placeholder="es. A004148" aria-label="Codice magazzino di ' + esc(pezzo) + '" autocapitalize="characters" autocomplete="off" value="' + esc(codiceDi(modello, pezzo)) + '"><button type="button" class="cod-ok">Salva</button>';
    btn.replaceWith(wrap);
    var inp = wrap.querySelector('input'); inp.focus(); inp.select();
    var done = false;
    function chiudi(salva) {
      if (done) return; done = true;
      var v = inp.value.trim().toUpperCase();
      if (salva && v !== codiceDi(modello, pezzo)) salvaCodice(tipoDi(modello), modello, pezzo, v);
      else { renderParti(); renderCart(); }
    }
    wrap.querySelector('.cod-ok').addEventListener('mousedown', function (e) { e.preventDefault(); chiudi(true); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); chiudi(true); } if (e.key === 'Escape') chiudi(false); });
    inp.addEventListener('blur', function () { setTimeout(function () { chiudi(true); }, 0); });
  }

  /* ---------- eventi ---------- */
  function bind() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-codedit]');
      if (b) { e.stopPropagation(); apriEditor(b); }
    }, true);
    document.addEventListener('click', function (e) {
      if (e.target.id === 'chg') { ui.pick = true; renderModelli(); $('q').focus(); }
    });
    window.addEventListener('resize', function () { renderModelli(); });
    document.querySelector('.seg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tipo]'); if (!b) return;
      setTipo(b.getAttribute('data-tipo')); ui.modello = ''; renderModelli(); renderParti();
    });
    var qTimer = null;
    $('q').addEventListener('input', function (e) {
      var v = e.target.value;
      ui.q = v; renderModelli();
      clearTimeout(qTimer);
      qTimer = setTimeout(function () { if (!cercaMagazzino(v)) cercaCodice(v); }, 550);
    });
    $('modelli').addEventListener('click', function (e) {
      var b = e.target.closest('[data-modello]'); if (!b) return;
      ui.modello = b.getAttribute('data-modello'); ui.pick = false; $('code-hint').textContent = '';
      renderModelli(); renderParti();
      if (window.matchMedia('(max-width:900px)').matches) $('parti-box').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('parti').addEventListener('click', function (e) {
      var row = e.target.closest('.part'); if (!row) return;
      var qv = row.querySelector('.qv');
      var d = e.target.getAttribute('data-d');
      if (d) { qv.textContent = Math.max(1, Math.min(99, +qv.textContent + +d)); return; }
      if (e.target.closest('.add')) {
        var name = row.classList.contains('altro') ? row.querySelector('.inp-altro').value.trim() : row.getAttribute('data-pezzo');
        if (!name) { row.querySelector('.inp-altro').focus(); return; }
        var sq = row.querySelector('.sel-q'), ic = row.querySelector('.inp-c');
        addToCart({ tipo: ui.tipo, modello: ui.modello, pezzo: name, qualita: sq ? sq.value : '', colore: ic ? ic.value.trim() : '', codice: codiceDi(ui.modello, name), qty: +qv.textContent });
      }
    });
    $('cart').addEventListener('click', function (e) {
      var b = e.target.closest('[data-ci]'); if (!b) return;
      var i = +b.getAttribute('data-ci');
      cart[i].qty += +b.getAttribute('data-d');
      if (cart[i].qty <= 0) cart.splice(i, 1);
      saveCart(); renderCart(); renderParti();
    });
    $('svuota').addEventListener('click', function () { if (cart.length && window.confirm('Svuotare l\'ordine?')) { cart = []; saveCart(); renderCart(); renderParti(); } });
    $('note').addEventListener('input', updatePreview);
    $('send').addEventListener('click', send);
    $('bar-go').addEventListener('click', function () { $('ordine').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    $('sent').addEventListener('click', function (e) {
      var b = e.target.closest('[data-reuse]'); if (!b) return;
      var o = load(KEY_SENT, [])[+b.getAttribute('data-reuse')]; if (!o) return;
      o.items.forEach(function (x) { var y = JSON.parse(JSON.stringify(x)); var ex = cart.filter(function (c) { return key(c) === key(y); })[0]; if (ex) ex.qty += y.qty; else cart.push(y); });
      saveCart(); renderCart(); renderParti(); toast('Ricambi aggiunti all\'ordine');
    });
  }

  function init() {
    bind(); renderModelli(); renderParti(); renderCart(); renderSent();
    caricaCodici();
    ['igauth:login', 'igauth:sede'].forEach(function (ev) { window.addEventListener(ev, caricaCodici); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
