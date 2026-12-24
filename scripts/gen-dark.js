const fs=require('fs');
const files=['index.html',...fs.readdirSync('js').map(f=>'js/'+f)];
const toks=new Set();
files.forEach(f=>{const t=fs.readFileSync(f,'utf8');(t.match(/[\w:\-\[\]#.\/%]+/g)||[]).forEach(x=>{if(/^(hover:|focus:)?(bg|text|border|from|to|divide)-/.test(x))toks.add(x);});});
const esc=s=>s.replace(/([^\w-])/g,'\\$1');
const hex2rgba=(h,a)=>{h=h.replace('#','');const n=parseInt(h,16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;};
const BG={'f4f5fc':'#0b0c0e','f0f1fa':'#181b21','ffffff':'#121418','white':'#121418','eef0fb':'#1a1d24','e3e6f8':'#22262e','e9ecff':'#0b0c0e','eceafe':'#1b162a','eef0ff':'#0b0c0e','14151a':'#f4f4f5','2b2d38':'#e4e4e7','1b1d33':'#000000'};
const TX={'14151a':'#f4f4f5','2a2c36':'#e4e4e7','3d4050':'#d4d4d8','666a7c':'#a1a1aa','80849a':'#8b8b95','9a9eb0':'#6b6b75','0b8a5c':'#10d990','a86b00':'#ffca28','d9480f':'#ff7a52','6d3fd6':'#d8c9ff','0369a1':'#7dd3fc','0284c7':'#38bdf8','c2410c':'#ffb299','047857':'#a7f3d0'};
let css='';
const rule=(sel,decl)=>{css+=`html.dark ${sel}{${decl}}\n`;};
const alpha=a=>{a=a.replace(/[\[\]]/g,'');return a.includes('.')?a:String(Number(a)/100);};
[...toks].sort().forEach(t=>{
  let m,variant='',base=t;
  if((m=t.match(/^(hover|focus):(.*)$/))){variant=':'+m[1];base=m[2];}
  const sel='.'+esc(t)+variant;
  if((m=base.match(/^bg-\[#([0-9a-fA-F]+)\](?:\/(\d+))?$/))){
    const d=BG[m[1].toLowerCase()]; if(!d)return;
    const col=m[2]?hex2rgba(d,Number(m[2])/100):d;
    const extra=(m[1]==='14151a'&&!variant&&!m[2])?';color:#0b0c0e':'';
    return rule(sel,`background-color:${col}${extra}`);}
  if(base==='bg-white'){return rule(sel,'background-color:#121418');}
  if((m=base.match(/^text-\[#([0-9a-fA-F]+)\]$/))){const d=TX[m[1].toLowerCase()];if(d)rule(sel,`color:${d}`);return;}
  if(base==='text-rose-600')return rule(sel,'color:#fda4af');
  if(base==='text-rose-700')return rule(sel,'color:#fecdd3');
  if((m=base.match(/^border-\[#14151a\](?:\/(\d+))?$/))){return rule(sel,`border-color:${hex2rgba('#f4f4f5',m[1]?Number(m[1])/100:1)}`);}
  if((m=base.match(/^border-black\/(.+)$/))){return rule(sel,`border-color:rgba(255,255,255,${Math.min(0.3,Number(alpha(m[1]))*1.4)})`);}
  if((m=base.match(/^divide-black\/(.+)$/))){css+=`html.dark .${esc(t)} > :not([hidden]) ~ :not([hidden]){border-color:rgba(255,255,255,0.08)}\n`;return;}
  if((m=base.match(/^bg-black\/(.+)$/))){return rule(sel,`background-color:rgba(255,255,255,${Number(alpha(m[1]))})`);}
  if(base==='from-white')return rule(sel,'--tw-gradient-from:#181b21 var(--tw-gradient-from-position);--tw-gradient-to:rgb(24 27 33 / 0) var(--tw-gradient-to-position);--tw-gradient-stops:var(--tw-gradient-from),var(--tw-gradient-to)');
  if(base==='from-[#eceafe]')return rule(sel,'--tw-gradient-from:#1b162a var(--tw-gradient-from-position);--tw-gradient-to:rgb(27 22 42 / 0) var(--tw-gradient-to-position);--tw-gradient-stops:var(--tw-gradient-from),var(--tw-gradient-to)');
  if(base==='to-[#eef0ff]')return rule(sel,'--tw-gradient-to:#0b0c0e var(--tw-gradient-to-position)');
});
const out=`
/* ===== TEMA SCURO (generato da scripts/gen-dark.js: rimappa le classi chiare) ===== */
html.dark { color-scheme: dark; background: #0b0c0e; }
html.dark body { background: #0b0c0e; color: #f4f4f5; }
html.dark .card { background: #121418; border-color: rgba(255,255,255,0.08); box-shadow: 0 14px 34px -18px rgba(0,0,0,0.7); }
html.dark input::placeholder, html.dark textarea::placeholder { color: #6b6b75; }
html.dark input, html.dark select, html.dark textarea { color: #f4f4f5; }
html.dark input:focus-visible, html.dark select:focus-visible, html.dark textarea:focus-visible,
html.dark button:focus-visible, html.dark [tabindex]:focus-visible { outline-color: #f4f4f5; }
html.dark ::-webkit-scrollbar-thumb { background: #262a33; }
html.dark ::-webkit-scrollbar-thumb:hover { background: #3b4252; }
html.dark #gauge-needle line { stroke: #ffffff; }
html.dark #gauge-needle circle:nth-of-type(1) { fill: #ffffff; }
html.dark #gauge-needle circle:nth-of-type(2) { fill: #0b0c0e; }
html.dark .accent-dark-fix { accent-color: #10d990; }
${css}`;
let base=fs.readFileSync('assets/app.css','utf8');
base=base.replace(/\n\/\* ===== TEMA SCURO[\s\S]*$/,'');
fs.writeFileSync('assets/app.css',base.trimEnd()+'\n'+out);
console.log(css.split('\n').length+' regole');
