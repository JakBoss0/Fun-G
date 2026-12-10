// แก้ชื่อ/ข้อความ/จำนวนการ์ดได้ที่ไฟล์นี้  n = จำนวนใบในกอง
module.exports = [
  // ACTION
  { id:'draw2',  type:'action', name:'เซเว่นหน้าปากซอย', text:'จั่ว 2 ใบ', n:8 },
  { id:'draw3',  type:'action', name:'เงินเดือนออก', text:'จั่ว 3 ใบ', n:5 },
  { id:'party',  type:'action', name:'หมูกระทะเลี้ยง', text:'คุณจั่ว 2 ใบ คนอื่นจั่วคนละ 1', n:4 },
  { id:'steal',  type:'action', name:'ขอคำนึง', text:'สุ่มขโมย 1 ใบจากเพื่อน', n:7, target:true },
  { id:'dump',   type:'action', name:'ไวไฟหลุด', text:'เพื่อน 1 คนทิ้ง 2 ใบ (สุ่ม)', n:6, target:true },
  { id:'swap',   type:'action', name:'สลับร่าง', text:'แลกไพ่ทั้งมือกับเพื่อน', n:3, target:true },
  { id:'duel',   type:'action', name:'เป่ายิ้งฉุบ', text:'ทอยแข่งกับเพื่อน ใครชนะจั่ว 3', n:5, target:true },
  { id:'rain',   type:'action', name:'ฝนตกรถติด', text:'คนอื่นทิ้งคนละ 1 ใบ', n:4 },
  { id:'left',   type:'action', name:'เวรทำความสะอาด', text:'ทุกคนส่งไพ่ทั้งมือให้คนถัดไป', n:2 },
  { id:'recycle',type:'action', name:'ของเก่าเล่าใหม่', text:'เก็บใบบนสุดของกองทิ้ง 2 ใบ', n:4 },
  // TRAP  on = เหตุการณ์ที่ทำให้กับดักทำงาน
  { id:'t_draw', type:'trap', name:'ภาษีการจั่ว', text:'คนอื่นจั่ว: ขโมยเขา 2 ใบ', n:5, on:'draw' },
  { id:'t_act',  type:'trap', name:'ใบสั่ง', text:'คนอื่นเล่น Action: เขาทิ้ง 2 ใบ', n:5, on:'action' },
  { id:'t_trap', type:'trap', name:'กล้องวงจรปิด', text:'คนอื่นวางกับดัก: คุณจั่ว 3', n:3, on:'trap' },
  // COUNTER
  { id:'no',     type:'counter', name:'ไม่เอา!', text:'ยกเลิก Action หรือ Counter ล่าสุด', n:10 },
  { id:'mine',   type:'counter', name:'ขอบใจนะ', text:'ยกเลิก Action แล้วเก็บการ์ดนั้น', n:4 },
];
