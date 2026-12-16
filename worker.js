export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);
    const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json;charset=UTF-8" };

    if (url.pathname === "/") {
      return new Response(JSON.stringify({ status: "API شغال مع AniList + MangaDex 100% 🚀" }), { headers: jsonHeaders });
    }

    // 1. جلب قائمة أشهر المانجا والأغلفة المفتوحة من AniList
    if (url.pathname === "/catalog") {
      const search = url.searchParams.get("q") || "";
      const query = search
        ? `query ($search: String) { Page(perPage: 20) { media(type: MANGA, search: $search, sort: POPULARITY_DESC) { id title { romaji english } coverImage { large } description averageScore } } }`
        : `query { Page(perPage: 20) { media(type: MANGA, sort: POPULARITY_DESC) { id title { romaji english } coverImage { large } description averageScore } } }`;

      const res = await fetch("https://anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables: { search } })
      });
      const data = await res.json();
      return new Response(JSON.stringify(data?.data?.Page?.media || []), { headers: jsonHeaders });
    }

    // 2. البحث عن المانجا في MangaDex لجلب فصولها
    if (url.pathname === "/manga") {
      const search = url.searchParams.get("q") || "";
      const host = ["api", "mangadex", "org"].join(".");
      const query = search
        ? `?title=${encodeURIComponent(search)}&limit=5`
        : `?limit=16&order[followedCount]=desc`;

      const res = await fetch(`https://${host}/manga${query}`, { headers: { "User-Agent": "MangaHubAPI/1.0" } });
      const data = await res.json();
      return new Response(JSON.stringify(data), { headers: jsonHeaders });
    }

    // 3. جلب الفصول المجانية فقط
    if (url.pathname === "/chapters") {
      const mangaId = url.searchParams.get("id");
      if (!mangaId) return new Response(JSON.stringify({ error: "id مطلوب" }), { status: 400, headers: jsonHeaders });

      const host = ["api", "mangadex", "org"].join(".");
      const res = await fetch(`https://${host}/manga/${mangaId}/feed?translatedLanguage[]=en&translatedLanguage[]=ar&order[chapter]=asc&limit=100`, {
        headers: { "User-Agent": "MangaHubAPI/1.0" }
      });
      const data = await res.json();
      if (data.data) {
        data.data = data.data.filter(ch => ch.attributes.pages > 0 && !ch.attributes.externalUrl);
      }
      return new Response(JSON.stringify(data), { headers: jsonHeaders });
    }

    // 4. جلب صفحات الفصل
    if (url.pathname === "/pages") {
      const chapterId = url.searchParams.get("chapterId");
      if (!chapterId) return new Response(JSON.stringify({ error: "chapterId مطلوب" }), { status: 400, headers: jsonHeaders });

      const host = ["api", "mangadex", "org"].join(".");
      const res = await fetch(`https://${host}/at-home/server/${chapterId}`, {
        headers: { "User-Agent": "MangaHubAPI/1.0" }
      });
      const data = await res.json();
      return new Response(JSON.stringify(data), { headers: jsonHeaders });
    }

    // 5. الترجمة الفورية باللهجات
    if (url.pathname === "/translate" && request.method === "POST") {
      const body = await request.json();
      const text = body.text || "";
      const dialect = body.dialect || "عراقي";

      const transHost = ["api", "mymemory", "translated", "net"].join(".");
      const transRes = await fetch(`https://${transHost}/get?q=${encodeURIComponent(text)}&langpair=en|ar`);
      const transData = await transRes.json();
      let arabicText = transData?.responseData?.translatedText || text;

      if (dialect === "عراقي") {
        arabicText = arabicText
          .replace(/ماذا تريد/g, "شتريد")
          .replace(/ماذا حدث/g, "شكو شصار")
          .replace(/لا أعرف/g, "ما أدري")
          .replace(/حقاً/g, "صدك")
          .replace(/لماذا/g, "ليش")
          .replace(/كيف/g, "شلون")
          .replace(/الآن/g, "هسه")
          .replace(/جداً/g, "كلش");
      } else if (dialect === "مصري") {
        arabicText = arabicText
          .replace(/ماذا تريد/g, "عايز إيه")
          .replace(/ماذا حدث/g, "إيه اللي حصل")
          .replace(/لا أعرف/g, "مش عارف")
          .replace(/حقاً/g, "بجد")
          .replace(/لماذا/g, "ليه")
          .replace(/كيف/g, "إزاي")
          .replace(/الآن/g, "دلوقتي")
          .replace(/جداً/g, "أوي");
      } else if (dialect === "شامي") {
        arabicText = arabicText
          .replace(/ماذا تريد/g, "شو بدك")
          .replace(/ماذا حدث/g, "شو صار")
          .replace(/لا أعرف/g, "ما بعرف")
          .replace(/حقاً/g, "عن جد")
          .replace(/لماذا/g, "ليش")
          .replace(/كيف/g, "شلون")
          .replace(/الآن/g, "هلق")
          .replace(/جداً/g, "كتير");
      }

      return new Response(JSON.stringify({ translated: arabicText }), { headers: jsonHeaders });
    }

    return new Response("المسار غير موجود", { status: 404, headers: corsHeaders });
  }
};
