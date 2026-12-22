'use strict';
/* Catalogue of places you can enter. Locations and footprints are real, every business name and character is invented. */
{
  // kind drives the interior layout; c = [board, lettering, accent]
  const P = H.P = {
    markt: { n: 'HAMSCHDER', sub: ['Backe voll fer wenisch Geld', 'Stuff your cheeks for less'], kind: 'super', c: ['#24505c', '#ffdf9e', '#f08a4b'], icon: 'cart', big: 1 },
    pfennig: { n: 'PFENNICH', sub: ['De billische Lade', 'The cheap one'], kind: 'super', c: ['#5b2a6e', '#ffffff', '#f3a712'], icon: 'cart' },
    bruddo: { n: 'BRUDDO', sub: ['Mehr fer dei Geld', 'More for your money'], kind: 'super', c: ['#0d6e7a', '#ffffff', '#ff8552'], icon: 'cart' },
    tanke: { n: 'DURSCHT', sub: ['Tank un Trink', 'Fuel & drinks'], kind: 'fuel', c: ['#0f9ba8', '#ffffff', '#ffe066'], icon: 'fuel', big: 1 },
    raststop: { n: 'Rascht un Ruh', sub: ['Raststätt Pfalz', 'Rest stop Pfalz'], kind: 'diner', c: ['#8b3a2b', '#fff3d6', '#f0b84a'], icon: 'food' },
    rasttanke: { n: 'DURSCHT A6', sub: ['Tank un Trink', 'Fuel & drinks'], kind: 'fuel', c: ['#0f9ba8', '#ffffff', '#ffe066'], icon: 'fuel' },
    runkel: { n: 'Zur Runkel', sub: ['Die letscht Wertschaft', 'The last pub standing'], kind: 'pub', c: ['#6d1f2e', '#ffe7b0', '#e6b84c'], icon: 'pub', big: 1 },
    wasserdorm: { n: 'Zum Wasserdorm', sub: ['Wattrumer Vereinsheim', 'Wattenheim clubhouse'], kind: 'pub', c: ['#23466e', '#ffffff', '#9ed0e6'], icon: 'pub', big: 1 },
    schoppe: { n: 'Gasthof Halwer Schoppe', sub: ['Weinstubb', 'Wine tavern'], kind: 'pub', c: ['#4f5d2a', '#fff6d8', '#d9c04f'], icon: 'pub' },
    stpeter: { n: 'St. Peter', sub: ['Barockkirch vun 1720', 'Baroque church of 1720'], kind: 'church', icon: 'church', style: 'baroque' },
    stalban: { n: 'St. Alban', sub: ['Neugotik, 1892/93', 'Gothic revival, 1892/93'], kind: 'church', icon: 'church', style: 'gothic' },
    protkirche: { n: ['Prot. Kirch Wattrum', 'Prot. church Wattenheim'], sub: ['Chorturm aus\'m 13. Johrhunnert', 'Choir tower from the 13th century'], kind: 'church', icon: 'church', style: 'early' },
    evkirche: { n: ['Ev. Kirch', 'Protestant church'], kind: 'church', icon: 'church', style: 'small' },
    rathaus: { n: 'Rothaus', sub: ['Amtsstubb', 'Town office'], kind: 'office', c: ['#e9e2d0', '#23323c', '#a3302f'], icon: 'office', big: 1 },
    gutheil: { n: 'Feschthall', sub: ['Saal un Bühn', 'Hall and stage'], kind: 'hall', c: ['#30302e', '#f4d35e', '#ee964b'], icon: 'music' },
    jahnhalle: { n: 'Turnhall', kind: 'gym', c: ['#2f5a39', '#ffffff', '#ffffff'], icon: 'sport' },
    bergbau: { n: ['Grubemuseum', 'Clay-mine museum'], sub: ['Tongrub Riegelstein', 'Riegelstein pit'], kind: 'mine', c: ['#3a332b', '#f0c987', '#d9843b'], icon: 'museum' },
    museum: { n: 'Heimatmuseum', kind: 'museum', c: ['#6b5337', '#f7ecd2', '#d6b26a'], icon: 'museum' },
    feuerwehr: { n: 'Feuerwehr', kind: 'fire', c: ['#b3201f', '#ffffff', '#ffffff'], icon: 'fire' },
    apotheke: { n: 'Kräuder-Apothek', kind: 'pharma', c: ['#f3f3ee', '#a11d2b', '#a11d2b'], icon: 'health' },
    baecker: { n: 'Backstubb Krümel', kind: 'bakery', c: ['#8a4f22', '#ffedc9', '#f0b44c'], icon: 'food' },
    kass: { n: 'Sparschwei-Kass', kind: 'bank', c: ['#d86f8b', '#ffffff', '#7a2a40'], icon: 'bank' },
    kasswatt: { n: 'Sparschwei-Kass', kind: 'bank', c: ['#d86f8b', '#ffffff', '#7a2a40'], icon: 'bank' },
    spielhoelle: { n: 'Spielhöll', kind: 'arcade', c: ['#23123d', '#ff5da2', '#3de0d0'], icon: 'slot' },
    doener: { n: 'Döner-Dom', kind: 'snack', c: ['#c23b22', '#fff2c4', '#f5c518'], icon: 'food' },
    taverna: { n: 'Taverna Ajo', kind: 'resto', c: ['#1d4e89', '#ffffff', '#8cc7e8'], icon: 'food' },
    pizza: { n: 'Pizzeria Alla Hopp', kind: 'resto', c: ['#2f6b3a', '#ffffff', '#d64533'], icon: 'pizza', big: 1 },
    friseur: { n: 'Hoorschneiderei', kind: 'barber', c: ['#2b2b33', '#f6d6c0', '#e07a5f'], icon: 'hair' },
    blumen: { n: 'Blummelädel', kind: 'flower', c: ['#4b7f52', '#fff4ef', '#f28fb1'], icon: 'flower' },
    kiosk: { n: 'Blättel & Fluppe', kind: 'kiosk', c: ['#e8b339', '#2b2118', '#a3302f'], icon: 'cart' },
    buecherei: { n: 'Bicherei', kind: 'library', c: ['#3b4f7c', '#fff3dc', '#e6b84c'], icon: 'museum' },
    klamotte: { n: 'Klamotte-Kischt', kind: 'clothes', c: ['#d8572a', '#fff6e8', '#f7b538'], icon: 'shirt' },
    getraenke: { n: 'Gedränke Schluckspecht', kind: 'drinks', c: ['#19516e', '#ffe9a8', '#e76f51'], icon: 'cart' },
    metzger: { n: 'Metzgerei Worschtel', kind: 'butcher', c: ['#9c2f2f', '#ffffff', '#f1c5b0'], icon: 'food' },
    schrauber: { n: 'Uschis Schrauwerbud', sub: ['Lackiere, frisiere, repariere', 'Respray, tune, repair'], kind: 'garage', c: ['#2c2f33', '#ff9f1c', '#ff9f1c'], icon: 'wrench', big: 1 },
    zweirad: { n: 'Radlos', sub: ['Zwääräder', 'Two-wheelers'], kind: 'bikes', c: ['#264d3b', '#f3f7d4', '#c4e538'], icon: 'bike' },
    bahnhof: { n: ['Alter Bahnhof', 'Old station'], sub: ['Dehääm', 'Home'], kind: 'home', c: ['#5a4636', '#ffeccc', '#d6a354'], icon: 'home', big: 1 },
    hanfverein: { n: 'Hanffreunde Hettrum e.V.', sub: ['Aabauvereinigung', 'Growers\' club'], kind: 'hemp', c: ['#2d5d34', '#e9f7c8', '#a7d129'], icon: 'leaf', big: 1 },
    praxis: { n: 'Praxis Dr. Aua', kind: 'clinic', c: ['#eef3f2', '#2a6f77', '#2a6f77'], icon: 'health' },
    autohaus: { n: 'Autohaus Betonski', kind: 'cardealer', c: ['#1c1c1e', '#e5e5e5', '#b08d57'], icon: 'car', big: 1 },
    meisterei: { n: ['Autobahnmeischderei', 'Motorway depot'], kind: 'depot', c: ['#d97a0f', '#1d1d1b', '#1d1d1b'], icon: 'wrench' },
    fischer: { n: ['Fischerhütt Erdekaut', 'Fishing hut Erdekaut'], sub: ['Beim Ede', 'Ede\'s place'], kind: 'hut', c: ['#4a5b46', '#f2ead3', '#c9b458'], icon: 'leaf', big: 1 },
  };
  for (const k in P) { P[k].key = k; P[k].b = null; }
  H.placeName = k => H.L(P[k].n);
  H.initPlaces = () => { for (const k in P) { const b = P[k].b = H.W.poi[k]; if (!b) { console.warn('no footprint', k); continue; } P[k].x = b.dx + b.nx * 1.6; P[k].z = b.dz + b.nz * 1.6; } };

  /** all shop boards share one atlas */
  H.X.boards = () => {
    const keys = Object.keys(P).filter(k => P[k].c), W = 2048, cw = 512, ch = 112, c = H.canvas(W, 2048), g = c.getContext('2d'); H.X.boardUV = {};
    keys.forEach((k, i) => {
      const p = P[k], x = i % 4 * cw, y = (i >> 2) * ch, [bg, fg, ac] = p.c, r = H.rng(i + 5), title = Array.isArray(p.n) ? p.n[0] : p.n; g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip(); g.fillStyle = bg; g.fillRect(x, y, cw, ch);
      g.fillStyle = ac; if (i % 3 === 0) { g.fillRect(x, y + ch - 12, cw, 12); } else if (i % 3 === 1) { g.lineWidth = 6; g.strokeStyle = ac; g.strokeRect(x + 8, y + 8, cw - 16, ch - 16); } else { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 46, y); g.lineTo(x, y + ch); g.fill(); g.beginPath(); g.moveTo(x + cw, y + ch); g.lineTo(x + cw - 46, y + ch); g.lineTo(x + cw, y); g.fill(); }
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let z = 62; const f = s => `400 ${s}px "Bowlby One","Arial Black",sans-serif`; g.font = f(z); const mx = cw - (i % 3 === 2 ? 110 : 50); while (g.measureText(title).width > mx && z > 16) g.font = f(--z); g.fillText(title, x + cw / 2, y + (p.sub ? 46 : 56)); if (p.sub) { g.font = H.X.font(22, 600); g.fillText(Array.isArray(p.sub) ? p.sub[0] : p.sub, x + cw / 2, y + 86); }
      g.restore(); H.X.boardUV[k] = [(x + 2) / W, 1 - (y + ch - 2) / 2048, (x + cw - 2) / W, 1 - (y + 2) / 2048];
    });
    return H.X.tex(c);
  };
}
