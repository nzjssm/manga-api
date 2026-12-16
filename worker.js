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
      return json({ status: "سيرفر المانجا + قاعدة البيانات D1 شغال 100% 🚀" });
    }

    // 1. جلب المانجا من قاعدة البيانات (أو البحث)
    if (url.pathname === "/manga" && request.method === "GET") {
      const q = url.searchParams.get("q") || "";
      const cat = url.searchParams.get("cat") || "";
      let query = "SELECT * FROM manga ORDER BY id DESC";
      let params = [];

      if (q) {
        query = "SELECT * FROM manga WHERE title LIKE ? ORDER BY id DESC";
        params = [`%${q}%`];
      } else if (cat) {
        query = "SELECT * FROM manga WHERE category = ? ORDER BY id DESC";
        params = [cat];
      }

      const { results } = await env.DB.prepare(query).bind(...params).all();
      return json(results || []);
    }

    // 2. جلب فصول مانجا معينة
    if (url.pathname === "/chapters" && request.method === "GET") {
      const mangaId = url.searchParams.get("mangaId");
      const { results } = await env.DB.prepare(
        "SELECT * FROM chapters WHERE manga_id = ? ORDER BY id ASC"
      ).bind(mangaId).all();
      return json(results || []);
    }

    // 3. إضافة مانجا جديدة (لوحة الإدارة)
    if (url.pathname === "/admin/manga" && request.method === "POST") {
      const b = await request.json();
      await env.DB.prepare(
        "INSERT INTO manga (title, cover_url, description, category) VALUES (?, ?, ?, ?)"
      ).bind(b.title, b.cover_url, b.description || "", b.category || "أكشن").run();
      return json({ success: true });
    }

    // 4. إضافة فصل جديد (لوحة الإدارة)
    if (url.pathname === "/admin/chapter" && request.method === "POST") {
      const b = await request.json();
      await env.DB.prepare(
        "INSERT INTO chapters (manga_id, chapter_num, title, pages_json) VALUES (?, ?, ?, ?)"
      ).bind(b.manga_id, b.chapter_num, b.title || "", JSON.stringify(b.pages)).run();
      return json({ success: true });
    }

    // 5. إنشاء حساب وتسجيل الدخول أونلاين
    if (url.pathname === "/register" && request.method === "POST") {
      const b = await request.json();
      try {
        await env.DB.prepare(
          "INSERT INTO users (username, password, dialect) VALUES (?, ?, ?)"
        ).bind(b.username, b.password, b.dialect || "عراقي").run();
        return json({ success: true, user: { username: b.username, dialect: b.dialect || "عراقي" } });
      } catch {
        return json({ error: "اسم المستخدم مستخدم مسبقاً" }, 400);
      }
    }

    if (url.pathname === "/login" && request.method === "POST") {
      const b = await request.json();
      const user = await env.DB.prepare(
        "SELECT username, dialect FROM users WHERE username = ? AND password = ?"
      ).bind(b.username, b.password).first();
      if (!user) return json({ error: "الاسم أو كلمة المرور غير صحيحة" }, 401);
      return json({ success: true, user });
    }

    // 6. التعليقات المشتركة على الفصول
    if (url.pathname === "/comments" && request.method === "GET") {
      const chId = url.searchParams.get("chapterId");
      const { results } = await env.DB.prepare(
        "SELECT * FROM comments WHERE chapter_id = ? ORDER BY id DESC"
      ).bind(chId).all();
      return json(results || []);
    }

    if (url.pathname === "/comments" && request.method === "POST") {
      const b = await request.json();
      await env.DB.prepare(
        "INSERT INTO comments (chapter_id, username, content, is_spoiler) VALUES (?, ?, ?, ?)"
      ).bind(b.chapter_id, b.username, b.content, b.is_spoiler ? 1 : 0).run();
      return json({ success: true });
    }

    // 7. الدردشة الحية المشتركة بين كل المستخدمين
    if (url.pathname === "/chat" && request.method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT * FROM chat ORDER BY id DESC LIMIT 40"
      ).all();
      return json((results || []).reverse());
    }

    if (url.pathname === "/chat" && request.method === "POST") {
      const b = await request.json();
      await env.DB.prepare(
        "INSERT INTO chat (username, message) VALUES (?, ?)"
      ).bind(b.username, b.message).run();
      return json({ success: true });
    }

    // 8. الترجمة باللهجات
    if (url.pathname === "/translate" && request.method === "POST") {
      const b = await request.json();
      const text = b.text || "";
      const dialect = b.dialect || "عراقي";
      const transHost = ["api", "mymemory", "translated", "net"].join(".");
      const res = await fetch(`https://${transHost}/get?q=${encodeURIComponent(text)}&langpair=en|ar`);
      const data = await res.json();
      let ar = data?.responseData?.translatedText || text;

      if (dialect === "عراقي") {
        ar = ar.replace(/ماذا تريد/g, "شتريد").replace(/لا أعرف/g, "ما أدري").replace(/حقاً/g, "صدك").replace(/لماذا/g, "ليش").replace(/كيف/g, "شلون").replace(/الآن/g, "هسه").replace(/جداً/g, "كلش");
      } else if (dialect === "مصري") {
        ar = ar.replace(/ماذا تريد/g, "عايز إيه").replace(/لا أعرف/g, "مش عارف").replace(/حقاً/g, "بجد").replace(/لماذا/g, "ليه").replace(/كيف/g, "إزاي").replace(/الآن/g, "دلوقتي").replace(/جداً/g, "أوي");
      } else if (dialect === "شامي") {
        ar = ar.replace(/ماذا تريد/g, "شو بدك").replace(/لا أعرف/g, "ما بعرف").replace(/حقاً/g, "عن جد").replace(/لماذا/g, "ليش").replace(/كيف/g, "شلون").replace(/الآن/g, "هلق").replace(/جداً/g, "كتير");
      }

      return json({ translated: ar });
    }

    return json({ error: "Not Found" }, 404);
  },
};
