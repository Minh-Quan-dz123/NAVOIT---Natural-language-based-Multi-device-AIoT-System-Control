console.log("Múi giờ Server:", Intl.DateTimeFormat().resolvedOptions().timeZone);
console.log("Thời gian Server:", new Date().toLocaleString());
console.log("Thời gian UTC:", new Date().toISOString());
console.log("Thời gian Việt Nam:", new Date().toLocaleString("vi-VN", {timeZone: "Asia/Ho_Chi_Minh"}));
console.log("Unix Timestamp (mili giây):", Date.now());
console.log("Unix Timestamp (giây):", Math.floor(Date.now() / 1000));

const a = "phút";   // phút dạng NFC
const b = "phút".normalize('NFC');  // phút dạng NFD

console.log("a:", a);
console.log("b:", b);

console.log("Độ dài a:", a.length);
console.log("Độ dài b:", b.length);

console.log("So sánh ==:", a == b);
console.log("So sánh ===:", a === b);

console.log("Sau chuẩn hóa NFC:", a.normalize("NFC") === b.normalize("NFC"));