# ตรวจแบบฝน

สร้างกระดาษคำตอบแบบฝนขนาดเล็ก (8 หรือ 4 แผ่นต่อ A4) แล้วตรวจจากรูปถ่าย คะแนนลง Google Sheet ของผู้ใช้เอง เปิดที่ <https://nattakan-tech.github.io/omr/fon/>

แยกจากแอปกระดาษเขียวในโฟลเดอร์แม่: ใช้ชีต PIN ที่เก็บในเครื่อง (`fon.*`) และแคช (`fon-*`) ของตัวเอง

- `index.html` หน้าแอป, `engine.js` ผังกระดาษ การพิมพ์ และตัวอ่าน (ใช้ผังเดียวกันทั้งพิมพ์และอ่าน ถ้าแก้ผัง กระดาษที่พิมพ์ไปแล้วจะอ่านไม่ได้)
- `backend/Code.gs` วางใน Apps Script ของชีตแบบฝน ตั้ง PIN จากเมนู แล้ว Deploy เป็น Web app (Execute as: Me, Who has access: Anyone)
- แก้ไฟล์หน้าแอปแล้วให้เพิ่มเลขแคชใน `sw.js`
- ฟอนต์ Sarabun ใช้ตามสัญญาอนุญาต `fonts/OFL.txt`

ไม่มีข้อมูลนักเรียน ลิงก์ชีต หรือ PIN อยู่ในโฟลเดอร์นี้

ทดสอบ: `cd fon/tests && npm install && npx playwright install chromium && npm test`
