export function SampleNotice() {
  return (
    <p className="mt-3 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm font-semibold text-amber-100">
      ตัวอย่าง — ยังไม่ได้ต่อ Neon คลิปนี้ยังไม่แชร์ข้ามเครื่อง
    </p>
  );
}

export function OfflineBanner() {
  return (
    <p
      role="status"
      className="mt-3 rounded-2xl bg-warn-bg px-4 py-3 text-sm font-semibold text-warn"
    >
      ออฟไลน์อยู่ — ยังไม่ได้เชื่อมต่ออินเทอร์เน็ต คลิปจะเล่นไม่ได้จนกว่าจะกลับมาออนไลน์
    </p>
  );
}
