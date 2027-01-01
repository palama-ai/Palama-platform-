import type { Language } from "@/lib/locales";
import type { NewsArticle } from "@/lib/news-articles";

const en = {
  title: "Newsroom", intro: "Product updates, milestones and press coverage from PalamaLab.",
  filter: "Filter stories", All: "All", Company: "Company", Product: "Product", Press: "Press",
  sources: "In the press", read: "Read story",
};

export const newsCopy: Record<Language, typeof en> = {
  en,
  ar: {
    title: "أخبارنا", intro: "جديد المنتجات، أهم محطات بالاما والتغطية الصحفية.",
    filter: "تصفية الأخبار", All: "الكل", Company: "الشركة", Product: "المنتجات", Press: "الصحافة",
    sources: "فالصّحافة", read: "قرا المقال بالإنجليزية",
  },
  es: {
    title: "Noticias", intro: "Novedades de nuestros productos, hitos de PalamaLab y cobertura de prensa.",
    filter: "Filtrar noticias", All: "Todo", Company: "Empresa", Product: "Productos", Press: "Prensa",
    sources: "En los medios", read: "Leer en inglés",
  },
  ja: {
    title: "ニュース", intro: "PalamaLab の製品情報、これまでの歩み、メディア掲載記事をお届けします。",
    filter: "記事を絞り込む", All: "すべて", Company: "会社情報", Product: "製品", Press: "報道",
    sources: "メディア掲載", read: "英語で記事を読む",
  },
  zh: {
    title: "新闻中心", intro: "了解 PalamaLab 的产品更新、重要时刻和媒体报道。",
    filter: "筛选新闻", All: "全部", Company: "公司", Product: "产品", Press: "媒体",
    sources: "媒体报道", read: "阅读英文原文",
  },
};

const headlines: Record<string, Record<Language, [string, string]>> = {
  "from-palama-persona-to-palama-co-worker": {
    en: ["How Palama Persona became Palama Co-Worker", "A prototype in Ifrane could read a screen and plan a task. Here’s how we brought that idea to the Windows desktop."],
    ar: ["كيفاش تحوّل Palama Persona لـ Palama Co-Worker؟", "من نموذج أوّلي فإفران كيفهم شنو كاين فالشاشة وكيخطّط للمهمة، حتى لمساعد كيخدم معاك على ويندوز."],
    es: ["De Palama Persona a Palama Co-Worker", "En Ifrane mostramos un prototipo que interpretaba la pantalla y planificaba tareas. Así llegó al escritorio de Windows."],
    ja: ["Palama Persona から Palama Co-Worker へ", "イフランで披露した、画面を理解して作業を計画する試作機。そのアイデアを Windows で実現するまでの道のりです。"],
    zh: ["从 Palama Persona 到 Palama Co-Worker", "我们在伊夫兰展示了一个能读懂屏幕并规划任务的原型。这是它走向 Windows 桌面的故事。"],
  },
  "palama-co-worker-formerly-palama-persona-ventures-adventure-2026": {
    en: ["Palama Persona receives an investment proposal in Ifrane", "The team presented Palama Persona alongside other student ventures at the ninth Ventures Adventure at Al Akhawayn University."],
    ar: ["عرض استثماري لمشروع Palama Persona فإفران", "الفريق قدّم المشروع مع مقاولات طلابية أخرى فالدورة التاسعة من Ventures Adventure بجامعة الأخوين."],
    es: ["Palama Persona recibe una propuesta de inversión en Ifrane", "El equipo presentó su proyecto en la novena edición de Ventures Adventure en la Universidad Al Akhawayn."],
    ja: ["イフランで Palama Persona に出資の提案", "アル・アハワイン大学で行われた第 9 回 Ventures Adventure で、学生チームがプロジェクトを発表しました。"],
    zh: ["Palama Persona 在伊夫兰获得投资意向", "团队在阿赫韦恩大学举办的第九届 Ventures Adventure 上与其他学生创业团队一起展示了项目。"],
  },
  "aui-ventures-adventure-coaching-mentorship-2026": {
    en: ["Moroccan media spotlight the mentors at Ventures Adventure", "Reporters followed the coaching sessions that helped student founders prepare for conversations with investors."],
    ar: ["الإعلام المغربي كيسلّط الضوء على التأطير فـ Ventures Adventure", "الصحافة تابعت كيفاش وجّدو الطلبة المشاريع ديالهم باش يعرضوها على المستثمرين."],
    es: ["La prensa marroquí destaca las mentorías de Ventures Adventure", "Los medios siguieron las sesiones de preparación de los estudiantes para sus encuentros con inversores."],
    ja: ["現地メディアが伝える Ventures Adventure のメンターたち", "投資家との面談に向けて、学生起業家を支援する個別指導の様子が紹介されました。"],
    zh: ["摩洛哥媒体聚焦 Ventures Adventure 创业辅导", "媒体记录了导师帮助学生创业者准备与投资者会面的过程。"],
  },
};

export function storyPreview(story: NewsArticle, lang: Language) {
  const [title, summary] = headlines[story.slug]?.[lang] ?? [story.title, story.summary];
  const date = new Intl.DateTimeFormat(lang, {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(new Date(story.isoDate));
  return { title, summary, date };
}
