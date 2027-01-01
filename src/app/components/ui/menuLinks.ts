import { localized, translatedPaths, type Language } from "@/lib/locales";
import { BriefcaseBusiness, Code2, Coffee, Layers, Download, Users, Building2 } from "lucide-react";

const copy = {
  en: {
    products:"Products", cases:"Use cases", pricing:"Pricing", company:"Company", start:"Get started", more:"More", resources:"Resources",
    cowork:"Work with files and apps", milo:"Plan your day and stay organized", browser:"Search and browse the web",
    download:"Download the app", overview:"All products", business:"For business", developers:"For developers", personal:"Personal use", teams:"For teams", home:"At home with Milo", all:"All use cases",
    plans:"Compare plans", free:"Palama Access (Free)", dashboard:"Dashboard", about:"About PalamaLab", intro:"Company overview", creators:"Creator program", news:"Newsroom", contact:"Contact us",
    login:"Log in", signup:"Create account", devices:"Devices", logout:"Log out", open:"Open menu", close:"Close menu", account:"Account"
  },
  ar: {
    products:"المنتجات", cases:"الاستخدامات", pricing:"الأسعار", company:"الشركة", start:"ابدأ من هنا", more:"المزيد", resources:"روابط مفيدة",
    cowork:"خدم على ملفاتك وتطبيقاتك", milo:"نظّم نهارك ومهامك", browser:"تصفّح الإنترنت وبحث على اللي بغيتي",
    download:"حمّل التطبيق", overview:"جميع المنتجات", business:"للأعمال", developers:"للمطوّرين", personal:"للاستخدام الشخصي", teams:"لفرق العمل", home:"ميلو فدارنا", all:"جميع الاستخدامات",
    plans:"قارن الباقات", free:"Palama Access مجاناً", dashboard:"لوحة الحساب", about:"من نحن", intro:"نظرة على الشركة", creators:"برنامج صنّاع المحتوى", news:"الأخبار", contact:"تواصل معنا",
    login:"تسجيل الدخول", signup:"إنشاء حساب", devices:"الأجهزة", logout:"تسجيل الخروج", open:"فتح القائمة", close:"إغلاق القائمة", account:"الحساب"
  },
  es: {
    products:"Productos", cases:"Casos de uso", pricing:"Precios", company:"Empresa", start:"Para empezar", more:"Más", resources:"Recursos",
    cowork:"Trabaja con tus archivos y aplicaciones", milo:"Organiza tu día y tus tareas", browser:"Busca y navega por internet",
    download:"Descargar la aplicación", overview:"Todos los productos", business:"Para empresas", developers:"Para desarrolladores", personal:"Uso personal", teams:"Para equipos", home:"En casa con Milo", all:"Todos los casos de uso",
    plans:"Comparar planes", free:"Palama Access (gratis)", dashboard:"Panel de control", about:"Quiénes somos", intro:"Nuestra empresa", creators:"Programa de creadores", news:"Noticias", contact:"Contacto",
    login:"Iniciar sesión", signup:"Crear cuenta", devices:"Dispositivos", logout:"Cerrar sesión", open:"Abrir menú", close:"Cerrar menú", account:"Cuenta"
  },
  zh: {
    products:"产品", cases:"使用场景", pricing:"价格", company:"公司", start:"开始使用", more:"更多", resources:"资源",
    cowork:"处理文件并使用应用", milo:"安排日程和日常任务", browser:"搜索和浏览网页",
    download:"下载应用", overview:"所有产品", business:"企业应用", developers:"开发者", personal:"个人使用", teams:"团队协作", home:"Milo 在家", all:"所有使用场景",
    plans:"比较方案", free:"Palama Access（免费）", dashboard:"控制面板", about:"关于 PalamaLab", intro:"公司概况", creators:"创作者计划", news:"新闻", contact:"联系我们",
    login:"登录", signup:"创建账户", devices:"设备", logout:"退出登录", open:"打开菜单", close:"关闭菜单", account:"账户"
  },
  ja: {
    products:"製品", cases:"活用事例", pricing:"料金", company:"会社情報", start:"はじめに", more:"その他", resources:"リソース",
    cowork:"ファイルやアプリで作業", milo:"毎日の予定やタスクを整理", browser:"ウェブを検索・閲覧",
    download:"アプリをダウンロード", overview:"すべての製品", business:"ビジネス向け", developers:"開発者向け", personal:"個人向け", teams:"チーム向け", home:"おうちで Milo", all:"すべての活用事例",
    plans:"プラン比較", free:"Palama Access（無料）", dashboard:"ダッシュボード", about:"PalamaLab について", intro:"会社概要", creators:"クリエイタープログラム", news:"ニュース", contact:"お問い合わせ",
    login:"ログイン", signup:"アカウント作成", devices:"デバイス", logout:"ログアウト", open:"メニューを開く", close:"メニューを閉じる", account:"アカウント"
  }
};

export function menuLinks(lang: Language) {
  const t = copy[lang];
  const url = (path: string) => translatedPaths.some(p => p === path.split("#")[0]) ? localized(lang, path) : path;
  const product = (index: number, description: string, path: string) => ({ index, description, path });
  const item = (label: string, icon: typeof Coffee, path: string) => ({ label, icon, path });
  const extra = (label: string, path: string) => ({ label, path });
  const groups = [
    { label:t.products, path:"/products", heading:t.start,
      main:[product(0,t.cowork,"/download"),product(2,t.milo,"/milo"),product(1,t.browser,"/browser")],
      links:[extra(t.download,"/download"),extra(t.overview,"/products")] },
    { label:t.cases, path:"/use-cases", heading:t.more,
      main:[item(t.business,BriefcaseBusiness,"/use-cases#business"),item(t.developers,Code2,"/use-cases#developers"),item(t.personal,Coffee,"/use-cases#personal")],
      links:[extra(t.teams,"/use-cases#teams"),extra(t.home,"/use-cases#home"),extra(t.all,"/use-cases")] },
    { label:t.pricing, path:"/pricing", heading:t.start,
      main:[item(t.plans,Layers,"/pricing"),item(t.download,Download,"/download")],
      links:[extra(t.free,"/pricing"),extra(t.dashboard,"/dashboard")] },
    { label:t.company, path:"/company", heading:t.resources,
      main:[item(t.about,Users,"/company/about"),item(t.intro,Building2,"/company")],
      links:[extra(t.creators,"/creators"),extra(t.news,"/news"),extra(t.contact,"/contact")] },
  ];
  return { t, groups, url };
}
