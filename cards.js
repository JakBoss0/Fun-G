/* การ์ด 200 ใบ ใบละ 1 เดียว
   รูปแบบ: ['ชื่อ', 'คำสั่ง']  หลายคำสั่งคั่นด้วย ;  เงื่อนไขขึ้นต้นด้วย ? แล้วคั่นด้วย |
   ข้อความบนการ์ดสร้างจากคำสั่งอัตโนมัติ จึงตรงกับที่เกมทำจริงเสมอ */

const ACTIONS = [
 // จั่ว
 ['เซเว่นหน้าปากซอย','draw self 2'],['ส่งบุญให้เพื่อน','draw target 2'],['แจกอั่งเปา','draw others 1'],['หมูกระทะเลี้ยง','draw all 2'],
 ['ฝากซื้อข้าว','draw left 2'],['ส่งต่อโชคดี','draw right 2'],['ข้างบ้านทำบุญ','draw neighbors 1'],['คนรวยยิ่งรวย','draw most 2'],
 ['กองทุนช่วยเหลือ','draw fewest 2'],['ถูกหวยข้างทาง','draw random 2'],['โบนัสสายระวัง','draw trapped 2'],['เยียวยาคนใจซื่อ','draw untrapped 2'],
 // ทิ้ง
 ['กระเป๋ารั่ว','drop self 2;draw self 2'],['ไวไฟหลุด','drop target 2'],['ฝนตกรถติด','drop others 1'],['ไฟดับทั้งซอย','drop all 2'],
 ['ทวงเงินคนเก่า','drop left 2'],['แกล้งคนต่อคิว','drop right 2'],['เพื่อนบ้านเสียงดัง','drop neighbors 1'],['ภาษีคนรวย','drop most 3'],
 ['ซ้ำเติมคนจน','drop fewest 1'],['ฟ้าผ่าสุ่มๆ','drop random 2'],['ตรวจค้นกับดัก','drop trapped 2'],['ลงโทษคนประมาท','drop untrapped 1'],
 // ทิ้งตามประเภท
 ['ห้ามขยับ','dropType target action'],['ปลดเขี้ยวเล็บ','dropType target counter'],['กู้ระเบิด','dropType target trap'],
 ['เคอร์ฟิว','dropType others action'],['ปิดปากทั้งวง','dropType others counter'],['รื้อของเล่น','dropType others trap'],
 ['รีเซ็ตความขยัน','dropType all action'],['สงบศึก','dropType all counter'],['วันปลอดภัย','dropType all trap'],
 ['ตัดกำลังเจ้าสัว','dropType most action'],['ถอดเกราะเจ้าสัว','dropType most counter'],['ยึดของกลางเจ้าสัว','dropType most trap'],
 // ขโมย
 ['ขอคำนึง','take target 1'],['เก็บค่าที่จอด','take others 1'],['ยืมแล้วไม่คืน','take left 2'],['แซงคิว','take right 2'],
 ['โรบินฮู้ด','take most 2'],['รังแกเด็ก','take fewest 1'],['ล้วงกระเป๋า','take random 2'],['ปล้นสองฝั่ง','take neighbors 1'],
 ['ขอลอกการบ้าน','takeType target action'],['ฉกโล่','takeType target counter'],['จิ๊กระเบิด','takeType target trap'],
 ['เก็บส่วยการบ้าน','takeType others action'],['เก็บส่วยโล่','takeType others counter'],['เก็บส่วยกับดัก','takeType others trap'],
 // ให้
 ['ของฝากจากใจ','give target 2'],['แจกของเหลือ','give others 1'],['โยนงานคนก่อน','give left 2'],['โยนงานคนถัดไป','give right 2'],
 ['สงเคราะห์คนยาก','give fewest 2'],['สุ่มผู้โชคร้าย','give random 3'],['ทับถมเจ้าสัว','give most 2'],
 // กับดักบนโต๊ะ
 ['หมาดมกลิ่น','breakTrap target'],['เทศกิจลง','breakTrap others'],['ล้างบางทั้งซอย','breakTrap all'],['ปัดกวาดข้างบ้าน','breakTrap neighbors'],
 ['ยึดของกลาง','grabTrap target'],['ยกเค้ากับดัก','grabTrap others'],['ฉกกับดักเจ้าสัว','grabTrap most'],
 ['เก็บของกลับบ้าน','popTrap self'],['ช่วยเก็บให้','popTrap target'],['เลิกตลาด','popTrap all'],
 // มือไพ่
 ['สลับร่าง','swap target'],['ย้ายวิญญาณซ้าย','swap left'],['ย้ายวิญญาณขวา','swap right'],['สวมรอยเจ้าสัว','swap most'],
 ['แกล้งจน','swap fewest'],['วาร์ปมั่ว','swap random'],
 ['เริ่มชีวิตใหม่','redraw self'],['บังคับย้ายหอ','redraw target'],['ล้างไพ่เพื่อน','redraw others'],['บิ๊กคลีนนิ่งเดย์','redraw all'],['ยึดทรัพย์ตรวจสอบ','redraw most'],
 ['ลดน้ำหนักกระเป๋า','trim target 4'],['รัดเข็มขัด','trim others 5'],['ชีวิตพอเพียง','trim all 3'],['ตลาดวาย','trim most 2'],
 ['เติมเต็มชีวิต','fill self 4'],['เลี้ยงดูปูเสื่อ','fill target 4'],['สวัสดิการถ้วนหน้า','fill all 4'],['อุ้มคนท้ายแถว','fill fewest 4'],
 ['ส่องสตอรี่','peek target;draw self 1'],['ตาวิเศษ','peek others'],['ส่องเจ้าสัว','peek most;take most 1'],
 ['เวรทำความสะอาด','rotate right'],['เดินย้อนศร','rotate left'],
 // กองทิ้ง
 ['คุ้ยถังขยะ','dig any 1'],['รีรันละคร','dig action 1'],['กู้ซากกับดัก','dig trap 1'],['ขุดโล่เก่า','dig counter 1'],
 ['ยัดขยะใส่เพื่อน','digGive any 2'],['วางแผนล่วงหน้า','digTop any 1'],['ติดตั้งมือสอง','digSet trap 1'],
 ['เสี่ยงดวงในถัง','salvage self 2'],['เทขยะใส่หน้า','salvage target 2'],['แจกของมือสอง','salvage all 1'],['รีไซเคิลโลก','reshuffle;draw self 1'],
 // จังหวะเกม
 ['ขออีกตา','extraTurn'],['มือลั่น','again 1;draw self 1'],['ให้ไปพักก่อน','skip target'],['ข้ามหัวคนถัดไป','skip right'],
 ['หยุดเจ้าสัว','skip most'],['กลับรถ','reverse;draw self 1'],['ยกเลิกประชุม','skip others;draw others 2'],
 ['ขยับเส้นชัย','goal 1'],['ลดเกณฑ์สอบ','goal -1;draw self 1'],['กฎเดิมดีแล้ว','goalReset;draw self 2'],
 // เสี่ยงดวง
 ['เป่ายิ้งฉุบ','duel target 2'],['ท้าดวลเอาของ','duelTake target 2'],['ดวลล้างมือ','duelDrop target 3'],
 ['หัวหรือก้อย','?coin|draw self 2'],['รัสเซียนเต๋า','?dice 5|drop others 3'],['ซื้อกล่องสุ่ม','?coin|take target 2'],
 // มีเงื่อนไข
 ['ข้าวสารกรอกหม้อ','?myLE 2|draw self 2'],['คนมีของ','?myGE 7|give others 1'],['อิจฉาตาร้อน','?targetMore|take target 2'],
 ['เศรษฐีใจบุญ','?iMost|trim others 4'],['หมาจนตรอก','?iFewest|swap most'],['วางหมากไว้ก่อน','?hasTrap|draw self 2'],
 ['มือเปล่าเข้าสู้','?noTrap|take others 1'],['ขยะล้นเมือง','?pile 20|dig any 2'],
 ['แลกของลับ','take target 2;give target 1'],['เผากับดักแลกทุน','breakTrap self;draw self 2'],['ยูเทิร์นตัดหน้า','reverse;skip right'],['ตัดใจแลกเวลา','trim self 3;extraTurn'],
];

const TRAPS = {
 // เมื่อเพื่อนจั่ว
 draw: [['ภาษีการจั่ว','take them 2'],['ถุงรั่ว','drop them 2'],['ฝากถือหน่อย','give them 2'],['หักค่าหัวคิว','draw self 2'],['ปาร์ตี้ลับ','draw others 1'],['จั่วแล้วนอน','skip them'],['ด่านตรวจโล่','dropType them counter'],['ส่องคนจั่ว','peek them;draw self 1']],
 // เมื่อเพื่อนเล่น Action
 action: [['ใบสั่ง','drop them 3'],['ค่าลิขสิทธิ์','take them 1'],['ติดคุกฟรี','skip them'],['ล้มกระดาน','redraw them'],['สลับร่างฉุกเฉิน','swap them'],['เก็บตกเวที','dig any 1'],['ปรบมือรับเงิน','draw self 2'],['ยึดไมค์','dropType them action'],['จำกัดโควตา','trim them 4']],
 // เมื่อเพื่อนวางกับดัก
 trap: [['กล้องวงจรปิด','draw self 2'],['รู้ทันนะ','breakTrap them'],['ขอยืมไปใช้','grabTrap them'],['จับได้คาหนังคาเขา','drop them 4'],['เก็บค่าติดตั้ง','take them 2'],['แจ้งความ','skip them'],['ยึดอุปกรณ์','takeType them trap'],['ตีกลับพัสดุ','popTrap them;give them 1']],
 // เมื่อเพื่อนใช้ Counter
 counter: [['ปากดีนัก','drop them 5'],['ค่าปรับขัดจังหวะ','take them 2'],['แบนโล่','dropType them counter'],['หมดสิทธิ์พูด','skip them'],['คนดีได้รางวัล','draw self 2'],['ขุดโล่คืน','dig counter 1'],['ย้อนเกล็ด','swap them']],
 // เมื่อคุณถูกเลือกเป็นเป้า
 targeted: [['อย่ามายุ่ง','drop them 1;draw self 1'],['เกลือจิ้มเกลือ','take them 2'],['เรียกพวก','draw others 2;draw self 2'],['หนามยอกหนามบ่ง','skip them;take them 1'],['กรรมตามสนอง','redraw them;draw self 2'],['ประกันชีวิต','fill self 4'],['แกล้งตาย','dig any 2'],['ผีเฝ้าบ้าน','dropType them action;draw self 2']],
};

// [ชื่อ, ใช้ได้เมื่อ, วิธีหยุด, ผลแถม]
const COUNTERS = [
 ['ไม่เอา!','any','cancel',''],['ขอบใจนะ','any','keep',''],['ส่งคืนผู้ส่ง','any','return',''],['ไม่เอาแถมด่า','any','cancel','drop them 2'],
 ['ปัดแล้วรวย','any','cancel','draw self 2'],['ปัดแล้วฉก','any','cancel','take them 2'],['เบรกหัวทิ่ม','any','cancel','skip them'],['หยุดแล้วเลี้ยง','any','cancel','draw all 1'],
 ['ห้ามแล้วรื้อ','any','cancel','breakTrap them'],['ปัดลงถังคุ้ยต่อ','any','cancel','dig any 1'],
 ['อย่าแตะตัว','me','cancel','draw self 2'],['กระจกสะท้อน','me','reflect',''],['โบ้ยให้คนอื่น','me','redirect',''],['การ์ดตัวจริง','me','keep','draw self 1'],
 ['สวนหมัด','me','cancel','drop them 3'],['เอาคืนทบต้น','me','cancel','take them 2'],['หลบแล้วแจกงาน','me','cancel','give them 2'],
 ['ม็อบต้าน','group','cancel','draw self 2'],['ปกป้องชาวบ้าน','group','cancel','take them 1'],['ยึดอำนาจ','group','keep','skip them'],['คว่ำมติ','group','cancel','dropType them action'],
 ['หยุดนะเจ้าสัว','richer','cancel','trim them 4'],['กบฏคนจน','richer','keep','take them 1'],['ตบเศรษฐี','richer','cancel','drop them 4'],['สลับชนชั้น','richer','cancel','swap them'],
 ['ไม่ได้เล็งฉันก็ยุ่ง','targeted','redirect','draw self 1'],['ย้อนศรใส่เจ้าของ','targeted','reflect','draw self 2'],['เสือกอย่างมีสไตล์','targeted','cancel','peek them'],
 ['ฮีโร่จำเป็น','targeted','keep','draw others 1'],['ล้มโต๊ะ','targeted','cancel','redraw them'],
];

// การ์ดทอง: แรงเป็นพิเศษ ใบละ 1 เดียว
const GOLD = [
  ['หมดตัวแต่หัวใจได้','zeroBet'],
  ['ล้างกระดาน เริ่มใหม่','restart'],
  ['แจ็คพอตแตก','draw self 5'],
  ['ระเบิดคลังแสง','wipe others'],
  ['ฮุบกิจการ','seize target'],
];

// กับดักปากพาจน: เจ้าของกด "จับได้!" เองเมื่อได้ยินเพื่อนเผลอ  [ชื่อ, เพื่อนเผลอ..., บทลงโทษ]
const MOUTH = [
  ['นาฬิกาปลุก','ตอบ ตอนมีคนถามว่ากี่โมง','take them 2'],['แป๊บเดียวจริงๆ','พูดว่า "แป๊บ"','drop them 2'],
  ['เดี๋ยวก่อน','พูดว่า "เดี๋ยว"','drop them 1'],['ห๊ะ อะไรนะ','พูดว่า "ห๊ะ" หรือ "อะไรนะ"','draw self 2'],
  ['เรียกหาใคร','เรียกชื่อเล่นใครสักคน','drop them 1'],['คำต้องห้าม','พูดว่า "การ์ด"','drop them 1'],
  ['โทษดวง','บ่นว่า "ซวย"','take them 1'],['ปากแจ๋ว','พูดคำหยาบ','drop them 2'],
  ['ขอตัวแป๊บ','บอกว่าจะไปเข้าห้องน้ำหรือหยิบของ','drop them 2'],['ปากไว','พูดชื่อการ์ดบนมือตัวเอง','take them 2'],
  ['ถามหาพวก','ถามว่า "ได้ยินไหม"','draw self 2'],['หิวแล้ว','พูดถึงของกิน','take them 1'],
  ['จริงดิ','พูดว่า "จริงดิ" หรือ "จริงปะ"','take them 1'],['นักวางแผน','บอกคนอื่นว่าควรเล่นใส่ใคร','drop them 2'],
  ['หลุดโฟกัส','ถามว่า "ตาใคร"','skip them'],['อ่านไม่ออก','ถามว่าการ์ดทำอะไร','take them 2'],
  ['ขี้โวยวาย','พูดว่า "โกง"','drop them 2'],['อิงลิชมา','พูดคำภาษาอังกฤษ','drop them 1'],
  ['เชื่อคนง่าย','ตอบคำถามของคุณว่า "ใช่"','take them 1'],['ชมตัวเอง','อวยตัวเอง','draw self 2'],
  ['ฝากไว้ก่อน','ขู่ว่า "เดี๋ยวเจอกู"','draw self 2'],['นักคณิต','พูดตัวเลขอะไรก็ได้','drop them 1'],
];

const WHO = { self:'คุณ', target:'เพื่อนที่เลือก', them:'คนที่โดน', others:'เพื่อนทุกคน', all:'ทุกคน', left:'คนก่อนหน้า', right:'คนถัดไป',
  neighbors:'คนก่อนหน้าและคนถัดไป', most:'เพื่อนที่ไพ่มากสุด', fewest:'เพื่อนที่ไพ่น้อยสุด', random:'เพื่อนสุ่ม 1 คน', trapped:'ทุกคนที่มีกับดัก', untrapped:'ทุกคนที่ไม่มีกับดัก' };
const T = { action:'Action', trap:'Trap', counter:'Counter', any:'ใบไหนก็ได้' };
const TEXT = {
  draw:(w,n)=>`${WHO[w]}จั่ว ${n} ใบ`, drop:(w,n)=>`${WHO[w]}ทิ้งไพ่แบบสุ่ม ${n} ใบ`,
  dropType:(w,t)=>`${WHO[w]}ทิ้งการ์ด ${T[t]} บนมือทั้งหมด`, take:(w,n)=>`คุณขโมยไพ่สุ่ม ${n} ใบจาก${WHO[w]}`,
  takeType:(w,t)=>`คุณขโมยการ์ด ${T[t]} 1 ใบจาก${WHO[w]}`, give:(w,n)=>`คุณให้ไพ่สุ่ม ${n} ใบแก่${WHO[w]}`,
  breakTrap:w=>`ทำลายกับดักทั้งหมดของ${WHO[w]}`, grabTrap:w=>`ยึดกับดัก 1 ใบของ${WHO[w]}มาเป็นของคุณ`, popTrap:w=>`${WHO[w]}เก็บกับดักทั้งหมดกลับขึ้นมือ`,
  swap:w=>`คุณแลกไพ่ทั้งมือกับ${WHO[w]}`, redraw:w=>`${WHO[w]}ทิ้งไพ่ทั้งมือ แล้วจั่วใหม่เท่าเดิม`,
  trim:(w,n)=>`${WHO[w]}ทิ้งไพ่จนเหลือไม่เกิน ${n} ใบ`, fill:(w,n)=>`${WHO[w]}จั่วจนมีไพ่ ${n} ใบ`, peek:w=>`คุณแอบดูไพ่ของ${WHO[w]}`,
  rotate:d=>`ทุกคนส่งไพ่ทั้งมือให้${d==='right'?'คนถัดไป':'คนก่อนหน้า'}`,
  dig:(t,n)=>`คุ้ยกองทิ้ง เลือก ${T[t]} ${n} ใบเข้ามือ`, digGive:(t,n)=>`คุ้ยกองทิ้ง เลือก ${n} ใบยัดใส่มือเพื่อนที่ไพ่น้อยสุด`,
  digTop:(t,n)=>`คุ้ยกองทิ้ง เลือก ${n} ใบวางบนสุดของกองจั่ว`, digSet:(t,n)=>`คุ้ยกองทิ้ง เลือกกับดัก ${n} ใบมาวางหน้าคุณทันที`,
  salvage:(w,n)=>`${WHO[w]}ได้ไพ่สุ่มจากกองทิ้ง ${n} ใบ`, reshuffle:()=>`สับกองทิ้งทั้งหมดกลับเข้ากองจั่ว`,
  extraTurn:()=>`คุณได้เล่นอีก 1 ตา (เช็กชนะตอนเริ่มตาใหม่ด้วย)`, again:()=>`คุณทำได้อีก 1 อย่างในตานี้`, skip:w=>`${WHO[w]}ถูกข้ามตาถัดไป`,
  reverse:()=>`กลับทิศการเล่น`, goal:n=>+n>0?`จำนวนไพ่ที่ใช้ชนะเพิ่ม 1 (สูงสุด 12)`:`จำนวนไพ่ที่ใช้ชนะลด 1 (ต่ำสุด 8)`, goalReset:()=>`จำนวนไพ่ที่ใช้ชนะกลับเป็น 10`,
  zeroBet:()=>`ทิ้งไพ่หมดมือแล้วประกาศชัยชนะ ถ้าวนมาถึงตาคุณแล้วยังเหลือ 0 ใบ คุณชนะ!`,
  restart:()=>`เริ่มเกมใหม่! เก็บไพ่และกับดักทั้งหมดมาสับ แล้วแจกคนละ 3 ใบ`,
  wipe:w=>`${WHO[w]}ทิ้งไพ่หมดมือ`, seize:w=>`คุณยึดไพ่ทั้งมือของ${WHO[w]}มาเป็นของคุณ`,
  duel:(w,n)=>`ทอยเต๋าแข่งกับ${WHO[w]} ใครชนะจั่ว ${n}`, duelTake:(w,n)=>`ทอยเต๋าแข่งกับ${WHO[w]} ใครชนะขโมยอีกคน ${n} ใบ`, duelDrop:(w,n)=>`ทอยเต๋าแข่งกับ${WHO[w]} ใครแพ้ทิ้ง ${n} ใบ`,
};
const COND = { coin:()=>'ทอยเหรียญ ถ้าออกหัว: ', dice:n=>`ทอยเต๋า ถ้าได้ ${n} ขึ้นไป: `, myLE:n=>`ถ้าคุณเหลือไพ่ไม่เกิน ${n} ใบ: `, myGE:n=>`ถ้าคุณมีไพ่ ${n} ใบขึ้นไป: `,
  targetMore:()=>'ถ้าเพื่อนที่เลือกมีไพ่มากกว่าคุณ: ', iMost:()=>'ถ้าคุณมีไพ่มากที่สุด: ', iFewest:()=>'ถ้าคุณมีไพ่น้อยที่สุด: ', hasTrap:()=>'ถ้าคุณมีกับดักวางอยู่: ', noTrap:()=>'ถ้าคุณไม่มีกับดัก: ', pile:n=>`ถ้ากองทิ้งมี ${n} ใบขึ้นไป: ` };
const ON = { draw:'เมื่อเพื่อนจั่ว', action:'เมื่อเพื่อนเล่น Action', trap:'เมื่อเพื่อนวางกับดัก', counter:'เมื่อเพื่อนใช้ Counter', targeted:'เมื่อ Action เล็งมาที่คุณ' };
const WHEN = { any:'ใช้สวนได้ทุกอย่าง: ', me:'เมื่อถูกเลือกเป็นเป้า: ', group:'เมื่อ Action มีผลกับหลายคน: ', richer:'เมื่อคนเล่นมีไพ่มากกว่าคุณ: ', targeted:'เมื่อ Action เลือกเป้าหมาย: ' };
const STOP = { cancel:'ยกเลิก', keep:'ยกเลิกแล้วเก็บการ์ดนั้นเข้ามือ', return:'ยกเลิกและคืนการ์ดให้เจ้าของ', reflect:'สะท้อนผลกลับใส่คนเล่น', redirect:'เปลี่ยนเป้าไปหาคนอื่นแบบสุ่ม' };

function parse(spec) {
  let cond = null;
  if (spec.startsWith('?')) { const [c, rest] = spec.slice(1).split('|'); cond = c.split(' '); spec = rest; }
  return { cond, fx: spec ? spec.split(';').map(s => s.split(' ')) : [] };
}
const describe = fx => fx.map(([v, ...a]) => TEXT[v](...a)).join(' แล้ว');
// เป้าหมายแบบ them ในกับดัก/Counter คือคนที่โดน
const GROUP = ['others','all','neighbors','trapped','untrapped'];

const list = [];
ACTIONS.forEach(([name, spec], i) => {
  const p = parse(spec);
  list.push({ id:'a'+i, type:'action', name, spec, ...p,
    target: p.fx.some(f => f.includes('target')) || p.cond?.[0] === 'targetMore',
    group: p.fx.some(f => f.some(x => GROUP.includes(x)) || f[0] === 'rotate'),
    text: (p.cond ? COND[p.cond[0]](p.cond[1]) : '') + describe(p.fx) });
});
GOLD.forEach(([name, spec], i) => {
  const p = parse(spec);
  list.push({ id:'g'+i, type:'action', gold:true, name, spec, ...p, target: spec.includes('target'),
    group: spec.includes('others') || spec === 'restart', text: describe(p.fx) });
});
let t = 0;
for (const [on, arr] of Object.entries(TRAPS)) for (const [name, spec] of arr) {
  const p = parse(spec);
  list.push({ id:'t'+t++, type:'trap', name, spec, on, ...p, text: `${ON[on]}: ${describe(p.fx)}` });
}
MOUTH.forEach(([name, say, spec], i) => {
  const p = parse(spec);
  list.push({ id:'m'+i, type:'trap', on:'mouth', name, say, spec, ...p, text: `จับได้เมื่อเพื่อน${say}: ${describe(p.fx)}` });
});
COUNTERS.forEach(([name, when, stop, spec], i) => {
  const p = parse(spec);
  list.push({ id:'c'+i, type:'counter', name, spec, when, stop, ...p,
    text: WHEN[when] + STOP[stop] + (p.fx.length ? ' แล้ว' + describe(p.fx) : '') });
});
module.exports = list;
