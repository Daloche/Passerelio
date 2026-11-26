// Vérifie les rapports de contraste WCAG 2.2 des paires de tokens du système de design.
const lum = h => { const c = h.replace('#','').match(/../g).map(x => parseInt(x,16)/255).map(v => v <= 0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4); return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]; };
const ratio = (a,b) => { const [l1,l2] = [lum(a),lum(b)].sort((x,y)=>y-x); return (l1+0.05)/(l2+0.05); };
const pairs = {
  light: [
    ['text','#1B1D1A','bg','#F7F7F5',4.5],['text','#1B1D1A','surface','#FFFFFF',4.5],
    ['text-muted','#545850','bg','#F7F7F5',4.5],['text-muted','#545850','surface-2','#EFF0EC',4.5],
    ['border-strong (champs)','#7C8077','surface','#FFFFFF',3],
    ['accent (lien)','#2645C7','surface','#FFFFFF',4.5],['on-accent','#FFFFFF','accent','#2645C7',4.5],
    ['accent-hover','#FFFFFF','accent-hover','#1C369F',4.5],
    ['focus ring','#2645C7','bg','#F7F7F5',3],
    ['success','#16653A','success-bg','#E2F2E7',4.5],['warning','#7F4500','warning-bg','#FCEFD9',4.5],
    ['danger','#AE2A20','danger-bg','#FBE7E4',4.5],['info','#1C4B85','info-bg','#E3EDF8',4.5],
    ['on-danger','#FFFFFF','danger','#AE2A20',4.5],
  ],
  dark: [
    ['text','#ECEDEA','bg','#121412',4.5],['text','#ECEDEA','surface','#1B1E1B',4.5],
    ['text-muted','#A6ABA3','bg','#121412',4.5],['text-muted','#A6ABA3','surface-2','#252925',4.5],
    ['border-strong (champs)','#7A8079','surface','#1B1E1B',3],
    ['accent (lien)','#9AB0FF','surface','#1B1E1B',4.5],['on-accent','#0D1433','accent','#9AB0FF',4.5],
    ['accent-hover','#0D1433','accent-hover','#B8C8FF',4.5],
    ['focus ring','#9AB0FF','bg','#121412',3],
    ['success','#7FD9A3','success-bg','#163223',4.5],['warning','#F2BE6B','warning-bg','#3A2A10',4.5],
    ['danger','#FF9C92','danger-bg','#3D1B18',4.5],['info','#9CC3F5','info-bg','#16273D',4.5],
    ['on-danger','#2A0805','danger','#FF9C92',4.5],
  ]};
let fail = 0;
for (const [theme, list] of Object.entries(pairs)) for (const [fn,f,bn,b,min] of list) {
  const r = ratio(f,b); const ok = r >= min; if (!ok) fail++;
  console.log(`${ok?'OK  ':'ÉCHEC'} ${theme.padEnd(5)} ${fn.padEnd(24)} sur ${bn.padEnd(12)} ${r.toFixed(2).padStart(5)} (min ${min})`);
}
console.log(fail ? `${fail} paire(s) en échec` : 'Toutes les paires respectent WCAG 2.2 AA');
process.exit(fail ? 1 : 0);
