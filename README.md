# ตรวจกระดาษคำตอบ

เว็บแอปตรวจกระดาษคำตอบแบบกากบาท (ก–จ) ด้วยกล้องมือถือ บันทึกคะแนนลง Google Sheet ของผู้ใช้เอง

- หน้าแอป: ไฟล์ในโฟลเดอร์นี้ (เปิดผ่าน GitHub Pages)
- หลังบ้าน: `backend/Code.gs` วางใน Apps Script ของ Google Sheet แล้ว Deploy เป็น Web app (Execute as: Me, Who has access: Anyone) จากนั้นตั้ง PIN จากเมนูในชีต

ไม่มีข้อมูลนักเรียน ลิงก์ชีต หรือ PIN อยู่ใน repository นี้ ทั้งหมดเก็บในชีตของผู้ใช้และในเครื่องที่เข้าใช้

## ทดสอบ

`cd tests && npm install && npx playwright install chromium && npm test` รันหน้าแอปจริงคู่กับ `Code.gs` จริงบนชีตจำลอง (กระดาษคำตอบในชุดทดสอบเป็นภาพวาด ไม่มีข้อมูลนักเรียน)
