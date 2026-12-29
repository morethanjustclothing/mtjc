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
    </div>
    <div class="dv-info">
      <span class="pill dv-status" id="dvStatus"></span>
      <h2 id="dvName"></h2>
      <div class="dv-price" id="dvPrice"></div>
      <p class="muted" style="margin-top:-10px">+ $9.99 flat-rate shipping per item, US only</p>
      <div class="dv-ask" id="dvAsk"></div>
      <div class="dv-size"><span class="muted">Size</span><span class="sz" id="dvSize"></span><span class="dv-clr" id="dvColorWrap" hidden><span class="muted">Color</span><span class="sz clr" id="dvColor" role="img" aria-label="Color of this jacket, taken from its photo">&nbsp;</span></span><span class="tag-sz" id="dvTag" hidden><span>Garment tagged size</span><b id="dvTagVal"></b></span><span class="muted" id="dvSizeNote"></span></div>
      <div class="dv-desc">
        <h3>Description</h3>
        <p id="dvBlurb" hidden></p>
        <div class="dv-style" id="dvStyleWrap" hidden><button type="button" class="dv-styleq" id="dvStyleQ" aria-expanded="false" aria-controls="dvStyle">How can I style this?</button><p id="dvStyle" hidden></p></div>
        <div class="dv-meas">
          <div><span>Pit to pit</span><b id="dvP2p"></b></div>
          <div><span>Top to bottom</span><b id="dvLen"></b></div>
        </div>
        <div class="dv-owner" id="dvOwner" hidden>
          <span class="eyebrow">Only you can see this</span>
          <div class="actions"><button class="btn2 small" type="button" id="dvSoldBtn"></button><span class="muted" id="dvSoldMsg" role="status"></span></div>
        </div>
      </div>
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
/* Pieces taken off the public site for now (the owner page still shows them). Remove a number to bring it back. */
const HIDE = [61];
export const SOLD = new Set(); // filled live from the shared store; the owner marks pieces sold in the jacket viewer
/* Photos for each piece, grouped from the CARHARTT DROP folder. The first one is the cover (front flat lay). */
const DROP_PHOTOS = {"1":["001-1","001-2","001-3","001-4","001-5","001-8"],"2":["002-1","002-2","002-3","002-4"],"3":["003-1","003-2","003-3","003-5","003-7","003-8"],"4":["004-1","004-2","004-3","004-4","004-7"],"5":["005-1","005-2","005-3","005-4","005-5","005-8"],"6":["006-1","006-2","006-3","006-6"],"7":["007-1","007-4","007-5","007-6","007-8"],"8":["008-1","008-6","008-7","008-8","008-9","008-10","008-11","008-12","008-13"],"9":["009-1","009-2","009-3","009-4","009-7","009-8"],"10":["010-1","010-4","010-5","010-6r","010-7"],"11":["011-1","011-2","011-3","011-4","011-5","011-6","011-7","011-10","011-11"],"12":["012-5","012-6","012-7"],"13":["013-1","013-4","013-5","013-6","013-7"],"14":["014-1","014-2","014-3","014-4","014-7"],"15":["015-1","015-2","015-4","015-7"],"16":["016-1","016-2","016-3"],"17":["017-1","017-2","017-3","017-4","017-7","017-9"],"18":["018-1","018-3","018-4","018-8","018-9","018-11"],"19":["019-1","019-2","019-3","019-4","019-5"],"20":["020-1","020-5r","020-6","020-7","020-8"],"21":["021-1","021-2","021-3","021-4","021-7"],"22":["022-1","022-2r","022-3","022-6","022-7"],"23":["023-1","023-3","023-4","023-8"],"24":["024-1","024-2","024-3","024-4","024-7"],"25":["025-1","025-2","025-3","025-4","025-5","025-6","025-10"],"26":["026-1","026-4","026-5","026-6","026-7"],"27":["027-2","027-3","027-6"],"28":["028-1","028-2","028-3","028-4"],"29":["029-1","029-2","029-3","029-4","029-5","029-6","029-7"],"30":["030-1","030-2","030-3","030-4","030-5"],"31":["031-1","031-2","031-3"],"32":["032-1","032-2","032-3","032-4"],"33":["033-1","033-2","033-3","033-4","033-5","033-6","033-7","033-8"],"34":["034-1","034-2","034-3","034-4","034-5","034-6","034-7"],"35":["035-1","035-2","035-3","035-4","035-5","035-6"],"36":["036-1","036-2","036-3","036-4","036-5","036-6"],"37":["037-1","037-2","037-3","037-4","037-5","037-6","037-7"],"38":["038-1","038-2","038-3","038-4","038-5","038-6","038-7"],"39":["039-1","039-2","039-3","039-4"],"40":["040-1","040-2","040-3","040-4","040-5","040-6","040-7"],"41":["041-1","041-2","041-3"],"42":["042-1","042-2","042-3","042-4","042-5","042-6","042-7"],"43":["043-1","043-2","043-3","043-4r","043-5","043-6","043-7"],"44":["044-1","044-2","044-3","044-4","044-5","044-6","044-7","044-8"],"45":["045-1","045-2","045-3","045-4"],"46":["046-1","046-2","046-3","046-4","046-5","046-6","046-7"],"47":["047-1","047-2","047-3","047-4","047-5","047-6","047-7"],"48":["048-1","048-2","048-3","048-4","048-5"],"49":["049-1","049-2","049-3","049-4"],"50":["050-1","050-2","050-3","050-4","050-5","050-6"],"51":["051-1","051-2","051-3","051-4"],"52":["052-1","052-2","052-3","052-4"],"53":["053-1","053-2","053-3"],"54":["054-1","054-2","054-3","054-4","054-5"],"55":["055-1","055-2","055-3","055-4","055-5","055-6"],"56":["056-1","056-2","056-3","056-4"],"57":["057-1","057-2","057-3","057-4"],"58":["058-1","058-2","058-3","058-4","058-5","058-6","058-7"],"59":["059-1","059-2","059-3r","059-4"],"60":["060-1","060-2","060-3","060-4","060-5","060-6"],"61":["061-1","061-2","061-3","061-4","061-5","061-6"],"62":["062-1","062-2","062-3","062-4","062-5"],"63":["063-1","063-2","063-3","063-4","063-5","063-6","063-7"],"64":["064-1","064-2","064-3","064-4","064-5"],"65":["065-1","065-2","065-3","065-4"],"66":["066-1","066-2","066-3","066-4","066-5"]};
const WOMENS = [21,23,24,25,26,32,50,52,57];
const SIZE_OVERRIDE = {16:"XL",20:"XS",22:"XXL"}; // sold pieces keep the size they sold as
/* Size printed on the garment's own tag, shown in a small box beside the site size. */
const TAGGED = {28:"2XT",29:"L",30:"L",31:"2XL",32:"Women's XS",33:"LT",34:"XL",35:"L",37:"XL",40:"XL",41:"L",42:"XXL",43:"L Tall",44:"XXL",
  45:"L",46:"XL",47:"XL",49:"2XL",50:"Women's XL",52:"Women's M",56:"L",57:"Women's XL 16/18",58:"L",59:"XL",60:"L",62:"L",63:"XL Tall",64:"XL Tall",65:"XL"};
const VESTS = [21]; // listed as a jacket on the sheet, but it is sleeveless
/* Measurements in inches: [pit to pit, top to bottom].
   Top to bottom is the back measurement. Front measurements were removed (owner, Dec 1). */
const MEASURE = {1:[26,26],2:[22,24],3:[24,27],4:[24.5,26.5],5:[24.5,26],6:[21,27],7:[24.5,26.5],8:[26,25],
  9:[22,26.5],10:[25,26],11:[22,23.5],12:[24,24.5],13:[29,28],14:[24.5,26],15:[32,27],16:[25.5,26.5],
  17:[26.5,26.5],18:[29.5,28.5],19:[28,31],20:[20,26.5],21:[18.5,26],22:[27,28],23:[25.5,26],
  24:[22,25],25:[25,25.5],26:[20,26],27:[24,27.5],
  /* second batch, re-measured by the owner (Nov 29) */
  28:[29,29],29:[25,30.5],30:[24,27.5],31:[29,34],32:[19,28],33:[26.5,29.5],34:[27,30.5],35:[25.5,28],
  36:[24,31.5],37:[28,28],38:[26,27],39:[25,29],40:[28,29],41:[25,27],42:[28.5,28],43:[25,30],44:[29,30],
  /* third batch, from the Checkout Links sheet (Dec 1) */
  45:[22.5,26],46:[26.5,29],47:[25,29],48:[24.5,26.5],49:[29.5,28],50:[23.5,28],51:[24,26],52:[22,25],53:[24,26],54:[26,27],55:[26.5,26.5],56:[25,29.5],57:[25,27.5],58:[27,29.5],59:[26.5,31],60:[25.5,31],61:[30,30.5],62:[25,30],63:[28,28.5],64:[27,29.5],65:[27,29],66:[29,29]};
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
/* Short description and flaws, shown under Description (second and third batch). */
const DESC = {"1": "Duck vest with a sherpa-lined mock neck collar and body. Dark grease marks on the chest and pockets, with fraying along the hem and front edges.", "2": "V-neck duck vest with a sherpa lining. Heavily worn, with staining toward the hem, spatter and water marks on the back, and fraying at the back neckline and armholes.", "3": "V-neck duck vest made in the USA, with a full sherpa lining. Soft, even fading and a few light spots on the chest, with the sherpa still full and clean.", "4": "Duck active jacket with a quilted lining, lined drawstring hood. Slight scuffs on one sleeve. A paper clip replacement for the zipper pull.", "5": "Made in USA duck hooded jacket with a thermal-knit lining. Heavily sun-faded, especially the sleeves, with rust spots and small holes on one sleeve and fraying at the hood edge, front edges and cuffs.", "6": "Snap-flap chest pockets, concealed zipper hand pockets, a quilted lining and knit inner cuffs. Very clean with no flaws to note.", "7": "Duck active jacket with a quilted lining and waistband. Overall fading, a dark stain on the front pocket, small paint spots on one sleeve and small holes at one cuff.", "8": "Detroit jacket with a corduroy collar, blanket lining, zip chest pocket, and snap cuffs. Heavily worn, with dark paint and grime staining, large holes on both sleeves and frayed pockets and hem.", "9": "Cloth zip jacket with snap cuffs and a soft lining. Clean overall with a couple of small spots on the back.", "10": "Flame-resistant duck active jacket made in the USA, with a quilted lining, hood, front zipper flap, knit cuffs and waistband. Even fading, marks on the front and back and a small dark spot by one pocket.", "11": "Arctic coat with a corduroy collar, quilted lining, detachable hood with its own quilted lining, storm flap, back button adjustments. Frayed cuffs with holes, a worn hem, and staining and fading on the front.", "12": "Detroit jacket with a corduroy collar, striped blanket lining, zip chest pocket, snap cuffs and back adjuster tabs. Light marks on the lower front and sleeves and a few marks on the back.", "13": "Duck active jacket with a quilted lining, drawstring hood, inside zip pocket and knit cuffs and waistband. Clean, with light scuffing and a few marks on the front.", "14": "Duck active jacket with a quilted lining, drawstring hood and knit cuffs and waistband. A small mark on the chest and light wear along the seams and cuffs.", "15": "Duck active jacket with a quilted lining, drawstring hood and knit cuffs and waistband. Clean overall with a few small pale spots on the back.", "16": "V-neck duck vest with a sherpa lining. Soft fading, a few light spots and small snag marks above one pocket.", "17": "V-neck duck vest with a full sherpa lining. Clean with even fading; two small loose threads at the back neckline.", "18": "Duck active jacket made in the USA, with a quilted lining, drawstring hood, inside zip pocket and knit cuffs and waistband. Very clean, close to new with no flaws to note.", "19": "Duck jacket with a sherpa-lined body, vertical zip chest pocket, front pockets and knit inner cuffs. Pale paint and plaster marks across the chest and front, with light spots on the pockets.", "20": "Duck vest with a sherpa-lined body, vertical zip chest pocket and a curved hem. Clean with light, even fading.", "21": "Women's duck vest with a fleece-lined body, vertical zip chest pocket and a shaped back. Soft fading, light marks around the collar and front and a small mark low on the back.", "22": "Duck vest made in the USA, with a knit collar and quilted lining. Staining down the front along the zipper and on one pocket, plus a few small spots.", "23": "Women's duck hooded jacket with a sherpa-lined hood and body, drawstring hood and zip chest pocket. Light, even fading and a small pale spot near the chest patch.", "24": "Women's duck hooded jacket with a sherpa-lined hood and body, drawstring hood, zip chest pocket and knit inner cuffs. A mark on one sleeve and light overall wear.", "25": "Women's Full Swing duck jacket with a sherpa lining, vertical zip chest pocket, vertical hand pockets, knit inner cuffs and a drawcord hem. Clean with light, even fading.", "26": "Women's duck vest with a sherpa-lined body, vertical zip chest pocket and a shaped back.", "27": "Duck active jacket with a camo-print lined hood and body, drawstring hood, front pocket and knit cuffs and waistband. Very clean with no flaws to note.", "28": "Realtree Xtra camo duck active jacket with a black quilted lining, hood and black knit cuffs and waistband. Clean overall with light, even wear and no holes or stains to note.", "29": "Moss green washed duck snap-front jacket with a fleece-lined collar, flap chest pockets and a curved hand pocket. Light fading and soft wear at the cuffs and edges, no holes.", "30": "Green duck hooded jacket with a gray hint and a black quilted lining. Shows dark marks and staining across the front and sleeves, with light fraying at a cuff. Sweet honeycomb details.", "31": "Green chore coat with a brown corduroy collar, plaid blanket lining, four snap pockets and a zip chest pocket. Even fading and light wear at the collar and edges, no holes.", "32": "Army green women's traditional coat with a black quilted lining, hook-and-loop storm flap and flap chest pockets. Very clean with only light wear.", "33": "Faded brown duck active jacket with a black quilted lining and brown knit cuffs and waistband. Sun fading across the back and shoulders and a few small spots on one sleeve.", "34": "Mocha duck hooded jacket with a cream sherpa lining, snap front and flap chest pockets. Clean with light wear and only faint marks.", "35": "Dark brown duck hooded jacket with a cream sherpa lining and snap flap chest pockets. One small mark on the lower back, otherwise clean with light wear.", "36": "Sandstone duck hooded jacket with a grey fleece lining, zip chest pocket and brown knit inner cuffs. Light staining on the front, overall fading and wear at the cuffs.", "37": "Tan duck active jacket with a black quilted lining and brown knit trim. Both cuffs are blown out and frayed, with small holes on the sleeves and light staining.", "38": "Bleached cream duck active jacket with a black quilted lining and brown knit trim, heavily broken in. Torn up front panel, frayed cuffs and stains on the chest and sleeves.", "39": "Bleached white duck traditional coat with a tan corduroy collar and a black quilted lining. Heavy bleaching throughout, frayed cuffs and worn pocket edges with small holes. Interior is tearing.", "40": "Sandstone duck hooded snap jacket with a black sherpa lining, flap chest pockets and knit inner cuffs. One cuff is blown out, the hand pockets are frayed and there is a white paint mark on a sleeve. Snap front, no zipper.", "41": "Black duck active jacket with a black quilted lining and knit cuffs and waistband. Very clean, close to new with no flaws to note.", "42": "Black duck active jacket with a quilted lining and black knit trim. Paint splatter across the front and sleeves, with frayed cuffs and waistband and a few small holes.", "43": "Black duck hooded jacket with a grey sherpa lining and a zip chest pocket. Even fading with light wear at the cuffs and small marks on a sleeve.", "44": "Black duck arctic coat with a black corduroy collar, quilted lining and a storm flap. Overall fading and light wear, hole on back shoulder. Inside hip adjuster cord.", "45": "Tan duck vest with a brown knit collar and black quilted lining. Light marks on the front pockets and soft, even fading, no holes.", "46": "Dark brown duck vest with a cream sherpa lining and collar, and chest pocket. White paint splatter across the front and a few spots on the back.", "47": "Washed black duck vest with a mock neck collar, zip hand pockets and a skull zipper pull. Even fading with a few small light spots on the chest.", "48": "Gravel grey duck hooded vest with a black fleece lining. Heavily worn with a small hole and an oil stain on the front, overall fading and fraying at the hem.", "49": "Gravel grey washed duck active jacket with a black quilted lining, hood and knit cuffs and waistband. Very clean with only light wear.", "50": "Faded plum duck women's hooded jacket with a sherpa-lined body and hood, snap front over a zipper and snap cuffs. Light, even fading with no holes or stains to note. Has a grayish tone.", "51": "Black duck active jacket made in the USA, with a quilted fleece lining, hood and black knit cuffs and waistband. Even fading with light wear and a few faint marks on the front.", "52": "Black duck women's active jacket with a quilted lining, hood and knit cuffs and waistband. Light fading and could pass as a mens jacket for a smaller size.", "53": "Black faded active jacket with a quilted lining, hood and knit cuffs and waistband. Light paint specks, a small red mark on the right side and light wear at the cuffs.", "54": "Black faded active jacket made in the USA, with a quilted lining, hood and knit trim. White paint flecks on the front and light wear at the hem.", "55": "Black duck active jacket with a quilted lining, hood and a red embroidered script logo on the chest. Heavy white paint splatter across the front and sleeves, a frayed cuff and a small hole on one sleeve.", "56": "Black washed duck utility jacket with a grey sherpa lining and hood, snap front over a zipper, snap flap chest pockets. Very clean with only light wear.", "57": "Faded black duck women's hooded jacket, size 16/18, with a cream sherpa lining and a zip chest pocket. Even fading with light wear at the cuffs and hem.", "58": "Black duck jacket with a black corduroy collar, black sherpa lining, zip chest pocket and underarm gussets. Light wear on the sleeves and shoulders.", "59": "Black duck arctic coat with a black corduroy collar, quilted lining and a velcro flap over the zipper track. Clean with light wear.", "60": "Black duck traditional coat with a black corduroy collar, quilted lining, snap flap chest pockets and a snap flap over the zipper track. Clean with light wear.", "61": "Black duck coat with a tan corduroy collar, quilted lining and an embroidered script logo on the chest. White scuff marks on the front and worn, frayed cuffs.", "62": "Faded black duck arctic coat with a black corduroy collar, quilted lining and Montana Signworks embroidered on the chest. Heavy fading throughout, paint specks on the back and worn cuffs.", "63": "Black duck active jacket with gnarly sun-fade. Quilted lining, hood and knit cuffs and waistband. Small tears near the elbow and shoulder seam and a frayed cuff.", "64": "Black duck active jacket in a tall fit, made in the USA, with a quilted lining, hood and knit cuffs and waistband. Light fading and wear, no holes to note.", "65": "Black duck active jacket with a quilted lining, hood, zip chest pocket and knit cuffs and waistband. Very clean with only light wear. Lightweight style jacket.", "66": "Black duck active jacket with gnarly sun-fade. Sweet honeycombs. A quilted lining, hood and knit cuffs and waistband. Marks and light paint spots across the front and sleeves, with wear at the cuffs. There is no zipper pull tab on the jacket."};
/* Styling line for every piece, shown when a shopper taps "How can I style this?" under the description. */
const STYLE_NOTE = {"1": "Layer it over a thermal or hoodie with straight-leg denim and boots for cold mornings in the shop or nights around the fire pit.", "2": "Its beat-up character looks best with a plain heavyweight tee or flannel and worn-in work pants for a true workwear fit.", "3": "Throw it over a flannel or hoodie with carpenter pants for weekend errands, tailgates or chilly fall days.", "4": "Wear it zipped over a hoodie during cold-weather errands.", "5": "White tee and baggy jeans for an easy every-day choice.", "6": "Wear it over a crewneck or flannel with chinos or denim, clean enough for a dinner out and tough enough for a day of work.", "7": "Pair it with a hoodie underneath and work pants or loose denim for an easy everyday layer that's ready for yard or shop work.", "8": "A standout piece for the distressed look: wear it with a simple tee, baggy denim and boots and let the wear do the talking.", "9": "Light enough for spring and fall, it pairs well with a tee or button-down and chinos for work, a dinner out or weekend plans.", "10": "Built for real work, it pairs naturally with a thermal, work pants and boots, and looks just as right over a hoodie on cold days around town.", "11": "One of the warmest pieces here: wear it over a hoodie or heavy flannel.", "12": "The classic: wear it with a plain tee, straight-leg denim and boots, or over a hoodie for a layered look on cold days.", "13": "An easy everyday layer over a hoodie or crewneck. Pairable with earth tone layers.", "14": "Zip it over a hoodie with carpenter pants and boots. Pairable with any earth toned layer.", "15": "Wear it over a flannel or hoodie with relaxed denim for weekend errands, tailgates or cold evenings out.", "16": "Layer it over a hoodie or flannel with work pants for fall days outside, or over a crewneck for an easy weekend look.", "17": "Pair it with a thermal or button-down and denim for warmth without bulk on hikes or to run an errand.", "18": "A natural for hunting season or cabin weekends, it also pairs well with a plain hoodie and loose denim for everyday wear.", "19": "Its warm lining makes it a go-to over a tee or thermal with work pants and boots for job sites, bonfires or winter errands.", "20": "Layer it over a fitted long-sleeve or sweater with straight jeans for fall walks, farm visits or coffee runs.", "21": "Wear it over a flannel or knit sweater with jeans and boots for orchard trips, hikes or an easy everyday layer.", "22": "The classic work vest: layer it over a hoodie or thermal with work pants for cold shifts, yard work or weekend projects.", "23": "Pair it with a cozy knit or hoodie and straight-leg jeans for fall weekends, bonfires or everyday errands.", "24": "Wear it over a sweatshirt with leggings or jeans and boots for cold mornings, walks with the dog or trips to the market.", "25": "Cinch the hem over leggings or slim jeans with a knit underneath for a fitted look that works for errands, hikes or weekend trips.", "26": "Throw it over a long-sleeve tee or flannel with jeans for fall festivals, or everyday layering.", "27": "Wear it over a hoodie with jeans or leggings for game days, cabin weekends or cold evenings out.", "28": "Let the camo lead: a plain black hoodie and loose denim keep it easy for everyday wear.", "29": "Wear it over a crewneck or flannel with denim. Pairable with earth tone layers.", "30": "Throw it on over a hoodie with work pants and boots for a lived-in, everyday look.", "31": "A chore coat for every season: over a tee or knit with chinos or straight-leg denim.", "32": "Wear it over a sweater with jeans and boots for cold days around town.", "33": "Zip it over a hoodie with carpenter pants and boots. Pairable with any earth toned layer.", "34": "A warm everyday layer over a tee or thermal with relaxed denim.", "35": "Wear it over a crewneck with loose denim for cold evenings out. Pairable with earth tones.", "36": "Layer it over a hoodie with work pants or loose denim for cool fall days.", "37": "Lean into the wear with a white tee, denim and boots.", "38": "A statement piece: keep the rest simple with a plain tee and loose denim.", "39": "Let the wear do the talking over a plain hoodie with baggy jeans and boots.", "40": "Wear it over a thermal or hoodie with work pants for cold mornings outside.", "41": "Clean and easy to style: over a grey hoodie with black or blue denim.", "42": "Pair it with a plain tee and loose denim and let the paint splatter stand out.", "43": "A warm everyday layer over a hoodie or crewneck with any denim.", "44": "One of the warmest pieces here: wear it over a hoodie or heavy flannel.", "45": "Layer it over a hoodie or flannel. Pairable with earth tone layers.", "46": "Throw it over a thermal or hoodie with work pants for a true workwear look.", "47": "Layer it over a long-sleeve tee or hoodie with black or grey denim.", "48": "Wear it over a hoodie with baggy jeans for a worn-in, everyday look.", "49": "Zip it over a white or black hoodie with straight-leg denim for an easy everyday fit.", "50": "Wear it over a knit or sweatshirt with jeans or leggings for cold days out.", "51": "A classic over any hoodie or crewneck with blue or black denim.", "52": "Wear it over a hoodie with leggings or straight jeans for everyday errands.", "53": "Wear it over a grey hoodie with light-wash denim to play up the fade.", "54": "Pair it with a white tee and work pants for a classic workwear fit.", "55": "Keep it simple with a plain tee and loose denim and let the red script stand out.", "56": "Wear it over a crewneck or flannel with straight-leg denim for a dinner out or a day of work.", "57": "A warm everyday layer over a tee or thermal with relaxed denim and boots.", "58": "Wear it over a hoodie or flannel with black denim and boots.", "59": "Built for winter: wear it over a hoodie or heavy flannel with work pants and boots.", "60": "Wear it over a crewneck or flannel with straight-leg denim for cold days around town.", "61": "Wear it over a hoodie with loose denim; the tan collar pairs well with earth tone layers.", "62": "A heavy winter layer over a hoodie with baggy denim and boots.", "63": "Wear it over a white tee or grey hoodie with loose denim to show off the fade.", "64": "Zip it over a hoodie with carpenter pants and boots for a classic workwear fit.", "65": "Clean enough for a night out over a crewneck with black or blue denim.", "66": "An easy everyday layer over a hoodie with relaxed denim and boots."};
/* Color of each piece, picked straight from its first photo (camo pieces show a small cut of the fabric). Shown as a swatch beside the size. */
const COLOR = {"1": "#b79373", "2": "#ccbfb0", "3": "#ba9474", "4": "#bf9c79", "5": "#a99682", "6": "#8f7c6f", "7": "#9e6c4a", "8": "#c0a88f", "9": "#b9ac9c", "10": "#ab7e62", "11": "#ab8b6c", "12": "#aa784d", "13": "#614f50", "14": "#886b66", "15": "#654f4e", "16": "#5c3f40", "17": "#4e2f29", "18": "/img/drop/swatch-018.jpg", "19": "#736c5e", "20": "#675d59", "21": "#706857", "22": "#5d584d", "23": "#68658a", "24": "#7a6d6c", "25": "#623d4a", "26": "#a3483e", "27": "#c23d4f", "28": "/img/drop/swatch-028.jpg", "29": "#50514a", "30": "#665f4f", "31": "#5f5e50", "32": "#6e6957", "33": "#866849", "34": "#74695c", "35": "#484038", "36": "#bfa483", "37": "#ae9e85", "38": "#a9967e", "39": "#b3ab9a", "40": "#97876f", "41": "#2d3235", "42": "#424541", "43": "#3c4040", "44": "#444547", "45": "#bda684", "46": "#564e46", "47": "#4e4e4e", "48": "#6d6b68", "49": "#6f6b68", "50": "#615a61", "51": "#3f454a", "52": "#444444", "53": "#363d45", "54": "#404549", "55": "#343635", "56": "#343634", "57": "#444345", "58": "#4d4945", "59": "#3c4040", "60": "#595957", "61": "#424340", "62": "#555353", "63": "#464845", "64": "#585449", "65": "#4a4a48", "66": "#4c4e4d"};
export const DROP = [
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
  [29,"Moss Green Snap Front Jacket",149.99,"https://square.link/u/Wb1aRato"],
  [30,"Green Quilted Hooded Duck Jacket",149.99,"https://square.link/u/2v5YKabj"],
  [31,"Green Corduroy Collar Chore Coat",124.99,"https://square.link/u/1YCo6kCp"],
  [32,"Army Green Womens Traditional Coat",149.99,"https://square.link/u/IbxL2tSf"],
  [33,"Faded Brown Duck Active Jacket",149.99,"https://square.link/u/L2ASvyKS"],
  [34,"Mocha Sherpa Lined Hooded Jacket",149.99,"https://square.link/u/CvwS3zQp"],
  [35,"Dark Brown Sherpa Hooded Jacket",149.99,"https://square.link/u/OTWRtpgr"],
  [36,"Sandstone Fleece Lined Hooded Jacket",124.99,"https://square.link/u/Orz8Hwci"],
  [37,"Distressed Tan Cuff Active Jacket",149.99,"https://square.link/u/3fumVp09"],
  [38,"Thrashed Cream Patchwork Active Jacket",149.99,"https://square.link/u/8VxZlI2t"],
  [39,"Bleached White Corduroy Collar Coat",149.99,"https://square.link/u/AGqZd8Kg"],
  [40,"Sandstone Sherpa Hooded Snap Jacket",149.99,"https://square.link/u/rOIbdZQa"],
  /* 045 and 046 shown in the spot where 041 and 042 used to sit, with 048-050 after the tan vest, all above the black-jackets banner; numbers unchanged */
  [45,"Tan Knit Collar Quilted Duck Vest",49.99,"https://square.link/u/Ue1MVk6G"],
  [48,"Distressed Gravel Hooded Duck Vest",29.99,"https://square.link/u/qCDdhyfz"],
  [49,"Clean Gravel Grey Hooded Active Jacket",149.99,"https://square.link/u/YYEWMHu6"],
  [50,"Faded Plum Womens Sherpa Hooded Jacket",149.99,"https://square.link/u/bBYmumI3"],
  [46,"Paint Splattered Brown Sherpa Vest",49.99,"https://square.link/u/dQ6sALLz"],
  [41,"Clean Black Quilted Active Jacket",149.99,"https://square.link/u/X1GmNx2D"],
  [42,"Paint Splattered Black Active Jacket",149.99,"https://square.link/u/8PoEqMca"],
  [43,"Black Sherpa Lined Hooded Jacket",149.99,"https://square.link/u/mN3Wwdsa"],
  [44,"Black Corduroy Collar Arctic Coat",149.99,"https://square.link/u/xylGYcXA"],
  /* third batch: prices and Square links from the Checkout Links sheet (Dec 1). 045 and 046 are listed above, before 041, so they show in that spot. */
  [47,"Washed Black Mock Neck Vest",49.99,"https://square.link/u/erhKbrW0"],
  [51,"Made In USA Black Active Jacket",149.99,"https://square.link/u/NpyhANuf"],
  [52,"Black Womens Hooded Active Jacket",149.99,"https://square.link/u/IwTLOJO6"],
  [53,"Faded Blue Black Active Jacket",149.99,"https://square.link/u/DiagoyPq"],
  [54,"Paint Flecked Black Active Jacket",149.99,"https://square.link/u/KgkjDaX2"],
  [55,"Red Script Paint Splattered Active Jacket",149.99,"https://square.link/u/1bi97YU8"],
  [56,"Black Sherpa Lined Utility Jacket",149.99,"https://square.link/u/diVm1lot"],
  [57,"Faded Black Womens Sherpa Hooded Jacket",149.99,"https://square.link/u/wqgt0XOR"],
  [58,"Black Corduroy Collar Sherpa Lined Jacket",149.99,"https://square.link/u/37VtUQ2r"],
  [59,"Clean Black Arctic Traditional Coat",149.99,"https://square.link/u/0Ny6BDbd"],
  [60,"Black Relaxed Fit Traditional Coat",149.99,"https://square.link/u/2uVjHYBq"],
  [61,"Black Tan Corduroy Collar Coat",149.99,"https://square.link/u/OX0fDpJZ"],
  [62,"Montana Signworks Faded Arctic Coat",124.99,"https://square.link/u/qqhuGPjC"],
  [63,"Sun Faded Black Hooded Active Jacket",149.99,"https://square.link/u/eqWzgVox"],
  [64,"Tall Black Quilted Active Jacket",149.99,"https://square.link/u/1AKq0A3I"],
  [65,"Clean Black Zip Pocket Active Jacket",124.99,"https://square.link/u/uOdw5yHx"],
  [66,"Worn In Black Hooded Active Jacket",99.99,"https://square.link/u/YKJdAwl6"]
].map(([n,name,price,payLink])=>({n,name,price,payLink,
  kind:(/vest/i.test(name)||VESTS.includes(n))?"vest":"jacket",
  gender: WOMENS.includes(n) ? "womens" : "mens",
  ...(s=>({size:SIZE_OVERRIDE[n]||s.size, sizeNote:SIZE_OVERRIDE[n]?"":s.note, us:s.us||""}))(WOMENS.includes(n) ? womensSize(MEASURE[n]) : chartSize(MEASURE[n])),
  get status(){ return SOLD.has(n)?"sold":"available"; },
  photos:(DROP_PHOTOS[n]||[]).map(f=>`/img/drop/${f}.jpg`)}));


/* Visit counting: the public page's tracker (track.mjs) listens for these. The owner page has no tracker, so nothing is counted there. */
const emit = ev => { try { window.dispatchEvent(new CustomEvent("mtjc:track", { detail: ev })); } catch {} };
export const jacketName = n => (DROP.find(d=>d.n===Number(n))||{}).name || "";

/* Closes the jacket viewer if it is open (used by the cart). */
export const closeViewer = () => { const x=$("dv"); if(x && !x.hidden) $("dvClose").click(); };

function buildDrop(){
  const no = n => `No. ${String(n).padStart(3,"0")}`;
  const money = v => typeof v==="number" ? `$${v.toFixed(2)}` : "Price coming";
  let fKind="all", fGen="all", fSize="", view=[], cur=0, shot=0, lastFocus=null;
  const shown=d=>OPT.owner||!HIDE.includes(d.n);
  const match=(d,z)=>shown(d)&&(fKind==="all"||d.kind===fKind)&&(fGen==="all"||d.gender===fGen)&&(!z||d.size===z);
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
    document.querySelectorAll(".drop-split").forEach(x=>x.remove()); // banner + second grid from the last All view
    view = DROP.filter(d=>match(d,fSize));
    renderSizeTabs();
    const sold = DROP.filter(d=>shown(d)&&d.status==="sold").length;
    $("dropCount").textContent = `${view.length} of ${DROP.filter(shown).length} pieces${sold?` · ${sold} sold`:""}`;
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
      b.append(ph,m); b.onclick=()=>openDv(i);
      if(!OPT.cart) return b;
      const w=document.createElement("div"); w.className="rk-cell"; w.dataset.n=d.n; w.append(b); // new look: a cart button under each card
      if(d.status!=="sold") w.append(OPT.cart.button(d.n,wantText(d),"rk-add"));
      return w;
    }));
    if (fKind==="all" && fGen==="all" && !fSize) placePromos();
  }

  /* New look: two rows that slide, with a big "Browse more" button that opens the full grid and its filters. */
  const wantText=d=>`I want this ${d.kind}`;
  function buildSlide(){
    const sec=$("drop"), ROW=20; sec.classList.add("rk-slide");
    $("dropEyebrow").textContent=$("dropCount").textContent.replace(/^.* of /,"");
    const nav=document.createElement("div"); nav.className="rk-carnav";
    const cars=document.createElement("div"); cars.className="rk-cars"; cars.append(...[...$("dropGrid").querySelectorAll(".rk-cell")].slice(0,ROW).map(cell=>{
      const n=Number(cell.dataset.n), c=cell.cloneNode(true); const d=DROP.find(x=>x.n===n);
      c.querySelector(".jk").onclick=()=>openDv(view.findIndex(x=>x.n===n));
      const old=c.querySelector(".rk-add"); if(old) old.replaceWith(OPT.cart.button(n,wantText(d),"rk-add"));
      return c; }));
    [["‹",-1,"Slide back"],["›",1,"Slide forward"]].forEach(([t,k,l])=>{ const b=document.createElement("button"); b.type="button"; b.textContent=t; b.setAttribute("aria-label",l);
      b.onclick=()=>cars.scrollBy({left:k*cars.clientWidth*.85,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}); nav.append(b); });
    sec.querySelector(".drop-head").append(nav); $("dropBar").before(cars);
    const more=document.createElement("button"); more.type="button"; more.className="rk-more"; more.textContent="Browse more"; more.setAttribute("aria-expanded","false");
    more.onclick=()=>{ const open=sec.classList.toggle("rk-full"); more.textContent=open?"Show less":"Browse more"; more.setAttribute("aria-expanded",String(open));
      if(!open){ fKind=fGen="all"; fSize=""; document.querySelectorAll("#dropTabs button,#fitTabs button").forEach(x=>x.setAttribute("aria-pressed",String((x.dataset.f||x.dataset.g)==="all"))); renderGrid(); }
      sec.scrollIntoView({block:"start"}); };
    sec.querySelector(".wrap").append(more);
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
     eyebrow:"Dark brown", title:"Chocolate sherpa vests"},
    /* Banner right before the black jackets. before: the jacket number it sits in front of.
       split: the grid ends here and starts again below, so no black jacket can slip above it. */
    {before:41, split:true, cls:"promo-wide", img:"web5", alt:"Three black Carhartt pieces laid together: a duck vest, a corduroy-collar coat and a sherpa-lined hooded jacket",
     title:"Actives, sherpas, and arctic coats"}
  ];
  function placePromos(){
    const grid=$("dropGrid"), items=[...grid.children];
    PROMOS.slice().reverse().forEach(pm=>{
      const at=pm.before ? items.find(x=>x.dataset && x.dataset.n===String(pm.before)) : items[pm.after]; if(!at) return;
      const el=document.createElement("div"); el.className="promo "+pm.cls+(pm.img?"":" promo-ph");
      const im=document.createElement("img"); if(pm.img){ im.src=`/img/drop/web/${pm.img}.jpg`; im.alt=pm.alt||""; im.loading="lazy"; im.decoding="async"; if(pm.pos) im.style.objectPosition=pm.pos; }
      const t=document.createElement("div"); t.className="pt";
      const e=document.createElement("span"); e.className="pe"; e.textContent=pm.eyebrow;
      const h=document.createElement("h3"); h.textContent=pm.title; if(pm.eyebrow) t.append(e); t.append(h);
      if(pm.text){ const p=document.createElement("p"); p.textContent=pm.text; t.append(p); }
      if(!pm.img){ if(OPT.owner){ const tg=document.createElement("span"); tg.className="promo-phtag"; tg.textContent="Placeholder · add a photo"; el.append(tg); } el.append(t); }
      else if(pm.cls==="promo-split"){ const w=document.createElement("div"); w.className="pimg"; w.append(im); el.append(w,t); } else el.append(im,t);
      if(pm.split){
        const g2=document.createElement("div"); g2.className="drop-grid drop-split";
        let x=at; while(x){ const nx=x.nextSibling; g2.append(x); x=nx; }
        el.classList.add("drop-split"); grid.after(el,g2);
      } else grid.insertBefore(el,at);
    });
  }

  function show(i){
    cur=(i+view.length)%view.length; shot=0;
    const d=view[cur];
    $("dvPos").textContent = OPT.owner ? `${no(d.n)} · ${cur+1} of ${view.length}` : `${cur+1} of ${view.length}`;
    $("dvName").textContent=d.name; $("dvPrice").textContent=money(d.price);
    const m=MEASURE[d.n]||[], inch=v=>v?`${String(v).replace(".5","½")}″`:"—";
    $("dvP2p").textContent=inch(m[0]);
    const bl=$("dvBlurb"), dt=DESC[d.n]||""; bl.hidden=!dt; bl.textContent=dt;
    const sn=STYLE_NOTE[d.n]||"", sp=$("dvStyle"); $("dvStyleWrap").hidden=!sn; sp.textContent=sn; sp.hidden=true; $("dvStyleQ").setAttribute("aria-expanded","false");
    const cl=COLOR[d.n]||""; $("dvColorWrap").hidden=!cl; $("dvColor").style.background = !cl ? "" : cl.startsWith("#") ? cl : `center/cover url(${cl})`;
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
    if (OPT.cart){ box.append(OPT.cart.button(d.n,wantText(d),"cta")); return; }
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
      try{ await OPT.saveSold([...SOLD].sort((a,b)=>a-b), { n:d.n, sold:next }); $("dvSoldMsg").textContent= next?"Marked sold for everyone.":"Back on sale for everyone."; }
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
  $("dvStyleQ").onclick=()=>{ const sp=$("dvStyle"), open=sp.hidden; sp.hidden=!open; $("dvStyleQ").setAttribute("aria-expanded",String(open)); };
  $("dvNext").onclick=$("dvNext2").onclick=step(1);
  $("dvClose").onclick=closeDv;
  document.addEventListener("keydown",e=>{ if($("dv").hidden) return;
    if(e.key==="Escape") closeDv(); else if(e.key==="ArrowLeft") show(cur-1); else if(e.key==="ArrowRight") show(cur+1);
    else if(e.key==="ArrowDown"){ e.preventDefault(); stepShot(1)(); } else if(e.key==="ArrowUp"){ e.preventDefault(); stepShot(-1)(); } });
  /* ===== Pinch / double-tap zoom =====
     Phone: pinch to zoom, drag to look around, double-tap to zoom in or out. When not zoomed, swipe left or right to flip
     through the photos (the photo follows your finger and flies off, Tinder style); after the last photo it loops back to the first.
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

  // swipe cards: the photo follows the finger, then flies off and the next one slides in
  let flinging=false;
  function dragCard(dx){
    const im=zimg(); if(!im) return;
    main.classList.add("gesturing");
    im.style.transformOrigin="50% 100%";
    im.style.transform=`translateX(${dx}px) rotate(${Math.max(-14,Math.min(14,dx/18))}deg)`;
    im.style.opacity=String(Math.max(.55,1-Math.abs(dx)/((main.clientWidth||300)*1.6)));
  }
  function settleCard(){
    const im=zimg(); main.classList.remove("gesturing"); if(!im) return;
    im.style.transition="transform .22s ease, opacity .22s ease";
    im.style.transform="translateX(0) rotate(0deg)"; im.style.opacity="1";
    setTimeout(()=>{ im.style.transition=""; im.style.transformOrigin=""; im.style.opacity=""; applyZ(true); },230);
  }
  function advance(k){ // k=1 next photo, -1 previous; loops around this jacket's photos
    const n=view[cur].photos.length; shot=(shot+k+n)%n; renderShot();
  }
  function fling(k){
    if(view[cur].photos.length<2){ settleCard(); return; } // only one photo: spring back
    const im=zimg(); main.classList.remove("gesturing");
    if(!im || matchMedia("(prefers-reduced-motion: reduce)").matches){ advance(k); return; }
    flinging=true; const w=main.clientWidth||300;
    im.style.transition="transform .2s ease-in, opacity .2s ease-in";
    im.style.transform=`translateX(${k>0?-1.25*w:1.25*w}px) rotate(${k>0?-18:18}deg)`; im.style.opacity="0";
    setTimeout(()=>{
      advance(k);
      const ni=zimg();
      if(!ni){ flinging=false; return; }
      ni.style.transition="none"; ni.style.transformOrigin="50% 100%";
      ni.style.transform=`translateX(${k>0?36:-36}px) scale(.96)`; ni.style.opacity="0";
      void ni.offsetWidth;
      ni.style.transition="transform .22s ease-out, opacity .22s ease-out";
      ni.style.transform="translateX(0) scale(1)"; ni.style.opacity="1";
      setTimeout(()=>{ ni.style.transition=""; ni.style.transformOrigin=""; ni.style.opacity=""; applyZ(true); flinging=false; },240);
    },200);
  }
  if (matchMedia("(pointer: coarse)").matches) $("dvZoomHint").textContent="Swipe for more photos · pinch to zoom";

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
      else if(!flinging){
        if(!tStart.lock && (Math.abs(dx)>8||Math.abs(dy)>8)) tStart.lock = Math.abs(dx)>Math.abs(dy)*1.2 ? "x" : "y";
        if(tStart.lock==="x"){ e.preventDefault(); dragCard(dx); }
      }
    }
  },{passive:false});
  main.addEventListener("touchend",e=>{
    if(pinch){ if(e.touches.length<2){ pinch=null; applyZ(true); if(e.touches.length===1){ const t=e.touches[0]; tStart={x:t.clientX,y:t.clientY,tx,ty,time:Date.now()}; } } return; }
    if(!tStart) return;
    const t=e.changedTouches[0], dx=t.clientX-tStart.x, dy=t.clientY-tStart.y;
    if(!moved){ // tap: double-tap toggles zoom
      const now=Date.now();
      if(now-lastTap<300){ lastTap=0; zs>1?resetZoom():zoomAt(TAPZ,t.clientX,t.clientY,true); } else lastTap=now;
    } else if(zs===1 && tStart.lock==="x"){
      const w=main.clientWidth||300, v=Math.abs(dx)/Math.max(1,Date.now()-tStart.time);
      if(Math.abs(dx)>w*0.22 || (Math.abs(dx)>40 && v>0.45)) fling(dx<0?1:-1); else settleCard();
      tStart=null; return;
    }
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
  if (OPT.cart) buildSlide();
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
