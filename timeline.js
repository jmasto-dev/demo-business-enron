// Timeline & real NYSE: ENE data (1996-2001) for Enron: L'illusion a 90 dollars (30.0 s, 24 fps)
export const DUR = 30.0;
export const FPS = 24;

// Real Enron Corp. stock price milestones (USD)
export const DATA = [
  { id: 'p0', yr: 1996.0, label: '1996',     val: 21.50, t: 1.0,  lead: 'blue' },
  { id: 'p1', yr: 1997.0, label: '1997',     val: 20.75, t: 4.0,  lead: 'blue' },
  { id: 'p2', yr: 1998.0, label: '1998',     val: 28.50, t: 7.0,  lead: 'blue' },
  { id: 'p3', yr: 1999.0, label: '1999',     val: 44.38, t: 10.5, lead: 'blue' },
  { id: 'p4', yr: 2000.6, label: 'Août 2000', val: 90.56, t: 14.5, lead: 'red'  },
  { id: 'p5', yr: 2001.1, label: 'Jan 2001', val: 80.00, t: 17.5, lead: 'red'  },
  // Silence 19.5 - 21.0 s before crash
  { id: 'p6', yr: 2001.8, label: 'Oct 2001', val: 13.90, t: 21.2, lead: 'red'  },
  { id: 'p7', yr: 2001.92, label: '2 déc. 2001', val: 0.26, t: 23.5, lead: 'red' },
];

export const VO = [
  { id: 'v1', t: 1.2,  text: 'En 1996, Enron ne vaut que 21 dollars. En quatre ans, l’action s’envole à plus de 90 dollars.' },
  { id: 'v2', t: 10.2, text: 'Wall Street l’élit entreprise la plus innovante. Mais les profits masquent des milliards de dettes cachées.' },
  { id: 'v3', t: 21.2, text: 'En octobre 2001, la vérité éclate : en deux mois, le titre s’effondre à 26 cents.' },
];
