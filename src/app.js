/* MATRIX by REDS — app logic, moved from the single-file artifact.
   Only changes from the original: state comes from Supabase (startApp's `state`),
   save() goes to Supabase (`persist`), downloads use a normal browser download,
   and the estimate document embeds the logo from LOGO_DATA. */
import LOGO_DATA from './assets/logo-data.js';

export function startApp({state,persist,onReady,onAi}){

/* ---------- shared ---------- */
const KEY='matrix-reds-v6',DAY=864e5;
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9);
const rs=n=>'₹'+Math.round(+n||0).toLocaleString('en-IN');
const ago=t=>{const m=Math.max(1,Math.round((Date.now()-t)/6e4));return m<60?m+'m':m<1440?Math.round(m/60)+'h':Math.round(m/1440)+'d'};
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2200)};
const GLYPH={M:'M1 0H6V6H5V1H3.5V4.5H2.5V1H1V6H0V1Z',A:'M0 1L1 0H5L6 1V6H5V3.5H1V6H0ZM1 1V2.5H5V1Z',T:'M1 0H6V1H3.5V6H2.5V1H0Z',
 R:'M0 1L1 0H5L6 1V2.6L5.2 3.4L6 4.2V6H5V4.6L4.2 3.8H1V6H0ZM1 1V2.8H5V1.4L4.6 1Z',I:'M1 0H5V1H3.5V5H5V6H1V5H2.5V1H1Z',
 X:'M0 0H1.4L3 2.2L4.6 0H6L3.7 3L6 6H4.6L3 3.8L1.4 6H0L2.3 3Z',E:'M0 1L1 0H6V1H1V2.5H4.5V3.5H1V5H6V6H1L0 5Z',
 D:'M0 0H4.5L6 1.5V4.5L4.5 6H0ZM1 1V5H4.1L5 4.1V1.9L4.1 1Z',S:'M1 0H6V1H1.4L1 1.4V2.5H5L6 3.5V5L5 6H0V5H4.6L5 4.6V3.5H1L0 2.5V1Z'};
const word=(w,gap=1.2)=>[...w].map((c,i)=>`<g transform="translate(${i*(6+gap)} 0)"><path fill-rule="evenodd" d="${GLYPH[c]}"/></g>`).join('');
['#wm','#wm2','#wm3'].forEach(s=>$(s).innerHTML=word('MATRIX'));

const CAT={'Electrical':'#22c55e','Networking':'#ffcf1f','Electronic gadgets':'#c8f53a','Content':'#22d3ee'};
const FAM={pw:{n:'Power',c:'#ff4b4b',d:'AC and DC cords'},nw:{n:'Network',c:'#3d8bff',d:'Cat6, PoE, fibre'},av:{n:'AV',c:'#a774ff',d:'HDMI, DisplayPort, audio, speaker'},wl:{n:'Wireless',c:'#d7ddd9',dot:1,d:'Wi-Fi, Bluetooth — no cable'},da:{n:'USB / data',c:'#8c958f',d:'USB, RS232, DMX'}};
const SIG={'AC power':'pw','DC power':'pw','HDMI':'av','DisplayPort':'av','SDI':'av','Audio':'av','Speaker':'av','Ethernet':'nw','PoE':'nw','Fibre':'nw','USB':'da','RS232':'da','DMX':'da','Wi-Fi':'wl','Bluetooth':'wl'};
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

const seed=()=>{
  const P=(g,n,sig,dir,req,spec,plus)=>({id:g+'-'+slug(n),n,sig,dir,req:!!req,spec:spec||'',plus:!!plus});
  const gd=(id,name,cat,model,spec,draw,supply,cost,mods,ports)=>({id,name,cat,model,spec,draw,supply,cost,mods,ports:ports.map(a=>P(id,...a))});
  const AC=(n='AC in',spec='230 V')=>[n,'AC power','in',1,spec];
  const gadgets=[
   gd('mains','Mains point','Electrical','Site · single phase','16 A socket · UPS backed',0,3680,0,0,[['AC out 1','AC power','out',0,'230 V'],['AC out 2','AC power','out',0,'230 V',1]]),
   gd('panel','Power panel','Electrical','3-phase · 32 A TPN','Product distribution board',0,22000,85000,0,[['AC out 1','AC power','out',0,'230 V'],['AC out 2','AC power','out',0,'230 V'],['AC out 3','AC power','out',0,'230 V',1]]),
   gd('pdu','PDU 8-way','Electrical','16 A rack PDU','3.68 kW',0,3680,9500,0,[AC(),['AC out 1','AC power','out',0,'230 V'],['AC out 2','AC power','out',0,'230 V'],['AC out 3','AC power','out',0,'230 V',1]]),
   gd('ups','UPS 3 kVA','Electrical','Online double conversion','3 kVA · 2.7 kW',0,3000,68000,0,[AC(),['AC out 1','AC power','out',0,'230 V'],['AC out 2','AC power','out',0,'230 V'],['AC out 3','AC power','out',0,'230 V',1]]),
   gd('smps19','SMPS 19 V','Electrical','Generic','120 W adapter',0,120,1800,0,[AC(),['DC out','DC power','out',0,'19 V · 120 W']]),
   gd('smps12','SMPS 12 V','Electrical','Generic','36 W adapter',0,36,600,0,[AC(),['DC out','DC power','out',0,'12 V · 36 W']]),
   gd('smps24','SMPS 24 V','Electrical','DIN rail','150 W',0,150,2400,0,[AC(),['DC out','DC power','out',0,'24 V · 150 W']]),
   gd('router','Router','Networking','Dual band AX','Dual band · 4 LAN',15,0,4500,0,[['DC in','DC power','in',1,'12 V · 15 W'],['WAN','Ethernet','in',0,'ISP fibre'],['LAN 1','Ethernet','out',0,'1 GbE'],['LAN 2','Ethernet','out',0,'1 GbE',1],['Wi-Fi','Wi-Fi','out',0,'2.4 / 5 GHz']]),
   gd('switch','Network switch','Networking','8-port managed','1 GbE',20,0,7500,0,[AC(),['Uplink','Ethernet','in',0,'1 GbE'],['LAN 1','Ethernet','out',0,'1 GbE'],['LAN 2','Ethernet','out',0,'1 GbE'],['LAN 3','Ethernet','out',0,'1 GbE'],['LAN 4','Ethernet','out',0,'1 GbE',1]]),
   gd('poesw','PoE switch','Networking','8-port PoE+','120 W PoE budget',150,0,18500,0,[AC(),['Uplink','Ethernet','in',0,'1 GbE'],['PoE 1','PoE','out',0,'30 W'],['PoE 2','PoE','out',0,'30 W'],['PoE 3','PoE','out',0,'30 W',1]]),
   gd('dmx','DMX node','Networking','Art-Net, 2 universe','PoE powered',5,0,14000,0,[['PoE in','PoE','in',1,'Art-Net'],['DMX out 1','DMX','out',0,'Universe 1'],['DMX out 2','DMX','out',0,'Universe 2']]),
   gd('iot','IoT hub','Networking','Zigbee / BLE','Sensor gateway',4,0,9000,0,[['PoE in','PoE','in',1,'Data + power'],['Bluetooth','Bluetooth','out',0,'BLE 5']]),
   gd('pc','Mini PC','Electronic gadgets','NUC class','Core i5 · 16 GB · Windows 11',65,0,52000,0,[['DC in','DC power','in',1,'19 V · 65 W'],['Wi-Fi','Wi-Fi','in',0,'802.11ax'],['USB 1','USB','in',0,'3.2'],['USB 2','USB','in',0,'3.2'],['USB 3','USB','in',0,'3.2',1],['HDMI 1','HDMI','out',1,'2.0 · 4K',1]]),
   gd('led','LED screen','Electronic gadgets','P2.5 indoor','1.6 × 0.9 m · composite',420,0,380000,4,[AC('AC in','230 V · 420 W'),['HDMI in 1','HDMI','in',1,'2.0'],['HDMI in 2','HDMI','in',0,'optional'],['Ethernet','Ethernet','in',0,'RJ45 · control']]),
   gd('touch','Touch frame','Electronic gadgets','IR 20-point','Overlay for the LED screen',3,0,18000,0,[['USB out','USB','out',1,'HID touch']]),
   gd('ledwall','LED wall','Electronic gadgets','P2.6 indoor','6 × 3 m · 24 cabinets',5400,0,2800000,24,[AC('AC in 1','230 V · feed A'),AC('AC in 2','230 V · feed B'),['Data A','Ethernet','in',1,'Receiving cards'],['Data B','Ethernet','in',0,'Loop backup']]),
   gd('vproc','LED processor','Electronic gadgets','Novastar VX class','4K input · 6 outputs',60,0,145000,0,[AC(),['HDMI in 1','HDMI','in',1,'2.0'],['HDMI in 2','HDMI','in',0,'2.0'],['LAN','Ethernet','in',0,'Control'],['LED port 1','Ethernet','out',1,'To wall'],['LED port 2','Ethernet','out',0,'To wall',1]]),
   gd('mserver','Media server','Electronic gadgets','Dual RTX · show control','Video and audio playback',850,0,420000,0,[AC(),['LAN','Ethernet','in',0,'Show control'],['USB 1','USB','in',0,'3.2'],['HDMI out 1','HDMI','out',1,'2.0 · 4K'],['HDMI out 2','HDMI','out',0,'2.0 · 4K'],['Audio out','Audio','out',1,'8 ch']]),
   gd('amp','Power amplifier','Electronic gadgets','2 × 1000 W','Class D',400,0,65000,0,[AC(),['Audio in','Audio','in',1,'Balanced'],['Speaker L','Speaker','out',1,'8 Ω'],['Speaker R','Speaker','out',1,'8 Ω']]),
   gd('spk','Passive speaker','Electronic gadgets','12" full range','8 Ω · 600 W',0,0,48000,0,[['Speaker in','Speaker','in',1,'8 Ω']]),
   gd('sub','Active subwoofer','Electronic gadgets','18"','1600 W',800,0,110000,0,[AC(),['Audio in','Audio','in',1,'Balanced']]),
   gd('wash','LED wash light','Electronic gadgets','RGBW','DMX · 18 × 10 W',180,0,38000,0,[AC(),['DMX in','DMX','in',1,'Universe 1'],['DMX thru','DMX','out',0,'Daisy chain']]),
   gd('haze','Hazer','Electronic gadgets','Water based','DMX',1200,0,55000,0,[AC(),['DMX in','DMX','in',1,'Universe 2']]),
   gd('table','Touch table display','Electronic gadgets','86" 4K','40-point touch',480,0,520000,0,[AC(),['HDMI in 1','HDMI','in',1,'2.0'],['HDMI in 2','HDMI','in',0,'2.0'],['RS232 in','RS232','in',0,'Control'],['Touch USB','USB','out',1,'HID']]),
   gd('ws','Render workstation','Electronic gadgets','RTX 4080 · 64 GB','Unreal / Unity twin',750,0,380000,0,[AC(),['USB 1','USB','in',0,'3.2'],['USB 2','USB','in',0,'3.2'],['USB 3','USB','in',0,'3.2',1],['LAN','Ethernet','in',0,'10 GbE'],['Wi-Fi','Wi-Fi','in',0,'802.11ax'],['HDMI out 1','HDMI','out',1,'2.1'],['HDMI out 2','HDMI','out',0,'2.1'],['DP out','DisplayPort','out',0,'1.4'],['Audio out','Audio','out',0,'Line']]),
   gd('hdtx','HDBaseT transmitter','Electronic gadgets','HDMI over Cat6','Up to 100 m',8,0,22000,0,[['HDMI in','HDMI','in',1,'2.0'],['DC in','DC power','in',1,'12 V'],['HDBaseT out','Ethernet','out',1,'Cat6']]),
   gd('hdrx','HDBaseT receiver','Electronic gadgets','HDMI over Cat6','PoH powered',0,0,22000,0,[['HDBaseT in','Ethernet','in',1,'Cat6'],['HDMI out','HDMI','out',1,'2.0']]),
   gd('proj','Laser projector','Electronic gadgets','4K · 7000 lm','Top-down onto the table',650,0,690000,0,[AC(),['HDMI in','HDMI','in',1,'2.0'],['LAN','Ethernet','in',0,'Control']]),
   gd('depth','Depth camera','Electronic gadgets','Azure Kinect class','Hand and object tracking',6,0,45000,0,[['USB out','USB','out',1,'USB-C']]),
   gd('rfid','RFID reader','Electronic gadgets','13.56 MHz array','Tangible model pieces',3,0,22000,0,[['USB out','USB','out',1,'HID']]),
   gd('nas','NAS server','Electronic gadgets','4-bay · 16 TB','Twin data and models',60,0,95000,0,[AC(),['LAN','Ethernet','in',1,'1 GbE']]),
   gd('ctrl','Control processor','Electronic gadgets','Crestron class','Show control',25,0,160000,0,[['DC in','DC power','in',1,'12 V'],['LAN','Ethernet','in',1,'1 GbE'],['RS232 1','RS232','out',0,'Device control'],['RS232 2','RS232','out',0,'Device control']]),
   gd('strip','LED strip','Electronic gadgets','24 V pixel','Under-table glow',120,0,18000,0,[['DC in','DC power','in',1,'24 V'],['DMX in','DMX','in',1,'Pixel data']]),
   gd('sensor','Occupancy sensor','Electronic gadgets','BLE','Visitor presence',0,0,6500,0,[['Bluetooth in','Bluetooth','in',1,'BLE 5']]),
   gd('soundbar','Soundbar','Electronic gadgets','2.1 active','Table audio',90,0,60000,0,[AC(),['Audio in','Audio','in',1,'Line']]),
   gd('tablet','Control tablet','Electronic gadgets','11"','Show control app',0,0,75000,0,[['Wi-Fi','Wi-Fi','in',1,'802.11ax']]),
  ];
  const cg=(id,name,model,spec,cm)=>({id,name,cat:'Content',model,spec,draw:0,supply:0,cost:0,mods:0,ports:[],cm:cm.map(([k,l,u,rate,def])=>({k,l,u,rate,def}))});
  gadgets.push(
   cg('c-img','Image gallery','Curated stills','Retouched, high-resolution',[['img','Images','images',1500,40],['ret','Retouch and curation','hours',1200,20]]),
   cg('c-game','Gamification','Interactive game','Levels, rewards and leaderboard',[['lvl','Game levels','levels',60000,3],['scr','UI screens','screens',35000,6],['s3d','3D assets','assets',40000,4],['lb','Leaderboard and rewards','modules',50000,1],['lang','Languages','languages',40000,1]]),
   cg('c-sim','Simulation app','Real-time simulation','Scenario-driven, physics and data',[['scn','Simulation scenarios','scenarios',150000,2],['s3d','3D scenes','scenes',120000,1],['int','Data integrations','links',60000,1],['scr','UI screens','screens',35000,4],['lang','Languages','languages',40000,1]]),
   cg('c-scroll','Web scroller','Scroll-driven story','Touch or web, motion-led',[['sec','Scroll sections','sections',25000,8],['anim','Motion sequences','sequences',30000,3],['lang','Languages','languages',30000,1]]),
   cg('c-twin','Digital twin app','Live 3D site model','Zones, layers and live data',[['zone','Modelled zones','zones',90000,4],['live','Live data feeds','feeds',60000,2],['scr','UI screens','screens',35000,8],['lay','Map layers','layers',20000,4],['lang','Languages','languages',40000,1]]),
   cg('c-vid','Video gallery','Films and loops','4K playback',[['min','Minutes of film','minutes',60000,3],['ver','Versions and cut-downs','versions',25000,1]]),
   cg('c-cms','CMS','Content management','Client-side updates',[['typ','Content types','types',30000,3],['acc','Editor accounts','accounts',5000,2],['trn','Training sessions','sessions',15000,1]]));
  const EX={mains:{eff:1},panel:{eff:1,phase:3},pdu:{eff:1},ups:{eff:.94},smps19:{eff:.88},smps12:{eff:.85},smps24:{eff:.9},
   ledwall:{pf:.95},vproc:{pf:.95},mserver:{pf:.95,host:1},amp:{pf:.95},sub:{pf:.95},haze:{pf:.98},wash:{pf:.92},proj:{pf:.95},ws:{pf:.95,host:1},pc:{host:1},table:{pf:.95},nas:{pf:.95},led:{pf:.95},soundbar:{pf:.9},switch:{pf:.9},poesw:{poeBudget:120,pf:.95}};
  gadgets.forEach(g=>Object.assign(g,{pf:.9,eff:1,phase:1,poeBudget:0},EX[g.id]||{}));
  const G=id=>gadgets.find(g=>g.id===id);
  const mk=(name,nodes,wires,mat)=>{const ns=nodes.map(([id,gid,x,y,ex=[],cq,host])=>({id,gid,x,y,...(cq?{cq}:{}),...(host?{host}:{}),extra:ex.map(([n,of])=>{const p=G(gid).ports.find(q=>q.n===of);return{id:'x-'+slug(n),n,sig:p.sig,dir:p.dir,req:false,spec:p.spec,of:p.id}})}));
    const pid=(nid,pn)=>{const n=ns.find(x=>x.id===nid),g=G(n.gid);const p=g.ports.find(q=>q.n===pn)||n.extra.find(q=>q.n===pn);if(!p)throw new Error(nid+' '+pn);return p.id};
    return{id:'p'+uid(),name,map:{nodes:ns,wires:wires.map(([an,ap,bn,bp,len=0],i)=>({id:'w'+i+uid(),a:{n:an,p:pid(an,ap)},b:{n:bn,p:pid(bn,bp)},len}))},mat:mat.map(([name,finish,cost])=>({id:'m'+uid(),name,finish,cost}))}};
  const p1=mk('Lobby kiosk',
   [['kc1','c-scroll',0,0,[],{sec:10,anim:3,lang:2},'k3'],['kc2','c-img',0,0,[],{img:30,ret:10},'k3'],['k1','mains',0,330],['k2','smps19',430,90],['k3','pc',860,40],['k4','led',1360,170],['k5','router',430,600],['k6','touch',430,340]],
   [['k1','AC out 1','k2','AC in',1.5],['k2','DC out','k3','DC in',1],['k3','HDMI 1','k4','HDMI in 1',3],['k5','LAN 1','k4','Ethernet',10],['k5','Wi-Fi','k3','Wi-Fi'],['k6','USB out','k3','USB 1',1]],
   [['MS frame, powder coated','RAL 9005 matte black',65000],['Acrylic fascia','6 mm, back-painted',12000],['Vinyl wrap','Matte, REDS green graphics',6000],['Toughened glass front','5 mm, anti-glare',9000]]);
  const p2=mk('Pandora box',
   [['ac1','c-vid',0,0,[],{min:6,ver:2},'a4'],['ac2','c-cms',0,0,[],{typ:2,acc:2,trn:1},'a4'],['a1','panel',0,400],['a2','pdu',420,0],['a3','pdu',420,420,[['AC out 4','AC out 3'],['AC out 5','AC out 3']]],['a4','mserver',840,0],['a11','switch',840,340],['a12','dmx',840,760],
    ['a5','vproc',1280,0],['a7','amp',1280,380],['a13','wash',1280,700],['a14','haze',1280,1010],['a6','ledwall',1720,0],['a8','spk',1720,380],['a9','spk',1720,620],['a10','sub',1720,880]],
   [['a1','AC out 1','a2','AC in',3],['a1','AC out 2','a6','AC in 2',15],['a1','AC out 3','a3','AC in',3],['a2','AC out 1','a6','AC in 1',12],['a2','AC out 2','a5','AC in',2],['a2','AC out 3','a4','AC in',2],
    ['a3','AC out 1','a7','AC in',2],['a3','AC out 2','a10','AC in',10],['a3','AC out 3','a13','AC in',15],['a3','AC out 4','a11','AC in',2],['a3','AC out 5','a14','AC in',12],
    ['a4','HDMI out 1','a5','HDMI in 1',3],['a4','Audio out','a7','Audio in',5],['a11','LAN 1','a4','LAN',3],['a11','LAN 2','a5','LAN',3],['a11','LAN 3','a12','PoE in',10],
    ['a5','LED port 1','a6','Data A',20],['a5','LED port 2','a6','Data B',20],['a7','Speaker L','a8','Speaker in',15],['a7','Speaker R','a9','Speaker in',15],['a12','DMX out 1','a13','DMX in',15],['a12','DMX out 2','a14','DMX in',12]],
   [['Black box enclosure','MDF, matte black paint',240000],['Acoustic fabric lining','Black, fire retardant',85000],['Truss frame','Aluminium, 290 mm box',160000],['Floor vinyl','Black matte, anti-slip',40000]]);
  const p3=mk('Digital twin table',
   [['bc1','c-twin',0,0,[],{zone:6,live:3,scr:12,lay:5,lang:2},'b4'],['bc5','c-game',0,0,[],{lvl:2,scr:4,s3d:3,lb:1,lang:2},'b4'],['bc2','c-vid',0,0,[],{min:4,ver:2},'b4'],['bc3','c-cms',0,0,[],{typ:4,acc:3,trn:1},'b4'],['b1','panel',0,620],['b2','ups',420,0,[['AC out 4','AC out 3']]],['b3','pdu',420,420,[['AC out 4','AC out 3'],['AC out 5','AC out 3']]],['b20','smps12',420,880],['b21','smps12',420,1120],['b22','smps24',420,1360],
    ['b9','depth',840,0],['b10','rfid',840,240],['b12','poesw',840,480,[['PoE 4','PoE 3'],['PoE 5','PoE 3'],['PoE 6','PoE 3']]],['b13','router',840,940],['b23','ctrl',840,1320],
    ['b4','ws',1300,0],['b11','nas',1300,480],['b15','iot',1300,780],['b18','dmx',1300,1040],['b24','soundbar',1300,1330],
    ['b5','table',1760,0],['b6','hdtx',1760,360],['b16','sensor',1760,780],['b17','sensor',1760,1010],['b19','strip',1760,1240],['b14','tablet',1760,1520],['b7','hdrx',2200,360],['b8','proj',2620,300]],
   [['b1','AC out 1','b2','AC in',2],['b1','AC out 2','b3','AC in',2],
    ['b2','AC out 1','b4','AC in',2],['b2','AC out 2','b5','AC in',3],['b2','AC out 3','b11','AC in',2],['b2','AC out 4','b12','AC in',2],
    ['b3','AC out 1','b8','AC in',8],['b3','AC out 2','b20','AC in',1.5],['b3','AC out 3','b22','AC in',1.5],['b3','AC out 4','b24','AC in',2],['b3','AC out 5','b21','AC in',1.5],
    ['b20','DC out','b13','DC in',1],['b21','DC out','b23','DC in',1],['b22','DC out','b19','DC in',3],
    ['b5','Touch USB','b4','USB 1',3],['b9','USB out','b4','USB 2',5],['b10','USB out','b4','USB 3',3],
    ['b4','HDMI out 1','b5','HDMI in 1',3],['b4','HDMI out 2','b6','HDMI in',2],['b4','Audio out','b24','Audio in',3],['b6','HDBaseT out','b7','HDBaseT in',40],['b7','HDMI out','b8','HDMI in',2],
    ['b13','LAN 1','b12','Uplink',2],['b13','Wi-Fi','b4','Wi-Fi'],['b13','Wi-Fi','b14','Wi-Fi'],
    ['b12','PoE 1','b4','LAN',5],['b12','PoE 2','b15','PoE in',10],['b12','PoE 3','b8','LAN',40],['b12','PoE 4','b11','LAN',2],['b12','PoE 5','b18','PoE in',5],['b12','PoE 6','b23','LAN',2],
    ['b15','Bluetooth','b16','Bluetooth in'],['b15','Bluetooth','b17','Bluetooth in'],['b18','DMX out 1','b19','DMX in',5],['b23','RS232 1','b5','RS232 in',5]],
   [['Table body','CNC birch ply, clear lacquer',180000],['Top edging','Corian, glacier white',45000],['LED diffuser','Opal acrylic, 3 mm',12000],['Legs','Powder-coated steel, RAL 7016',38000]]);
  return {v:3,project:'REDS sample project',start:Date.now()-5*DAY,
   lib:{gadgets,cables:{'AC power':{name:'Power cord, 3-pin',len:1.5,cost:350},'DC power':{name:'DC lead',len:1,cost:150},'HDMI':{name:'HDMI 2.0 cable',len:3,cost:650},
    'DisplayPort':{name:'DisplayPort 1.4 cable',len:2,cost:900},'SDI':{name:'12G-SDI coax',len:10,cost:2500},'Audio':{name:'Balanced XLR cable',len:5,cost:700},'Speaker':{name:'Speaker cable 2.5 mm²',len:10,cost:900},
    'Ethernet':{name:'Cat6 patch cable',len:10,cost:400},'PoE':{name:'Cat6 patch cable (PoE)',len:10,cost:450},'Fibre':{name:'Fibre patch LC–LC',len:5,cost:1200},
    'USB':{name:'USB 3.0 cable',len:2,cost:350},'RS232':{name:'RS232 serial cable',len:3,cost:300},'DMX':{name:'DMX cable, 3-pin',len:10,cost:1100}}},
   products:[p1,p2,p3],cur:'all',site:{db:30000,df:1,spare:.25},
   did:{d:{},it:{},o:{design:'Anika',estimate:'Karthik',procure:'Priya',install:'Farhan',integrate:'Joel',content:'Sana',deliver:'Vikram',use:'Client team'}},
   sel:'ws'};
};

let S=state;
if(!S||!S.lib||!S.products||!S.products.length)S=seed();
if(!S.site)S.site={db:30000,df:1,spare:.25};
const SIG0=new Set(Object.keys(SIG));Object.assign(SIG,S.lib.sigs||{});S.lib.cx=S.lib.cx||[];
const _save0=()=>persist(S);
/* undo / redo: every save() records the state before it; edits within 0.7 s count as one step */
let HU=[],HR=[],HL=null,HT=0;
const save=()=>{const cur=JSON.stringify(S);if(HL===null){HL=cur}else if(cur!==HL){if(Date.now()-HT>700){HU.push(HL);if(HU.length>100)HU.shift()}HR=[];HL=cur;HT=Date.now()}_save0()};
const gad=id=>S.lib.gadgets.find(g=>g.id===id);
const prod=id=>S.products.find(p=>p.id===id);
const pIndex=p=>S.products.indexOf(p)+1;
const CUR=()=>S.cur==='all'?null:(prod(S.cur)||null);
const portsOf=n=>{const g=gad(n.gid);return g?[...g.ports,...(n.extra||[])]:[]};
const portIn=(p,nid,pid)=>{const n=p.map.nodes.find(x=>x.id===nid);return n&&portsOf(n).find(q=>q.id===pid)};
const cleanP=p=>{const before=p.map.wires.length;p.map.nodes=p.map.nodes.filter(n=>gad(n.gid));p.map.wires=p.map.wires.filter(w=>portIn(p,w.a.n,w.a.p)&&portIn(p,w.b.n,w.b.p));return before!==p.map.wires.length};
const clean=()=>S.products.map(cleanP).some(Boolean);
clean();
const famOf=(p,w)=>SIG[portIn(p,w.a.n,w.a.p)?.sig]||'da';
const cableOf=(p,w)=>{const q=portIn(p,w.a.n,w.a.p);if(!q||SIG[q.sig]==='wl')return null;const alt=w.cab&&(S.lib.cx||[]).find(x=>x.id===w.cab&&x.sig===q.sig),c=alt||S.lib.cables[q.sig];if(!c)return null;const len=w.len||c.len,auto=Math.round(c.cost*len/(c.len||1));return{name:w.cname||c.name,len,sig:q.sig,cost:w.cost!=null?Math.round(+w.cost):auto,auto,custom:!!(w.cname||w.cost!=null),cab:alt?alt.id:''}};
const nodeName=(p,n)=>{const g=gad(n.gid),same=p.map.nodes.filter(x=>x.gid===n.gid);return g.name+(same.length>1?' '+String(same.indexOf(n)+1).padStart(2,'0'):'')};
const nodeOf=(p,id)=>p.map.nodes.find(x=>x.id===id);
const isCt=n=>gad(n.gid)?.cat==='Content';
const cqv=(n,m)=>(n.cq&&n.cq[m.k]!=null)?+n.cq[m.k]:m.def;
const ctCost=n=>{const g=gad(n.gid);return (g.cost||0)+(g.cm||[]).reduce((a,m)=>a+cqv(n,m)*m.rate,0)};
const swA=(n,id,ox=0,oy=0)=>{const a=layout(n).anc[id]||{x:0,y:46};return{x:n.x+ox+a.x,y:n.y+oy+a.y}};
function swState(p,n,st){const g=gad(n.gid);if(g.cat==='Content'){const h=hostOf(p,n);st['sw-run']=h?'on':'gap';st['_sw-run']=h?nodeName(p,h):'Pick a computer';st['sw-srv']='on'}else if(isHost(g)){const k=p.map.nodes.filter(x=>isCt(x)&&x.host===n.id).length;st['sw-in']=k?'on':'open';st['_sw-in']=k?`${k} content app${k>1?'s':''}`:'No content yet'}}
const isHost=g=>!!g&&g.cat!=='Content'&&(g.host||/mini pc|computer|workstation|media server|media player|\bpc\b/i.test(g.name+' '+(g.model||'')));
const hostOf=(p,n)=>{const h=n.host&&nodeOf(p,n.host);return h&&isHost(gad(h.gid))?h:null};
const hostsIn=p=>p.map.nodes.filter(x=>isHost(gad(x.gid)));
const ctSum=n=>(gad(n.gid).cm||[]).filter(m=>cqv(n,m)>0).map(m=>`${cqv(n,m)} ${m.u}`).join(' · ');
const info=t=>`<button class="info" type="button" data-tip="${esc(t)}" aria-label="About this">i</button>`;
const fmt=n=>Math.round(n).toLocaleString('en-IN');

/* ---------- canvas ---------- */
function makeCanvas(vp,world,h={}){
  const T={x:0,y:0,k:1},P=new Map();let pan=null,pinch=null,last=0;
  const apply=()=>{world.style.transform=`translate(${T.x}px,${T.y}px) scale(${T.k})`;vp.style.backgroundSize=`${24*T.k}px ${24*T.k}px`;vp.style.backgroundPosition=`${T.x}px ${T.y}px`;h.onView&&h.onView(T)};
  const rel=e=>{const r=vp.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
  const toW=e=>{const p=rel(e);return{x:(p.x-T.x)/T.k,y:(p.y-T.y)/T.k}};
  const zoomAt=(px,py,f)=>{const k=Math.min(2.5,Math.max(.05,T.k*f));T.x=px-(px-T.x)*k/T.k;T.y=py-(py-T.y)*k/T.k;T.k=k;apply()};
  const two=()=>{const[a,b]=[...P.values()];return{d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
  const cap=id=>{try{vp.setPointerCapture(id)}catch(_){}};
  vp.addEventListener('pointerdown',e=>{if(e.target.closest('.ui'))return;if(e.button===1)e.preventDefault();P.set(e.pointerId,rel(e));
    if(P.size===2){h.onCancel&&h.onCancel();pan=null;const m=two();pinch={...m,k:T.k,tx:T.x,ty:T.y};for(const id of P.keys())cap(id);return}
    const panKey=h.panKey&&h.panKey(e);
    if(!panKey&&h.onDown&&h.onDown(e)){cap(e.pointerId);return}
    if(!panKey&&e.target.closest('.nopan'))return;
    if(!panKey&&h.onBgDown&&h.onBgDown(e)){cap(e.pointerId);return}
    const p=rel(e);pan={x:p.x,y:p.y,tx:T.x,ty:T.y,moved:0};cap(e.pointerId);vp.classList.add('grab')});
  vp.addEventListener('pointermove',e=>{if(!P.has(e.pointerId))return;P.set(e.pointerId,rel(e));
    if(pinch&&P.size>=2){const m=two(),k=Math.min(2.5,Math.max(.05,pinch.k*m.d/pinch.d));T.k=k;T.x=m.x-(pinch.x-pinch.tx)*k/pinch.k;T.y=m.y-(pinch.y-pinch.ty)*k/pinch.k;apply();last=Date.now();return}
    if(pan){const p=P.get(e.pointerId);if(Math.abs(p.x-pan.x)+Math.abs(p.y-pan.y)>4)pan.moved=1;T.x=pan.tx+p.x-pan.x;T.y=pan.ty+p.y-pan.y;apply();return}
    h.onMove&&h.onMove(e)});
  vp.addEventListener('pointerup',e=>{if(!P.has(e.pointerId))return;const was=pan;P.delete(e.pointerId);
    if(pinch){if(P.size<2){pinch=null;last=Date.now()}return}
    if(!P.size){pan=null;vp.classList.remove('grab')}
    if(was){if(!was.moved&&h.onBg)h.onBg(e);else if(was.moved)last=Date.now();return}
    h.onUp&&h.onUp(e)});
  vp.addEventListener('pointercancel',e=>{P.delete(e.pointerId);pinch=null;pan=null;vp.classList.remove('grab');h.onCancel&&h.onCancel()});
  vp.addEventListener('wheel',e=>{e.preventDefault();const p=rel(e);
    if(e.ctrlKey||e.deltaMode!==0||(Math.abs(e.deltaY)>=40&&!e.deltaX))zoomAt(p.x,p.y,Math.exp(-e.deltaY*(e.ctrlKey?.01:.0018)));else{T.x-=e.deltaX;T.y-=e.deltaY;apply()}},{passive:false});
  const frame=(b,{pad=60,max=1.1,min=.05,ease=false,left=false,top=false}={})=>{const w=vp.clientWidth,hh=vp.clientHeight;if(!w||!hh)return;
    const fk=Math.min((w-pad*2)/(b.x1-b.x0||1),(hh-pad*2)/(b.y1-b.y0||1));const k=Math.min(max,Math.max(min,fk));
    T.k=k;T.x=(left&&fk<k)?pad-b.x0*k:w/2-(b.x0+b.x1)/2*k;T.y=(top&&fk<k)?pad-b.y0*k:hh/2-(b.y0+b.y1)/2*k;
    if(ease){world.classList.add('ease');setTimeout(()=>world.classList.remove('ease'),480)}apply()};
  return{T,apply,zoomAt,toW,rel,frame,recent:()=>Date.now()-last<450};
}

/* ---------- Matrix card (resizable like a PowerPoint box, collapsible) ---------- */
const HEAD=96,ROW=34,FOOT=52,COLH=78,WMIN=220;
function layout(n){
  const g=gad(n.gid),W0=g.mods?400:330;
  const side=d=>{const r=[];g.ports.filter(p=>p.dir===d).forEach(p=>{r.push(p);(n.extra||[]).filter(x=>x.of===p.id).forEach(x=>r.push(x));if(p.plus)r.push({plusOf:p})});return r};
  const CT=g.cat==='Content',HS=isHost(g),L=CT?[{id:'sw-srv',n:'Server sync',sig:'Software',spec:'Main server',virt:1}]:[...(HS?[{id:'sw-in',n:'Software in',sig:'Software',spec:'Content apps',virt:1}]:[]),...side('in')],R=CT?[{id:'sw-run',n:'Runs on',sig:'Software',spec:'PC · workstation',virt:1}]:side('out'),off=CT?(g.cm||[]).length:0,rows=CT?off+1:Math.max(L.length,R.length,1),H0=HEAD+rows*ROW+12+FOOT,Hmin=64+rows*20+40+6;
  const w=Math.max(WMIN,Math.min(W0,n.w||W0));
  if(n.col){const anc={};L.forEach(it=>{if(!it.plusOf)anc[it.id]={x:0,y:46}});R.forEach(it=>{if(!it.plusOf)anc[it.id]={x:w,y:46}});return{g,W0,H0,Hmin,w,h:COLH,L,R,anc,t:1,hd:HEAD,row:ROW,foot:FOOT,rows,off}}
  const h=Math.max(Hmin,Math.min(H0,n.h||H0)),t=H0===Hmin?1:(h-Hmin)/(H0-Hmin),hd=64+32*t,row=20+14*t,foot=40+12*t;
  const anc={};L.forEach((it,i)=>{if(!it.plusOf)anc[it.id]={x:0,y:hd+(i+off)*row+row/2}});R.forEach((it,i)=>{if(!it.plusOf)anc[it.id]={x:w,y:hd+(i+off)*row+row/2}});
  return{g,W0,H0,Hmin,w,h,L,R,anc,t,hd,row,foot,rows,off};
}
function cardHTML(n,{live=false,state={},sel=false,gapCount=0,dimFams=null,title=null,masked=false}={}){
  const lay=layout(n),g=lay.g,c=CAT[g.cat]||'#c8f53a',tight=lay.row<28;
  const row=(it,i,left)=>{const y=lay.hd+i*lay.row;
    if(it.plusOf){const nm=SIG[it.plusOf.sig]==='pw'?'power':it.plusOf.sig,bh=Math.min(24,lay.row-2);return `<button class="plus ${live?'nopan':''}" ${live?`data-plus="${esc(n.id)}|${esc(it.plusOf.id)}"`:'tabindex="-1"'} style="${left?'left':'right'}:18px;top:${y+(lay.row-bh)/2}px;height:${bh}px;border-color:${c};color:${c}">+ ${esc(nm)}</button>`}
    const sw=it.sig==='Software',fk=sw?'sw':SIG[it.sig]||'da',f=sw?{c:CAT.Content}:FAM[fk],st=state[it.id];
    let dot;if(!live)dot=it.req?`background:${f.c};border:2px solid ${f.c}`:`background:#050605;border:2px solid ${f.c}`;
    else if(st==='on')dot=`background:${f.c};border:2px solid ${f.c}`;else if(st==='gap')dot=`background:#050605;border:2px solid #fff;box-shadow:0 0 0 4px rgba(255,255,255,.28)`;else dot=`background:#050605;border:2px solid #5d6661`;
    const stub=live?'':`<span class="stub" style="${left?'left:-41px':'right:-41px'};top:${lay.row/2-1}px;border-top:${sw?'2.5px dashed':f.dot?'3px dotted':'2.5px solid'} ${f.c};opacity:${it.req?1:.55}"></span>`;
    const dim=dimFams&&!sw&&!dimFams.has(fk)?'opacity:.25;':'';
    return `<div class="pr" style="${left?'left:0;padding-left:18px':'right:0;padding-right:18px;justify-content:flex-end;text-align:right'};top:${y}px;height:${lay.row}px;${dim}">${stub}
      <span class="pdot ${live?'nopan':''}" ${live&&!it.virt?`data-port="${esc(n.id)}|${esc(it.id)}"`:''} style="${left?'left:-7px':'right:-7px'};top:${lay.row/2-7}px;${dot}${sw?';border-radius:3px':''}"></span>
      <span style="min-width:0;overflow:hidden"><span class="t" style="overflow:hidden;text-overflow:ellipsis;${st==='gap'?'color:#fff;font-weight:700':''}">${esc(it.n||'Port')}${st==='gap'?' — gap':''}</span>${tight?'':`<span class="s">${esc(state['_'+it.id]||it.spec)}</span>`}</span></div>`};
  const mods=g.mods&&!n.col&&lay.w>300&&lay.t>.45?`<div style="display:flex;align-items:center;gap:10px;margin-left:auto"><span aria-hidden="true" style="display:grid;grid-template-columns:repeat(${Math.min(6,Math.ceil(Math.sqrt(g.mods)))},8px);gap:2px">${Array.from({length:Math.min(g.mods,24)},()=>`<span style="width:8px;height:8px;border:1.5px solid ${c}"></span>`).join('')}</span><span style="height:26px;padding:0 9px;border:1px solid ${c};color:${c};display:flex;align-items:center;font-size:12px;font-weight:600">${g.mods} modules</span></div>`:'';
  const dcOut=g.ports.some(p=>p.dir==='out'&&p.sig==='DC power');
  const foot=g.cat==='Content'?rs(live?ctCost(n):ctCost({gid:g.id}))+' · software':[g.draw?g.draw+' W':'',g.supply?fmt(g.supply)+(dcOut?' W out':' VA rated'):''].filter(Boolean).join(' · ')||g.model||'';
  const gapTag=`<span class="st" style="background:repeating-linear-gradient(135deg,#fff 0 5px,#050605 5px 10px);color:#050605;text-shadow:0 0 3px #fff">${gapCount} gap${gapCount>1?'s':''}</span>`;
  const status=live?(gapCount?gapTag:`<span class="st" style="background:${c}">Mapped</span>`):`<span class="st" style="background:${c}">In gallery</span>`;
  const head=`<div class="hd mhead ${live?'nopan':''}"><span class="tab" style="background:${c}">${esc(g.cat==='Electronic gadgets'?'Electronics':g.cat)}</span>
      <span style="display:flex;gap:4px;margin-left:auto;margin-top:4px"><span style="width:14px;height:3px;background:${c}"></span><span style="width:26px;height:3px;background:${c}"></span></span>
      <span style="width:34px;height:8px;margin-top:4px;background:repeating-linear-gradient(135deg,${c} 0 3px,transparent 3px 6px)"></span></div>`;
  const showSpec=!n.col&&lay.t>.45;
  const nm=`<div class="nm mhead ${live?'nopan':''}" style="padding-top:${n.col?10:Math.round(4+6*lay.t)}px"><div style="min-width:0"><h3>${esc(title||g.name||'Untitled')}</h3>${showSpec?`<p class="spec">${esc(g.spec)}</p>`:''}</div>${mods}${n.col&&live&&gapCount?`<span style="margin-left:auto">${gapTag}</span>`:''}</div>`;
  const fb=Math.round(lay.foot-6);
  const ctRows=g.cat==='Content'?(g.cm||[]).map((m,i)=>`<div class="pr" style="left:18px;right:18px;width:auto;top:${lay.hd+i*lay.row}px;height:${lay.row}px;justify-content:space-between;gap:10px"><span class="t" style="font-weight:500;overflow:hidden;text-overflow:ellipsis">${esc(m.l)}</span><span class="t" style="color:${c}">${live?cqv(n,m):m.def} ${esc(m.u)}</span></div>`).join(''):'';
  const body=n.col?`<span class="cdot" style="left:-6px;background:${c}"></span><span class="cdot" style="right:-6px;background:${c}"></span>`:
    `${ctRows}${lay.L.map((it,i)=>row(it,i+(lay.off||0),1)).join('')}${lay.R.map((it,i)=>row(it,i+(lay.off||0),0)).join('')}
    <div style="position:absolute;left:18px;right:18px;bottom:${fb}px;height:1px;background:${c}"></div>
    <span style="position:absolute;left:15px;bottom:${fb-3}px;width:6px;height:6px;border-radius:50%;background:${c}"></span><span style="position:absolute;right:15px;bottom:${fb-3}px;width:6px;height:6px;border-radius:50%;background:${c}"></span>
    <div class="ft" style="bottom:${Math.max(6,fb-34)}px"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(foot)}</span>${status}</div>`;
  const handles=live&&!n.col?`<span class="rh rr nopan" data-rsz="${esc(n.id)}|r" title="Drag to narrow"></span><span class="rh rb nopan" data-rsz="${esc(n.id)}|b" title="Drag to shorten"></span><span class="rh rbr nopan" data-rsz="${esc(n.id)}|rb" title="Drag to resize"></span>`:'';
  return `<div class="mc ${live?'mnode':'static'} ${sel?'sel':''} ${n.col?'col':''} ${masked?'masked':''}" ${live?`data-node="${esc(n.id)}"`:'role="img"'} aria-label="${esc(g.name)} card" style="${live?`left:${n.x}px;top:${n.y}px;`:''}width:${lay.w}px;height:${lay.h}px">
    <div class="fr" style="background:${c}"></div><div class="in"></div>${head}${nm}${body}${handles}</div>`;
}

/* ---------- electrical and network calculations ---------- */
const STD_MCB=[6,10,16,20,25,32,40,50,63,80,100,125,160,200,250,315,400,630];
const pickMCB=a=>STD_MCB.find(x=>x>=a)||Math.ceil(a/100)*100;
const LIMIT={'Ethernet':[100,'TIA-568 channel limit is 100 m. Add a switch or go fibre.'],'PoE':[100,'PoE runs are limited to 100 m.'],'HDMI':[15,'Passive HDMI is unreliable past 15 m. Use HDBaseT or an active optical cable.'],
 'DisplayPort':[5,'Passive DisplayPort 1.4 is rated to about 3–5 m. Use an active cable.'],'USB':[3,'USB 3.x passive cables are limited to about 3 m. Use an active cable or extender.'],'RS232':[15,'RS232 is specified to about 15 m. Use RS485 or IP control.'],
 'DMX':[300,'DMX runs should stay under 300 m without a splitter.'],'Speaker':[30,'Long speaker runs at 8 Ω lose power. Upsize the cable or move the amplifier.'],'DC power':[3,'Low-voltage DC drops noticeably past 3 m. Move the supply closer or upsize the cable.'],'SDI':[70,'12G-SDI is reliable to about 70 m.'],'Audio':[100,'Balanced line level is fine to about 100 m.']};
function powerModel(p){
  const kids=n=>p.map.wires.filter(w=>w.a.n===n.id&&famOf(p,w)==='pw').map(w=>nodeOf(p,w.b.n)).filter(Boolean);
  const memo=new Map();
  const calc=(n,seen=new Set())=>{if(memo.has(n.id))return memo.get(n.id);if(seen.has(n.id))return{w:0,va:0};seen.add(n.id);
    const g=gad(n.gid),ks=kids(n);let ow=0,ova=0;ks.forEach(k=>{const r=calc(k,seen);ow+=r.w;ova+=r.va});
    const dcOut=g.ports.some(q=>q.dir==='out'&&q.sig==='DC power'),eff=g.eff||1,pf=g.pf||.9;
    const inW=(g.draw||0)+(ow?ow/eff:0),inVA=(g.draw||0)/pf+(ow?(dcOut?ow/eff/.95:ova/eff):0);
    const r={w:inW,va:inVA,outW:ow,outVA:dcOut?ow:ova,dcOut,kids:ks};memo.set(n.id,r);return r};
  p.map.nodes.forEach(n=>calc(n));
  const df=S.site.df||1,sp=S.site.spare??.25;
  const sources=p.map.nodes.filter(n=>(gad(n.gid).supply||0)>0).map(n=>{const g=gad(n.gid),r=memo.get(n.id),conn=r.dcOut?r.outW:r.outVA,demand=conn*df,design=demand*(1+sp);
    const ph=g.phase===3?3:1,I=r.dcOut?0:(ph===3?design/(Math.sqrt(3)*415):design/230);
    return{n,g,conn,demand,design,cap:g.supply,util:g.supply?demand/g.supply:0,dc:r.dcOut,ph,I,mcb:r.dcOut?null:pickMCB(I),over:demand>g.supply,tight:design>g.supply&&demand<=g.supply}});
  return{memo,sources};
}
function netModel(p){
  const con=new Set();p.map.wires.forEach(w=>{con.add(w.a.n+'|'+w.a.p);con.add(w.b.n+'|'+w.b.p)});
  return p.map.nodes.filter(n=>gad(n.gid).cat==='Networking'&&portsOf(n).some(q=>q.dir==='out'&&SIG[q.sig]==='nw')).map(n=>{const g=gad(n.gid),outs=portsOf(n).filter(q=>q.dir==='out'&&SIG[q.sig]==='nw');
    const used=outs.filter(q=>con.has(n.id+'|'+q.id)).length,plus=g.ports.some(q=>q.plus&&q.dir==='out'&&SIG[q.sig]==='nw');
    let poe=0;p.map.wires.filter(w=>w.a.n===n.id&&famOf(p,w)==='nw').forEach(w=>{const t=nodeOf(p,w.b.n),tg=t&&gad(t.gid);if(tg&&portsOf(t).some(q=>q.sig==='PoE'&&q.dir==='in')&&!portsOf(t).some(q=>q.dir==='in'&&SIG[q.sig]==='pw'))poe+=tg.draw||0});
    return{n,g,total:outs.length,used,plus,poe,poeBudget:g.poeBudget||0}});
}
function gaps(p){
  const out=[],con=new Map();
  p.map.wires.forEach(w=>{[w.a,w.b].forEach(e=>{const k=e.n+'|'+e.p;con.set(k,(con.get(k)||0)+1)})});
  p.map.nodes.forEach(n=>{const g=gad(n.gid);let any=false,req=false;
    portsOf(n).forEach(q=>{if(con.get(n.id+'|'+q.id))any=true;
      if(q.req&&!con.get(n.id+'|'+q.id)){req=true;out.push({n:n.id,p:q.id,t:`${nodeName(p,n)} · ${q.n}`,s:SIG[q.sig]==='pw'?`Has no power.${g.draw?` It draws ${g.draw} W.`:''}`:`Required ${q.sig} port with nothing connected.`})}});
    if(!any&&!req&&g.ports.length)out.push({n:n.id,t:nodeName(p,n),s:'Not connected to anything on the map.'})});
  p.map.nodes.filter(isCt).forEach(n=>{if(!hostOf(p,n))out.push({n:n.id,t:`${nodeName(p,n)} · no computer`,s:'Content is software. Install it on a PC, workstation or media server in this product.'})});
  powerModel(p).sources.forEach(s=>{if(s.over)out.push({n:s.n.id,t:`${nodeName(p,s.n)} · overloaded`,s:`Demand ${fmt(s.demand)} ${s.dc?'W':'VA'} is over its ${fmt(s.cap)} ${s.dc?'W':'VA'} rating.`})});
  netModel(p).forEach(x=>{if(x.poeBudget&&x.poe>x.poeBudget)out.push({n:x.n.id,t:`${nodeName(p,x.n)} · PoE budget`,s:`PoE devices draw ${x.poe} W of a ${x.poeBudget} W budget.`})});
  p.map.wires.forEach(w=>{const c=cableOf(p,w);if(!c)return;const L=LIMIT[c.sig];if(L&&c.len>L[0])out.push({w:w.id,n:w.b.n,t:`${c.name} · ${c.len} m`,s:`Over ${L[0]} m. ${L[1]}`})});
  return out;
}
const allGaps=()=>S.products.reduce((a,p)=>a+gaps(p).length,0);
function boqRows(p){
  const items=[];p.map.nodes.forEach(n=>{const g=gad(n.gid);if(g.cat==='Content')items.push({key:p.id+'/n:'+n.id,ref:'n:'+n.id,br:'ct',name:nodeName(p,n),sub:(ctSum(n)||g.model)+(hostOf(p,n)?' · on '+nodeName(p,hostOf(p,n)):' · no computer yet'),cost:ctCost(n),node:n,host:hostOf(p,n)});else items.push({key:p.id+'/n:'+n.id,ref:'n:'+n.id,br:'hw',name:nodeName(p,n),sub:g.model||g.cat,cost:+g.cost||0})});
  p.map.wires.forEach(w=>{const c=cableOf(p,w);if(!c)return;items.push({key:p.id+'/w:'+w.id,ref:'w:'+w.id,br:'cx',name:`${c.name} · ${c.len} m`,sub:`${nodeName(p,nodeOf(p,w.a.n))} → ${nodeName(p,nodeOf(p,w.b.n))}`,cost:c.cost})});
  p.mat.forEach(m=>items.push({key:p.id+'/m:'+m.id,br:'mt',name:m.name||'Material',sub:m.finish||'Material',cost:+m.cost||0}));
  return items;
}
function heads(p){const con=new Set();p.map.wires.forEach(w=>{con.add(w.a.n+'|'+w.a.p);con.add(w.b.n+'|'+w.b.p)});const pw=[],nw=[],ct=p.map.nodes.filter(isCt).map(n=>({n}));const PM=powerModel(p);
  p.map.nodes.forEach(n=>{const g=gad(n.gid),ps=portsOf(n);
    if(g.supply>0&&!ps.some(q=>q.dir==='in'&&SIG[q.sig]==='pw'&&con.has(n.id+'|'+q.id))&&!ps.some(q=>q.dir==='out'&&q.sig==='DC power')){const r=PM.memo.get(n.id);pw.push({n,va:r.va,w:r.w,ph:g.phase||1})}
    if(g.cat==='Networking'){const fed=ps.some(q=>q.dir==='in'&&SIG[q.sig]==='nw'&&con.has(n.id+'|'+q.id));const up=ps.find(q=>q.dir==='in'&&(q.sig==='Ethernet'||q.sig==='Fibre')&&!con.has(n.id+'|'+q.id));if(up&&!fed)nw.push({n,q:up})}});
  return{pw,nw,ct}}

/* ---------- auto layout (layered, left to right) ---------- */
function autoLayout(p){
  const N=p.map.nodes,id2=new Map(N.map((n,i)=>[n.id,i])),adj=N.map(()=>new Set());
  p.map.wires.forEach(w=>{if(famOf(p,w)==='wl')return;const a=id2.get(w.a.n),b=id2.get(w.b.n);if(a!=null&&b!=null&&a!==b)adj[a].add(b)});
  const color=N.map(()=>0),back=new Set();
  const order=[...N.keys()].sort((a,b)=>(gad(N[b].gid).supply>0)-(gad(N[a].gid).supply>0));
  const dfs=u=>{color[u]=1;adj[u].forEach(v=>{if(color[v]===1)back.add(u+'>'+v);else if(!color[v])dfs(v)});color[u]=2};order.forEach(u=>{if(!color[u])dfs(u)});
  const indeg=N.map(()=>0);adj.forEach((s,u)=>s.forEach(v=>{if(!back.has(u+'>'+v))indeg[v]++}));
  const depth=N.map(()=>0),q=[...N.keys()].filter(i=>!indeg[i]);
  while(q.length){const u=q.shift();adj[u].forEach(v=>{if(back.has(u+'>'+v))return;depth[v]=Math.max(depth[v],depth[u]+1);if(!--indeg[v])q.push(v)})}
  // pull pure sources one column before their first consumer
  [...N.keys()].forEach(u=>{const ch=[...adj[u]].filter(v=>!back.has(u+'>'+v));if(ch.length&&!N.some((_,i)=>adj[i].has(u)))depth[u]=Math.max(depth[u],Math.min(...ch.map(v=>depth[v]))-1)});
  const hasCt=N.some(isCt);N.forEach((n,i)=>{depth[i]=isCt(n)?0:depth[i]+(hasCt?1:0)});
  const cols=[];N.forEach((n,i)=>{(cols[depth[i]]=cols[depth[i]]||[]).push(i)});
  const pos=new Map();cols.forEach(c=>c&&c.forEach((i,k)=>pos.set(i,k)));
  for(let pass=0;pass<4;pass++)cols.forEach((c,d)=>{if(!c||!d)return;c.sort((a,b)=>{const pa=N.map((_,i)=>i).filter(i=>adj[i].has(a)),pb=N.map((_,i)=>i).filter(i=>adj[i].has(b));
    const av=pa.length?pa.reduce((s,i)=>s+pos.get(i),0)/pa.length:pos.get(a),bv=pb.length?pb.reduce((s,i)=>s+pos.get(i),0)/pb.length:pos.get(b);return av-bv});c.forEach((i,k)=>pos.set(i,k))});
  const RG=N.some(n=>n.col)?70:130,CG=N.some(n=>n.col)?300:420;let x=0;const heights=cols.map(c=>c?c.reduce((s,i)=>s+layout(N[i]).h+RG,-RG):0),H=Math.max(...heights);
  cols.forEach((c,d)=>{if(!c)return;let y=(H-heights[d])/2;const cw=Math.max(...c.map(i=>layout(N[i]).w));c.forEach(i=>{N[i].x=Math.round(x);N[i].y=Math.round(y);y+=layout(N[i]).h+RG});x+=cw+CG});
  for(let it=0;it<40;it++){let moved=false;for(let i=0;i<N.length;i++)for(let j=i+1;j<N.length;j++){const a=N[i],b=N[j],la=layout(a),lb=layout(b);
    if(a.x<b.x+lb.w+60&&b.x<a.x+la.w+60&&a.y<b.y+lb.h+60&&b.y<a.y+la.h+60){const lo=a.y<=b.y?b:a,hi=lo===a?b:a;lo.y=hi.y+layout(hi).h+RG;moved=true}}if(!moved)break}
  p.ext=null;
}
S.products.forEach(p=>{if(!p.tidy){autoLayout(p);p.tidy=true;p.tidyOn=true}});save();
function setTidy(p,on){if(on){p.manual=Object.fromEntries(p.map.nodes.map(n=>[n.id,{x:n.x,y:n.y}]));autoLayout(p);p.tidyOn=true}else{if(p.manual)p.map.nodes.forEach(n=>{const m=p.manual[n.id];if(m){n.x=m.x;n.y=m.y}});p.manual=null;p.tidyOn=false;p.ext=null}save()}
function setMini(p,on){p.map.nodes.forEach(n=>n.col=on);p.allCol=on;if(p.tidyOn)autoLayout(p);save()}

/* ---------- modal ---------- */
function modal(html,onOk){const m=$('#modal');m.innerHTML=`<div class="mbox" role="dialog" aria-modal="true">${html}</div>`;m.hidden=false;
  m.onclick=e=>{const b=e.target.closest('button');if(e.target===m||b?.dataset.mx==='cancel'){m.hidden=true;return}if(b?.dataset.mx==='ok'){onOk(m);}};
  setTimeout(()=>m.querySelector('[data-mx=ok],input')?.focus(),30)}
function confirm2(title,msg1,msg2,label,onDone){
  modal(`<h2>${title}</h2><p>${msg1}</p><div class="mrow"><button data-mx="cancel">Cancel</button><button data-mx="ok" class="warn">Continue · 1 of 2</button></div>`,m=>{
    modal(`<h2>Are you sure?</h2><p>${msg2}</p><div class="mrow"><button data-mx="cancel">Cancel</button><button data-mx="ok" class="warn">${label} · 2 of 2</button></div>`,mm=>{mm.hidden=true;onDone()})})}

/* ---------- MAPPER ---------- */
const M={tab:'gaps',sel:null,multi:new Set(),layers:new Set(),hideCat:new Set(),wiring:null,drag:null,mq:null,space:false,ov:[],hold:null,lastTap:{id:null,t:0},rsz:null,ext:null};
const mvp=$('#m-vp'),mw=$('#m-world'),mqEl=$('#m-mq');
const bez=(a,b)=>{const d=b.x<a.x?Math.min(160,40+Math.abs(b.y-a.y)/4):Math.max(60,Math.abs(b.x-a.x)/2);return `M${a.x} ${a.y}C${a.x+d} ${a.y},${b.x-d} ${b.y},${b.x} ${b.y}`};
const bezL=(a,b)=>{const d=Math.max(200,Math.abs(b.x-a.x)/2);return `M${a.x} ${a.y}C${a.x-d} ${a.y},${b.x+d} ${b.y},${b.x+14} ${b.y}`};
const anchorIn=(p,nid,pid,ox=0,oy=0)=>{const n=nodeOf(p,nid);if(!n)return null;const a=layout(n).anc[pid];return a&&{x:n.x+a.x+ox,y:n.y+a.y+oy}};
const boundsOf=p=>{if(!p.map.nodes.length)return{x0:0,y0:0,x1:700,y1:400};let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;p.map.nodes.forEach(n=>{const l=layout(n);x0=Math.min(x0,n.x);y0=Math.min(y0,n.y);x1=Math.max(x1,n.x+l.w);y1=Math.max(y1,n.y+l.h)});return{x0,y0,x1,y1}};
function extPos(p){const b=boundsOf(p);p.ext=p.ext||{};if(!p.ext.db)p.ext.db={x:b.x0-620,y:b.y0+(b.y1-b.y0)*.35};if(!p.ext.srv)p.ext.srv={x:b.x0-620,y:b.y0-260};return p.ext}
function wiresSVG(p,ox=0,oy=0,interactive=true){
  let s='',tags='';const L=M.layers.size?M.layers:null;
  p.map.wires.forEach(w=>{const A=anchorIn(p,w.a.n,w.a.p,ox,oy),B=anchorIn(p,w.b.n,w.b.p,ox,oy);if(!A||!B)return;const fk=famOf(p,w),f=FAM[fk],d=bez(A,B),sel=interactive&&M.sel==='w:'+w.id,on=!L||L.has(fk);
    s+=`<path d="${d}" fill="none" stroke="${f.c}" stroke-width="${sel?4:on&&L?3.5:2.5}" opacity="${on?1:.1}" ${f.dot?'stroke-dasharray="2 7" stroke-linecap="round"':''}/>${on&&interactive?`<path class="whit nopan" data-wire="${w.id}" d="${d}"/>`:''}`;
    if(on&&interactive){const c=cableOf(p,w);tags+=`<span class="wtag nopan ${sel?'sel':''}" data-wire="${w.id}" style="left:${(A.x+B.x)/2}px;top:${(A.y+B.y)/2}px;border-color:${f.c}">${c?esc(c.name)+' · '+c.len+' m':'Wireless'}</span>`}});
  if(!M.hideCat.has('Content'))p.map.nodes.filter(isCt).forEach(n=>{const h=hostOf(p,n);if(!h)return;const A=swA(n,'sw-run',ox,oy),B=swA(h,'sw-in',ox,oy);
    s+=`<path d="${bez(A,B)}" fill="none" stroke="${CAT.Content}" stroke-width="2.5" stroke-dasharray="9 6" opacity="${L?.35:1}"/>`;
    if(interactive)tags+=`<span class="wtag nopan" data-focus="n:${n.id}" style="left:${(A.x+B.x)/2}px;top:${(A.y+B.y)/2}px;border-color:${CAT.Content};color:${CAT.Content}">Software · install</span>`});
  return {s,tags};
}
const MK=`<defs>${[['pw',FAM.pw.c],['nw',FAM.nw.c],['ct',CAT.Content]].map(([k,c])=>`<marker id="ar-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('')}</defs>`;
function extSVG(p){
  const H=heads(p),E=extPos(p);let s='',html='';
  const card=(k,title,cat,c,sub)=>`<div class="mc ext nopan ${M.sel==='x:'+k?'sel':''}" data-ext="${k}" style="left:${E[k].x}px;top:${E[k].y}px;width:300px;height:96px">
    <div class="fr" style="background:${c}"></div><div class="in" style="background:#0b0e0c"></div>
    <div class="hd mhead nopan"><span class="tab" style="background:${c}">${cat}</span><span class="xh">Project link</span></div>
    <div class="nm mhead nopan"><div><h3>${title}</h3><p class="spec">${sub}</p></div></div><span class="cdot" style="right:-6px;top:60px;background:${c}"></span></div>`;
  if(H.pw.length){const va=H.pw.reduce((a,x)=>a+x.va,0);html+=card('db','Main DB panel','Electrical',CAT.Electrical,`${fmt(va)} VA from this product`);
    H.pw.forEach(x=>{const A={x:x.n.x,y:x.n.y+40},B={x:E.db.x+300,y:E.db.y+66};s+=`<path d="${bezL(A,B)}" fill="none" stroke="${FAM.pw.c}" stroke-width="3" stroke-dasharray="16 7 3 7" marker-end="url(#ar-pw)"/>`})}
  if(H.nw.length||H.ct.length){html+=card('srv','Main server','Networking',CAT.Networking,[H.nw.length?`${H.nw.length} uplink${H.nw.length>1?'s':''}`:'',H.ct.length?`${H.ct.length} content link${H.ct.length>1?'s':''}`:''].filter(Boolean).join(' · '));
    H.ct.forEach(x=>{const A=swA(x.n,'sw-srv'),B={x:E.srv.x+300,y:E.srv.y+66};s+=`<path d="${bezL(A,B)}" fill="none" stroke="${CAT.Content}" stroke-width="3" stroke-dasharray="10 6" marker-end="url(#ar-ct)"/>`});
    H.nw.forEach(x=>{const A=anchorIn(p,x.n.id,x.q.id),B={x:E.srv.x+300,y:E.srv.y+66};s+=`<path d="${bezL(A,B)}" fill="none" stroke="${FAM.nw.c}" stroke-width="3" stroke-dasharray="16 7 3 7" marker-end="url(#ar-nw)"/>`})}
  return{s,html};
}
function redrawWires(){const p=CUR();if(!p)return;const {s,tags}=wiresSVG(p),X=extSVG(p);mw.querySelector('svg.wires').innerHTML=MK+X.s+s+'<path id="tmpw" class="tmpw" d=""/>';mw.querySelectorAll('.wtag').forEach(x=>x.remove());mw.insertAdjacentHTML('beforeend',tags)}
function nodeHTML(p,n,G,ox=0,oy=0,live=true){const L=M.layers.size?M.layers:null,con=new Set();p.map.wires.forEach(w=>{con.add(w.a.n+'|'+w.a.p);con.add(w.b.n+'|'+w.b.p)});const st={};portsOf(n).forEach(q=>{st[q.id]=con.has(n.id+'|'+q.id)?'on':G.some(x=>x.n===n.id&&x.p===q.id)?'gap':'open'});
  swState(p,n,st);
  return cardHTML({...n,x:n.x+ox,y:n.y+oy},{live:true,state:st,sel:live&&M.multi.has(n.id),gapCount:G.filter(x=>x.n===n.id&&!x.w).length,dimFams:L,title:nodeName(p,n),masked:M.hideCat.has(gad(n.gid).cat)})}
function cardsFor(p,ox,oy,live){
  const G=gaps(p),L=M.layers.size?M.layers:null,con=new Set();p.map.wires.forEach(w=>{con.add(w.a.n+'|'+w.a.p);con.add(w.b.n+'|'+w.b.p)});
  return p.map.nodes.map(n=>{const st={};portsOf(n).forEach(q=>{st[q.id]=con.has(n.id+'|'+q.id)?'on':G.some(x=>x.n===n.id&&x.p===q.id)?'gap':'open'});swState(p,n,st);
    return cardHTML({...n,x:n.x+ox,y:n.y+oy},{live:true,state:st,sel:live&&M.multi.has(n.id),gapCount:G.filter(x=>x.n===n.id&&!x.w).length,dimFams:L,title:nodeName(p,n),masked:M.hideCat.has(gad(n.gid).cat)})}).join('');
}
function mapTabs(){
  $('#m-tabs').innerHTML=`<button data-prod="all" aria-pressed="${S.cur==='all'}">Overview</button>`+S.products.map((p,i)=>{const g=gaps(p).length;return `<button data-prod="${p.id}" aria-pressed="${S.cur===p.id}"><b>${i+1}</b>${esc(p.name)}${g?`<span class="gp">${g}</span>`:''}</button>`}).join('')+`<button data-addprod="1" aria-label="Add a product">+</button><button data-aimap="1" class="aib" title="Plan products from a requirements brief">✦ Build with AI</button>`;
  const cp=CUR();$('#m-tidy').setAttribute('aria-pressed',!!(cp&&cp.tidyOn));$('#m-mini').setAttribute('aria-pressed',!!(cp&&cp.allCol));$('#m-tidy').disabled=!cp;$('#m-mini').disabled=!cp;
  $('#m-cats').innerHTML=Object.keys(CAT).map(c=>`<button data-mask="${c}" aria-pressed="${!M.hideCat.has(c)}" title="${c}"><span class="sw" style="background:${CAT[c]}"></span><span class="lb">${c==='Electronic gadgets'?'Electronics':c}</span></button>`).join('')+info('Show or hide each category of gadget. Wires stay as set in the wire layers. Drag on empty space to select · Shift-click adds · Space-drag or scroll to pan · drag port to port to wire · double-click a card header to collapse it · drag a card’s corner to shrink it · press and hold a card for 1.5 s to delete it · zoom in for + ports.');
}
function mapRender(){
  mapTabs();
  const p=CUR();
  if(!p){ // overview
    mw.classList.add('ov');let cx=0,cy=0,rowH=0,html='',svg='';M.ov=[];const MAXW=5200,links=[];
    S.products.forEach((q,i)=>{const b=boundsOf(q),w=b.x1-b.x0,h=b.y1-b.y0;if(cx>0&&cx+w+100>MAXW){cx=0;cy+=rowH+260;rowH=0}
      const fx=cx,fy=cy,ox=fx+80-b.x0,oy=fy+190-b.y0,G=gaps(q);
      M.ov.push({p:q,x0:fx,y0:fy,x1:fx+w+160,y1:fy+h+250});rowH=Math.max(rowH,h+250);cx+=w+420;
      html+=`<div class="pframe" data-prod="${q.id}" style="left:${fx}px;top:${fy}px;width:${w+160}px;height:${h+250}px"><div class="ph"><b>PRODUCT ${i+1}</b><span>${esc(q.name)}</span><small>${q.map.nodes.length} cards · ${q.map.wires.length} wires · ${G.length?`<em>${G.length} gap${G.length>1?'s':''}</em>`:'no gaps'}</small><span class="op">Open ▸</span></div></div>`;
      const ws=wiresSVG(q,ox,oy,false);svg+=ws.s;html+=cardsFor(q,ox,oy,false);
      const H=heads(q);H.pw.forEach(x=>links.push({k:'pw',q,i,n:x.n,va:x.va,a:{x:x.n.x+ox,y:x.n.y+oy+40}}));H.nw.forEach(x=>{const a=anchorIn(q,x.n.id,x.q.id,ox,oy);links.push({k:'nw',q,i,n:x.n,port:x.q,a})});H.ct.forEach(x=>links.push({k:'ct',q,i,n:x.n,a:swA(x.n,'sw-srv',ox,oy)}))});
    const SC=3,SW=460,SX=-SW*SC-1600,pws=links.filter(l=>l.k==='pw'),nws=links.filter(l=>l.k==='nw'||l.k==='ct');
    const D=dbModel(),over=D.over;
    const dbH=96+Math.max(pws.length,1)*34+64,svH=96+Math.max(nws.length,1)*34+64,totH=Math.max(...M.ov.map(o=>o.y1),800);
    const dbY=Math.max(0,totH*0.12),svY=dbY+dbH*SC+900;
    const site=(id,title,cat,c,spec,rows,y,foot,status,stc)=>`<div class="mc site" style="left:${SX}px;top:${y}px;width:${SW}px;height:${96+Math.max(rows.length,1)*34+64}px;transform:scale(${SC});transform-origin:0 0">
      <div class="fr" style="background:${c}"></div><div class="in"></div>
      <div class="hd"><span class="tab" style="background:${c}">${cat}</span><span style="display:flex;gap:4px;margin-left:auto;margin-top:4px"><span style="width:14px;height:3px;background:${c}"></span><span style="width:26px;height:3px;background:${c}"></span></span><span style="width:34px;height:8px;margin-top:4px;background:repeating-linear-gradient(135deg,${c} 0 3px,transparent 3px 6px)"></span></div>
      <div class="nm"><div><h3>${title}</h3><p class="spec">${spec}</p></div></div>
      ${rows.map((r,j)=>`<div class="pr" style="right:0;padding-right:18px;justify-content:flex-end;text-align:right;top:${96+j*34}px;width:86%"><span class="pdot" style="right:-7px;background:${r.c};border:2px solid ${r.c}"></span><span><span class="t">${esc(r.t)}</span><span class="s">${esc(r.s)}</span></span></div>`).join('')}
      <div style="position:absolute;left:18px;right:18px;bottom:46px;height:1px;background:${c}"></div>
      <div class="ft"><span>${foot}</span><span class="st" style="${stc}">${status}</span></div></div>`;
    html+=site('db','Main DB panel','Electrical',CAT.Electrical,`3-phase 415 V · incomer ${D.mcb} A`,pws.map(l=>({t:`Feed P${l.i+1} · ${l.q.name}`,s:`${nodeName(l.q,l.n)} · ${fmt(l.va)} VA`,c:FAM.pw.c})),dbY,
      `${(D.design/1000).toFixed(1)} of ${(S.site.db/1000).toFixed(0)} kVA with spare`,over?'Over capacity':D.tight?'Low spare':'Within capacity',over||D.tight?'background:repeating-linear-gradient(135deg,#fff 0 5px,#050605 5px 10px);color:#050605;text-shadow:0 0 3px #fff':`background:${CAT.Electrical}`);
    html+=site('srv','Main server','Networking',CAT.Networking,'Project network core',nws.map(l=>l.k==='ct'?{t:`Content P${l.i+1} · ${l.q.name}`,s:nodeName(l.q,l.n),c:CAT.Content}:{t:`LAN P${l.i+1} · ${l.q.name}`,s:`${nodeName(l.q,l.n)} · ${l.port.n}`,c:FAM.nw.c}),svY,
      `${nws.filter(l=>l.k==='nw').length} uplinks · ${nws.filter(l=>l.k==='ct').length} content links`,'Core',`background:${CAT.Networking}`);
    const dot=(y0,j)=>({x:SX+SW*SC,y:y0+(96+j*34+17)*SC});
    pws.forEach((l,j)=>{svg+=`<path d="${bezL(l.a,dot(dbY,j))}" fill="none" stroke="${FAM.pw.c}" stroke-width="10" marker-end="url(#ar-pw)"/>`});
    nws.forEach((l,j)=>{svg+=`<path d="${bezL(l.a,dot(svY,j))}" fill="none" stroke="${l.k==='ct'?CAT.Content:FAM.nw.c}" stroke-width="10" ${l.k==='ct'?'stroke-dasharray="30 18"':''} marker-end="url(#ar-${l.k})"/>`});
    M.siteX=SX-80;M.siteY1=svY+svH*SC+80;
    mw.innerHTML=`<svg class="wires">${MK}${svg}</svg>`+html;
  }else{
    mw.classList.remove('ov');const {s,tags}=wiresSVG(p),X=extSVG(p);
    mw.innerHTML=`<svg class="wires">${MK}${X.s}${s}<path id="tmpw" class="tmpw" d=""/></svg>`+X.html+cardsFor(p,0,0,true)+tags;
  }
  mapSide();mapLib();badges();
}
function dbModel(){const L=S.products.map(q=>heads(q).pw).flat(),va=L.reduce((a,x)=>a+x.va,0),df=S.site.df||1,sp=S.site.spare??.25,demand=va*df,design=demand*(1+sp),I=design/(Math.sqrt(3)*415);
  return{va,demand,design,I,mcb:pickMCB(I),over:demand>S.site.db,tight:design>S.site.db&&demand<=S.site.db}}
function mapLib(){
  const L=M.layers,p=CUR(),ps=p?[p]:S.products;
  const layer=k=>{const f=FAM[k],ws=[];ps.forEach(q=>q.map.wires.filter(w=>famOf(q,w)===k).forEach(w=>ws.push([q,w])));const on=L.has(k);
    return `<div><button class="wl ${on?'on':''}" data-layer="${k}" aria-pressed="${on}" title="${f.d}"><span class="l" style="border-top:${f.dot?'3px dotted':'3px solid'} ${f.c}"></span><b>${f.n}</b><span class="c">${ws.length}</span></button>
    ${on?`<ul class="wls">${ws.length?ws.slice(0,60).map(([q,w])=>{const c=cableOf(q,w);return `<li><button ${p?`data-wire="${w.id}"`:`data-prod="${q.id}"`}>${c?esc(c.name)+' · '+c.len+' m':'Wireless link'}<small>${p?'':'P'+pIndex(q)+' · '}${esc(nodeName(q,nodeOf(q,w.a.n)))} → ${esc(nodeName(q,nodeOf(q,w.b.n)))}</small></button></li>`}).join(''):'<li class="none">None here</li>'}</ul>`:''}</div>`};
  $('#m-lib').innerHTML=`<button class="ailib" data-aimap="1">✦ Build map with AI<small>From a brief, PDF or Excel</small></button><h3 class="hh">Gadgets ${info(p?`Tap a gadget to place it on Product ${pIndex(p)}.`:'Open a product to place gadgets.')}</h3>`+Object.keys(CAT).map(c=>{const gs=S.lib.gadgets.filter(g=>g.cat===c),cn=c==='Electronic gadgets'?'Electronics':c;
    return `<h3 class="mh">${c}<button class="madd" data-newg="${c}" title="Add a new ${cn} gadget to the Gallery">+ Add</button></h3>`+(gs.length?'':`<p class="mempty">No ${cn.toLowerCase()} gadgets yet.</p>`)+gs.map(g=>`<div class="mlrow"><button class="item" data-place="${esc(g.id)}" ${p?'':'disabled style="opacity:.45"'}><span class="sw" style="background:${CAT[c]}"></span><span><b>${esc(g.name)}</b><small>${g.cat==='Content'?(g.cm||[]).length+' measures':g.ports.length+' ports · '+rs(g.cost)}</small></span></button><button class="medit" data-edit="${esc(g.id)}" title="Edit ${esc(g.name)}" aria-label="Edit ${esc(g.name)}">✎</button></div>`).join('')}).join('')+
    `<section class="wleg" aria-label="Wires and cables"><h3 class="hh" style="margin:0 0 4px">Wires and cables ${info('Click a wire type to see only those cables; click again to clear. Works with the category buttons on the map: cards can be hidden while their wires stay.')}${L.size?` <button class="clr" data-layer="all">Show all</button>`:''}</h3><button class="wcab" data-editcab="1" title="Edit default cable names, lengths and costs">✎ Edit cables</button>${Object.keys(FAM).map(layer).join('')}</section>`;
}
function loadPanel(p){
  const PM=powerModel(p),NM=netModel(p),sp=Math.round((S.site.spare??.25)*100);
  const rowP=x=>{const pct=Math.min(100,x.util*100),bad=x.over,tight=x.tight;return `<tr><td><button class="plink" data-prod="${p.id}">${esc(nodeName(p,x.n))}</button><br><span class="sub">${x.dc?'DC output':x.ph===3?'3-phase 415 V':'1-phase 230 V'} · rated ${fmt(x.cap)} ${x.dc?'W':'VA'}</span>
    <div class="meter"><span style="width:${pct}%;background:${bad?'#fff':tight?'#ffcf1f':'var(--reds)'}"></span></div></td>
    <td class="num">${fmt(x.demand)}<br><span class="sub">${fmt(x.design)} +${sp}%</span></td><td class="num">${x.dc?'—':x.I.toFixed(1)+' A'}<br><span class="sub">${x.mcb?'MCB '+x.mcb+' A':''}</span></td><td class="num" style="${bad?'color:#fff;font-weight:700':tight?'color:#ffcf1f':''}">${bad?'Over':Math.max(0,Math.round((1-x.util)*100))+'%'}<br><span class="sub">spare</span></td></tr>`};
  return `<h2 class="lh">Load · P${pIndex(p)} ${esc(p.name)} ${info('Demand = connected load ÷ power factor (VA), passed up through each converter by its efficiency, times the diversity factor. Design load adds the spare buffer. Current = design VA ÷ 230 V (single phase) or ÷ (√3 × 415 V) (three phase). MCB is the next standard rating at or above the design current. Capacity is checked against the rated VA of each source; DC supplies are checked in watts.')}</h2>
  ${pIndex(p)===1?`<div class="calcset"><label>Diversity <input id="m-df" type="number" min="0.5" max="1" step="0.05" value="${S.site.df}"></label><label>Spare % <input id="m-sp" type="number" min="0" max="100" step="5" value="${sp}"></label></div>`:''}
  <table class="boq calc"><thead><tr><th>Source</th><th class="num">VA</th><th class="num">Current</th><th class="num">Spare</th></tr></thead><tbody>${PM.sources.map(rowP).join('')||'<tr><td colspan="4" class="sub">No power sources on this map.</td></tr>'}</tbody></table>
  <h3 class="nh">Network · P${pIndex(p)} ${info('Port use counts every network output, including ports added with +. PoE load adds the draw of every device powered only by PoE from that switch. Cable runs are checked against standard limits: 100 m for Ethernet and PoE, 15 m for passive HDMI, 3 m for passive USB 3.x, 15 m for RS232, 300 m for DMX.')}</h3>
  <table class="boq calc"><thead><tr><th>Device</th><th class="num">Ports</th><th class="num">PoE</th></tr></thead><tbody>${NM.map(x=>`<tr><td><button class="plink" data-prod="${p.id}">${esc(nodeName(p,x.n))}</button><div class="meter"><span style="width:${x.total?x.used/x.total*100:0}%;background:#3d8bff"></span></div></td><td class="num">${x.used} of ${x.total}${x.plus?'<br><span class="sub">+ expandable</span>':''}</td><td class="num" style="${x.poeBudget&&x.poe>x.poeBudget?'color:#fff;font-weight:700':''}">${x.poeBudget?`${x.poe} / ${x.poeBudget} W`:'—'}</td></tr>`).join('')||'<tr><td colspan="3" class="sub">No network devices.</td></tr>'}</tbody></table>`;
}
function mapSide(){
  const p=CUR();
  if(!p){const rows=S.products.map((q,i)=>{const it=boqRows(q).filter(x=>x.br!=='mt'),va=heads(q).pw.reduce((a,x)=>a+x.va,0);return{q,i,g:gaps(q).length,cards:q.map.nodes.length,cab:it.filter(x=>x.br==='cx').length,cost:it.reduce((a,b)=>a+b.cost,0),va}});
    const tot=rows.reduce((a,r)=>a+r.cost,0),tg=rows.reduce((a,r)=>a+r.g,0),D=dbModel();
    $('#m-side').innerHTML=`<h2>${esc(S.project)} ${info('Click a product frame on the map, or a product below, to work on it. Each product’s power source feeds the Main DB panel; every network device with nothing upstream links to the Main server.')}</h2><p class="s">${S.products.length} products · ${tg} gap${tg!==1?'s':''}</p>
    <table class="boq"><thead><tr><th>Product</th><th class="num">Gaps</th><th class="num">Cost</th><th></th></tr></thead><tbody>${rows.map(r=>`<tr><td><button class="plink" data-prod="${r.q.id}"><b>P${r.i+1}</b> ${esc(r.q.name)}</button><br><span class="sub">${r.cards} cards · ${r.cab} cables · ${fmt(r.va)} VA</span></td><td class="num" style="${r.g?'color:#fff;font-weight:600':'color:var(--mute)'}">${r.g}</td><td class="num">${rs(r.cost)}</td><td class="num"><button class="xdel" data-delprod="${r.q.id}" aria-label="Delete ${esc(r.q.name)}">×</button></td></tr>`).join('')}<tr class="tot"><td colspan="2">Project total</td><td class="num" colspan="2">${rs(tot)}</td></tr></tbody></table>
    <div class="ovload">${S.products.map(q=>loadPanel(q)).join('')}</div>
    <h2 style="margin-top:22px;font-size:17px">Main DB panel ${info('Sum of every product’s source load in VA, times diversity, plus the spare buffer. Incomer current is for a balanced three-phase 415 V supply.')}</h2>
    <table class="boq calc"><tbody><tr><td>Connected</td><td class="num">${fmt(D.va)} VA</td></tr><tr><td>Demand × ${S.site.df}</td><td class="num">${fmt(D.demand)} VA</td></tr><tr><td>Design + ${Math.round(S.site.spare*100)}% spare</td><td class="num">${fmt(D.design)} VA</td></tr><tr><td>Current per phase</td><td class="num">${D.I.toFixed(1)} A</td></tr><tr><td>Incomer</td><td class="num">${D.mcb} A TPN</td></tr></tbody></table>
    <label for="m-db">Capacity (VA)</label><input id="m-db" type="number" min="0" step="1000" inputmode="decimal" value="${S.site.db}">
    <p class="s" style="margin-top:8px;${D.over?'color:#fff;font-weight:600':D.tight?'color:#ffcf1f':''}">${D.over?'Demand is over capacity.':D.tight?'Within capacity, but below the spare margin.':`${fmt(S.site.db-D.design)} VA spare after buffer.`}</p>`;return}
  const G=gaps(p),items=boqRows(p).filter(i=>i.br!=='mt');
  const tabs=`<div class="mtabs"><button data-mt="gaps" aria-pressed="${M.tab==='gaps'}">Gaps <span class="badge" style="background:${G.length?'#fff':'#0d1a12'};color:${G.length?'#050605':'#b6f5c9'}">${G.length}</span></button><button data-mt="boq" aria-pressed="${M.tab==='boq'}">Items <span class="badge" style="background:#1c2420">${items.length}</span></button><button data-mt="sel" aria-pressed="${M.tab==='sel'}">Selected${M.multi.size>1?` <span class="badge" style="background:#1c2420">${M.multi.size}</span>`:''}</button></div>`;
  let body='';
  if(M.tab==='gaps')body=G.length?`<h2>${G.length} gap${G.length>1?'s':''} ${info(`Hardware and connectivity design for ${p.name} can’t be signed off in Did I Do until these are closed.`)}</h2><ul class="gaplist">${G.map(x=>`<li><b>${esc(x.t)}</b><small>${esc(x.s)}</small><button data-show="${esc(x.n)}">Show</button></li>`).join('')}</ul>`:`<h2>No gaps</h2><div class="okbox">Every required port is connected, every source is within its rating and every cable run is within its limit.</div>`;
  else if(M.tab==='boq'){const grp={hw:'Hardware',cx:'Connectivity — cables',ct:'Content'};const tot=items.reduce((a,b)=>a+b.cost,0);
    body=`<h2>Items ${info('Click an item to find it on the map. These rows feed Did I Do. Materials (the skin) are listed in Did I Do under Design.')}</h2><table class="boq"><thead><tr><th>Item</th><th class="num">Cost</th></tr></thead><tbody>${Object.keys(grp).map(k=>{const r=items.filter(i=>i.br===k);return r.length?`<tr class="h"><td colspan="2">${grp[k]} · ${r.length}</td></tr>`+r.map(i=>`<tr class="${M.sel===i.ref?'on':''}"><td><button class="plink" data-focus="${i.ref}">${esc(i.name)}</button><br><span class="sub">${esc(i.sub)}</span></td><td class="num">${rs(i.cost)}</td></tr>`).join(''):''}).join('')}<tr class="tot"><td>Total</td><td class="num">${rs(tot)}</td></tr></tbody></table>`}
  else{const sel=M.sel;
    if(M.multi.size>1){const ns=[...M.multi].map(id=>nodeOf(p,id)).filter(Boolean);
      body=`<h2>${ns.length} cards selected</h2><ul class="gaplist">${ns.map(n=>`<li style="border-left-color:${CAT[gad(n.gid).cat]}"><b>${esc(nodeName(p,n))}</b><small>${rs(gad(n.gid).cost)}</small></li>`).join('')}</ul><div class="acts2"><button class="mbtn" data-colall="1">Collapse / expand</button><button class="mbtn" data-rmall="1">Remove ${ns.length} from map</button></div>`}
    else if(sel&&sel.startsWith('w:')){const w=p.map.wires.find(x=>x.id===sel.slice(2)),c=w&&cableOf(p,w);if(w){const pa=portIn(p,w.a.n,w.a.p),pb=portIn(p,w.b.n,w.b.p),L=c&&LIMIT[c.sig];
      const na=nodeOf(p,w.a.n),nb=nodeOf(p,w.b.n),def=c&&S.lib.cables[c.sig];
      const busy=(nid,pid)=>p.map.wires.some(x=>x!==w&&((x.a.n===nid&&x.a.p===pid)||(x.b.n===nid&&x.b.p===pid)));
      const fits=(q,other)=>q.sig===other.sig||[q.sig,other.sig].every(s=>s==='Ethernet'||s==='PoE');
      const opts=(n,dir,cur,other)=>portsOf(n).filter(q=>q.dir===dir&&fits(q,other)&&(q.id===cur||SIG[q.sig]==='wl'||!busy(n.id,q.id))).map(q=>`<option value="${esc(q.id)}" ${q.id===cur?'selected':''}>${esc(q.n)} · ${esc(q.sig)}</option>`).join('');
      body=`<h2>${c?esc(c.name):'Wireless link'}</h2><p class="s">${esc(nodeName(p,na))} → ${esc(nodeName(p,nb))}</p>
      <label for="m-wa">From · ${esc(nodeName(p,na))}</label><select id="m-wa">${opts(na,'out',w.a.p,pb)}</select>
      <label for="m-wb">To · ${esc(nodeName(p,nb))}</label><select id="m-wb">${opts(nb,'in',w.b.p,pa)}</select>
      ${c?`<label for="m-wcab">Cable type</label><select id="m-wcab"><option value="">${esc(def?.name||c.sig)} · default</option>${(S.lib.cx||[]).filter(x=>x.sig===c.sig).map(x=>`<option value="${esc(x.id)}" ${x.id===c.cab?'selected':''}>${esc(x.name)} · ${rs(x.cost)} / ${x.len} m</option>`).join('')}</select>
      <label for="m-cname">Name on this wire (optional)</label><input id="m-cname" value="${esc(w.cname||'')}" placeholder="${esc(((S.lib.cx||[]).find(x=>x.id===c.cab)||def)?.name||'')}">
      <div class="wrow"><div><label for="m-len">Length (m)${L?` · max ${L[0]}`:''}</label><input id="m-len" type="number" min="0.5" step="0.5" inputmode="decimal" value="${c.len}"></div>
      <div><label for="m-wcost">Cost (₹)</label><input id="m-wcost" type="number" min="0" step="1" inputmode="decimal" value="${w.cost!=null?w.cost:''}" placeholder="${c.auto}"></div></div>
      <p class="wdef">Leave cable and cost empty to use the default ${esc(c.sig)} cable (${esc(def?.name||'')}, ${rs(def?.cost||0)} per ${def?.len||1} m). <button data-editcab="1">Edit defaults</button></p>
      <p class="s" style="margin-top:10px">This wire costs <b style="color:var(--ink)" id="m-wc">${rs(c.cost)}</b><span id="m-wcu">${c.custom?' · custom':''}</span></p>
      <button class="mbtn" data-wreset="${w.id}" ${c.custom?'':'hidden'}>Use default cable</button> `:'<p class="s">Wireless: no cable to buy.</p>'}<button class="mbtn" data-rmw="${w.id}">Remove wire</button>`}}
    else if(sel&&sel.startsWith('x:')){const k=sel.slice(2),H=heads(p);
      body=k==='db'?`<h2>Main DB panel</h2><p class="s">${H.pw.map(x=>`${esc(nodeName(p,x.n))} · ${fmt(x.va)} VA`).join('<br>')}</p><button class="mbtn" data-prod="all">See it in the Overview</button>`:`<h2>Main server</h2><p class="s">${H.nw.map(x=>`${esc(nodeName(p,x.n))} · ${esc(x.q.n)}`).join('<br>')}</p><button class="mbtn" data-prod="all">See it in the Overview</button>`}
    else if(sel&&sel.startsWith('n:')&&isCt(nodeOf(p,sel.slice(2))||{gid:''})){const n=nodeOf(p,sel.slice(2)),g=gad(n.gid);
      body=`<h2>${esc(nodeName(p,n))}</h2><p class="s">${esc(g.model)} · ${hostOf(p,n)?'installed on '+esc(nodeName(p,hostOf(p,n))):'no computer yet'}</p><table class="boq calc"><thead><tr><th>Measure</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Cost</th></tr></thead><tbody>${(g.cm||[]).map(m=>`<tr><td>${esc(m.l)}</td><td class="num"><input class="cqi" type="number" min="0" step="1" data-cq="${esc(n.id)}|${esc(m.k)}" value="${cqv(n,m)}" aria-label="${esc(m.l)}"></td><td class="num">${rs(m.rate)}</td><td class="num" data-cqc="${esc(m.k)}">${rs(cqv(n,m)*m.rate)}</td></tr>`).join('')}<tr class="tot"><td colspan="3">Content cost</td><td class="num" id="m-ctc">${rs(ctCost(n))}</td></tr></tbody></table>
      <label for="m-host" style="display:block;margin:14px 0 4px;font-size:12px;color:var(--mute)">Installed on ${info('Content is software. Pick the computer it runs on; the dashed cyan line on the map shows the install.')}</label><select id="m-host" data-host="${esc(n.id)}" style="width:100%;height:36px"><option value="">Choose a computer…</option>${hostsIn(p).map(h=>`<option value="${esc(h.id)}" ${n.host===h.id?'selected':''}>${esc(nodeName(p,h))}</option>`).join('')}</select>${hostsIn(p).length?'':'<p class="stat" style="color:#ff8f8f">Add a Mini PC, workstation or media server to this product first.</p>'}
      <div class="acts2"><button class="mbtn" data-col="${esc(n.id)}">${n.col?'Expand card':'Mini view'}</button><button class="mbtn" data-edit="${esc(g.id)}">Edit rates in Gallery</button><button class="mbtn" data-rmn="${esc(n.id)}">Remove from map</button></div>`}
    else if(sel&&sel.startsWith('n:')){const n=nodeOf(p,sel.slice(2));if(n){const g=gad(n.gid),r=powerModel(p).memo.get(n.id);
      body=`<h2>${esc(nodeName(p,n))}</h2><p class="s">${esc(g.model)} · ${rs(g.cost)}${n.extra?.length?` · ${n.extra.length} added port${n.extra.length>1?'s':''}`:''}<br>Input ${fmt(r.w)} W · ${fmt(r.va)} VA${g.pf?` · PF ${g.pf}`:''}</p>
      <div class="acts2"><button class="mbtn" data-col="${esc(n.id)}">${n.col?'Expand card':'Mini view'}</button>${n.w||n.h?`<button class="mbtn" data-resetsize="${esc(n.id)}">Reset size</button>`:''}<button class="mbtn" data-edit="${esc(g.id)}">Edit in Gallery</button><button class="mbtn" data-rmn="${esc(n.id)}">Remove from map</button></div>`}}
    if(!body)body=`<h2>Nothing selected ${info('Click a card or a cable tag, or drag on empty space to select several cards.')}</h2>`}
  $('#m-side').innerHTML=tabs+body+`<button class="pdel" data-delprod="${p.id}">Delete Product ${pIndex(p)}</button>`;
}
const compat=(p,a,b)=>{
  if(a.n===b.n)return'Same card.';
  if(a.port.dir===b.port.dir)return a.port.dir==='in'?'Both ends are inputs.':'Both ends are outputs.';
  const s1=a.port.sig,s2=b.port.sig,ok=s1===s2||([s1,s2].every(s=>s==='Ethernet'||s==='PoE'));
  if(!ok)return `${s1} can’t go into ${s2}. Add an adapter card.`;
  const busy=e=>SIG[e.port.sig]!=='wl'&&p.map.wires.some(w=>(w.a.n===e.n&&w.a.p===e.p)||(w.b.n===e.n&&w.b.p===e.p));
  if(busy(a))return `${a.port.n} is already connected.`;if(busy(b))return `${b.port.n} is already connected.`;
  return'';
};
const holdEl=$('#m-hold');
function startHold(e,kind,id){clearTimeout(M.hold?.t);const q=MC.rel(e);M.hold={x:q.x,y:q.y,kind,id,t:setTimeout(()=>fireHold(),1500)};Object.assign(holdEl.style,{left:q.x+'px',top:q.y+'px'});holdEl.classList.remove('go');void holdEl.offsetWidth;holdEl.hidden=false;holdEl.classList.add('go')}
function cancelHold(){if(M.hold){clearTimeout(M.hold.t);M.hold=null}holdEl.hidden=true;holdEl.classList.remove('go')}
function fireHold(){const h=M.hold;if(!h)return;M.hold=null;holdEl.hidden=true;M.drag=null;M.wireDown=null;const p=CUR();
  const name=h.kind==='n'?nodeName(p,nodeOf(p,h.id)):(cableOf(p,p.map.wires.find(w=>w.id===h.id))?.name||'Wireless link');
  const pop=$('#m-pop');pop.innerHTML=`<b>${esc(name)}</b><div><button data-popdel="${h.kind}:${h.id}" class="warn">Delete</button><button data-popx="1">Cancel</button></div>`;Object.assign(pop.style,{left:Math.min(h.x,mvp.clientWidth-220)+'px',top:Math.max(10,h.y-80)+'px'});pop.hidden=false;
  if(navigator.vibrate)try{navigator.vibrate(20)}catch(_){}}
const MC=makeCanvas(mvp,mw,{
  onView:T=>mw.classList.toggle('deep',T.k>=1.05),
  panKey:e=>M.space||e.button===1||!CUR(),
  onDown:e=>{const p=CUR();if(!p)return false;$('#m-pop').hidden=true;
    const rz=e.target.closest('[data-rsz]');
    if(rz){const[id,mode]=rz.dataset.rsz.split('|'),n=nodeOf(p,id),w=MC.toW(e),l=layout(n);M.rsz={n,mode,x0:w.x,y0:w.y,w0:l.w,h0:l.h,G:gaps(p)};return true}
    const pd=e.target.closest('.pdot[data-port]');
    if(pd){const [n,q]=pd.dataset.port.split('|');const port=portIn(p,n,q);M.wiring={n,p:q,port,moved:false};
      mw.querySelectorAll('.pdot[data-port]').forEach(d=>{const[n2,p2]=d.dataset.port.split('|');if(n2===n&&p2===q)return;d.classList.add(compat(p,{n,p:q,port},{n:n2,p:p2,port:portIn(p,n2,p2)})?'no':'ok')});
      $('#tmpw').setAttribute('stroke',FAM[SIG[port.sig]].c);return true}
    const ex=e.target.closest('[data-ext]');
    if(ex){const k=ex.dataset.ext,w=MC.toW(e),E=extPos(p);M.ext={k,dx:w.x-E[k].x,dy:w.y-E[k].y,el:ex,moved:false};return true}
    const wd=e.target.closest('[data-wire]');
    if(wd){M.wireDown={id:wd.dataset.wire,x:e.clientX,y:e.clientY};startHold(e,'w',wd.dataset.wire);return true}
    const hd=e.target.closest('.mhead');
    if(hd){const id=hd.closest('[data-node]')?.dataset.node;if(!id)return false;
      if(e.shiftKey){M.multi.has(id)?M.multi.delete(id):M.multi.add(id);M.sel=M.multi.size===1?'n:'+[...M.multi][0]:null;M.tab='sel';mapRender();return true}
      if(!M.multi.has(id))M.multi=new Set([id]);
      const w=MC.toW(e),grp=[...M.multi].map(i=>nodeOf(p,i)).filter(Boolean);
      M.drag={id,sx:e.clientX,sy:e.clientY,grp:grp.map(n=>({n,dx:w.x-n.x,dy:w.y-n.y,el:mw.querySelector(`[data-node="${n.id}"]`)})),moved:false};startHold(e,'n',id);return true}
    return false},
  onBgDown:e=>{if(!CUR()||e.pointerType!=='mouse'||e.button!==0)return false;$('#m-pop').hidden=true;const q=MC.rel(e);M.mq={x:q.x,y:q.y,add:e.shiftKey};Object.assign(mqEl.style,{display:'block',left:q.x+'px',top:q.y+'px',width:'0px',height:'0px'});return true},
  onMove:e=>{const p=CUR();
    if(M.hold&&Math.hypot(MC.rel(e).x-M.hold.x,MC.rel(e).y-M.hold.y)>7)cancelHold();
    if(M.rsz){const w=MC.toW(e),r=M.rsz,l=layout(r.n);if(r.mode.includes('r'))r.n.w=Math.round(Math.max(WMIN,Math.min(l.W0,r.w0+w.x-r.x0)));if(r.mode.includes('b'))r.n.h=Math.round(Math.max(l.Hmin,Math.min(l.H0,r.h0+w.y-r.y0)));const el=mw.querySelector(`[data-node="${r.n.id}"]`);if(el)el.outerHTML=nodeHTML(p,r.n,r.G);redrawWires();return}
    if(M.wiring){const a=anchorIn(p,M.wiring.n,M.wiring.p),w=MC.toW(e);M.wiring.moved=true;$('#tmpw').setAttribute('d',M.wiring.port.dir==='out'?bez(a,w):bez(w,a));return}
    if(M.ext){const w=MC.toW(e),E=extPos(p),k=M.ext.k;E[k]={x:Math.round(w.x-M.ext.dx),y:Math.round(w.y-M.ext.dy)};M.ext.moved=true;M.ext.el.style.left=E[k].x+'px';M.ext.el.style.top=E[k].y+'px';redrawWires();return}
    if(M.drag){if(!M.drag.moved&&Math.hypot(e.clientX-M.drag.sx,e.clientY-M.drag.sy)<5)return;const w=MC.toW(e);M.drag.moved=true;M.drag.grp.forEach(g=>{g.n.x=Math.round(w.x-g.dx);g.n.y=Math.round(w.y-g.dy);if(g.el){g.el.style.left=g.n.x+'px';g.el.style.top=g.n.y+'px'}});redrawWires();return}
    if(M.mq){const q=MC.rel(e),m=M.mq;Object.assign(mqEl.style,{left:Math.min(q.x,m.x)+'px',top:Math.min(q.y,m.y)+'px',width:Math.abs(q.x-m.x)+'px',height:Math.abs(q.y-m.y)+'px'});m.ex=q.x;m.ey=q.y}},
  onUp:e=>{const p=CUR();cancelHold();
    if(M.rsz){M.rsz=null;const p2=CUR();if(p2)p2.tidyOn=false;save();mapRender();return}
    if(M.ext){const x=M.ext;M.ext=null;save();if(!x.moved){M.sel='x:'+x.k;M.multi.clear();M.tab='sel'}mapRender();return}
    if(M.wireDown){const id=M.wireDown.id;M.wireDown=null;M.sel='w:'+id;M.multi.clear();M.tab='sel';mapRender();return}
    if(M.wiring){const W=M.wiring;M.wiring=null;const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('.pdot[data-port]');
      if(el){const[n,q]=el.dataset.port.split('|');if(!(n===W.n&&q===W.p)){const B={n,p:q,port:portIn(p,n,q)},why=compat(p,W,B);
        if(why)toast(why);else{const a=W.port.dir==='out'?W:B,b=W.port.dir==='out'?B:W;const w={id:'w'+uid(),a:{n:a.n,p:a.p},b:{n:b.n,p:b.p},len:0};p.map.wires.push(w);M.sel='w:'+w.id;M.multi.clear();save();
          const c=cableOf(p,w);toast(c?`Wired. ${c.name} · ${c.len} m added to Did I Do.`:'Wireless link added.')}}}
      else if(W.moved)toast('Drop the wire on a port.');
      mapRender();return}
    if(M.drag){const d=M.drag;M.drag=null;if(d.moved){p.tidyOn=false;p.manual=null;save();mapRender();return}
      const now=Date.now();if(M.lastTap.id===d.id&&now-M.lastTap.t<380){const n=nodeOf(p,d.id);n.col=!n.col;if(p.tidyOn)autoLayout(p);save();M.lastTap={id:null,t:0};mapRender();return}
      M.lastTap={id:d.id,t:now};M.sel='n:'+d.id;M.tab='sel';mapRender();return}
    if(M.mq){const m=M.mq;M.mq=null;mqEl.style.display='none';
      if(m.ex==null||Math.abs(m.ex-m.x)+Math.abs(m.ey-m.y)<6){M.multi.clear();M.sel=null;mapRender();return}
      const T=MC.T,x0=(Math.min(m.x,m.ex)-T.x)/T.k,x1=(Math.max(m.x,m.ex)-T.x)/T.k,y0=(Math.min(m.y,m.ey)-T.y)/T.k,y1=(Math.max(m.y,m.ey)-T.y)/T.k;
      if(!m.add)M.multi.clear();p.map.nodes.forEach(n=>{const l=layout(n);if(!M.hideCat.has(gad(n.gid).cat)&&n.x<x1&&n.x+l.w>x0&&n.y<y1&&n.y+l.h>y0)M.multi.add(n.id)});
      M.sel=M.multi.size===1?'n:'+[...M.multi][0]:null;M.tab='sel';mapRender()}},
  onCancel:()=>{cancelHold();M.wireDown=null;if(M.rsz){M.rsz=null;save();mapRender()}if(M.ext){M.ext=null;save();mapRender()}if(M.wiring){M.wiring=null;mapRender()}if(M.drag){M.drag=null;save();mapRender()}if(M.mq){M.mq=null;mqEl.style.display='none'}},
  onBg:e=>{$('#m-pop').hidden=true;if(!CUR()){const f=document.elementFromPoint(e.clientX,e.clientY)?.closest('.pframe');if(f)openProd(f.dataset.prod);return}if(M.sel||M.multi.size){M.sel=null;M.multi.clear();mapRender()}}
});
const mapFit=e=>{const p=CUR();if(!p){const b={x0:(M.siteX||-40),y0:-420,x1:Math.max(...M.ov.map(o=>o.x1),600)+40,y1:Math.max(...M.ov.map(o=>o.y1),M.siteY1||0,400)+200};MC.frame(b,{pad:20,max:.6,min:.03,ease:e})}
  else{const b=boundsOf(p),E=extPos(p),H=heads(p),hasS=H.nw.length||H.ct.length,x0=Math.min(b.x0,(H.pw.length||hasS)?Math.min(E.db.x,E.srv.x):b.x0)-40,y0=Math.min(b.y0,hasS?E.srv.y:b.y0)-60;MC.frame({x0,y0,x1:b.x1+50,y1:b.y1+40},{pad:30,max:1,min:.12,ease:e})}};
function openProd(id){S.cur=id;M.sel=null;M.multi.clear();if(id!=='all'&&(M.tab==='sel'||M.tab==='load'))M.tab='gaps';save();mapRender();requestAnimationFrame(()=>mapFit(true))}
function focusRef(ref){const p=CUR();if(!p)return;let b;
  if(ref.startsWith('n:')){const n=nodeOf(p,ref.slice(2));if(!n)return;const l=layout(n);M.multi=new Set([n.id]);b={x0:n.x,y0:n.y,x1:n.x+l.w,y1:n.y+l.h}}
  else{const w=p.map.wires.find(x=>x.id===ref.slice(2));if(!w)return;const A=anchorIn(p,w.a.n,w.a.p),B=anchorIn(p,w.b.n,w.b.p);M.multi.clear();b={x0:Math.min(A.x,B.x),y0:Math.min(A.y,B.y),x1:Math.max(A.x,B.x),y1:Math.max(A.y,B.y)}}
  M.sel=ref;mapRender();MC.frame(b,{pad:140,max:1,min:.2,ease:true});
  const el=ref.startsWith('n:')?mw.querySelector(`[data-node="${ref.slice(2)}"]`):mw.querySelector(`.wtag[data-wire="${ref.slice(2)}"]`);if(el){el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),1400)}}
function addExtra(nid,pid){const p=CUR(),n=nodeOf(p,nid),q=portIn(p,nid,pid);if(!n||!q)return;const sib=[q,...n.extra.filter(x=>x.of===pid)],last=sib[sib.length-1];
  const m=last.n.match(/^(.*?)(\d+)$/),name=m?m[1]+(+m[2]+1):last.n+' 2';n.extra.push({id:'x'+uid(),n:name,sig:q.sig,dir:q.dir,req:false,spec:q.spec,of:pid});save();mapRender();toast(`${name} added to ${nodeName(p,n)}.`)}
function mapRemoveNodes(ids){const p=CUR(),set=new Set(ids);p.map.nodes=p.map.nodes.filter(n=>!set.has(n.id));p.map.wires=p.map.wires.filter(w=>!set.has(w.a.n)&&!set.has(w.b.n));M.sel=null;M.multi.clear();save();mapRender()}
function deleteProduct(id){const p=prod(id);if(!p)return;const i=pIndex(p);
  confirm2(`Delete Product ${i} · ${esc(p.name)}?`,`This removes its map (${p.map.nodes.length} cards, ${p.map.wires.length} wires), its materials and its Did I Do progress.`,'This can’t be undone.','Delete product',()=>{
    S.products=S.products.filter(x=>x.id!==id);Object.keys(S.did.d).forEach(k=>{if(k.startsWith(id+'/'))delete S.did.d[k]});Object.keys(S.did.it).forEach(k=>{if(k.startsWith(id+'/'))delete S.did.it[k]});
    if(!S.products.length)S.products.push({id:'p'+uid(),name:'Product 1',map:{nodes:[],wires:[]},mat:[],tidy:true});
    S.cur='all';save();show(route);toast(`Product ${i} deleted.`)})}

/* ---------- DID I DO ---------- */
const STG=[{k:'product',n:'Product',root:1},{k:'design',n:'Design & selection',h:'#3b6fd8',b:1},{k:'estimate',n:'Estimation',h:'#2f7f86',b:1,v:'cross-check'},{k:'procure',n:'Procurement',h:'#b7831a',b:1,v:'purchase'},{k:'install',n:'Installation',h:'#7a5bc8',b:1,v:'install'},
 {k:'integrate',n:'Integration',h:'#5a6675',q:'Did I bring every part together?',t:'Parts integrated'},{k:'content',n:'Content',h:'#3c47a8',q:'Did I install the content?',t:'Content installed'},{k:'deliver',n:'Delivery',h:'#8a5a3c',q:'Did I hand it over to the client?',t:'Delivered'},{k:'use',n:'Client',h:'#c06a9a',q:'Did I start using it?',t:'Client is using it'}];
const ROLES=STG.filter(s=>!s.root);
const BR={hw:'Hardware',cx:'Connectivity',mt:'Material',ct:'Content'};
const PASTV={estimate:'checked vs BOQ',procure:'purchased',install:'installed'};
const PASTC={estimate:'checked vs BOQ',procure:'produced',install:'installed'},VERBC={estimate:'cross-check',procure:'produce',install:'install'};
const DQ={hw:'Did I map and select every gadget?',cx:'Did I route and specify every cable?',mt:'Did I select every material (skin)?',ct:'Did I scope every content deliverable?'};
const D={view:'team',sel:null,N:[],Mx:{},gp:{},person:null};
const itS=(key,st)=>((S.did.it[key]||{})[st]||{}).s;
function designBlock(p,b){if(b==='mt')return p.mat.length?'':'Add at least one material.';if(b==='ct'){const c=p.map.nodes.filter(isCt);return !c.length?'Add content cards in Mapper.':c.some(n=>!hostOf(p,n))?'Pick a computer for every content card in Mapper.':''}if(!p.map.nodes.length)return'Nothing on the map yet.';if(b==='cx'&&!p.map.wires.some(w=>cableOf(p,w)))return'No cables on the map yet.';const g=D.gp[p.id];if(g)return `Mapper shows ${g} gap${g>1?'s':''}.`;return''}
const GX=240,GY=96,LANE=4*GY+70;
function didBuild(){
  const N=[];D.gp={};
  S.products.forEach((p,pi)=>{D.gp[p.id]=gaps(p).length;const IB={hw:[],cx:[],mt:[],ct:[]};boqRows(p).forEach(i=>IB[i.br].push(i));const brs=['hw','cx','mt','ct'],oy=pi*LANE,pre=p.id+'/';
    STG.forEach((st,si)=>{const prev=STG[si-1];
      const par=b=>!prev?[]:st.b?(prev.b?[pre+prev.k+':'+b]:[pre+prev.k]):(prev.b?brs.map(x=>pre+prev.k+':'+x):[pre+prev.k]);
      if(st.b)brs.forEach((b,bi)=>{if(b==='ct'&&st.k!=='design')return;N.push({id:pre+st.k+':'+b,p,pi,st,si,b,items:IB[b],x:si*GX,y:oy+bi*GY,par:par(b)})});
      else if(st.k==='content')N.push({id:pre+st.k,p,pi,st,si,x:si*GX,y:oy+1.5*GY,par:[pre+'integrate',pre+'design:ct'],items:IB.ct});
      else N.push({id:pre+st.k,p,pi,st,si,x:si*GX,y:oy+1.5*GY,par:prev&&prev.k==='install'?['hw','cx','mt'].map(x=>pre+'install:'+x):par('hw')});})});
  const Mx={};N.forEach(n=>Mx[n.id]=n);
  const done=n=>{if(n.st.root)return true;if(n.st.k==='design')return (S.did.d[n.id]||{}).s==='y'&&!designBlock(n.p,n.b);if(n.st.b)return n.items.length>0&&n.items.every(i=>itS(i.key,n.st.k)==='y');if(n.st.k==='content'&&n.items.length)return n.items.every(i=>itS(i.key,'content')==='y');return (S.did.d[n.id]||{}).s==='y'};
  N.forEach(n=>{n.done=done(n)});N.forEach(n=>{n.ready=n.par.every(p=>Mx[p].done);n.status=n.st.root?'root':n.done?'done':n.ready?'due':'wait'});
  D.N=N;D.Mx=Mx;return N;
}
const since=n=>{const ts=[];n.par.forEach(p=>{const m=D.Mx[p];if(m.st.b&&m.st.k!=='design')m.items.forEach(i=>ts.push(((S.did.it[i.key]||{})[m.st.k]||{}).at||0));else ts.push((S.did.d[p]||{}).at||0)});return Math.max(S.start,...ts)};
const owner=k=>S.did.o[k]||'Unassigned';
const dvp=$('#d-vp'),dw=$('#d-world');
const DC=makeCanvas(dvp,dw,{});
function didCanvas(){
  let s='';D.N.forEach(n=>n.par.forEach(p=>{const a=D.Mx[p];if(n.st.k==='content'&&a.b==='ct'){const y=a.y+35,x1=a.x+196,cx=n.x+98,R=28,yb=n.y+70,col=a.done?'#0bdb53':'#3c47a8';s+=`<path d="M${x1} ${y}H${cx-R}Q${cx} ${y} ${cx} ${y-R}V${yb+6}" fill="none" stroke="${col}" stroke-width="${a.done?2.5:1.8}" ${a.done?'':'stroke-dasharray="6 5"'} marker-end="url(#dar-${a.done?'g':'b'})"/><circle cx="${x1}" cy="${y}" r="3.5" fill="${col}"/>`;return}const x1=a.x+196,y1=a.y+35,x2=n.x,y2=n.y+35,c=(x2-x1)/2;s+=`<path d="M${x1} ${y1}C${x1+c} ${y1},${x2-c} ${y2},${x2} ${y2}" fill="none" stroke="${a.done?'#0bdb53':'#d3d7d4'}" stroke-width="${a.done?2.5:1.4}"/>`}));
  dw.innerHTML=`<svg class="wires"><defs>${[["g","#0bdb53"],["b","#3c47a8"]].map(([k,c])=>`<marker id="dar-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 1L9 5L0 9z" fill="${c}"/></marker>`).join("")}</defs>${s}</svg>`+D.N.map(n=>{
    if(n.st.root)return `<div class="dn root nopan" data-dn="${n.id}" style="left:${n.x}px;top:${n.y}px"><div class="t">PRODUCT ${n.pi+1}</div><div class="m">${esc(n.p.name)} · 4 parts</div></div>`;
    let t,m;const d=S.did.d[n.id]||{};
    if(n.st.k==='design'){t=`${BR[n.b]} design`;const bl=designBlock(n.p,n.b);m=n.done?'Signed off':d.s==='n'?'said no · open '+ago(since(n)):bl||'open '+ago(since(n))}
    else if(n.st.b){t=`${BR[n.b]} ${(n.b==='ct'?PASTC:PASTV)[n.st.k]}`;const y=n.items.filter(i=>itS(i.key,n.st.k)==='y').length;m=n.items.length?`${y} of ${n.items.length} items`:'Nothing listed yet'}
    else if(n.st.k==='content'&&n.items.length){t=n.st.t;const y=n.items.filter(i=>itS(i.key,'content')==='y').length;m=n.done?`All ${n.items.length} installed`:n.status==='wait'?'Waiting':`${y} of ${n.items.length} installed`}
    else{t=n.st.t;m=n.done?'Done '+ago(d.at||Date.now())+' ago':n.status==='due'?'open '+ago(since(n))+(d.s==='n'?' · said no':''):'Waiting'}
    const dim=(D.view!=='team'&&n.st.k!==D.view)||(D.view==='team'&&D.person&&owner(n.st.k)!==D.person)?' dim':'';
    return `<div class="dn nopan ${n.status}${dim}${D.sel===n.id?' sel':''}" data-dn="${n.id}" style="left:${n.x}px;top:${n.y}px"><div class="t"><span class="dot8" style="display:inline-block;background:${n.st.h};margin-right:6px"></span>${esc(t)}</div><div class="m">${esc(owner(n.st.k))} · ${esc(m)}</div></div>`}).join('');
}
function didRoles(){
  $('#d-roles').innerHTML=`<button data-dv="team" aria-pressed="${D.view==='team'}">Team view</button><span class="sep"></span>`+ROLES.map(st=>{const ns=D.N.filter(n=>n.st.k===st.k),due=ns.filter(n=>n.status==='due').length,all=ns.every(n=>n.done);
    return `<button data-dv="${st.k}" aria-pressed="${D.view===st.k}"><span class="dot8" style="background:${st.h}"></span>${st.n}${due?`<span class="cnt">${due}</span>`:all?'<span class="cnt ok">✓</span>':''}</button>`}).join('')+`<span class="sep"></span><button data-dv="dash" aria-pressed="${D.view==='dash'}"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="1" y="7" width="3" height="6" fill="currentColor"/><rect x="5.5" y="3" width="3" height="10" fill="currentColor"/><rect x="10" y="5" width="3" height="8" fill="currentColor"/></svg>Dashboard</button>`;
}
const ynBig=(id,pressedY,s,disabled)=>`<div class="yn2"><button data-v="y" data-dset="${id}" aria-pressed="${pressedY}" ${disabled?'disabled':''}>Yes</button><button data-v="n" data-dset="${id}" aria-pressed="${s==='n'}">No</button></div>`;
function didSide(){
  const el=$('#d-side'),work=D.N.filter(n=>!n.st.root);
  if(D.view==='team'){const dn=work.filter(n=>n.done).length,due=work.filter(n=>n.status==='due'&&(!D.person||owner(n.st.k)===D.person));
    el.innerHTML=`<div class="d-role">${esc(S.project)} · Team view</div><h2>${D.person?`${esc(D.person)}’s pending`:dn===work.length?'Everyone did.':'Who didn’t?'}</h2>${D.person?`<button class="dbtn" data-person="" style="margin:-4px 0 12px">Show everyone</button>`:''}
    <p class="big"><b>${dn} of ${work.length}</b> steps · <b>${due.length}</b> waiting on someone</p>
    <div class="dbar">${work.map(n=>`<span class="${n.status}"></span>`).join('')}</div>
    <h3>Ask these people now</h3><ul class="ask">${due.length?due.map(n=>{const left=n.st.b&&n.st.k!=='design'?n.items.filter(i=>itS(i.key,n.st.k)!=='y').length:0;
      return `<li><div>${esc(owner(n.st.k))}<small>P${n.pi+1} ${esc(n.p.name)} · ${esc(n.st.n)}${n.b?' · '+BR[n.b]:''}${left?` · ${left} left`:''}${n.st.k==='design'&&designBlock(n.p,n.b)?' · '+esc(designBlock(n.p,n.b)):''}</small></div><button class="dbtn" data-dgo="${n.id}">Open</button></li>`}).join(''):'<li style="color:var(--mute)">Nobody. Every client is using it.</li>'}</ul>
    <h3>Products ${info('Hardware and cables come from each product’s map; materials (the skin) are listed under Design & selection. The designer’s map is the selection, so estimation is the first check after it.')}</h3>${S.products.map((p,i)=>`<div class="owner"><label for="d-prod-${p.id}">Product ${i+1}</label><input id="d-prod-${p.id}" data-pname="${p.id}" value="${esc(p.name)}"></div>`).join('')}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="dbtn k" data-go="mapper">Open Mapper</button><button class="dbtn" data-dv="dash">Dashboard</button></div>`;return}
  const st=STG.find(s=>s.k===D.view),ns=D.N.filter(n=>n.st.k===st.k);
  let html=`<div class="d-role"><span class="dot8" style="background:${st.h}"></span>${st.n} · ${S.products.length} products</div><h2>${ns.every(n=>n.done)?'Yes, I did.':'Did I do?'}</h2>
  <div class="owner"><label for="d-own">Who owns this</label><input id="d-own" value="${esc(S.did.o[st.k]||'')}" placeholder="Name"></div>`;
  S.products.forEach((p,pi)=>{const pn=ns.filter(n=>n.p===p);
    html+=`<div class="phd"><b>PRODUCT ${pi+1}</b>${esc(p.name)}<span>${pn.filter(n=>n.done).length} of ${pn.length}</span></div>`;
    if(st.k==='design'){
      pn.forEach(n=>{const d=S.did.d[n.id]||{},bl=designBlock(p,n.b);
        const inf=n.done?'Signed off. Estimation can start.':bl?esc(bl):`Your move — open ${ago(since(n))}.`;
        let extra='';
        if(n.b==='mt')extra=`<details class="matd" ${p.mat.length?'':'open'}><summary>${p.mat.length} material${p.mat.length!==1?'s':''} · ${rs(p.mat.reduce((a,m)=>a+(+m.cost||0),0))}</summary>${p.mat.map(m=>`<div class="mat"><input data-mat="${p.id}|${m.id}" data-mf="name" value="${esc(m.name)}" aria-label="Material" placeholder="Material"><input data-mat="${p.id}|${m.id}" data-mf="finish" value="${esc(m.finish)}" aria-label="Finish" placeholder="Finish / spec"><input class="n" type="number" min="0" inputmode="decimal" data-mat="${p.id}|${m.id}" data-mf="cost" value="${m.cost||0}" aria-label="Cost"><button data-rmmat="${p.id}|${m.id}" aria-label="Remove ${esc(m.name)}">×</button></div>`).join('')}<button class="dbtn" data-addmat="${p.id}">+ Add material</button></details>`;
        else if(bl)extra=`<button class="dbtn k" data-openmap="${p.id}" style="margin-top:10px">Open Product ${pi+1} in Mapper</button>`;
        else if(n.b==='ct')extra=`<ul class="ctb">${n.items.map(i=>`<li><b>${esc(i.name)}</b><span>${rs(i.cost)}</span><small>${esc(i.sub)}</small></li>`).join('')}</ul>`;
        else extra=`<p class="stat">${n.items.length} ${n.b==='hw'?'gadgets':'cables'} selected on the map.</p>`;
        html+=`<div class="qcard"><div class="d-role" style="margin-bottom:6px">${BR[n.b]}${n.b==='mt'?' · skin':n.b==='ct'?' · cards in Mapper':''}</div><p class="q">${DQ[n.b]}</p>${ynBig(n.id,n.done,d.s,!!bl&&!n.done)}<p class="stat">${inf}</p>${extra}</div>`});
    }else if(st.k==='content'&&pn[0].items.length){const n=pn[0],blocked=n.status==='wait';
      const inf=blocked?`Waiting on ${n.par.filter(x=>!D.Mx[x].done).map(x=>D.Mx[x]).map(m=>`<b>${esc(owner(m.st.k))}</b> (${esc(m.st.n)}${m.b?' · '+BR[m.b]:''})`).join(', ')}.`:n.done?'All content installed. Delivery can start.':`Your move — open ${ago(since(n))}.`;
      html+=`<div class="qcard"><p class="q">${st.q}</p><p class="stat">${inf}</p><ul class="sheet">${n.items.map(i=>{const s=itS(i.key,'content');
        const bd=`<span class="bd">${(gad(i.node.gid).cm||[]).filter(m=>cqv(i.node,m)>0).map(m=>`${esc(m.l)} · ${cqv(i.node,m)} ${esc(m.u)}`).join('<br>')}</span>`;
        return `<li><div class="nm"><b style="white-space:normal">Did I install ${esc(i.name)}${i.host?' on '+esc(nodeName(p,i.host)):''}?</b>${bd}<small>${i.host?'Software component':'No computer chosen in Mapper'} · ${rs(i.cost)}</small></div><span class="yn"><button data-v="y" data-dit="${esc(i.key)}" aria-pressed="${s==='y'}" ${(blocked||!i.host)&&s!=='y'?'disabled':''}>Yes</button><button data-v="n" data-dit="${esc(i.key)}" aria-pressed="${s==='n'}">No</button></span></li>`}).join('')}</ul></div>`}
    else if(!st.b){const n=pn[0],d=S.did.d[n.id]||{},blocked=n.status==='wait';
      let inf;if(n.status==='wait'){const b=n.par.filter(x=>!D.Mx[x].done).map(x=>D.Mx[x]);inf=`Waiting on ${b.map(m=>`<b>${esc(owner(m.st.k))}</b> (${esc(m.st.n)}${m.b?' · '+BR[m.b]:''})`).join(', ')}.`}
      else if(n.done)inf='Done. The next person is clear to start.';else inf=`Your move — open ${ago(since(n))}.`;
      html+=`<div class="qcard"><p class="q">${st.q}</p>${ynBig(n.id,n.done,d.s,blocked&&!n.done)}<p class="stat">${inf}</p></div>`}
    else{const prevK=STG[STG.indexOf(st)-1].k;
      pn.forEach(n=>{const y=n.items.filter(i=>itS(i.key,st.k)==='y').length;
        html+=`<details class="brd" ${n.status==='due'?'open':''}><summary>${BR[n.b]} · ${y} of ${n.items.length}${n.status==='wait'?' · waiting':''}</summary>`;
        if(!n.items.length)html+=`<p class="stat">Nothing listed yet.</p>`;
        else html+=`<ul class="sheet">${n.items.map(i=>{const s=itS(i.key,st.k),canY=prevK==='design'?D.Mx[p.id+'/design:'+n.b].done:itS(i.key,prevK)==='y';
          const bd=n.b==='ct'&&i.node?`<span class="bd">${(gad(i.node.gid).cm||[]).filter(m=>cqv(i.node,m)>0).map(m=>`${esc(m.l)} · ${cqv(i.node,m)} ${esc(m.u)} · ${rs(cqv(i.node,m)*m.rate)}`).join('<br>')}</span>`:'';
          return `<li><div class="nm"><b>Did I ${n.b==='ct'?VERBC[st.k]:st.v} ${esc(i.name)}?</b>${bd}<small>${esc(i.sub)} · ${rs(i.cost)}${!canY&&s!=='y'?` · waiting on ${prevK==='design'?BR[n.b].toLowerCase()+' design':STG.find(x=>x.k===prevK).n.toLowerCase()}`:''}</small></div>
          <span class="yn"><button data-v="y" data-dit="${esc(i.key)}" aria-pressed="${s==='y'}" ${!canY&&s!=='y'?'disabled':''}>Yes</button><button data-v="n" data-dit="${esc(i.key)}" aria-pressed="${s==='n'}">No</button></span></li>`}).join('')}</ul>`;
        html+='</details>'});}
  });
  el.innerHTML=html;
}
function didDash(){
  const work=D.N.filter(n=>!n.st.root),done=work.filter(n=>n.done).length,due=work.filter(n=>n.status==='due'),wait=work.filter(n=>n.status==='wait').length;
  const items=S.products.flatMap(p=>boqRows(p).filter(i=>i.br!=='ct')),cnt=k=>items.filter(i=>itS(i.key,k)==='y').length,saidNo=items.filter(i=>['estimate','procure','install'].some(k=>itS(i.key,k)==='n')).length;
  const oldest=due.length?Math.max(...due.map(n=>Date.now()-since(n))):0;
  const bar=(segs,total)=>`<div class="sbar">${segs.map(([v,c,l])=>v?`<span style="flex:${v};background:${c}" title="${l}: ${v}"></span>`:'').join('')}${total?'':'<span style="flex:1;background:var(--line)"></span>'}</div>`;
  const byStage=ROLES.map(st=>{const ns=work.filter(n=>n.st.k===st.k);return{st,d:ns.filter(n=>n.done).length,u:ns.filter(n=>n.status==='due').length,w:ns.filter(n=>n.status==='wait').length,t:ns.length}});
  const people={};due.forEach(n=>{const o=owner(n.st.k),left=n.st.b&&n.st.k!=='design'?n.items.filter(i=>itS(i.key,n.st.k)!=='y').length:1;(people[o]=people[o]||{o,steps:0,items:0,age:0}).steps++;people[o].items+=left;people[o].age=Math.max(people[o].age,Date.now()-since(n))});
  const pl=Object.values(people).sort((a,b)=>b.items-a.items),maxI=Math.max(1,...pl.map(x=>x.items));
  const prodRows=S.products.map((p,i)=>{const it=boqRows(p).filter(x=>x.br!=='ct'),t=it.length||1;return{p,i,e:it.filter(x=>itS(x.key,'estimate')==='y').length/t,pr:it.filter(x=>itS(x.key,'procure')==='y').length/t,in:it.filter(x=>itS(x.key,'install')==='y').length/t,n:it.length,g:gaps(p).length}});
  const fun=[['Mapped (design)',items.length],['Estimated',cnt('estimate')],['Purchased',cnt('procure')],['Installed',cnt('install')]],maxF=Math.max(1,items.length);
  $('#d-dash').innerHTML=`<div class="dwrap"><div class="d-role">${esc(S.project)} · Dashboard</div><h2>What’s pending</h2>
  <div class="kpis"><div><b>${Math.round(done/work.length*100)}%</b><span>steps done · ${done} of ${work.length}</span></div><div><b class="r">${due.length}</b><span>waiting on someone now</span></div><div><b>${wait}</b><span>blocked upstream</span></div><div><b>${allGaps()}</b><span>gaps in Mapper</span></div><div><b class="${saidNo?'r':''}">${saidNo}</b><span>items marked No</span></div><div><b>${oldest?ago(Date.now()-oldest):'—'}</b><span>oldest open ask</span></div></div>
  <div class="dgrid">
   <section><h3>By stage</h3>${byStage.map(x=>`<div class="brow"><span class="bl">${x.st.n}</span>${bar([[x.d,'var(--g)','Done'],[x.u,'var(--r)','Their move'],[x.w,'#d3d7d4','Waiting']],x.t)}<span class="bn">${x.d}/${x.t}</span></div>`).join('')}<div class="lg"><span><i style="background:var(--g)"></i>Done</span><span><i style="background:var(--r)"></i>Their move</span><span><i style="background:#d3d7d4"></i>Waiting upstream</span></div></section>
   <section><h3>Who isn’t doing it</h3>${pl.length?pl.map(x=>`<div class="brow"><button class="bl plink2" data-person="${esc(x.o)}">${esc(x.o)} ›</button><div class="sbar"><span style="flex:${x.items};background:var(--r)"></span><span style="flex:${maxI-x.items};background:transparent"></span></div><span class="bn">${x.items} open · ${ago(Date.now()-x.age)}</span></div>`).join(''):'<p class="stat">Nobody is holding anything up.</p>'}</section>
   <section><h3>Items through the pipeline</h3>${fun.map(([l,v])=>`<div class="brow"><span class="bl">${l}</span><div class="sbar"><span style="flex:${v};background:var(--g)"></span><span style="flex:${maxF-v};background:var(--line)"></span></div><span class="bn">${v}</span></div>`).join('')}</section>
   <section><h3>By product</h3>${prodRows.map(r=>`<div class="prow"><div class="pt"><b>P${r.i+1}</b> ${esc(r.p.name)} <span>${r.n} items${r.g?` · ${r.g} gap${r.g>1?'s':''}`:''}</span></div>${['e','pr','in'].map((k,j)=>`<div class="brow sm"><span class="bl">${['Estimated','Purchased','Installed'][j]}</span><div class="sbar"><span style="flex:${r[k]};background:var(--g)"></span><span style="flex:${1-r[k]};background:var(--line)"></span></div><span class="bn">${Math.round(r[k]*100)}%</span></div>`).join('')}</div>`).join('')}</section>
  </div></div>`;
}
function didRender(){didBuild();const dash=D.view==='dash';$('#d-main').hidden=dash;$('#d-dash').hidden=!dash;didRoles();if(dash){didDash();badges();return}didCanvas();didSide();badges()}
const didFit=e=>{if(D.view==='dash')return;let ns=D.view==='team'?D.N:D.N.filter(n=>n.st.k===D.view||n.st.root);let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;ns.forEach(n=>{x0=Math.min(x0,n.x);y0=Math.min(y0,n.y);x1=Math.max(x1,n.x+196);y1=Math.max(y1,n.y+70)});
  if(D.view==='team'&&D.person){const pn=D.N.filter(n=>!n.st.root&&owner(n.st.k)===D.person&&n.status==='due');if(pn.length){let a=1e9,b=1e9,c=-1e9,d=-1e9;pn.forEach(n=>{a=Math.min(a,n.x);b=Math.min(b,n.y);c=Math.max(c,n.x+196);d=Math.max(d,n.y+70)});DC.frame({x0:a-260,y0:b-40,x1:c+300,y1:d+40},{pad:30,max:1,min:.35,ease:e});return}}
  if(D.view==='team')DC.frame({x0:x0-20,y0:y0-10,x1:x1+20,y1:y1+10},{pad:30,max:1,min:.45,ease:e,left:true});else{const sn=D.N.filter(n=>n.st.k===D.view);let a=1e9,b=-1e9;sn.forEach(n=>{a=Math.min(a,n.x);b=Math.max(b,n.x+196)});DC.frame({x0:Math.max(0,a-260),y0,x1:b+60,y1},{pad:40,max:1,min:.35,ease:e})}};
function didGo(v,id){D.view=v;D.sel=id||null;didRender();requestAnimationFrame(()=>didFit(true))}

/* ---------- GALLERY ---------- */
const GA={tab:'gadgets',q:''};
const G=()=>gad(S.sel)||S.lib.gadgets[0];
const usedCount=gid=>S.products.reduce((a,p)=>a+p.map.nodes.filter(n=>n.gid===gid).length,0);
function galChecks(g){const out=[],pin=g.ports.filter(p=>p.dir==='in'&&SIG[p.sig]==='pw');
  if(!g.name.trim())out.push('Give the gadget a name.');
  if(g.cat==='Content'){if(!(g.cm||[]).length)out.push('Add at least one measure.');return out}
  if(!g.ports.length)out.push('No ports yet.');
  if(g.ports.length&&!pin.length&&!g.supply&&!g.ports.some(p=>p.sig==='PoE'&&p.dir==='in')&&g.draw>0)out.push('No power input, so Mapper can’t check it gets powered.');
  if(g.ports.some(p=>SIG[p.sig]==='pw'&&p.dir==='out')&&!(g.supply>0))out.push('Power output but no rating.');
  if(pin.length&&!g.draw&&!g.supply)out.push('Power draw is 0 W.');
  if(g.pf&&(g.pf<.5||g.pf>1))out.push('Power factor should be between 0.5 and 1.');
  const nm={};g.ports.forEach(p=>{const k=p.dir+p.n.trim().toLowerCase();nm[k]=(nm[k]||0)+1});if(Object.values(nm).some(v=>v>1))out.push('Two ports on one side share a name.');
  if(!(g.cost>0)&&g.id!=='mains')out.push('No unit cost.');return out}
const checksHTML=g=>{const c=galChecks(g);return c.length?c.map(x=>`<li>${esc(x)}</li>`).join(''):'<li class="ok">✓ Ready for Mapper</li>'};
function galList(){const f=S.lib.gadgets.filter(g=>(g.name+' '+g.cat+' '+g.model).toLowerCase().includes(GA.q.toLowerCase()));
  $('#g-list').innerHTML=(GA.back==='mapper'?`<button class="gbtn gback" data-backmap="1">← Back to Mapper</button>`:'')+`<div class="gtabs"><button data-gt="gadgets" aria-pressed="${GA.tab==='gadgets'}">Gadgets</button><button data-gt="cables" aria-pressed="${GA.tab==='cables'}">Cables</button></div>`+(Object.keys(CAT).map(c=>{const gs=f.filter(g=>g.cat===c);if(!gs.length)return'';
    return `<h3>${c}</h3>`+gs.map(g=>{const used=usedCount(g.id);return `<button class="item" data-pick="${esc(g.id)}" aria-current="${GA.tab==='gadgets'&&g.id===S.sel}"><span class="sw" style="background:${CAT[c]}"></span><span><b>${esc(g.name||'Untitled')}</b><small>${g.ports.length} ports${used?` · ${used} on maps`:''}</small></span></button>`}).join('')}).join('')||'<p style="color:var(--mute);padding:6px">Nothing matches.</p>')}
function galEditor(){const g=G();if(!g){$('#g-ed').innerHTML='<p>No gadgets yet.</p>';return}
  const opts=v=>Object.keys(SIG).map(s=>`<option ${s===v?'selected':''}>${s}</option>`).join('');const used=usedCount(g.id),cp=CUR()||S.products[0];
  $('#g-ed').innerHTML=`<input id="g-h" class="g-title" data-k="name" value="${esc(g.name)}" placeholder="Untitled gadget" aria-label="Gadget name" title="Click to rename"><p class="sub">${used?`On the maps ${used}×`:'Not on any map yet'}</p>
  <div class="fgrid"><div class="f wide"><div class="cats">${Object.keys(CAT).map(c=>`<button data-cat="${c}" aria-pressed="${g.cat===c}"><span class="sw" style="background:${CAT[c]}"></span>${c}</button>`).join('')}</div></div>
    <div class="f"><label for="gf-name">Name</label><input id="gf-name" data-k="name" value="${esc(g.name)}"></div>
    <div class="f"><label for="gf-model">Make / model</label><input id="gf-model" data-k="model" value="${esc(g.model)}"></div>
    <div class="f w2"><label for="gf-spec">Spec line</label><input id="gf-spec" data-k="spec" value="${esc(g.spec)}"></div>
    <div class="f"><label for="gf-draw">Draws (W)</label><input id="gf-draw" data-k="draw" type="number" min="0" inputmode="decimal" value="${g.draw||0}"></div>
    <div class="f"><label for="gf-pf">Power factor</label><input id="gf-pf" data-k="pf" type="number" min="0.5" max="1" step="0.01" inputmode="decimal" value="${g.pf??.9}"></div>
    <div class="f"><label for="gf-supply">Rated (VA, or W for DC)</label><input id="gf-supply" data-k="supply" type="number" min="0" inputmode="decimal" value="${g.supply||0}"></div>
    <div class="f"><label for="gf-eff">Efficiency</label><input id="gf-eff" data-k="eff" type="number" min="0.5" max="1" step="0.01" inputmode="decimal" value="${g.eff??1}"></div>
    <div class="f"><label for="gf-cost">Cost (₹)</label><input id="gf-cost" data-k="cost" type="number" min="0" inputmode="decimal" value="${g.cost||0}"></div>
    <div class="f"><label for="gf-mods">Modules</label><input id="gf-mods" data-k="mods" type="number" min="0" max="64" value="${g.mods||0}"></div>
    <div class="f"><label for="gf-poe">PoE budget (W)</label><input id="gf-poe" data-k="poeBudget" type="number" min="0" inputmode="decimal" value="${g.poeBudget||0}"></div>
    <div class="f"><label for="gf-ph">Phase</label><input id="gf-ph" data-k="phase" type="number" min="1" max="3" step="2" value="${g.phase||1}"></div></div>
  ${g.cat==='Content'?`<div class="sec"><h2>Measures · ${(g.cm||[]).length} ${info('Each measure has a unit rate. On a map, people set the quantity on each card; quantity × rate gives the content cost, which flows to the Estimator and Did I Do.')}</h2></div><div class="ports">${(g.cm||[]).map((m,i)=>`<div class="port cmr" data-mi="${i}" style="border-left-color:${CAT.Content}"><input data-mk="l" value="${esc(m.l)}" aria-label="Measure" placeholder="Measure"><input data-mk="u" value="${esc(m.u)}" aria-label="Unit" placeholder="Unit"><input data-mk="rate" type="number" min="0" value="${m.rate}" aria-label="Rate"><input data-mk="def" type="number" min="0" value="${m.def}" aria-label="Default quantity"><button class="x" data-mdel="${i}" aria-label="Remove ${esc(m.l)}">×</button></div>`).join('')}</div><div class="quick"><button data-madd="1">+ Measure</button></div>`:''}
  <div class="sec" ${g.cat==='Content'?'hidden':''}><h2>Ports · ${g.ports.length} ${info('In = the card’s left side, out = its right. Req marks a port that must be connected. + lets a mapped card add more of that port when zoomed in.')}</h2></div>
  <div class="ports" ${g.cat==='Content'?'hidden':''}>${g.ports.map(p=>{const f=FAM[SIG[p.sig]];return `<div class="port" data-pid="${esc(p.id)}" style="border-left-color:${f.c}">
    <input data-pk="n" value="${esc(p.n)}" aria-label="Port name" placeholder="Name"><select data-pk="sig" aria-label="Signal">${opts(p.sig)}</select><input class="pspec" data-pk="spec" value="${esc(p.spec)}" aria-label="Spec" placeholder="Spec">
    <div class="seg" role="group" aria-label="Direction"><button data-dir="in" aria-pressed="${p.dir==='in'}">In</button><button data-dir="out" aria-pressed="${p.dir==='out'}">Out</button></div>
    <button class="tg" data-tg="req" aria-pressed="${p.req}" title="Required">Req</button><button class="tg" data-tg="plus" aria-pressed="${p.plus}" title="Can add more on the map">+</button>
    <button class="x" data-del="${esc(p.id)}" aria-label="Remove ${esc(p.n)}">×</button></div>`}).join('')}</div>
  <div class="quick" ${g.cat==='Content'?'hidden':''}>${['AC power','DC power','HDMI','USB','Ethernet','PoE','Wi-Fi','Audio','DMX','RS232'].map(s=>`<button data-add="${s}">+ ${s}</button>`).join('')}</div>
  <ul class="checks" id="g-checks">${checksHTML(g)}</ul>
  <div class="acts"><button class="gbtn pri" data-place="${esc(g.id)}">Place on Product ${pIndex(cp)}</button><button class="gbtn" id="g-dup">Duplicate</button><button class="gbtn" id="g-del">Delete</button></div>`}
function galPreview(){const g=G();if(!g){$('#g-pv').innerHTML='';return}
  const n={id:'pv',gid:g.id,x:0,y:0,extra:[]},cabs=g.ports.filter(p=>SIG[p.sig]!=='wl'&&p.dir==='in').map(p=>({p,c:S.lib.cables[p.sig]})).filter(x=>x.c);
  $('#g-pv').innerHTML=`<h2>Live card</h2><div class="stage">${cardHTML(n)}</div>
  <div class="reach">In Did I Do: <b>1 ${g.cat==='Content'?'content':'hardware'} item</b> (${rs(g.cat==='Content'?ctCost(n):g.cost)})${cabs.length?` + up to <b>${cabs.length} cable${cabs.length>1?'s':''}</b> when wired`:''}${g.draw?` · ${fmt(g.draw/(g.pf||.9))} VA`:''}.
  ${cabs.length?`<details><summary>Show cables</summary><table>${cabs.map(x=>`<tr><td>${esc(x.c.name)} · ${x.c.len} m<br><span style="font-size:11px">for ${esc(x.p.n)}</span></td><td class="num">${rs(x.c.cost)}</td></tr>`).join('')}</table></details>`:''}</div>`}
function galCables(){const own=S.lib.sigs||{},usedSig=sig=>S.lib.gadgets.some(g=>g.ports.some(q=>q.sig===sig));
  const row=s=>{const f=FAM[SIG[s]]||FAM.da,c=S.lib.cables[s],alts=(S.lib.cx||[]).filter(x=>x.sig===s);
    const head=`<tr><td><div class="sigc"><span class="fam" style="border-top:3px ${f.dot?'dotted':'solid'} ${f.c}"></span>${esc(s)}${own[s]?' <span class="own">yours</span>':''}${c?`<button class="cadd" data-cxadd="${esc(s)}" title="Add another ${esc(s)} cable">+ Add</button>`:''}</div></td>${c?`<td><input data-cs="${esc(s)}" data-ck="name" value="${esc(c.name)}" aria-label="${esc(s)} cable"></td><td><input class="n" type="number" min="0" step="0.5" data-cs="${esc(s)}" data-ck="len" value="${c.len}" aria-label="${esc(s)} length"></td><td><input class="n" type="number" min="0" data-cs="${esc(s)}" data-ck="cost" value="${c.cost}" aria-label="${esc(s)} cost"></td><td>${LIMIT[s]?LIMIT[s][0]+' m':'—'}</td>`:'<td colspan="4" style="color:var(--mute)">Wireless — no cable</td>'}<td><div class="cx">${own[s]&&!usedSig(s)?`<button class="del" data-sigdel="${esc(s)}" title="Delete this signal type">Delete</button>`:''}</div></td></tr>`;
    return head+alts.map(x=>`<tr class="alt"><td>${esc(s)} · option</td><td><input data-cx="${esc(x.id)}" data-ck="name" value="${esc(x.name)}" aria-label="${esc(s)} cable option"></td><td><input class="n" type="number" min="0" step="0.5" data-cx="${esc(x.id)}" data-ck="len" value="${x.len}" aria-label="Length"></td><td><input class="n" type="number" min="0" data-cx="${esc(x.id)}" data-ck="cost" value="${x.cost}" aria-label="Cost"></td><td></td><td><div class="cx"><button data-cxdef="${esc(x.id)}" title="Make this the default ${esc(s)} cable">Make default</button><button class="del" data-cxdel="${esc(x.id)}" aria-label="Delete ${esc(x.name)}">×</button></div></td></tr>`).join('')};
  $('#g-cab').innerHTML=`<div class="ctop"><h1>Cables ${info('Each signal has a default cable; a wire drawn in Mapper becomes it, and cost scales with length. Add more options per signal and pick one on any wire in Mapper. Enter saves a field; Ctrl+Z undoes.')}</h1><span class="sp"></span><span class="hint">Changes save as you type</span><button class="gbtn pri" id="g-newsig">+ New signal type</button></div>
  <table class="ctab"><thead><tr><th>Signal</th><th>Cable</th><th>Length (m)</th><th>Cost (₹)</th><th>Limit</th><th></th></tr></thead><tbody>${Object.keys(SIG).map(row).join('')}</tbody></table>`}
function galRender(){galList();const gd=GA.tab==='gadgets';$('#g-ed').hidden=!gd;$('#g-pv').hidden=!gd;$('#g-cab').hidden=gd;if(gd){galEditor();galPreview()}else galCables()}

/* ---------- routing, badges ---------- */
let route='';
function badges(){const gp=allGaps();const b=$('#b-map');b.textContent=gp||'✓';b.style.background=gp?'#fff':'#0d1a12';b.style.color=gp?'#050605':'#b6f5c9';
  didBuild();const due=D.N.filter(n=>n.status==='due').length;const d=$('#b-did');d.textContent=due;d.style.background='#fdeceb';d.style.color='#dc3a2c';d.hidden=!due}
function homeStats(){const gp=allGaps();didBuild();const work=D.N.filter(n=>!n.st.root),cards=S.products.reduce((a,p)=>a+p.map.nodes.length,0),wires=S.products.reduce((a,p)=>a+p.map.wires.length,0);
  $('#h-proj').innerHTML=`<b>${esc(S.project)}</b> · ${S.products.map((p,i)=>`P${i+1} ${esc(p.name)}`).join(' · ')}`;
  $('#s-gal').textContent=`${S.lib.gadgets.length} gadgets · ${Object.keys(S.lib.cables).length} cable types`;
  $('#s-map').textContent=`${S.products.length} products · ${cards} cards · ${wires} wires · ${gp} gap${gp!==1?'s':''}`;
  {estEnsure();const T=estTotals();$('#s-est').textContent=`${S.products.length} products · ${T.ready?rs(T.grand):'draft · '+T.ps.filter(x=>!x.final).length+' margin'+(T.ps.filter(x=>!x.final).length>1?'s':'')+' to set'}`}
  $('#s-did').textContent=`${work.filter(n=>n.done).length} of ${work.length} done · ${work.filter(n=>n.status==='due').length} to ask`}
function show(r){route=['did-i-do','gallery','mapper','estimator'].includes(r)?r:'';$('#e-prev').hidden=true;
  document.querySelectorAll('.apps button').forEach(b=>b.setAttribute('aria-current',b.dataset.go===route));
  ['home','gallery','mapper','did-i-do','estimator'].forEach(id=>$('#'+id).hidden=(route||'home')!==id);
  if(route==='gallery')galRender();
  if(route==='estimator')estRender();
  if(route==='mapper'){mapRender();requestAnimationFrame(()=>mapFit())}
  if(route==='did-i-do'){didRender();requestAnimationFrame(()=>didFit())}
  if(!route)homeStats();badges();
}
const go=r=>{if(location.hash.slice(1)===r)show(r);else if(r)location.hash=r;else{history.replaceState(null,'',location.pathname+location.search);show('')}};
addEventListener('hashchange',()=>show(location.hash.slice(1)));
let rsz;new ResizeObserver(()=>{clearTimeout(rsz);rsz=setTimeout(()=>{if(route==='mapper')mapFit();if(route==='did-i-do')didFit()},80)}).observe(document.body);

/* ---------- ESTIMATOR (Proof of Cost) ---------- */
const COMMON0=()=>[
 {k:'design',n:'Design fee',d:'Concept, experience design, detailed and technical design for every product in this estimate, including two rounds of revisions.',a:350000,money:true,inc:true},
 {k:'transport',n:'Transport and logistics',d:'Crated, insured transport from our facility to site, with loading, unloading and shifting to each installation area. Scheduled only after written confirmation of site readiness.',a:120000,money:true,inc:true},
 {k:'install',n:'Installation, integration and supervision',d:'A site team of engineers and a spatial designer for marking, installation, integration and three-cycle testing across all products.',a:200000,money:true,inc:true},
 {k:'compliance',n:'Compliance and certification',d:'Certified materials and BIS-registered electronics as listed under each product, with test reports and as-built documentation at handover.',a:0,money:true,inc:true},
 {k:'delivery',n:'Delivery',d:'Delivery within [__] weeks of design sign-off and advance, product by product, once each site is confirmed ready.',a:0},
 {k:'warranty',n:'Warranty',d:'12 months comprehensive warranty on all supplied hardware from handover, covering parts and labour for manufacturing defects.',a:0},
 {k:'guarantee',n:'Guarantee',d:'12 months workmanship guarantee on fabrication and integration from handover.',a:0},
 {k:'amc',n:'Annual maintenance (optional)',d:'Quarterly preventive visits, remote support and minor content updates after the warranty period. Quoted per year and not included in the total.',a:180000,money:true,inc:false},
 {k:'payment',n:'Payment terms',d:'50% advance with the order, 40% on delivery to site, 10% on handover.',a:0},
 {k:'validity',n:'Validity',d:'This estimate is valid for 30 days from the date above.',a:0},
 {k:'exclusions',n:'Exclusions',d:'Civil, electrical and data work outside the product footprints, statutory approvals for the premises, and anything not listed in this estimate.',a:0}];
const READY=(kva,ph,dist,acc)=>[
 'Flooring and wall finishes are complete, cured and protected, with the area clean, dust-free and closed to other trades during installation.',
 `A dedicated power point of at least ${kva} kVA, ${ph}, within ${dist} of the product, on its own MCB with independent earthing to IS 3043, live and tested before arrival.`,
 'An internet connection at the product location, where remote support or live data is part of the scope.',
 `A clear route from the unloading point to the installation area, including doors, corridors and lift, at least ${acc}. A lift or crane is provided above ground floor.`,
 'The ceiling is finished and able to take any mounts, with mounting points marked and structurally approved.',
 'The space is air-conditioned and free of direct sunlight on screens during working hours.',
 'A lockable, dry area for equipment held on site before installation.',
 'Working hours and site passes arranged for the installation team for the agreed duration.'];
const SPEC_TWIN=()=>({title:'Digital Twin Table',cat:'Interactive site model',
 line:'Your entire site, live on one table. Touch it, move a model piece, and the room responds: a living model built for 12-hour days in a public space.',
 glance:[['86″','interactive display'],['4K','resolution'],['40','touch points'],['7,000','lumen laser projection'],['16 GB','graphics memory'],['64 GB','system memory'],['16 TB','on-board storage'],['Wi-Fi 6','wireless'],['2.6 kVA','total power, single feed']],
 why:[['Fire-safe from the core out.','ISI-marked fire-retardant board (IS 5509) and FRLS low-smoke cabling throughout, on an earthed, powder-coated structural steel frame.'],
  ['Never goes dark mid-demo.','An online double-conversion UPS (IEC 62040) carries the critical systems through power cuts and voltage swings. Distribution is protected and rated with 25% spare capacity.'],
  ['Studio-grade, not office-grade.','Workstation-class compute renders the twin in real time, and every electronic part is BIS-registered.'],
  ['Precise to the touch.','Two tracking systems, depth sensing and tagged model pieces, read hands and objects at the same time, with presence sensors that wake the table as visitors walk up.'],
  ['Network built like infrastructure.','One managed network for show control, structured cabling to TIA-568, and every run within its certified length.'],
  ['Made for public hands.','Non-porous, wipe-clean edges that stay looking new after thousands of visitors.'],
  ['Proven before it leaves.','Every table goes through a 72-hour burn-in test, touch and tracking calibration on site, and operator training at handover.']],
 specs:[['Display','86″ 4K interactive surface · 40-point multi-touch'],['Projection','7,000-lumen 4K laser, top-down onto the table · fed over a 40 m certified single-cable link'],['Graphics','16 GB dedicated, real-time 3D'],['Memory','64 GB'],['Storage','16 TB on-board for models and site data'],['Ports','3 × USB 3.2 (expandable) · 2 × HDMI · 1 × DisplayPort · RS232 control'],['Network','Wi-Fi 6 · 10 GbE · 8-port PoE+ (120 W) · dual-band router'],['Sensing','Hand tracking · object tracking with tagged pieces · 2 presence sensors'],['Control','Dedicated show-control processor · 11″ control tablet'],['Audio','2.1 table soundbar'],['Lighting','Addressable under-table glow, synced to the show'],['Power','2.6 kVA · online UPS backup · 25% spare capacity'],['In the box','Table, projector and mount, tablet, tagged model pieces, content loaded, as-built documentation']],
 scope:'Providing, making, supplying, transporting, installing, testing and commissioning of an interactive digital twin table, complete in all respects. The table comprises an 86″ 4K interactive touch display with 40-point multi-touch, set into a custom-fabricated table body of ISI-marked fire-retardant board conforming to IS 5509, with non-porous, wipe-clean solid-surface edging, on an earthed structural steel frame finished in powder coating. The item includes a workstation-class render computer with 16 GB dedicated graphics and 64 GB memory, 16 TB on-board storage, a dedicated show-control processor with an 11″ control tablet, a 7,000-lumen 4K laser projector mounted for top-down projection onto the table surface fed over a certified single-cable video link, hand tracking and object tracking with tagged model pieces, two presence sensors, a 2.1 table soundbar, and addressable under-table lighting synchronised to the show. The item is inclusive of internal power distribution with an online double-conversion UPS conforming to IEC 62040 sized with 25% spare capacity, FRLS low-smoke cabling, an internal managed network with PoE+ switching, Wi-Fi 6 and structured cabling to TIA-568, all brackets, fixings, connectors and consumables, the loading of approved content, on-site integration, calibration, a 72-hour burn-in test, operator training and as-built documentation. All electronic components are to be BIS-registered. The work is to be carried out as per the approved drawings and specifications and to the satisfaction of the Engineer-in-charge.',
 integ:'Assembling, integrating, transporting, installing and testing of the complete table at the client’s premises by a dedicated REDS team of project engineers, AV and IT integration engineers and a spatial designer. Before dispatch the table is fully assembled, wired, powered and run as one finished product (pre-integration at our end, so site time goes on fitting, not fixing), then labelled to the as-built drawing and packed in shock-protected, moisture-sealed crates marked for orientation and zone. At site the team surveys and marks the position, projector mount, power point and cable routes (signed off by the client’s representative), unloads, unpacks and unboxes in the presence of the site team, and inspects and photographs every component for transit damage. The table is placed, levelled and anchored, the projector aligned, all connections made, dressed and tagged, the system powered up in sequence, content loaded and touch, projection and tracking calibrated to the room. Testing runs in three cycles: on raw mains, on UPS with the mains cut mid-show, and the full show repeated over at least two working days. Snags are logged, fixed and re-tested. (Integration and testing do not constitute handover. Handover follows the client’s acceptance test, operator training and as-built documentation, and is recorded separately.)',
 ctIntro:'Designing, developing, producing, testing and installing of the complete content and software, built by the REDS content and software team and served from the project’s main server, so every display draws its content centrally. Inclusive of UI and UX design, 3D modelling and optimisation, integration with the table’s sensors and show control, testing on site, and two rounds of client revisions per deliverable. (Further revisions, new modules and languages are charged separately.)',
 ready:READY(3,'230 V','2 m','1.2 m wide and 2.1 m high')});
const SPEC_KIOSK=()=>({title:'Lobby Kiosk',cat:'Interactive kiosk',
 line:'A welcome point that greets, guides and informs: a bright LED face with touch, built to stand in a busy lobby all day.',
 glance:[['1.6 × 0.9 m','LED display'],['P2.5','pixel pitch'],['20','touch points'],['16 GB','system memory'],['Wi-Fi 6','wireless'],['8','interactive screens'],['2','languages'],['0.6 kVA','total power'],['Floor','standing']],
 why:[['Built to stand in a lobby.','Structural steel frame (IS 2062) in powder coating, with a toughened safety-glass front (IS 2553) that takes knocks and fingerprints.'],
  ['Bright enough for daylight.','A fine-pitch LED face that stays legible under lobby lighting and from across the room.'],
  ['Safe wiring, safe parts.','FRLS low-smoke cabling and BIS-registered electronics throughout.'],
  ['Serviced in minutes.','Front-access panels, labelled cabling and remote support keep downtime short.'],
  ['Made for public hands.','Anti-glare, wipe-clean surfaces that stay looking new.']],
 specs:[['Display','1.6 × 0.9 m LED · P2.5 · front-serviceable'],['Touch','20-point infrared touch frame'],['Compute','Compact PC · 16 GB memory'],['Ports','3 × USB 3.2 · HDMI · Ethernet control'],['Network','Wi-Fi 6 · dual-band router'],['Power','0.6 kVA · single feed'],['In the box','Kiosk, touch frame, content loaded, as-built documentation']],
 scope:'Providing, making, supplying, transporting, installing, testing and commissioning of a floor-standing interactive kiosk, complete in all respects. The kiosk comprises a 1.6 × 0.9 m fine-pitch LED display with a 20-point infrared touch frame, set into a structural steel enclosure conforming to IS 2062 in powder coating with a toughened safety-glass front conforming to IS 2553, a compact PC with 16 GB memory, a dual-band Wi-Fi 6 router, FRLS low-smoke cabling, all brackets, fixings and consumables, the loading of approved content, testing, operator training and as-built documentation. All electronic components are to be BIS-registered. The work is to be carried out as per the approved drawings and specifications and to the satisfaction of the Engineer-in-charge.',
 integ:'Assembling, integrating, transporting, installing and testing of the complete kiosk by REDS engineers. The kiosk is fully assembled and run at our end before dispatch, crated and labelled, then marked, unpacked and inspected at site, placed and levelled, connected, calibrated and tested on raw mains and through a full day of repeated runs. (Integration and testing do not constitute handover, which follows the client’s acceptance test and is recorded separately.)',
 ctIntro:'Designing, developing, testing and installing of the kiosk’s content and software, served from the project’s main server and inclusive of UI and UX design and two rounds of client revisions per deliverable.',
 ready:READY(1,'230 V','1.5 m','1.0 m wide and 2.2 m high')});
const SPEC_PANDORA=()=>({title:'Pandora Box',cat:'Theatrical experience',
 line:'A walk-in theatre of light and sound: a 6-metre LED wall, cinema-grade audio and show lighting that turn any room into a story.',
 glance:[['6 × 3 m','LED canvas'],['24','LED cabinets'],['P2.6','pixel pitch'],['2 × 1,000 W','amplification'],['18″','subwoofer'],['6 min','show film'],['2','DMX universes'],['9.4 kVA','total power'],['3-phase','supply']],
 why:[['A theatre that is safe to sit in.','Fire-retardant enclosure board (IS 5509), flame-retardant acoustic lining and FRLS low-smoke cabling throughout.'],
  ['The picture never drops.','Two power feeds to the LED wall and two data loops from the processor, so one fault never blanks the show.'],
  ['Sound you feel.','2 × 1,000 W amplification with an 18″ subwoofer, tuned to the room on site.'],
  ['One button runs the show.','Video, sound, lighting and haze are cued together from a single show-control timeline.'],
  ['Rigged to standard.','Load-rated truss and certified rigging, with every electronic part BIS-registered.']],
 specs:[['LED wall','6 × 3 m · 24 cabinets · P2.6 · two data loops'],['Processing','4K input · 6 outputs'],['Playback','Dual-output media server · 8-channel audio'],['Audio','2 × 1,000 W amplifier · 2 full-range speakers · 18″ subwoofer'],['Lighting','RGBW wash lights · hazer · 2 DMX universes'],['Network','Managed 8-port switch · show-control network'],['Power','9.4 kVA · 3-phase · two feeds to the wall'],['In the box','Wall, processing, audio, lighting, content loaded, as-built documentation']],
 scope:'Providing, making, supplying, transporting, installing, testing and commissioning of a walk-in theatrical experience, complete in all respects. The item comprises a 6 × 3 m LED wall of 24 cabinets at P2.6 with two data loops, an LED processor, a dual-output media server, 2 × 1,000 W amplification with two full-range speakers and an 18″ subwoofer, RGBW wash lighting and a hazer on two DMX universes, a managed show-control network, an enclosure of fire-retardant board conforming to IS 5509 with flame-retardant acoustic lining, load-rated truss, power distribution with two feeds to the LED wall, FRLS low-smoke cabling, all fixings and consumables, the loading of approved content, testing, operator training and as-built documentation. All electronic components are to be BIS-registered. The work is to be carried out as per the approved drawings and specifications and to the satisfaction of the Engineer-in-charge.',
 integ:'Assembling, integrating, transporting, installing and testing of the complete experience by REDS engineers and a spatial designer. Cabinets, processing and show control are pre-tested at our end, crated and labelled by position. At site the team marks the wall line, truss and speaker positions, builds and aligns the wall, rigs lighting, tunes audio to the room and programmes the show. Testing runs on raw power, with one wall feed switched off to prove the second, and through repeated full shows over two working days. (Integration and testing do not constitute handover, which follows the client’s acceptance test and is recorded separately.)',
 ctIntro:'Designing, producing, testing and installing of the show film and its control content, served from the project’s main server and inclusive of storyboarding, production, sound design, show programming and two rounds of client revisions.',
 ready:READY(15,'415 V three-phase','3 m','1.5 m wide and 2.4 m high')});
const SPEC_GEN=p=>({title:p.name,cat:'',line:'One or two lines on what this product does.',glance:Array.from({length:9},()=>['—','headline number']),why:[['Benefit.','Proof, with the standard it meets.']],specs:[['Display','—'],['Power','—']],
 scope:`Providing, making, supplying, transporting, installing, testing and commissioning of ${p.name}, complete in all respects.`,integ:'Assembling, integrating, transporting, installing and testing by REDS engineers. (Integration and testing do not constitute handover.)',ctIntro:'Designing, developing, testing and installing of the content, served from the project’s main server.',ready:READY(1,'230 V','2 m','1.2 m wide and 2.1 m high')});
function estEnsure(){
  if(!S.est)S.est={client:'',project:S.project,quote:'REDS/PoC/'+new Date().getFullYear()+'/001',date:new Date().toISOString().slice(0,10),
    about:'REDS designs and builds experience centres, interactive installations and digital products, from the first sketch to the last cable. One team carries every project through design, engineering, content, fabrication and installation, so what is drawn is what is delivered. [Update this paragraph from the REDS website.]',
    intent:'We are pleased to present this estimate for {client}. It brings together the products below as one experience, each designed, engineered and delivered by REDS, with every common service listed at the end.',tax:18,round:true,p:{},common:COMMON0()};
  S.products.forEach(p=>{if(!S.est.p[p.id]){const nm=p.name.toLowerCase();S.est.p[p.id]={qty:1,margin:null,charges:[{n:'Fabrication labour',a:0},{n:'Machine time',a:0},{n:'Integration and testing',a:0},{n:'Installation labour',a:0}],
    spec:nm.includes('twin')?SPEC_TWIN():nm.includes('pandora')?SPEC_PANDORA():nm.includes('kiosk')?SPEC_KIOSK():SPEC_GEN(p)}}});
}
const rawOf=p=>{const it=boqRows(p),s=b=>it.filter(i=>i.br===b).reduce((a,i)=>a+i.cost,0);return{hw:s('hw'),cx:s('cx'),mt:s('mt'),ct:s('ct'),nCab:it.filter(i=>i.br==='cx').length,nCt:it.filter(i=>i.br==='ct').length}};
function priceOf(p){const E=S.est.p[p.id],r=rawOf(p),raw=r.hw+r.cx+r.mt+r.ct,ch=E.charges.reduce((a,c)=>a+(+c.a||0),0),cost=raw+ch;
  let unit=E.margin==null?cost:cost*(1+E.margin/100);if(S.est.round&&E.margin!=null)unit=Math.ceil(unit/1000-1e-9)*1000;
  return{r,raw,ch,cost,unit,qty:E.qty||1,total:unit*(E.qty||1),final:E.margin!=null,g:gaps(p).length}}
function estTotals(){const ps=S.products.map(p=>({p,...priceOf(p)})),prod=ps.reduce((a,x)=>a+x.total,0),com=S.est.common.filter(c=>c.money&&c.inc).reduce((a,c)=>a+(+c.a||0),0),sub=prod+com,tax=sub*(S.est.tax||0)/100;
  return{ps,prod,com,sub,tax,grand:sub+tax,ready:ps.every(x=>x.final)}}
const ce=(path,txt,cls='',tag='div')=>`<${tag} class="ce ${cls}" contenteditable="true" spellcheck="true" data-ef="${path}">${esc(txt)}</${tag}>`;
function estRender(){
  estEnsure();const E=S.est,T=estTotals();
  const prodHTML=S.products.map((p,i)=>{const e=E.p[p.id],sp=e.spec,pc=T.ps[i],cts=p.map.nodes.filter(isCt),P=p.id;
    return `<article class="ep" id="ep-${P}"><div class="edoc">
      <div class="eh"><span class="pn">PRODUCT ${i+1}</span>${ce(P+'|title',sp.title,'et')}${ce(P+'|cat',sp.cat,'ecat')}</div>
      ${ce(P+'|line',sp.line,'eline','p')}
      <h4>At a glance</h4><div class="eg">${sp.glance.map((g,j)=>`<div>${ce(P+'|glance|'+j+'|0',g[0],'gv')}${ce(P+'|glance|'+j+'|1',g[1],'gl')}</div>`).join('')}</div>
      <h4>Why it’s built the way it is</h4><ul class="ewhy">${sp.why.map((w,j)=>`<li>${ce(P+'|why|'+j+'|0',w[0],'wh','b')} ${ce(P+'|why|'+j+'|1',w[1],'wt','span')}<button class="ex" data-erm="${P}|why|${j}" aria-label="Remove reason">×</button></li>`).join('')}</ul><button class="eadd" data-eadd="${P}|why">+ Reason</button>
      <h4>Tech specs</h4><table class="esp"><tbody>${sp.specs.map((s,j)=>`<tr><th>${ce(P+'|specs|'+j+'|0',s[0],'','span')}</th><td>${ce(P+'|specs|'+j+'|1',s[1],'','span')}</td><td class="xc"><button class="ex" data-erm="${P}|specs|${j}" aria-label="Remove row">×</button></td></tr>`).join('')}</tbody></table><button class="eadd" data-eadd="${P}|specs">+ Spec row</button>
      <h4>Scope of supply · Item ${i+1}, ${e.qty||1} No.</h4>${ce(P+'|scope',sp.scope,'epara','p')}
      <h4>Integration</h4>${ce(P+'|integ',sp.integ,'epara','p')}
      <h4>Content</h4>${ce(P+'|ctIntro',sp.ctIntro,'epara','p')}
      ${cts.length?`<ul class="ectl">${cts.map(n=>`<li><b>${esc(nodeName(p,n))}</b> · ${esc(ctSum(n))}</li>`).join('')}</ul>`:'<p class="emut">No content cards on this product’s map yet.</p>'}
      <h4>Site readiness required before delivery</h4><ol class="erd">${sp.ready.map((x,j)=>`<li>${ce(P+'|ready|'+j,x,'','span')}<button class="ex" data-erm="${P}|ready|${j}" aria-label="Remove condition">×</button></li>`).join('')}</ol><button class="eadd" data-eadd="${P}|ready">+ Condition</button>
    </div>
    <aside class="emoney"><div class="em-in">
      <h5>Calculated from MATRIX</h5>
      <div class="mr"><span>Gadgets</span><b>${rs(pc.r.hw)}</b></div><div class="mr"><span>Cables · ${pc.r.nCab}</span><b>${rs(pc.r.cx)}</b></div><div class="mr"><span>Materials</span><b>${rs(pc.r.mt)}</b></div><div class="mr"><span>Content · ${pc.r.nCt} cards</span><b>${rs(pc.r.ct)}</b></div>
      <div class="mr tot"><span>Raw cost</span><b>${rs(pc.raw)}</b></div>
      <h5>Additional charges ${info('Costs MATRIX can’t calculate: labour, machine time, integration. Typed per unit of this product.')}</h5>
      ${e.charges.map((c,j)=>`<div class="mc2"><input data-ech="${P}|${j}|n" value="${esc(c.n)}" aria-label="Charge name"><input class="n" type="number" min="0" step="1000" inputmode="decimal" data-ech="${P}|${j}|a" value="${c.a||0}" aria-label="${esc(c.n)} amount"><button class="ex" data-erm="${P}|charges|${j}" aria-label="Remove charge">×</button></div>`).join('')}
      <button class="eadd" data-eadd="${P}|charges">+ Charge</button>
      <div class="mr tot"><span>Cost per unit</span><b data-ecost="${P}">${rs(pc.cost)}</b></div>
      <div class="mgrid"><label>Margin %<input type="number" step="0.5" data-emg="${P}" value="${e.margin??''}" placeholder="Set" class="${e.margin==null?'need':''}"></label><label>Units<input type="number" min="1" step="1" data-eq="${P}" value="${e.qty||1}"></label></div>
      <label class="mfull">Price per unit (MRP)<input type="number" min="0" step="1000" data-eprice="${P}" value="${pc.final?Math.round(pc.unit):''}" placeholder="Set a margin or a price"></label>
      <div class="mr big"><span>Product total</span><b data-etot="${P}">${pc.final?rs(pc.total):'—'}</b></div>
      ${pc.g?`<p class="mwarn">Draft · ${pc.g} open gap${pc.g>1?'s':''} in Mapper</p>`:''}${!pc.final?'<p class="mwarn">Set a margin before this is final</p>':''}
      <button class="eadd" data-openmap="${P}">Open in Mapper ›</button>
    </div></aside></article>`}).join('');
  const comHTML=E.common.map((c,j)=>`<div class="ecm"><div>${ce('common|'+j+'|n',c.n,'ecn','b')}${ce('common|'+j+'|d',c.d,'ecd','p')}</div>
    <div class="ecam">${c.money?`<input class="n" type="number" min="0" step="1000" inputmode="decimal" data-eca="${j}" value="${c.a||0}" aria-label="${esc(c.n)} amount"><label class="chk2"><input type="checkbox" data-einc="${j}" ${c.inc?'checked':''}> In total</label>`:'<span class="emut">Terms</span>'}<button class="ex" data-erm="common|${j}" aria-label="Remove section">×</button></div></div>`).join('');
  $('#e-main').innerHTML=`
   <section class="epre"><div class="edoc">
     <div class="eh"><span class="pn">PREFACE</span><h2 class="et">Proof of Cost</h2></div>
     <div class="efg"><label>Client name<input data-ep="client" value="${esc(E.client)}" placeholder="Client name"></label><label>Project<input data-ep="project" value="${esc(E.project)}"></label><label>Estimate no.<input data-ep="quote" value="${esc(E.quote)}"></label><label>Date<input type="date" data-ep="date" value="${esc(E.date)}"></label></div>
     <h4>About REDS ${info('Written once and reused for every client. Paste the latest About text from the REDS website here.')}</h4>${ce('about',E.about,'epara','p')}
     <h4>Our intent ${info('{client} is replaced with the client’s name in the preview.')}</h4>${ce('intent',E.intent,'epara','p')}
   </div><aside class="emoney"><div class="em-in"><h5>This estimate</h5><div class="mr"><span>Products</span><b>${S.products.length}</b></div><div class="mr"><span>Units</span><b>${T.ps.reduce((a,x)=>a+x.qty,0)}</b></div><div class="mr"><span>Open gaps</span><b>${T.ps.reduce((a,x)=>a+x.g,0)}</b></div><label class="chk2" style="margin-top:10px"><input type="checkbox" id="e-round" ${E.round?'checked':''}> Round prices up to the next ₹1,000</label></div></aside></section>
   ${prodHTML}
   <section class="ecom"><div class="eh"><span class="pn">COMMON TO ALL PRODUCTS</span><h2 class="et">Services and terms</h2></div>${comHTML}<button class="eadd" data-eadd="common">+ Section</button></section>`;
  estBar(T);
}
function estBar(T){T=T||estTotals();
  if($('#eb-gt')){$('#eb-prod').textContent=rs(T.prod);$('#eb-com').textContent=rs(T.com);$('#eb-tax').textContent=rs(T.tax);$('#eb-gt').textContent=rs(T.grand);$('#eb-gtl').textContent='Grand total'+(T.ready?'':' · draft');return}
  $('#e-bar').innerHTML=`<div class="eb-n"><span>Products</span><b id="eb-prod">${rs(T.prod)}</b></div><div class="eb-n"><span>Common</span><b id="eb-com">${rs(T.com)}</b></div><div class="eb-n"><span>GST <input type="number" min="0" max="40" step="1" id="e-tax" value="${S.est.tax}" aria-label="GST percent">%</span><b id="eb-tax">${rs(T.tax)}</b></div><div class="eb-n gt"><span id="eb-gtl">Grand total${T.ready?'':' · draft'}</span><b id="eb-gt">${rs(T.grand)}</b></div><div class="eb-b"><button class="gbtn" id="e-xls">Excel</button><button class="gbtn pri" id="e-prev-btn">Preview</button></div>`;
}
function estMoneyRefresh(pid){const T=estTotals(),x=T.ps.find(z=>z.p.id===pid);if(x){const c=$(`[data-ecost="${pid}"]`);if(c)c.textContent=rs(x.cost);const t=$(`[data-etot="${pid}"]`);if(t)t.textContent=x.final?rs(x.total):'—';const pr=$(`[data-eprice="${pid}"]`);if(pr&&document.activeElement!==pr)pr.value=x.final?Math.round(x.unit):''}estBar(T)}
/* words for Indian amounts */
function inWords(n){n=Math.round(n);if(!n)return'Zero';const a=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'],b=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
  const two=x=>x<20?a[x]:b[Math.floor(x/10)]+(x%10?' '+a[x%10]:''),three=x=>(x>=100?a[Math.floor(x/100)]+' Hundred'+(x%100?' ':''):'')+(x%100?two(x%100):'');
  const parts=[];const cr=Math.floor(n/1e7),l=Math.floor(n/1e5)%100,t=Math.floor(n/1e3)%100,h=n%1000;if(cr)parts.push(three(cr)+' Crore');if(l)parts.push(two(l)+' Lakh');if(t)parts.push(two(t)+' Thousand');if(h)parts.push(three(h));return parts.join(' ')}
function estDoc(){
  estEnsure();const E=S.est,T=estTotals(),logo=LOGO_DATA,cl=E.client||'[Client name]',d=E.date?new Date(E.date+'T00:00').toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'}):'';
  const prods=T.ps.map((x,i)=>{const sp=S.est.p[x.p.id].spec,cts=x.p.map.nodes.filter(isCt);
    return `<section class="d-prod"><div class="d-tag">PRODUCT ${i+1} OF ${T.ps.length}</div><h2>${esc(sp.title)}</h2><div class="d-cat">${esc(sp.cat)}</div><p class="d-line">${esc(sp.line)}</p>
    <div class="d-glance">${sp.glance.map(g=>`<div><b>${esc(g[0])}</b><span>${esc(g[1])}</span></div>`).join('')}</div>
    <div class="blk"><h3>Why it’s built the way it is</h3><ul class="d-why">${sp.why.map(w=>`<li><b>${esc(w[0])}</b> ${esc(w[1])}</li>`).join('')}</ul></div>
    <div class="blk"><h3>Tech specs</h3><table class="d-spec">${sp.specs.map(s=>`<tr><th>${esc(s[0])}</th><td>${esc(s[1])}</td></tr>`).join('')}</table></div>
    <h3>Scope of supply · Item ${i+1}, ${x.qty} No.</h3><p>${esc(sp.scope)}</p>
    <h3>Integration</h3><p>${esc(sp.integ)}</p>
    <div class="blk"><h3>Content</h3><p>${esc(sp.ctIntro)}</p>${cts.length?`<ul class="d-ct">${cts.map(n=>`<li><b>${esc(gad(n.gid).name)}</b> · ${esc(ctSum(n))}</li>`).join('')}</ul>`:''}</div>
    <div class="blk"><h3>Site readiness required before delivery</h3><ol class="d-ready">${sp.ready.map(r=>`<li>${esc(r)}</li>`).join('')}</ol>
    <p class="d-note">If the site is not ready on the agreed date, re-scheduling, return transport, storage and the crew’s idle time are charged at actuals.</p>
    </div><div class="d-price"><div><span>Price per unit</span><b>${x.final?rs(x.unit):'To be confirmed'}</b></div><div><span>Units</span><b>${x.qty}</b></div><div class="t"><span>${esc(sp.title)} total</span><b>${x.final?rs(x.total):'To be confirmed'}</b></div></div></section>`});
  const com=E.common.map(c=>`<tr><td><b>${esc(c.n)}</b><div>${esc(c.d)}</div></td><td class="r">${c.money?(c.inc?(+c.a?rs(c.a):'Included'):(+c.a?rs(c.a)+' <small>optional, not in total</small>':'—')):''}</td></tr>`).join('');
  const sum=T.ps.map((x,i)=>`<tr><td>${i+1}. ${esc(S.est.p[x.p.id].spec.title)}</td><td class="r">${x.qty}</td><td class="r">${x.final?rs(x.unit):'TBC'}</td><td class="r">${x.final?rs(x.total):'TBC'}</td></tr>`).join('')+E.common.filter(c=>c.money&&c.inc&&+c.a).map(c=>`<tr><td>${esc(c.n)}</td><td class="r">1</td><td class="r">${rs(c.a)}</td><td class="r">${rs(c.a)}</td></tr>`).join('');
  const css=`*{box-sizing:border-box}body{margin:0;background:#e9ecea;font:13px/1.55 Inter,system-ui,sans-serif;color:#141716}
  .paper{width:min(860px,100%);margin:24px auto;background:#fff;box-shadow:0 6px 30px rgb(0 0 0/.12)}
  .d-hd{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:22px 48px;border-bottom:4px solid #0bdb53}.d-hd img{height:30px;filter:brightness(.62) saturate(1.3)}.d-hd .meta{text-align:right;font-size:12px;color:#4b5450}
  .d-body{padding:28px 48px 24px}.d-cover h1{font:600 34px/1.1 Inter,sans-serif;margin:0 0 6px;letter-spacing:-.02em}.d-cover .for{color:#077a33;font-weight:600;font-size:15px}
  h2{font:600 26px/1.15 Inter,sans-serif;margin:4px 0 2px;letter-spacing:-.01em}h3{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#077a33;margin:22px 0 6px}
  .d-prod{}
  .paper{break-after:page;page-break-after:always}.paper:last-child{break-after:auto}
  h2,h3,h4{break-after:avoid;page-break-after:avoid}.blk,.d-glance,.d-price,.d-spec tr,.d-why li,.d-ready li,.d-ct li,.d-com tr,.d-sum tr,.s-card,p,.d-cover{break-inside:avoid;page-break-inside:avoid}
  .s-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:16px}.s-card{border:1px solid #dfe4e1;border-top:3px solid #0bdb53;padding:14px 16px;display:flex;flex-direction:column;gap:8px}
  .s-top{display:flex;gap:10px;align-items:flex-start}.s-card h4{margin:0;font:600 17px/1.2 Inter,sans-serif}.s-card p{margin:0;font-size:12.5px;color:#2d3431}
  .s-gl{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:auto}.s-gl b{display:block;font-size:15px}.s-gl span{font-size:11px;color:#4b5450}
  .s-pr{display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid #eef1ef;padding-top:8px}.s-pr span{font-size:12px;color:#4b5450}.s-pr b{font-size:15px}
  .s-tot{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin-top:18px;padding:14px 16px;background:#e9fbf0;border:2px solid #0bdb53}.s-tot span{font-size:12px;color:#4b5450}.s-tot b{font-size:18px}
  @page{size:A4;margin:0}.d-tag{display:inline-block;font:700 11px Inter,sans-serif;letter-spacing:.08em;background:#0b0d0c;color:#0bdb53;padding:3px 8px}
  .d-cat{color:#4b5450;font-size:13px}.d-line{font-size:15px;margin:10px 0 14px}
  .d-glance{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #dfe4e1}.d-glance div{padding:12px 14px;border-right:1px solid #dfe4e1;border-bottom:1px solid #dfe4e1}.d-glance div:nth-child(3n){border-right:0}.d-glance b{display:block;font:600 22px/1.1 Inter,sans-serif}.d-glance span{color:#4b5450;font-size:12px}
  .d-why li{margin:5px 0}.d-spec,.d-sum,.d-com{width:100%;border-collapse:collapse}.d-spec th{text-align:left;width:130px;vertical-align:top;padding:6px 10px 6px 0;color:#4b5450;font-weight:500}.d-spec td{padding:6px 0;border-bottom:1px solid #eef1ef}
  .d-note{font-size:12px;color:#4b5450}.d-price{display:grid;grid-template-columns:1fr 1fr 1.4fr;margin-top:18px;border:2px solid #0bdb53}.d-price div{padding:12px 14px}.d-price div.t{background:#e9fbf0}.d-price span{display:block;font-size:11.5px;color:#4b5450}.d-price b{font-size:17px}
  .d-com td,.d-sum td,.d-sum th{padding:9px 8px;border-bottom:1px solid #e3e8e5;vertical-align:top}.d-com td div{color:#4b5450;font-size:12.5px;margin-top:2px}.r{text-align:right;white-space:nowrap}.d-sum th{text-align:left;font-size:11.5px;color:#4b5450;font-weight:500}
  .d-sum tr.g td{font-weight:700;font-size:15px;border-top:2px solid #0bdb53;border-bottom:0}.words{font-size:12.5px;color:#077a33;margin-top:6px}
  .d-ft{display:flex;justify-content:space-between;padding:14px 48px;border-top:1px solid #dfe4e1;font-size:11px;color:#6a736f}
  .paper{min-height:1120px;display:flex;flex-direction:column}.d-body{flex:1}@media print{body{background:#fff}.paper{box-shadow:none;margin:0;width:auto;min-height:0}}@media(max-width:600px){.s-grid{grid-template-columns:1fr}.paper{min-height:0}.d-hd,.d-body,.d-ft{padding-left:20px;padding-right:20px}.d-glance{grid-template-columns:1fr 1fr}}`;
  const hd=`<header class="d-hd"><img src="${logo}" alt="REDS"><div class="meta"><b>Estimate ${esc(E.quote)}</b><br>${esc(d)}</div></header>`;
  let pg=0;const sheet=(inner,cls='')=>{pg++;return `<div class="paper ${cls}">${hd}<div class="d-body">${inner}</div><footer class="d-ft"><span>REDS · ${esc(E.quote)} · Confidential</span><span>Prepared for ${esc(cl)} · Page ${pg}</span></footer></div>`};
  const sumCards=T.ps.map((x,i)=>{const sp=S.est.p[x.p.id].spec;return `<div class="s-card"><div class="s-top"><span class="d-tag">${String(i+1).padStart(2,'0')}</span><div><h4>${esc(sp.title)}</h4><div class="d-cat">${esc(sp.cat)}</div></div></div><p>${esc(sp.line)}</p><div class="s-gl">${sp.glance.slice(0,3).map(g=>`<div><b>${esc(g[0])}</b><span>${esc(g[1])}</span></div>`).join('')}</div><div class="s-pr"><span>${x.qty} No. × ${x.final?rs(x.unit):'TBC'}</span><b>${x.final?rs(x.total):'To be confirmed'}</b></div></div>`}).join('');
  const sheets=[
   sheet(`<section class="d-cover"><h1>${esc(E.project||'Proposal')}</h1><div class="for">Prepared for ${esc(cl)}</div></section><h3>About REDS</h3><p>${esc(E.about)}</p><h3>Our intent</h3><p>${esc(E.intent.replace(/\{client\}/g,cl))}</p>`),
   sheet(`<div class="d-tag">SUMMARY</div><h2>Products in this estimate</h2><p class="d-line">${T.ps.length} product${T.ps.length>1?'s':''}, ${T.ps.reduce((a,x)=>a+x.qty,0)} unit${T.ps.reduce((a,x)=>a+x.qty,0)>1?'s':''} in all, each designed, built, installed and commissioned by REDS. Full specifications follow, one product per page.</p><div class="s-grid">${sumCards}</div><div class="s-tot"><span>Products ${rs(T.prod)} · Services ${rs(T.com)} · GST ${rs(T.tax)}</span><b>Grand total ${rs(T.grand)}</b></div>`),
   ...prods.map(h=>sheet(h)),
   sheet(`<div class="d-tag">COMMON TO ALL PRODUCTS</div><h2>Services and terms</h2><table class="d-com">${com}</table>`),
   sheet(`<div class="d-tag">SUMMARY</div><h2>Investment summary</h2><table class="d-sum"><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr>${sum}
    <tr><td colspan="3">Subtotal</td><td class="r">${rs(T.sub)}</td></tr><tr><td colspan="3">GST at ${S.est.tax}%</td><td class="r">${rs(T.tax)}</td></tr><tr class="g"><td colspan="3">Grand total</td><td class="r">${rs(T.grand)}</td></tr></table>
    <div class="words">Rupees ${inWords(T.grand)} only</div>${T.ready?'':'<p class="d-note">Some prices are still to be confirmed. This is a draft.</p>'}`)];
  const body=sheets.join('');
  return{css,body,html:`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Estimate ${esc(E.quote)} · ${esc(cl)}</title><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"><style>${css}</style></head><body>${body}</body></html>`};
}
function estPreview(){const D=estDoc(),f=$('#e-frame');$('#e-prev').hidden=false;f.srcdoc=D.html}
const fname=ext=>`REDS Estimate ${(S.est.client||'Client').replace(/[^A-Za-z0-9 _.-]/g,'').trim()||'Client'} ${S.est.quote.replace(/[^A-Za-z0-9_-]/g,'-')}.${ext}`;
async function saveFile(name,data){try{const type=name.endsWith('.xlsx')?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':name.endsWith('.html')?'text/html;charset=utf-8':'application/octet-stream';
  const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);toast('Downloaded.')}catch(e){toast('Couldn’t download the file: '+(e?.message||'unknown error'))}}
function loadXLSX(){return new Promise((res,rej)=>{if(window.XLSX)return res(window.XLSX);const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=()=>res(window.XLSX);s.onerror=rej;document.head.appendChild(s)})}
async function estExcel(){toast('Preparing Excel…');let X;try{X=await loadXLSX()}catch(e){toast('Couldn’t load the Excel library.');return}
  estEnsure();const E=S.est,T=estTotals(),wb=X.utils.book_new();
  const q=[['REDS · Estimate '+E.quote],['Prepared for',E.client||''],['Project',E.project||''],['Date',E.date],[],['Item','Qty','Rate (₹)','Amount (₹)']];
  T.ps.forEach((x,i)=>q.push([`${i+1}. ${E.p[x.p.id].spec.title}`,x.qty,x.final?Math.round(x.unit):'TBC',x.final?Math.round(x.total):'TBC']));
  E.common.filter(c=>c.money&&c.inc&&+c.a).forEach(c=>q.push([c.n,1,+c.a,+c.a]));
  q.push([],['Subtotal','','',Math.round(T.sub)],[`GST ${E.tax}%`,'','',Math.round(T.tax)],['Grand total','','',Math.round(T.grand)],['In words','Rupees '+inWords(T.grand)+' only']);
  const ws1=X.utils.aoa_to_sheet(q);ws1['!cols']=[{wch:44},{wch:8},{wch:16},{wch:18}];X.utils.book_append_sheet(wb,ws1,'Estimate');
  const cb=[['Product','Gadgets','Cables','Materials','Content','Raw cost','Additional charges','Cost per unit','Margin %','Price per unit','Units','Total','Open gaps']];
  T.ps.forEach(x=>cb.push([E.p[x.p.id].spec.title,x.r.hw,x.r.cx,x.r.mt,x.r.ct,x.raw,x.ch,x.cost,E.p[x.p.id].margin??'',x.final?Math.round(x.unit):'',x.qty,x.final?Math.round(x.total):'',x.g]));
  const ws2=X.utils.aoa_to_sheet(cb);ws2['!cols']=[{wch:26},...Array(12).fill({wch:14})];X.utils.book_append_sheet(wb,ws2,'Cost build-up (internal)');
  const it=[['Product','Branch','Item','Detail','Cost (₹)']];S.products.forEach(p=>boqRows(p).forEach(i=>it.push([p.name,BR[i.br],i.name,i.sub,i.cost])));
  E.p&&S.products.forEach(p=>E.p[p.id].charges.forEach(c=>+c.a&&it.push([p.name,'Additional charge',c.n,'',+c.a])));
  const ws3=X.utils.aoa_to_sheet(it);ws3['!cols']=[{wch:22},{wch:16},{wch:34},{wch:40},{wch:12}];X.utils.book_append_sheet(wb,ws3,'Items (internal)');
  const cm=[['Section','Description','Amount (₹)','In total']];E.common.forEach(c=>cm.push([c.n,c.d,c.money?+c.a||0:'',c.money?(c.inc?'Yes':'No'):'']));
  const ws4=X.utils.aoa_to_sheet(cm);ws4['!cols']=[{wch:30},{wch:90},{wch:14},{wch:9}];X.utils.book_append_sheet(wb,ws4,'Common');
  const buf=X.write(wb,{type:'array',bookType:'xlsx'});await saveFile(fname('xlsx'),new Uint8Array(buf))}
function estSetPath(path,val){const E=S.est,k=path.split('|');
  if(k[0]==='about'||k[0]==='intent'){E[k[0]]=val;return}
  if(k[0]==='common'){E.common[+k[1]][k[2]]=val;return}
  const sp=E.p[k[0]].spec;if(k.length===2)sp[k[1]]=val;else if(k.length===3)sp[k[1]][+k[2]]=val;else sp[k[1]][+k[2]][+k[3]]=val}

document.addEventListener('paste',e=>{const c=e.target.closest?.('[contenteditable]');if(!c)return;e.preventDefault();document.execCommand('insertText',false,(e.clipboardData||window.clipboardData).getData('text/plain'))});
/* ---------- info tooltip ---------- */
const tip=$('#tip');let tipFor=null;
const showTip=el=>{tipFor=el;tip.textContent=el.dataset.tip;tip.hidden=false;const r=el.getBoundingClientRect(),w=Math.min(300,innerWidth-24);tip.style.width=w+'px';
  let x=r.left+r.width/2-w/2;x=Math.max(12,Math.min(innerWidth-w-12,x));tip.style.left=x+'px';const th=tip.offsetHeight;tip.style.top=(r.bottom+8+th>innerHeight?r.top-th-8:r.bottom+8)+'px'};
const hideTip=()=>{tip.hidden=true;tipFor=null};
document.addEventListener('pointerover',e=>{const i=e.target.closest('.info');if(i&&e.pointerType==='mouse')showTip(i)});
document.addEventListener('pointerout',e=>{if(e.target.closest('.info')&&e.pointerType==='mouse')hideTip()});
document.addEventListener('focusin',e=>{if(e.target.classList?.contains('info'))showTip(e.target)});
document.addEventListener('focusout',e=>{if(e.target.classList?.contains('info'))hideTip()});

/* ---------- events ---------- */
document.addEventListener('click',e=>{
  const inf=e.target.closest('.info');if(inf){e.preventDefault();tipFor===inf?hideTip():showTip(inf);return}
  const t=e.target.closest('button,[data-dn],[data-wire],[data-prod]');if(!t)return;
  if(t.dataset.go!==undefined)return go(t.dataset.go);
  if(route==='estimator'){
    if(t.id==='e-prev-btn'){estPreview();return}
    if(t.id==='ep-close'){$('#e-prev').hidden=true;return}
    if(t.id==='e-xls'||t.id==='e-xls2'){estExcel();return}
    if(t.id==='ep-html'){saveFile(fname('html'),estDoc().html);return}
    if(t.id==='ep-print'){try{const w=$('#e-frame').contentWindow;w.focus();w.print();setTimeout(()=>toast('If no print dialog opened, use Download page and print it from your browser.'),900)}catch(err){toast('Printing is blocked here. Use Download page and print it from your browser.')}return}
    if(t.dataset.openmap){openProd(t.dataset.openmap);go('mapper');return}
    if(t.dataset.eadd){const k=t.dataset.eadd.split('|');if(k[0]==='common')S.est.common.push({k:'c'+uid(),n:'New section',d:'Describe this service or term.',a:0,money:true,inc:true});
      else{const E=S.est.p[k[0]];if(k[1]==='charges')E.charges.push({n:'New charge',a:0});else{const sp=E.spec;sp[k[1]].push(k[1]==='why'?['Benefit.','Proof, with the standard it meets.']:k[1]==='specs'?['Spec','Value']:'New condition.')}}
      save();estRender();return}
    if(t.dataset.erm){const k=t.dataset.erm.split('|');if(k[0]==='common')S.est.common.splice(+k[1],1);else{const E=S.est.p[k[0]];(k[1]==='charges'?E.charges:E.spec[k[1]]).splice(+k[2],1)}save();estRender();return}
  }
  if(t.id==='h-sample'){confirm2('Load the sample project?','It replaces the current project in this browser with three products: Lobby kiosk, Pandora box and Digital twin table.','Your current maps, materials and Did I Do progress will be lost.','Load sample',()=>{S=seed();S.products.forEach(p=>{autoLayout(p);p.tidy=true});save();M.multi.clear();M.sel=null;M.layers.clear();D.view='team';homeStats();badges();toast('Sample project loaded.')});return}
  if(t.id==='h-new'){modal(`<h2>New project</h2><label for="np-name">Project name</label><input id="np-name" placeholder="e.g. Experience centre, Phase 2"><label for="np-prod">First product</label><input id="np-prod" placeholder="e.g. Welcome kiosk"><p>This replaces the current project in this browser.</p><div class="mrow"><button data-mx="cancel">Cancel</button><button data-mx="ok" class="pri">Create project</button></div>`,m=>{
      const name=m.querySelector('#np-name').value.trim()||'New project',pn=m.querySelector('#np-prod').value.trim()||'Product 1',lib=S.lib;
      S={v:4,project:name,start:Date.now(),lib,products:[{id:'p'+uid(),name:pn,map:{nodes:[],wires:[]},mat:[],tidy:true}],cur:'all',site:{db:30000,df:1,spare:.25},did:{d:{},it:{},o:{}},sel:lib.gadgets[0]?.id};
      save();m.hidden=true;homeStats();badges();toast(`${name} created. Open Mapper to start placing gadgets.`)});return}
  if(t.dataset.delprod){deleteProduct(t.dataset.delprod);return}
  if(t.dataset.newg){const c=t.dataset.newg,id='g'+uid(),g2={id,name:'New '+(c==='Electronic gadgets'?'gadget':c==='Content'?'content':c.toLowerCase()+' gadget'),cat:c,model:'',spec:'',draw:0,supply:0,cost:0,mods:0,pf:.9,eff:1,phase:1,poeBudget:0,ports:[]};
    if(c==='Content')g2.cm=[{k:'u'+uid(),l:'Units',u:'units',rate:0,def:1}];else g2.ports.push({id:id+'-ac-in',n:'AC in',sig:'AC power',dir:'in',req:true,spec:'230 V',plus:false});
    S.lib.gadgets.push(g2);S.sel=id;GA.tab='gadgets';GA.back=route==='mapper'?'mapper':null;save();go('gallery');setTimeout(()=>$('#gf-name')?.select(),60);toast(`New ${c==='Electronic gadgets'?'electronics':c.toLowerCase()} gadget added. Name it and set its ports.`);return}
  if(t.dataset.editcab){GA.tab='cables';GA.back=route==='mapper'?'mapper':null;save();go('gallery');return}
  if(t.dataset.backmap){GA.back=null;go('mapper');return}
  if(t.dataset.aimap){onAi&&onAi();return}
  if(t.dataset.place){const g=gad(t.dataset.place),p=CUR()||S.products[0],c=MC.T,vw=mvp.clientWidth||800,vh=mvp.clientHeight||500;
    const n={id:'n'+uid(),gid:g.id,x:Math.round((vw/2-c.x)/c.k-160+(Math.random()*60-30)),y:Math.round((vh/2-c.y)/c.k-120+(Math.random()*60-30)),extra:[]};
    if(route!=='mapper'){const b=boundsOf(p);n.x=Math.round(b.x0+40);n.y=Math.round(b.y1+80)}
    if(g.cat==='Content'){const h=hostsIn(p)[0];if(h)n.host=h.id}
    p.map.nodes.push(n);M.sel='n:'+n.id;M.multi=new Set([n.id]);M.tab='sel';save();if(route==='mapper')mapRender();else{toast(`${nodeName(p,n)} placed on Product ${pIndex(p)}.`);galList()}return}
  if(route==='mapper'){
    if(t.dataset.popx){$('#m-pop').hidden=true;return}
    if(t.dataset.popdel){const[k,id]=t.dataset.popdel.split(':'),p=CUR();$('#m-pop').hidden=true;if(k==='n'){const nm=nodeName(p,nodeOf(p,id));mapRemoveNodes([id]);toast(`${nm} deleted.`)}else{p.map.wires=p.map.wires.filter(w=>w.id!==id);M.sel=null;save();mapRender();toast('Wire deleted.')}return}
    if(MC.recent()&&t.closest('#m-vp')&&!t.closest('.ui'))return;
    if(t.dataset.prod){openProd(t.dataset.prod);return}
    if(t.dataset.addprod){const p={id:'p'+uid(),name:'Product '+(S.products.length+1),map:{nodes:[],wires:[]},mat:[],tidy:true};S.products.push(p);openProd(p.id);toast(`Product ${S.products.length} added. It also appears in Did I Do.`);return}
    if(t.dataset.mask){const c=t.dataset.mask;M.hideCat.has(c)?M.hideCat.delete(c):M.hideCat.add(c);[...M.multi].forEach(id=>{const n=CUR()&&nodeOf(CUR(),id);if(n&&M.hideCat.has(gad(n.gid).cat))M.multi.delete(id)});mapRender();return}
    if(t.dataset.layer){if(t.dataset.layer==='all')M.layers.clear();else M.layers.has(t.dataset.layer)?M.layers.delete(t.dataset.layer):M.layers.add(t.dataset.layer);mapRender();return}
    if(t.dataset.plus){const[n,p]=t.dataset.plus.split('|');addExtra(n,p);return}
    if(t.dataset.focus){focusRef(t.dataset.focus);return}
    if(t.dataset.wire&&t.closest('.m-lib')){focusRef('w:'+t.dataset.wire);return}
    if(t.dataset.mt){M.tab=t.dataset.mt;mapSide();return}
    if(t.dataset.show){focusRef('n:'+t.dataset.show);return}
    if(t.dataset.col){const p=CUR(),n=nodeOf(p,t.dataset.col);n.col=!n.col;if(p.tidyOn)autoLayout(p);save();mapRender();return}
    if(t.dataset.colall){const p=CUR(),ns=[...M.multi].map(i=>nodeOf(p,i)),to=!ns.every(n=>n.col);ns.forEach(n=>n.col=to);save();mapRender();return}
    if(t.dataset.wreset){const p=CUR(),w=p.map.wires.find(x=>x.id===t.dataset.wreset);if(w){delete w.cname;delete w.cost;save();mapRender();toast('Back to the default cable.')}return}
    if(t.dataset.rmw){const p=CUR();p.map.wires=p.map.wires.filter(w=>w.id!==t.dataset.rmw);M.sel=null;save();mapRender();toast('Wire removed. Its cable left Did I Do.');return}
    if(t.dataset.rmn){mapRemoveNodes([t.dataset.rmn]);toast('Removed from the map.');return}
    if(t.dataset.rmall){const k=M.multi.size;mapRemoveNodes([...M.multi]);toast(`${k} cards removed from the map.`);return}
    if(t.dataset.edit){S.sel=t.dataset.edit;GA.tab='gadgets';GA.back='mapper';save();go('gallery');return}
    if(t.id==='m-tidy'){const p=CUR();if(!p)return;setTidy(p,!p.tidyOn);mapRender();mapFit(true);toast(p.tidyOn?'Tidy layout on.':'Back to your own layout.');return}
    if(t.id==='m-mini'){const p=CUR();if(!p)return;setMini(p,!p.allCol);mapRender();mapFit(true);return}
    if(t.dataset.resetsize){const n=nodeOf(CUR(),t.dataset.resetsize);delete n.w;delete n.h;save();mapRender();return}
    if(t.dataset.mz!==undefined){const z=+t.dataset.mz;if(!z)return mapFit(true);MC.zoomAt(mvp.clientWidth/2,mvp.clientHeight/2,z>0?1.25:.8);return}
  }
  if(route==='did-i-do'){
    if(DC.recent()&&t.closest('#d-vp')&&!t.closest('.ui'))return;
    if(t.dataset.person!==undefined){D.person=t.dataset.person||null;return didGo('team')}
    if(t.dataset.dv){if(t.dataset.dv!=='team')D.person=null;return didGo(t.dataset.dv)}
    if(t.dataset.dgo){const n=D.Mx[t.dataset.dgo];return didGo(n.st.k,n.id)}
    if(t.dataset.openmap){S.cur=t.dataset.openmap;save();go('mapper');return}
    if(t.dataset.dn){const n=D.Mx[t.dataset.dn];if(n.st.root)return didGo('design');if(D.view===n.st.k){D.sel=n.id;didRender()}else didGo(n.st.k,n.id);return}
    if(t.dataset.dset){const d=S.did.d[t.dataset.dset]||(S.did.d[t.dataset.dset]={});const v=t.dataset.v;if(d.s===v){d.s=null;d.at=null}else{d.s=v;d.at=Date.now()}save();didRender();return}
    if(t.dataset.dit){const k=t.dataset.dit,o=S.did.it[k]||(S.did.it[k]={}),cur=o[D.view]||{};o[D.view]=cur.s===t.dataset.v?{}:{s:t.dataset.v,at:Date.now()};save();didRender();return}
    if(t.dataset.rmmat){const[pid,mid]=t.dataset.rmmat.split('|'),p=prod(pid);p.mat=p.mat.filter(m=>m.id!==mid);save();didRender();return}
    if(t.dataset.addmat){const p=prod(t.dataset.addmat),m={id:'m'+uid(),name:'',finish:'',cost:0};p.mat.push(m);save();didRender();document.querySelector(`[data-mat="${p.id}|${m.id}"][data-mf="name"]`)?.focus();return}
    if(t.dataset.dz!==undefined){const z=+t.dataset.dz;if(!z)return didFit(true);DC.zoomAt(dvp.clientWidth/2,dvp.clientHeight/2,z>0?1.25:.8);return}
  }
  if(route==='gallery'){const g=G();
    if(t.dataset.gt){GA.tab=t.dataset.gt;galRender();return}
    if(t.dataset.cxadd){const sg=t.dataset.cxadd,b=S.lib.cables[sg]||{len:1,cost:0},id='cx'+uid();S.lib.cx.push({id,sig:sg,name:'New '+sg+' cable',len:b.len,cost:b.cost});save();galRender();const el=$(`[data-cx="${id}"][data-ck="name"]`);el?.focus();el?.select();return}
    if(t.dataset.cxdel){const id=t.dataset.cxdel;S.lib.cx=S.lib.cx.filter(x=>x.id!==id);S.products.forEach(p=>p.map.wires.forEach(w=>{if(w.cab===id)delete w.cab}));save();galRender();toast('Cable option deleted. Wires using it went back to the default.');return}
    if(t.dataset.cxdef){const x=S.lib.cx.find(y=>y.id===t.dataset.cxdef),d=S.lib.cables[x.sig],old={name:d.name,len:d.len,cost:d.cost};Object.assign(d,{name:x.name,len:x.len,cost:x.cost});Object.assign(x,old);save();galRender();toast(`${d.name} is now the default ${x.sig} cable.`);return}
    if(t.dataset.sigdel){const sg=t.dataset.sigdel;delete S.lib.sigs[sg];delete SIG[sg];delete S.lib.cables[sg];S.lib.cx=S.lib.cx.filter(x=>x.sig!==sg);save();galRender();toast(`${sg} deleted.`);return}
    if(t.id==='g-newsig'){modal(`<h2>New signal type</h2><p>For a connection MATRIX doesn’t know yet, like CAT6A, coax or optical audio. Ports on gadgets can then use it.</p>
      <label for="ns-n">Signal name</label><input id="ns-n" placeholder="e.g. Coax RF">
      <label for="ns-f">Wire group</label><select id="ns-f">${Object.entries(FAM).map(([k,f])=>`<option value="${k}" ${k==='av'?'selected':''}>${f.n} · ${f.d}</option>`).join('')}</select>
      <label for="ns-c">Default cable</label><input id="ns-c" placeholder="e.g. RG6 coax cable">
      <div class="mgrid"><div><label for="ns-l">Length (m)</label><input id="ns-l" type="number" min="0" step="0.5" value="5"></div><div><label for="ns-k">Cost (₹)</label><input id="ns-k" type="number" min="0" value="0"></div></div>
      <p id="ns-e" style="color:#ff8a8a;margin:10px 0 0" hidden></p>
      <div class="mrow"><button data-mx="cancel">Cancel</button><button data-mx="ok" class="pri">Add signal</button></div>`,m=>{
        const n=$('#ns-n').value.trim(),f=$('#ns-f').value,err=x=>{const e=$('#ns-e');e.textContent=x;e.hidden=false};
        if(!n)return err('Give the signal a name.');if(Object.keys(SIG).some(k=>k.toLowerCase()===n.toLowerCase()))return err(`${n} already exists.`);
        S.lib.sigs=S.lib.sigs||{};S.lib.sigs[n]=f;SIG[n]=f;if(f!=='wl')S.lib.cables[n]={name:$('#ns-c').value.trim()||n+' cable',len:Math.max(0,+$('#ns-l').value||1),cost:Math.max(0,+$('#ns-k').value||0)};
        save();m.hidden=true;galRender();toast(`${n} added. Pick it on any port in the gadget editor.`)});return}
    if(t.dataset.pick){S.sel=t.dataset.pick;GA.tab='gadgets';save();galRender();return}
    if(t.dataset.cat){g.cat=t.dataset.cat;if(g.cat==='Content'&&!g.cm)g.cm=[{k:'u'+uid(),l:'Units',u:'units',rate:0,def:1}];save();galRender();return}
    if(t.dataset.madd){g.cm=g.cm||[];g.cm.push({k:'u'+uid(),l:'New measure',u:'units',rate:0,def:1});save();galRender();return}
    if(t.dataset.mdel!==undefined){g.cm.splice(+t.dataset.mdel,1);save();galRender();return}
    if(t.dataset.dir){const p=g.ports.find(x=>x.id===t.closest('.port').dataset.pid);p.dir=t.dataset.dir;clean();save();galRender();return}
    if(t.dataset.tg){const p=g.ports.find(x=>x.id===t.closest('.port').dataset.pid);p[t.dataset.tg]=!p[t.dataset.tg];save();galRender();return}
    if(t.dataset.del){g.ports=g.ports.filter(x=>x.id!==t.dataset.del);const lost=clean();save();galRender();if(lost)toast('Wires on that port were removed from the maps.');return}
    if(t.dataset.add){const s=t.dataset.add,fam=SIG[s],k=g.ports.filter(p=>p.sig===s).length+1;const dir=fam==='pw'&&g.ports.some(p=>p.sig===s&&p.dir==='in')?'out':'in';
      g.ports.push({id:g.id+'-'+uid(),n:s==='AC power'?(dir==='in'?'AC in':'AC out'):s==='DC power'?(dir==='in'?'DC in':'DC out'):`${s} ${k}`,sig:s,dir,req:fam==='pw'&&dir==='in',spec:'',plus:false});save();galRender();
      const ins=document.querySelectorAll('.port [data-pk=n]');ins[ins.length-1]?.select();return}
    if(t.id==='g-new'){const g2={id:'g'+uid(),name:'New gadget',cat:'Electronic gadgets',model:'',spec:'',draw:0,supply:0,cost:0,mods:0,pf:.9,eff:1,phase:1,poeBudget:0,ports:[]};g2.ports.push({id:g2.id+'-ac-in',n:'AC in',sig:'AC power',dir:'in',req:true,spec:'230 V',plus:false});S.lib.gadgets.push(g2);S.sel=g2.id;GA.tab='gadgets';save();galRender();$('#gf-name')?.select();return}
    if(t.id==='g-dup'){const g2=JSON.parse(JSON.stringify(g));g2.id='g'+uid();g2.name+=' copy';g2.ports.forEach(p=>p.id=g2.id+'-'+uid());S.lib.gadgets.push(g2);S.sel=g2.id;save();galRender();toast('Duplicated');return}
    if(t.id==='g-del'){const used=usedCount(g.id);if(!t.dataset.sure){t.dataset.sure=1;t.textContent=used?`Click again: also removes ${used} from the maps`:'Click again to delete';t.style.borderColor='#ff8a8a';return}
      S.lib.gadgets=S.lib.gadgets.filter(x=>x.id!==g.id);clean();S.sel=S.lib.gadgets[0]?.id;save();galRender();toast('Deleted');return}
  }
});
const keep=fn=>{const a=document.activeElement,pid=a?.closest?.('.port')?.dataset.pid,pk=a?.dataset?.pk,id=a?.id,pos=a?.selectionStart;fn();
  const el=id?document.getElementById(id):pid?document.querySelector(`.port[data-pid="${pid}"] [data-pk="${pk}"]`):null;if(el&&el!==document.activeElement){el.focus();try{if(pos!=null)el.setSelectionRange(pos,pos)}catch(_){}}};
document.addEventListener('input',e=>{const t=e.target;
  if(route==='estimator'){const E=S.est;
    if(t.dataset.ef){estSetPath(t.dataset.ef,t.innerText.replace(/\n+$/,''));save();return}
    if(t.dataset.ep){E[t.dataset.ep]=t.value;save();return}
    if(t.dataset.ech){const[pid,j,f]=t.dataset.ech.split('|');E.p[pid].charges[+j][f]=f==='a'?Math.max(0,+t.value||0):t.value;save();estMoneyRefresh(pid);return}
    if(t.dataset.emg){const pid=t.dataset.emg;E.p[pid].margin=t.value===''?null:+t.value;t.classList.toggle('need',t.value==='');save();estMoneyRefresh(pid);return}
    if(t.dataset.eq){const pid=t.dataset.eq;E.p[pid].qty=Math.max(1,Math.round(+t.value||1));save();estMoneyRefresh(pid);return}
    if(t.dataset.eprice){const pid=t.dataset.eprice,c=priceOf(prod(pid)).cost,v=+t.value;if(v>0&&c>0){E.p[pid].margin=Math.round((v/c-1)*10000)/100;const m=$(`[data-emg="${pid}"]`);m.value=E.p[pid].margin;m.classList.remove('need')}save();estMoneyRefresh(pid);return}
    if(t.dataset.eca!==undefined){E.common[+t.dataset.eca].a=Math.max(0,+t.value||0);save();estBar();return}
    if(t.id==='e-tax'){E.tax=Math.max(0,+t.value||0);save();estBar();return}
    return}
  if(t.id==='g-q'){GA.q=t.value;keep(galList);return}
  if(route==='gallery'){const g=G();
    if(t.dataset.k){const num=['draw','supply','cost','mods','pf','eff','poeBudget','phase'].includes(t.dataset.k);g[t.dataset.k]=num?Math.max(0,+t.value||0):t.value;save();keep(()=>{galList();galPreview();if(t.dataset.k==='name')[$('#g-h'),$('#gf-name')].forEach(x=>{if(x&&x!==t)x.value=g.name});$('#g-checks').innerHTML=checksHTML(g)});return}
    if(t.dataset.pk){const p=g.ports.find(x=>x.id===t.closest('.port').dataset.pid);p[t.dataset.pk]=t.value;if(t.dataset.pk==='sig')clean();save();
      if(t.dataset.pk==='sig')keep(galRender);else keep(()=>{galList();galPreview();$('#g-checks').innerHTML=checksHTML(g)});return}
    if(t.dataset.mk){const m=G().cm[+t.closest('.cmr').dataset.mi];m[t.dataset.mk]=['rate','def'].includes(t.dataset.mk)?Math.max(0,+t.value||0):t.value;save();keep(()=>{galPreview();$('#g-checks').innerHTML=checksHTML(G())});return}
    if(t.dataset.cx){const x=S.lib.cx.find(y=>y.id===t.dataset.cx);if(x){x[t.dataset.ck]=t.dataset.ck==='name'?t.value:Math.max(0,+t.value||0);save()}return}
    if(t.dataset.cs){const c=S.lib.cables[t.dataset.cs];c[t.dataset.ck]=t.dataset.ck==='name'?t.value:Math.max(0,+t.value||0);save();return}}
  if(t.id==='m-len'||t.id==='m-cname'||t.id==='m-wcost'){const p=CUR(),w=p&&p.map.wires.find(x=>'w:'+x.id===M.sel);if(!w)return;
    if(t.id==='m-len')w.len=Math.max(.5,+t.value||0);
    if(t.id==='m-cname'){const v=t.value.trim();if(v)w.cname=v;else delete w.cname}
    if(t.id==='m-wcost'){if(t.value==='')delete w.cost;else w.cost=Math.max(0,+t.value||0)}
    save();redrawWires();badges();const c=cableOf(p,w);if(c){const el=$('#m-wc');if(el)el.textContent=rs(c.cost);const wc=$('#m-wcost');if(wc&&t!==wc)wc.placeholder=c.auto;const cu=$('#m-wcu');if(cu)cu.textContent=c.custom?' · custom':'';const rb=$('[data-wreset]');if(rb)rb.hidden=!c.custom}return}
  if(t.id==='m-wcab'){const p=CUR(),w=p&&p.map.wires.find(x=>'w:'+x.id===M.sel);if(!w)return;if(t.value)w.cab=t.value;else delete w.cab;save();mapRender();return}
  if(t.id==='m-wa'||t.id==='m-wb'){const p=CUR(),w=p&&p.map.wires.find(x=>'w:'+x.id===M.sel);if(!w)return;(t.id==='m-wa'?w.a:w.b).p=t.value;save();mapRender();toast('Wire moved to '+(portIn(p,(t.id==='m-wa'?w.a:w.b).n,t.value)?.n||'the new port')+'.');return}
  if(t.dataset.cq){const[nid,k]=t.dataset.cq.split('|'),p=CUR(),n=nodeOf(p,nid);n.cq=n.cq||{};n.cq[k]=Math.max(0,+t.value||0);save();const g=gad(n.gid),m=g.cm.find(x=>x.k===k);const c=t.closest('tr').querySelector('[data-cqc]');if(c)c.textContent=rs(cqv(n,m)*m.rate);$('#m-ctc').textContent=rs(ctCost(n));const el=mw.querySelector(`[data-node="${n.id}"]`);if(el)el.outerHTML=nodeHTML(p,n,gaps(p));return}
  if(t.id==='m-db'){S.site.db=Math.max(0,+t.value||0);save();return}
  if(t.id==='m-df'){S.site.df=Math.min(1,Math.max(.3,+t.value||1));save();return}
  if(t.id==='m-sp'){S.site.spare=Math.min(1,Math.max(0,(+t.value||0)/100));save();return}
  if(t.id==='d-own'){S.did.o[D.view]=t.value;save();didCanvas();return}
  if(t.dataset.pname){prod(t.dataset.pname).name=t.value;save();didCanvas();return}
  if(t.dataset.mat){const[pid,mid]=t.dataset.mat.split('|'),m=prod(pid).mat.find(x=>x.id===mid);if(m){m[t.dataset.mf]=t.dataset.mf==='cost'?Math.max(0,+t.value||0):t.value;save();didBuild();didCanvas();didRoles()}return}
});
document.addEventListener('change',e=>{const id=e.target.id;
  if(e.target.dataset.host){const p=CUR(),n=nodeOf(p,e.target.dataset.host);n.host=e.target.value||undefined;save();mapRender();badges();return}
  if(route==='estimator'){const t=e.target;if(t.dataset.einc!==undefined){S.est.common[+t.dataset.einc].inc=t.checked;save();estBar();return}if(id==='e-round'){S.est.round=t.checked;save();estRender();return}if(t.dataset.eprice||t.dataset.emg){estRender();return}return}if(e.target.dataset.cq){mapRender();return}if(['m-db','m-df','m-sp'].includes(id)){mapRender();}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#e-prev').hidden){$('#e-prev').hidden=true;return}if(e.key==='Escape'&&!$('#modal').hidden){$('#modal').hidden=true;return}if(!$('#intro').classList.contains('out'))return;if(e.target.matches('input,select,[contenteditable]'))return;const k=e.key.toLowerCase();
  if(route==='mapper'){
    if(e.key===' '){if(!M.space){M.space=true;mvp.classList.add('pan')}e.preventDefault();return}
    const p=CUR();
    if(p&&(k==='delete'||k==='backspace')&&(M.sel||M.multi.size)){if(M.multi.size)mapRemoveNodes([...M.multi]);else if(M.sel.startsWith('w:')){p.map.wires=p.map.wires.filter(w=>'w:'+w.id!==M.sel);M.sel=null;save();mapRender()}e.preventDefault()}
    else if(k==='escape'){M.sel=null;M.multi.clear();$('#m-pop').hidden=true;mapRender()}else if(k==='f')mapFit(true)
    else if(k==='o')openProd('all')
    else if(k>='1'&&k<='9'&&S.products[+k-1])openProd(S.products[+k-1].id)
    else if(p&&k==='a'&&(e.metaKey||e.ctrlKey)){M.multi=new Set(p.map.nodes.map(n=>n.id));M.sel=null;M.tab='sel';mapRender();e.preventDefault()}}
  if(route==='did-i-do'){if(k==='t'||k==='escape')didGo('team');else if(k>='1'&&k<='8')didGo(ROLES[+k-1].k);else if(k==='d')didGo('dash');else if(k==='f')didFit(true)}
});
document.addEventListener('keyup',e=>{if(e.key===' '){M.space=false;mvp.classList.remove('pan')}});
function histGo(dir){const from=dir<0?HU:HR,to=dir<0?HR:HU;if(!from.length){toast(dir<0?'Nothing to undo.':'Nothing to redo.');return}
  to.push(HL);HL=from.pop();S=JSON.parse(HL);Object.keys(SIG).forEach(k=>{if(!SIG0.has(k)&&!(S.lib.sigs||{})[k])delete SIG[k]});Object.assign(SIG,S.lib.sigs||{});S.lib.cx=S.lib.cx||[];HT=0;M.sel=null;M.multi.clear();$('#m-pop').hidden=true;$('#modal').hidden=true;
  _save0();show(route);badges();toast(dir<0?'Undone · Ctrl+Shift+Z to redo':'Redone')}
document.addEventListener('keydown',e=>{
  const k=(e.key||'').toLowerCase(),ed=e.target.closest?.('input,textarea,select,[contenteditable="true"],[contenteditable=""]');
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&(k==='z'||k==='y')){
    if(ed||!$('#intro').classList.contains('out'))return; // text fields keep their own undo
    if(document.getElementById('ai')&&!document.getElementById('ai').hidden)return;
    e.preventDefault();e.stopPropagation();histGo(k==='y'||e.shiftKey?1:-1);return}
  if(e.key==='Enter'&&!e.shiftKey&&e.target.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=file])')&&!e.target.closest('#modal,#ai,#auth')&&e.target.id!=='g-q'){
    e.preventDefault();e.target.blur();toast('Saved.')}
},true);
document.addEventListener('gesturestart',e=>e.preventDefault());

/* ---------- intro ---------- */
const intro=$('#intro'),letters=[...$('#wm').querySelectorAll('path')],fw=$('#fw');
const WORDS=[['M','ap'],['A','nalyze'],['T','rack'],['R','oute'],['I','ntegrate'],['X','perience']];
let timers=[],ended=false;
const endIntro=()=>{if(ended)return;ended=true;timers.forEach(clearTimeout);intro.classList.add('out');setTimeout(()=>intro.hidden=true,650);show(location.hash.slice(1))};
const at=(ms,f)=>timers.push(setTimeout(f,ms));
if(matchMedia('(prefers-reduced-motion: reduce)').matches){letters.forEach(l=>l.classList.add('on'));$('#fin').classList.add('on');at(900,endIntro)}
else{
  letters.forEach((l,i)=>at(150+i*110,()=>l.classList.add('on')));
  WORDS.forEach(([a,b],i)=>at(1100+i*430,()=>{letters.forEach((l,j)=>l.classList.toggle('dim',j!==i));
    fw.innerHTML=`<b>${a}</b>${b}`;fw.classList.remove('go');void fw.offsetWidth;fw.classList.add('go')}));
  at(1100+6*430+120,()=>{letters.forEach(l=>l.classList.remove('dim'));fw.style.transition='opacity .3s';fw.style.opacity='0';$('#fin').classList.add('on')});
  at(1100+6*430+1700,endIntro);
}
intro.addEventListener('click',endIntro);addEventListener('keydown',()=>{if(!ended)endIntro()});
onReady&&onReady({S:()=>S,gad,slug,uid,SIG,isHost,autoLayout,save,openProd,go,toast,loadXLSX,rs});
window.MX={get S(){return S},openProd,estTotals,go,MC,extPos,boundsOf};

}
