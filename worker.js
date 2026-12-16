export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const url = new URL(request.url);
    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { ...cors, "Content-Type": "application/json;charset=UTF-8" },
      });

    if (url.pathname === "/") {
      return json({ status: "سيرفر محل الأدوات الاحتياطية والذكاء الاصطناعي شغال 100% 🚀" });
    }

    // مسار التعرف على القطع الصينية وأرقام القطع (OEM) بالكاميرا
    if (url.pathname === "/identify-part" && request.method === "POST") {
      try {
        const { imageBase64 } = await request.json();
        const API_KEY = "AQ.Ab8RN6K9CIMCQE8eLx3kdiuC_fIMELvHL6Y7D6x3CcEWn2ek2Q";

        const prompt = `أنت خبير أدوات احتياطية للسيارات في العراق. انظر إلى هذه الصورة (قد تحتوي على كتابة صينية أو إنجليزية أو رقم قطعة OEM أو شكل القطعة).
استخرج المعلومات التالية بصيغة JSON فقط بدون أي نص إضافي:
{
  "part_number": "رقم القطعة المكتوب إن وجد أو فارغ",
  "arabic_name": "اسم القطعة الشائع في السوق العراقي (مثل: دسكات بريك، فلتر دهن، بلكات، بمب بانزين، جوين، كير...)",
  "chinese_translation": "ترجمة النص الصيني أو الإنجليزي المكتوب على الكرتونة",
  "compatible_cars": "السيارات والموديلات المتوافقة مع هذا الرقم أو القطعة إن عرفتها"
}`;

        const geminiHost = ["generativelanguage", "googleapis", "com"].join(".");
        const res = await fetch(
          `https://${geminiHost}/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: prompt },
                    { inline_data: { mime_type: "image/jpeg", data: imageBase64 } },
                  ],
                },
              ],
            }),
          }
        );

        const data = await res.json();
        if (data.error) {
          return json({ error: data.error.message }, 400);
        }

        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        const cleanJson = rawText.replace(/```json|```/g, "").trim();
        return new Response(cleanJson, {
          headers: { ...cors, "Content-Type": "application/json;charset=UTF-8" },
        });
      } catch (err) {
        return json({ error: "فشل تحليل الصورة: " + err.message }, 500);
      }
    }

    return json({ error: "Not Found" }, 404);
  },
};
