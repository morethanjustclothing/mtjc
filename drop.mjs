/* ===== The Carhartt Drop: shared by the public site (index) and the owner page =====
   Data, grid, filters and the jacket viewer. Mount with initDrop(mountEl, {owner, sold, isPublic, saveSold, savePublic}). */
const $ = id => document.getElementById(id);
let OPT = { owner:false, saveSold:async()=>{} };

const MARKUP = `<section id="drop" class="drop-top"><div class="wrap">
  <div class="drop-head">
    <div class="head">
      <span class="eyebrow" id="dropEyebrow">Carhartt Drop</span>
      <h2>Carhartt Drop</h2>
    </div>
    <a class="cta drop-visit" href="/#book">Request a visit</a>
  </div>
  <div class="drop-switch" id="dropSwitch" hidden>
    <div class="ds-text"><strong id="dsTitle">Hidden from visitors</strong><span class="muted" id="dsNote">Only you can see the drop. Flip the switch to put it on your public site.</span></div>
    <button type="button" class="switch" id="dsBtn" role="switch" aria-checked="false" aria-labelledby="dsTitle"><span class="knob"></span></button>
    <span class="muted" id="dsMsg" role="status"></span>
  </div>
  <div class="drop-bar" id="dropBar">
    <div class="fgroup">
      <span class="flabel">Type</span>
      <div class="tabs" id="dropTabs">
        <button data-f="all" aria-pressed="true">All</button>
        <button data-f="jacket" aria-pressed="false">Jackets</button>
        <button data-f="vest" aria-pressed="false">Vests</button>
      </div>
    </div>
    <div class="fgroup">
      <span class="flabel">Fit</span>
      <div class="tabs" id="fitTabs">
        <button data-g="all" aria-pressed="true">All</button>
        <button data-g="mens" aria-pressed="false">Mens</button>
        <button data-g="womens" aria-pressed="false">Womens</button>
      </div>
    </div>
    <div class="fgroup sizewrap">
      <span class="flabel">&nbsp;</span>
      <button type="button" class="sizebtn" id="sizeBtn" aria-expanded="false" aria-controls="sizePop">Size <span aria-hidden="true">▾</span></button>
      <div class="sizepop" id="sizePop" hidden role="group" aria-label="Choose a size"><div class="tabs sizes" id="sizeTabs"></div></div>
    </div>
    <span class="drop-count" id="dropCount"></span>
  </div>
  <div class="drop-grid" id="dropGrid"></div>
</div></section>
<div class="dv" id="dv" hidden role="dialog" aria-modal="true" aria-labelledby="dvName">
  <div class="dv-top wrap">
    <span class="dv-pos" id="dvPos"></span>
    <button class="btn2 small" type="button" id="dvClose">Close ✕</button>
  </div>
  <div class="dv-body wrap">
    <div class="dv-photos">
      <div class="dv-main ph" id="dvMain">
        <button class="dv-arrow l" type="button" id="dvPrev" aria-label="Previous piece">‹</button>
        <button class="dv-arrow r" type="button" id="dvNext" aria-label="Next piece">›</button>
        <button class="dv-parrow l" type="button" id="dvPhotoPrev" aria-label="Previous photo of this piece">‹</button>
        <button class="dv-parrow r" type="button" id="dvPhotoNext" aria-label="Next photo of this piece">›</button>
        <span class="dv-count" id="dvCount" aria-live="polite"></span>
        <span class="dv-zoomhint" id="dvZoomHint">Pinch or double-tap to zoom</span>
        <button class="dv-reset" type="button" id="dvZoomReset" hidden>Reset zoom</button>
      </div>
      <div class="dv-legend"><span><i style="background:rgba(0,0,0,.55)"></i>Dark arrows: next jacket</span><span><i style="background:rgba(255,255,255,.88);outline:1px solid var(--line)"></i>Light arrows: more photos</span></div>
    </div>
    <div class="dv-info">
      <span class="pill dv-status" id="dvStatus"></span>
      <h2 id="dvName"></h2>
      <div class="dv-price" id="dvPrice"></div>
      <p class="muted" style="margin-top:-10px">+ $9.99 flat-rate shipping per item, US only</p>
      <div class="dv-desc">
        <h3>Description</h3>
        <p id="dvBlurb" hidden></p>
        <div class="dv-size"><span class="muted">Size</span><span class="sz" id="dvSize"></span><span class="tag-sz" id="dvTag" hidden><span>Garment tagged size</span><b id="dvTagVal"></b></span><span class="muted" id="dvSizeNote"></span></div>
        <div class="dv-meas">
          <div><span>Pit to pit</span><b id="dvP2p"></b></div>
          <div><span>Top to bottom</span><b id="dvLen"></b></div>
        </div>
        <p class="muted">Measured laid flat, in inches. Pit to pit is straight across the chest, armpit to armpit. Top to bottom runs from the top of the shoulder at the collar down to the bottom hem.</p>
        <div class="dv-owner" id="dvOwner" hidden>
          <span class="eyebrow">Only you can see this</span>
          <div class="actions"><button class="btn2 small" type="button" id="dvSoldBtn"></button><span class="muted" id="dvSoldMsg" role="status"></span></div>
        </div>
      </div>
      <div class="dv-ask" id="dvAsk"></div>
      <div class="dv-nav">
        <button class="btn2" type="button" id="dvPrev2">‹ Previous</button>
        <button class="btn2" type="button" id="dvNext2">Next ›</button>
      </div>
    </div>
  </div>
</div>`;

/* ===== The Carhartt Drop =====
   From "Carhartt Drop Checkout Links" (Google Sheets). One line per piece: [number, name, price, Square checkout link].
   Photos live in img/drop/NNN-k.jpg. To mark a piece sold, add its number to SOLD, e.g. const SOLD = [4, 12]; */
const SOLD = new Set(); // filled live from the shared store; the owner marks pieces sold in the jacket viewer
/* Photos for each piece, grouped from the CARHARTT DROP folder. The first one is the cover (front flat lay). */
const DROP_PHOTOS = {"1":["001-1","001-2","001-3","001-4","001-5","001-8","001-6","001-7"],"2":["002-1","002-2","002-3","002-4","002-5","002-6"],"3":["003-1","003-2","003-3","003-5","003-7","003-8","003-9","003-10"],"4":["004-1","004-2","004-3","004-4","004-7","004-5","004-6"],"5":["005-1","005-2","005-3","005-4","005-5","005-8","005-6","005-7"],"6":["006-1","006-2","006-3","006-6","006-4","006-5"],"7":["007-1","007-4","007-5","007-6","007-8","007-2","007-3"],"8":["008-1","008-6","008-7","008-8","008-9","008-10","008-11","008-12","008-13","008-4","008-5"],"9":["009-1","009-2","009-3","009-4","009-5","009-6","009-7","009-8"],"10":["010-1","010-4","010-5","010-6r","010-7","010-2","010-3"],"11":["011-1","011-2","011-3","011-4","011-5","011-6","011-7","011-10","011-11","011-8","011-9"],"12":["012-5","012-6","012-7","012-8","012-9"],"13":["013-1","013-4","013-5","013-6","013-7","013-2","013-3"],"14":["014-1","014-2","014-3","014-4","014-7","014-5","014-6"],"15":["015-1","015-2","015-4","015-7","015-5","015-6"],"16":["016-1","016-2","016-3","016-4","016-5"],"17":["017-1","017-2","017-3","017-4","017-7","017-9","017-5","017-6"],"18":["018-1","018-3","018-4","018-8","018-9","018-11","018-5","018-6","018-7"],"19":["019-1","019-2","019-3","019-4","019-5","019-6","019-7"],"20":["020-1","020-5r","020-6","020-7","020-8","020-2","020-3r","020-4r"],"21":["021-1","021-2","021-3","021-4","021-7","021-5","021-6"],"22":["022-1","022-2r","022-3","022-6","022-7","022-4r","022-5"],"23":["023-1","023-3","023-4","023-8","023-6","023-7"],"24":["024-1","024-2","024-3","024-4","024-7","024-5","024-6"],"25":["025-1","025-2","025-3","025-4","025-5","025-6","025-10","025-8","025-9"],"26":["026-1","026-4","026-5","026-6","026-7","026-2","026-3"],"27":["027-2","027-3","027-6","027-7","027-4r","027-5"],"28":["028-1","028-2","028-3","028-4"],"29":["029-1","029-2","029-3","029-4","029-5","029-6","029-7"],"30":["030-1","030-2","030-3","030-4","030-5"],"31":["031-1","031-2","031-3"],"32":["032-1","032-2","032-3","032-4"],"33":["033-1","033-2","033-3","033-4","033-5","033-6","033-7","033-8"],"34":["034-1","034-2","034-3","034-4","034-5","034-6","034-7"],"35":["035-1","035-2","035-3","035-4","035-5","035-6"],"36":["036-1","036-2","036-3","036-4","036-5","036-6"],"37":["037-1","037-2","037-3","037-4","037-5","037-6","037-7"],"38":["038-1","038-2","038-3","038-4","038-5","038-6","038-7"],"39":["039-1","039-2","039-3","039-4"],"40":["040-1","040-2","040-3","040-4","040-5","040-6","040-7"],"41":["041-1","041-2","041-3"],"42":["042-1","042-2","042-3","042-4","042-5","042-6","042-7"],"43":["043-1","043-2","043-3","043-4","043-5","043-6","043-7"],"44":["044-1","044-2","044-3","044-4","044-5","044-6","044-7","044-8"]};
const WOMENS = [21,23,24,25,26,32];
const SIZE_OVERRIDE = {16:"XL",20:"XS",22:"XXL"}; // sold pieces keep the size they sold as
/* Size printed on the garment's own tag, shown in a small box beside the site size. */
const TAGGED = {28:"2XT",29:"L",30:"L",31:"2XL",32:"Women's XS",33:"LT",34:"XL",35:"L",37:"XL",40:"XL",41:"L",42:"XXL",43:"L Tall",44:"XXL"};
const VESTS = [21]; // listed as a jacket on the sheet, but it is sleeveless
/* Measurements in inches: [pit to pit, top to bottom].
   Top to bottom is the back measurement. Front measurements were removed (owner, Dec 1). */
const MEASURE = {1:[26,26],2:[22,24],3:[24,27],4:[24.5,26.5],5:[24.5,26],6:[21,27],7:[24.5,26.5],8:[26,25],
  9:[22,26.5],10:[25,26],11:[22,23.5],12:[24,24.5],13:[29,28],14:[24.5,26],15:[32,27],16:[25.5,26.5],
  17:[26.5,26.5],18:[29.5,28.5],19:[28,31],20:[20,26.5],21:[18.5,26],22:[27,28],23:[25.5,26],
  24:[22,25],25:[25,25.5],26:[20,26],27:[24,27.5],
  /* second batch, re-measured by the owner (Nov 29) */
  28:[29,29],29:[25,30.5],30:[24,27.5],31:[29,34],32:[19,28],33:[26.5,29.5],34:[27,30.5],35:[25.5,28],
  36:[24,31.5],37:[28,28],38:[26,27],39:[25,29],40:[28,29],41:[25,27],42:[28.5,28],43:[25,30],44:[29,30]};
/* Men's size guide (owner's, Nov 30): pit to pit in inches, measured to the half inch.
   Under 20" is XS; over 32" is 4XL. */
const GUIDE = [["S",20,22],["M",22.5,24.5],["L",25,26],["XL",26.5,28],["XXL",28.5,29],["XXXL",29.5,32]];
const SIZE_ORDER = ["XS","S","M","L","XL","XXL","XXXL","4XL"];
/* Women's chart: A = bust (all the way around, so pit to pit x2), C = length. Sized XS to XL; bigger pieces are XL. */
const WCHART = {sizes:["XS","S","M","L","XL"], bust:[32,34,36,38,40], len:[20.5,21,21.5,22,22.5], us:["4","6","8–10","12–14","16–18"]};
function womensSize(m){
  const bust=m[0]*2, len=m[1]||0;
  const idx=WCHART.sizes.map((_,k)=>k).sort((a,b)=>(Math.abs(WCHART.bust[a]-bust)-Math.abs(WCHART.bust[b]-bust)) || (Math.abs(WCHART.len[a]-len)-Math.abs(WCHART.len[b]-len)))[0];
  const i= bust>WCHART.bust[4] ? 4 : idx, sz=WCHART.sizes[i];
  return {size:sz, us:WCHART.us[i], note: bust>WCHART.bust[4]+2 ? "Roomier than a standard XL." : ""};
}
function chartSize(m){
  const c=m&&m[0]; if(!c) return {size:"",note:""};
  const fr=v=>String(v).replace(".5","½");
  if(c<GUIDE[0][1]) return {size:"XS",note:`Under ${fr(GUIDE[0][1])}″ pit to pit, smaller than our S.`};
  const top=GUIDE[GUIDE.length-1]; if(c>top[2]) return {size:"4XL",note:`Over ${fr(top[2])}″ pit to pit, bigger than our XXXL.`};
  const g=GUIDE.find(([,lo,hi])=>c>=lo&&c<=hi)||GUIDE.reduce((b,x)=>Math.abs((x[1]+x[2])/2-c)<Math.abs((b[1]+b[2])/2-c)?x:b);
  return {size:g[0],note:`Our ${g[0]} is ${fr(g[1])}–${fr(g[2])}″ pit to pit.`};
}
/* Short description and flaws, shown under Description (second batch). */
const DESC = {"28": "Realtree Xtra camo duck active jacket with a black quilted lining, hood and black knit cuffs and waistband. Clean overall with light, even wear and no holes or stains to note.", "29": "Peat green washed duck snap-front jacket with a fleece-lined collar, flap chest pockets and a curved hand pocket. Light fading and soft wear at the cuffs and edges, no holes.", "30": "Moss green duck hooded jacket with a navy quilted lining and slash hand pockets. Shows dark grime and staining across the front and sleeves, with light fraying at a cuff.", "31": "Moss green chore coat with a brown corduroy collar, plaid blanket lining, four snap pockets and a zip chest pocket. Even fading and light wear at the collar and edges, no holes.", "32": "Army green women's traditional coat with a black quilted lining, hook-and-loop storm flap and flap chest pockets. Very clean with only light wear.", "33": "Faded brown duck active jacket with a black quilted lining and brown knit cuffs and waistband. Sun fading across the back and shoulders and a few small spots on one sleeve.", "34": "Mocha duck hooded jacket with a cream sherpa lining, snap front and flap chest pockets. Clean with light wear and only faint marks.", "35": "Dark brown duck hooded jacket with a cream sherpa lining and snap flap chest pockets. One small mark on the lower back, otherwise clean with light wear.", "36": "Sandstone duck hooded jacket with a grey fleece lining, zip chest pocket and brown knit inner cuffs. Light staining on the front, overall fading and wear at the cuffs.", "37": "Tan duck active jacket with a black quilted lining and brown knit trim. Both cuffs are blown out and frayed, with small holes on the sleeves and light staining.", "38": "Bleached cream duck active jacket with a black quilted lining and brown knit trim, heavily broken in. Torn and patched front panel, frayed cuffs and stains on the chest and sleeves.", "39": "Bleached white duck traditional coat with a tan corduroy collar and a striped blanket lining. Heavy grey staining throughout, frayed cuffs and worn pocket edges with small holes.", "40": "Sandstone duck hooded snap jacket with a black sherpa lining, flap chest pockets and knit inner cuffs. One cuff is blown out, the hand pockets are frayed and there is a white paint mark on a sleeve.", "41": "Black duck active jacket with a black quilted lining and knit cuffs and waistband. Very clean, close to new with no flaws to note.", "42": "Black duck active jacket with a quilted lining and black knit trim. Paint splatter across the front and sleeves, with frayed cuffs and waistband and a few small holes.", "43": "Black duck hooded jacket with a grey sherpa lining, zip chest pocket and slash hand pockets. Even fading with light wear at the cuffs and small marks on a sleeve.", "44": "Black duck arctic coat with a black corduroy collar, quilted lining and zip front with a storm flap. Overall fading and light wear, no holes."};
const DROP = [
  [1,"Sandstone Sherpa Mock Neck Vest",49.99,"https://square.link/u/OpUqFfrV"],
  [2,"Bleached Cream Sherpa Duck Vest",49.99,"https://square.link/u/KN5eiJ66"],
  [3,"Tan Cream Sherpa Lined Vest",49.99,"https://square.link/u/Dbs7MoCA"],
  [4,"Tan Quilted Hooded Active Jacket",124.99,"https://square.link/u/sdxEsdIZ"],
  [5,"Sun Faded Thermal Hooded Jacket",149.99,"https://square.link/u/y35SF9K3"],
  [6,"Taupe Snap Pocket Work Jacket",99.99,"https://square.link/u/1kwzSUDh"],
  [7,"Brown Duck Quilted Hooded Jacket",149.99,"https://square.link/u/Y7HnYvvB"],
  [8,"Painter Stained Cream Detroit Jacket",249.99,"https://square.link/u/xpnr681T"],
  [9,"Khaki Collared Canvas Zip Jacket",99.99,"https://square.link/u/Hr19DHRv"],
  [10,"Faded Brown Hooded Active Jacket",124.99,"https://square.link/u/37cdHyNu"],
  [11,"Tan Red Lined Hooded Jacket",124.99,"https://square.link/u/zPwNzWST"],
  [12,"Classic Tan Blanket Detroit Jacket",149.99,"https://square.link/u/JvPpnRtH"],
  [13,"Brown Hooded New Undertag",149.99,"https://square.link/u/xhAJzvvY"],
  [14,"Brown Hoodie Medium Front mark",149.99,"https://square.link/u/aopfTMAd"],
  [15,"Brown Mocha Chocolate Hoodie Jacket Active",149.99,"https://square.link/u/5HFL3nmc"],
  [16,"Brown Cream Sherpa Duck Vest",49.99,"https://square.link/u/vTf8Q2oI"],
  [17,"Dark Brown Grey Sherpa Vest",49.99,"https://square.link/u/FPojWfc7"],
  [18,"Realtree Camo Quilted Hooded Jacket",149.99,"https://square.link/u/IuF59fOz"],
  [19,"Moss Green Sherpa Hood Jacket",149.99,"https://square.link/u/tYvj7gNf"],
  [20,"Olive Cream Sherpa Lined Vest",49.99,"https://square.link/u/TCHJXphW"],
  [21,"Army Green Womens Sherpa Jacket",49.99,"https://square.link/u/t2FtVL8h"],
  [22,"Sage Green Knit Collar Vest",49.99,"https://square.link/u/BgOe53Kq"],
  [23,"Lavender Womens Sherpa Hooded Jacket",149.99,"https://square.link/u/utCtujPM"],
  [24,"Gravel Grey Womens Hooded Duck Jacket",149.99,"https://square.link/u/rRW19Ynj"],
  [25,"Plum Womens Snap Collar Jacket",149.99,"https://square.link/u/1tbOEkVV"],
  [26,"Rust Womens Sherpa Lined vest",49.99,"https://square.link/u/2PHMR5mF"],
  [27,"Raspberry Camo Lined Hooded Jacket",149.99,"https://square.link/u/ID8X1ZDH"],
  /* second batch: prices from "Second batch carhartt pricing for square and website" */
  [28,"Realtree Xtra Camo Hooded Jacket",149.99,"https://square.link/u/uER5KjEC"],
  [29,"Peat Green Snap Front Jacket",149.99,"https://square.link/u/Wb1aRato"],
  [30,"Moss Quilted Hooded Duck Jacket",149.99,"https://square.link/u/2v5YKabj"],
  [31,"Moss Corduroy Collar Chore Coat",124.99,"https://square.link/u/1YCo6kCp"],
  [32,"Army Green Womens Traditional Coat",149.99,"https://square.link/u/IbxL2tSf"],
  [33,"Faded Brown Duck Active Jacket",149.99,"https://square.link/u/L2ASvyKS"],
  [34,"Mocha Sherpa Lined Hooded Jacket",149.99,"https://square.link/u/CvwS3zQp"],
  [35,"Dark Brown Sherpa Hooded Jacket",149.99,"https://square.link/u/OTWRtpgr"],
  [36,"Sandstone Fleece Lined Hooded Jacket",124.99,"https://square.link/u/Orz8Hwci"],
  [37,"Distressed Tan Cuff Active Jacket",149.99,"https://square.link/u/3fumVp09"],
  [38,"Thrashed Cream Patchwork Active Jacket",149.99,"https://square.link/u/8VxZlI2t"],
  [39,"Bleached White Corduroy Collar Coat",149.99,"https://square.link/u/AGqZd8Kg"],
  [40,"Sandstone Sherpa Hooded Snap Jacket",149.99,"https://square.link/u/rOIbdZQa"],
  [41,"Clean Black Quilted Active Jacket",149.99,"https://square.link/u/X1GmNx2D"],
  [42,"Paint Splattered Black Active Jacket",149.99,"https://square.link/u/8PoEqMca"],
  [43,"Black Sherpa Lined Hooded Jacket",149.99,"https://square.link/u/mN3Wwdsa"],
  [44,"Black Corduroy Collar Arctic Coat",149.99,"https://square.link/u/xylGYcXA"]
].map(([n,name,price,payLink])=>({n,name,price,payLink,
  kind:(/vest/i.test(name)||VESTS.includes(n))?"vest":"jacket",
  gender: WOMENS.includes(n) ? "womens" : "mens",
  ...(s=>({size:SIZE_OVERRIDE[n]||s.size, sizeNote:SIZE_OVERRIDE[n]?"":s.note, us:s.us||""}))(WOMENS.includes(n) ? womensSize(MEASURE[n]) : chartSize(MEASURE[n])),
  get status(){ return SOLD.has(n)?"sold":"available"; },
  photos:(DROP_PHOTOS[n]||[]).map(f=>`/img/drop/${f}.jpg`)}));


/* Visit counting: the public page's tracker (track.mjs) listens for these. The owner page has no tracker, so nothing is counted there. */
const emit = ev => { try { window.dispatchEvent(new CustomEvent("mtjc:track", { detail: ev })); } catch {} };
export const jacketName = n => (DROP.find(d=>d.n===Number(n))||{}).name || "";

function buildDrop(){
  const no = n => `No. ${String(n).padStart(3,"0")}`;
  const money = v => typeof v==="number" ? `$${v.toFixed(2)}` : "Price coming";
  let fKind="all", fGen="all", fSize="", view=[], cur=0, shot=0, lastFocus=null;
  const match=(d,z)=>(fKind==="all"||d.kind===fKind)&&(fGen==="all"||d.gender===fGen)&&(!z||d.size===z);
  const present=SIZE_ORDER.filter(z=>DROP.some(d=>d.size===z));
  function renderSizeTabs(){
    const box=$("sizeTabs");
    box.replaceChildren(...["",...present].map(z=>{
      const b=document.createElement("button"); b.type="button"; b.textContent=z||"All";
      const count=DROP.filter(d=>match(d,z)).length;
      b.disabled=!!z && !count; b.title= z ? `${count} piece${count===1?"":"s"} in ${z}` : "All sizes";
      b.setAttribute("aria-pressed",String(fSize===z)); b.setAttribute("aria-label", z?`Size ${z}, ${count} pieces`:"All sizes");
      b.onclick=()=>{ fSize=z; closeSize(); renderGrid(); }; return b;
    }));
    const sb=$("sizeBtn"); sb.firstChild.textContent= fSize?`Size: ${fSize} `:"Size "; sb.classList.toggle("on",!!fSize);
  }
  function openSize(){ $("sizePop").hidden=false; $("sizeBtn").setAttribute("aria-expanded","true"); }
  function closeSize(){ $("sizePop").hidden=true; $("sizeBtn").setAttribute("aria-expanded","false"); }
  $("sizeBtn").onclick=e=>{ e.stopPropagation(); $("sizePop").hidden?openSize():closeSize(); };
  document.addEventListener("click",e=>{ if(!$("sizePop").hidden && !e.target.closest(".sizewrap")) closeSize(); });
  document.addEventListener("keydown",e=>{ if(e.key==="Escape" && !$("sizePop").hidden){ closeSize(); $("sizeBtn").focus(); } });
  document.querySelectorAll("#fitTabs button").forEach(b=>b.onclick=()=>{
    fGen=b.dataset.g; document.querySelectorAll("#fitTabs button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
    if(fSize && !DROP.some(d=>match(d,fSize))) fSize=""; renderGrid(); });

  function placeholder(n){
    const d=document.createElement("div"); d.className="ph-empty";
    const b=document.createElement("span"); b.className="big"; b.textContent=String(n).padStart(3,"0");
    const s=document.createElement("span"); s.className="small"; s.textContent="Photo coming";
    d.append(b,s); return d;
  }
  function fillPhoto(box, item, i, eager){
    box.querySelectorAll("img,.ph-empty").forEach(e=>e.remove());
    const src=item.photos[i];
    if (!src){ box.prepend(placeholder(item.n)); return; }
    const im=document.createElement("img"); im.src=src; im.alt=`${item.name}, photo ${i+1}`; im.decoding="async";
    im.loading = eager ? "eager" : "lazy";
    im.onerror=()=>{ im.remove(); box.prepend(placeholder(item.n)); };
    box.prepend(im);
  }

  function renderGrid(){
    view = DROP.filter(d=>match(d,fSize));
    renderSizeTabs();
    const sold = DROP.filter(d=>d.status==="sold").length;
    $("dropCount").textContent = `${view.length} of ${DROP.length} pieces${sold?` · ${sold} sold`:""}`;
    if(!view.length){ const p=document.createElement("p"); p.className="drop-empty"; p.textContent="Nothing in that size and type. Try another size or switch to All."; $("dropGrid").replaceChildren(p); return; }
    $("dropGrid").replaceChildren(...view.map((d,i)=>{
      const b=document.createElement("button"); b.type="button"; b.className="jk"+(d.status==="sold"?" sold":""); b.dataset.n=d.n;
      b.setAttribute("aria-label",`${OPT.owner?no(d.n)+": ":""}${d.name}, size ${d.size}, ${money(d.price)}${d.status==="sold"?", sold":""}`);
      const ph=document.createElement("div"); ph.className="ph";
      if (OPT.owner){ const t=document.createElement("span"); t.className="tag-no"; t.textContent=no(d.n); ph.append(t); }
      if (d.status==="sold"){ const s=document.createElement("span"); s.className="tag-sold"; s.textContent="Sold"; ph.append(s); }
      fillPhoto(ph,d,0,i<10);
      const m=document.createElement("div"); m.className="meta";
      const nm=document.createElement("span"); nm.className="nm"; nm.textContent=d.name;
      const sub=document.createElement("span"); sub.className="sub";
      const k=document.createElement("span"); k.textContent=(d.gender==="womens"?"Womens":(d.kind==="vest"?"Vest":"Jacket"))+(d.size?` · ${d.size}`:"");
      const pr=document.createElement("b"); pr.textContent=money(d.price);
      sub.append(k,pr); m.append(nm,sub);
      b.append(ph,m); b.onclick=()=>openDv(i); return b;
    }));
    if (fKind==="all" && fGen==="all" && !fSize) placePromos();
  }

  /* group shots placed through the grid (All view only), each in a different format */
  const PROMOS=[
    {after:5, cls:"promo-banner", img:"web3", alt:"Four brown hooded Carhartt jackets piled together",
     eyebrow:"Hooded actives", title:"Brown duck, broken in", text:"Faded browns and mochas with quilted and thermal linings."},
    {after:10, cls:"promo-feature", img:"web4", alt:"Three tan and cream sherpa-lined duck vests",
     eyebrow:"Sherpa vests", title:"Sandstone, tan and bleached cream"},
    {after:16, cls:"promo-wide", img:"web2w", alt:"Olive, dark brown and dark green Carhartt vests laid side by side",
     eyebrow:"Greens and greys", title:"Olive, moss and gravel", text:"Sherpa collars, knit collars and quilted linings, all one of one."},
    {after:22, cls:"promo-tile", img:"web1", alt:"Two dark brown sherpa-lined vests",
     eyebrow:"Dark brown", title:"Chocolate sherpa vests"}
  ];
  function placePromos(){
    const grid=$("dropGrid"), items=[...grid.children];
    PROMOS.slice().reverse().forEach(pm=>{
      const at=items[pm.after]; if(!at) return;
      const el=document.createElement("div"); el.className="promo "+pm.cls;
      const im=document.createElement("img"); im.src=`/img/drop/web/${pm.img}.jpg`; im.alt=pm.alt; im.loading="lazy"; im.decoding="async"; if(pm.pos) im.style.objectPosition=pm.pos;
      const t=document.createElement("div"); t.className="pt";
      const e=document.createElement("span"); e.className="pe"; e.textContent=pm.eyebrow;
      const h=document.createElement("h3"); h.textContent=pm.title; t.append(e,h);
      if(pm.text){ const p=document.createElement("p"); p.textContent=pm.text; t.append(p); }
      if(pm.cls==="promo-split"){ const w=document.createElement("div"); w.className="pimg"; w.append(im); el.append(w,t); } else el.append(im,t);
      grid.insertBefore(el,at);
    });
  }

  function show(i){
    cur=(i+view.length)%view.length; shot=0;
    const d=view[cur];
    $("dvPos").textContent = OPT.owner ? `${no(d.n)} · ${cur+1} of ${view.length}` : `${cur+1} of ${view.length}`;
    $("dvName").textContent=d.name; $("dvPrice").textContent=money(d.price);
    const m=MEASURE[d.n]||[], inch=v=>v?`${String(v).replace(".5","½")}″`:"—";
    $("dvP2p").textContent=inch(m[0]);
    const bl=$("dvBlurb"), dt=DESC[d.n]; bl.hidden=!dt; bl.textContent=dt||"";
    $("dvSize").textContent=d.size||"—";
    const tg=TAGGED[d.n]; $("dvTag").hidden=!tg; $("dvTagVal").textContent=tg||"";
    $("dvSizeNote").textContent = !d.size ? "" : d.gender==="womens" ? `Women's US ${d.us}. Based on our women's size chart. ${d.sizeNote}`.trim() : `Based on our men's size chart. ${d.sizeNote}`.trim();
    $("dvLen").textContent = inch(m[1]);
    const st=$("dvStatus"); st.className="pill dv-status "+d.status; st.textContent=d.status;
    renderShot(); renderAsk(d); renderOwnerSold(d);
    if (!OPT.owner) emit({ e:"open", n:d.n });
    // preload neighbours so swiping feels instant
    [cur+1,cur-1].forEach(j=>{ const x=view[(j+view.length)%view.length]; if(x) new Image().src=x.photos[0]; });
  }
  function renderShot(){
    const d=view[cur], n=d.photos.length;
    fillPhoto($("dvMain"), d, shot, true);
    zs=1; tx=0; ty=0; applyZ(true);
    const multi=n>1;
    $("dvPhotoPrev").hidden=$("dvPhotoNext").hidden=$("dvCount").hidden=!multi;
    $("dvCount").textContent=`Photo ${shot+1} of ${n}`;
    if (multi) new Image().src=d.photos[(shot+1)%n];
  }
  const stepShot = k => ()=>{ const n=view[cur].photos.length; if(n<2) return; shot=(shot+k+n)%n; renderShot(); };
  $("dvPhotoPrev").onclick=stepShot(-1); $("dvPhotoNext").onclick=stepShot(1);
  function renderAsk(d){
    const box=$("dvAsk"); box.replaceChildren();
    if (d.status==="sold"){ const p=document.createElement("p"); p.className="muted"; p.textContent="This one has sold. Keep clicking through, there's more."; box.append(p); return; }
    if (!d.payLink){ const p=document.createElement("p"); p.className="muted"; p.textContent="Checkout opens soon. Reach out if you want first dibs on this one."; box.append(p); return; }
    const a=document.createElement("a"); a.className="cta"; a.href=d.payLink; a.target="_blank"; a.rel="noopener"; a.textContent="I want this jacket";
    a.addEventListener("click",()=>emit({ e:"buy", n:d.n }));
    const p=document.createElement("p"); p.className="muted"; p.textContent="Checkout opens in a new tab. Pay with Apple Pay or card through Square. $9.99 shipping is added at checkout.";
    box.append(a,p);
  }
  function renderOwnerSold(d){
    const on=OPT.owner; $("dvOwner").hidden=!on; if(!on) return;
    const sold=d.status==="sold";
    $("dvSoldBtn").textContent= sold ? "Mark available again" : "Mark sold";
    $("dvSoldMsg").textContent= sold ? "Shoppers see this as sold. The checkout button is hidden." : "";
    $("dvSoldBtn").onclick=async()=>{
      const next=!sold; next?SOLD.add(d.n):SOLD.delete(d.n);
      refreshDrop(); $("dvSoldMsg").textContent="Saving…";
      try{ await OPT.saveSold([...SOLD].sort((a,b)=>a-b)); $("dvSoldMsg").textContent= next?"Marked sold for everyone.":"Back on sale for everyone."; }
      catch(e){ next?SOLD.delete(d.n):SOLD.add(d.n); refreshDrop(); $("dvSoldMsg").textContent="Couldn't save. Check your connection and try again."; }
    };
  }
  // redraw grid and, if open, the current piece (keeps your place)
  function refreshDrop(){ const keep=view[cur]?.n; renderGrid(); if(!$("dv").hidden){ const j=view.findIndex(x=>x.n===keep); if(j>=0){ const sh=shot; show(j); if(sh){ shot=sh; renderShot(); } } } }
  window.__dropRefresh=refreshDrop;
  function openDv(i){ lastFocus=document.activeElement; show(i); $("dv").hidden=false; document.body.style.overflow="hidden"; $("dvClose").focus(); }
  function closeDv(){ $("dv").hidden=true; document.body.style.overflow=""; lastFocus?.focus(); }
  const step = k => ()=>show(cur+k);
  $("dvPrev").onclick=$("dvPrev2").onclick=step(-1);
  $("dvNext").onclick=$("dvNext2").onclick=step(1);
  $("dvClose").onclick=closeDv;
  document.addEventListener("keydown",e=>{ if($("dv").hidden) return;
    if(e.key==="Escape") closeDv(); else if(e.key==="ArrowLeft") show(cur-1); else if(e.key==="ArrowRight") show(cur+1);
    else if(e.key==="ArrowDown"){ e.preventDefault(); stepShot(1)(); } else if(e.key==="ArrowUp"){ e.preventDefault(); stepShot(-1)(); } });
  /* ===== Pinch / double-tap zoom =====
     Phone: pinch to zoom, drag to look around, double-tap to zoom in or out. Swipe changes jacket only when not zoomed.
     Computer: double-click to zoom, drag to look around, trackpad pinch or Ctrl+scroll to zoom. */
  const main=$("dvMain"), MAXZ=4, TAPZ=2.5;
  let zs=1, tx=0, ty=0;
  const zimg=()=>main.querySelector("img");
  function applyZ(anim){
    const r=main.getBoundingClientRect();
    if(zs<=1.01){ zs=1; tx=0; ty=0; }
    tx=Math.min(0,Math.max(r.width-r.width*zs,tx)); ty=Math.min(0,Math.max(r.height-r.height*zs,ty));
    const im=zimg(); if(im){ main.classList.toggle("gesturing",!anim); im.style.transform=`translate(${tx}px,${ty}px) scale(${zs})`; }
    const z=zs>1; main.classList.toggle("zoomed",z); $("dvZoomReset").hidden=!z; $("dvZoomHint").hidden=z;
    main.style.touchAction=z?"none":"pan-y";
  }
  function zoomAt(ns,cx,cy,anim){ // keep the point under (cx,cy) fixed
    const r=main.getBoundingClientRect(), x=cx-r.left, y=cy-r.top;
    ns=Math.min(MAXZ,Math.max(1,ns)); const cxs=(x-tx)/zs, cys=(y-ty)/zs;
    zs=ns; tx=x-cxs*zs; ty=y-cys*zs; applyZ(anim);
  }
  function resetZoom(){ zs=1; tx=0; ty=0; applyZ(true); }
  $("dvZoomReset").onclick=e=>{ e.stopPropagation(); resetZoom(); };
  const onBtn=e=>e.target.closest&&e.target.closest("button");

  // touch: pinch, pan, double-tap, swipe
  let tStart=null, pinch=null, lastTap=0, moved=false;
  const dist=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  const mid=(a,b)=>({x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2});
  main.addEventListener("touchstart",e=>{
    if(onBtn(e)) return;
    moved=false;
    if(e.touches.length===2){ const m=mid(e.touches[0],e.touches[1]); pinch={d:dist(e.touches[0],e.touches[1]),s:zs,m,tx,ty}; tStart=null; }
    else if(e.touches.length===1){ const t=e.touches[0]; tStart={x:t.clientX,y:t.clientY,tx,ty,time:Date.now()}; }
  },{passive:true});
  main.addEventListener("touchmove",e=>{
    if(pinch && e.touches.length===2){
      e.preventDefault(); moved=true;
      const m=mid(e.touches[0],e.touches[1]), r=main.getBoundingClientRect();
      const ns=Math.min(MAXZ,Math.max(1,pinch.s*dist(e.touches[0],e.touches[1])/pinch.d));
      const cx=(pinch.m.x-r.left-pinch.tx)/pinch.s, cy=(pinch.m.y-r.top-pinch.ty)/pinch.s;
      zs=ns; tx=(m.x-r.left)-cx*zs; ty=(m.y-r.top)-cy*zs; applyZ(false);
    } else if(tStart && e.touches.length===1){
      const t=e.touches[0], dx=t.clientX-tStart.x, dy=t.clientY-tStart.y;
      if(Math.abs(dx)>6||Math.abs(dy)>6) moved=true;
      if(zs>1){ e.preventDefault(); tx=tStart.tx+dx; ty=tStart.ty+dy; applyZ(false); }
    }
  },{passive:false});
  main.addEventListener("touchend",e=>{
    if(pinch){ if(e.touches.length<2){ pinch=null; applyZ(true); if(e.touches.length===1){ const t=e.touches[0]; tStart={x:t.clientX,y:t.clientY,tx,ty,time:Date.now()}; } } return; }
    if(!tStart) return;
    const t=e.changedTouches[0], dx=t.clientX-tStart.x, dy=t.clientY-tStart.y;
    if(!moved){ // tap: double-tap toggles zoom
      const now=Date.now();
      if(now-lastTap<300){ lastTap=0; zs>1?resetZoom():zoomAt(TAPZ,t.clientX,t.clientY,true); } else lastTap=now;
    } else if(zs===1 && Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)) show(cur+(dx<0?1:-1));
    applyZ(true); tStart=null;
  });

  // mouse: double-click zoom, drag to pan, ctrl/trackpad-pinch wheel zoom
  let drag=null;
  main.addEventListener("dblclick",e=>{ if(onBtn(e)) return; zs>1?resetZoom():zoomAt(TAPZ,e.clientX,e.clientY,true); });
  main.addEventListener("mousedown",e=>{ if(onBtn(e)||zs===1||e.button!==0) return; e.preventDefault(); drag={x:e.clientX,y:e.clientY,tx,ty}; main.classList.add("gesturing"); });
  window.addEventListener("mousemove",e=>{ if(!drag) return; tx=drag.tx+e.clientX-drag.x; ty=drag.ty+e.clientY-drag.y; applyZ(false); });
  window.addEventListener("mouseup",()=>{ if(drag){ drag=null; applyZ(true); } });
  main.addEventListener("wheel",e=>{ if(!e.ctrlKey && zs===1) return; e.preventDefault(); zoomAt(zs*Math.exp(-e.deltaY*(e.ctrlKey?0.01:0.002)),e.clientX,e.clientY,false); },{passive:false});

  document.querySelectorAll("#dropTabs button").forEach(b=>b.onclick=()=>{
    fKind=b.dataset.f; document.querySelectorAll("#dropTabs button").forEach(x=>x.setAttribute("aria-pressed",String(x===b))); renderGrid(); });
  renderGrid();
}

export function initDrop(mount, opts){
  OPT = { ...OPT, ...opts };
  mount.innerHTML = MARKUP;
  (opts.sold||[]).forEach(n=>SOLD.add(Number(n)));
  if (OPT.owner){
    $("dropEyebrow").textContent = "Carhartt Drop · owner view";
    $("dropSwitch").hidden = false;
    const btn=$("dsBtn");
    const paint=on=>{ btn.setAttribute("aria-checked",String(on)); $("dsTitle").textContent= on?"Live for visitors":"Hidden from visitors";
      $("dsNote").textContent= on?"Everyone visiting your site can see and shop the drop. Flip the switch to hide it again.":"Only you can see the drop. Flip the switch to put it on your public site."; };
    let on=!!opts.isPublic; paint(on);
    btn.onclick=async()=>{ const next=!on; btn.disabled=true; $("dsMsg").textContent="Saving…";
      try{ await OPT.savePublic(next); on=next; paint(on); $("dsMsg").textContent= on?"The drop is now live on your site.":"The drop is hidden from visitors."; }
      catch(e){ $("dsMsg").textContent=e.message||"Couldn't save. Try again."; }
      btn.disabled=false; };
  }
  buildDrop();
  // keep the filter bar just under the sticky owner bar
  const setStick=()=>{ const vb=document.querySelector(".viewbar:not([hidden])"); document.documentElement.style.setProperty("--stick",(vb?vb.offsetHeight:0)+"px"); };
  setStick(); window.addEventListener("resize",setStick);
}
