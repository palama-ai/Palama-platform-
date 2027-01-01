import ProductStage from "./ProductStage";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { localized, type Language } from "./locales";
import s from "./LabHome.module.css";

export const homeCopy = {
  en: {
    title: "AI that feels at home | PalamaLab",
    intro: "Organize your files, compare open tabs, and plan your day with PalamaLab.",
    explore: "Explore products", about: "About the lab", products: "Our products", soon: "Coming soon",
    descriptions: ["Ask Co-Worker to sort a week of invoices into folders by client.", "Compare prices and cancellation policies across your open travel tabs.", "Tell Milo what’s on your mind and turn it into a plan for the day."],
    headings: ["Everything in its place.", "From open tabs to answers.", "A little help, right on time."],
    request: "Group this week’s invoices by client.", folders: "Client folders", note: "Before you go, bring the blue notebook.", mission: "We build tools for the way people work, browse and live. Our starting point is Morocco, where a workday can switch between Darija, French and English before the first glass of tea.", meet: "About PalamaLab", example: "See example", reset: "Reset",
    more: "Explore use cases", contact: "Get in touch", news: "Newsroom",
  },
  ar: {
    title: "ذكاء اصطناعي منّا وفينا",
    intro: "رتّب ملفاتك، قارن بين الصفحات المفتوحة وخطّط لنهارك مع بالاما.",
    explore: "استكشف المنتجات", about: "عن المختبر", products: "منتجاتنا", soon: "قريبًا",
    descriptions: ["فوّض مهامك بين تطبيقات ويندوز والملفات وسطر الأوامر.", "اطرح أسئلتك حول الصفحة التي تقرأها وقارن المعلومات بين التبويبات.", "تحدّث أو اكتب إلى مساعد شخصي يتذكّر تفضيلاتك ويساعدك في تنظيم يومك."],
    headings: ["كل شيء في مكانه.", "من التبويبات إلى الإجابات.", "مساعدة في وقتها."],
    request: "رتّب فواتير هذا الأسبوع حسب العميل.", folders: "مجلدات العملاء", note: "قبل أن تخرج، خذ الدفتر الأزرق معك.", mission: "نصمّم برامجنا حول أسئلة نطرحها كل يوم. ما الذي يستحق انتباهي؟ أيّ المصادر أصدّق؟ وما المهام التي يمكنني تفويضها؟", meet: "تعرّف علينا", example: "جرّب المثال", reset: "إعادة",
    more: "استكشف الاستخدامات", contact: "تواصل معنا", news: "الأخبار",
  },
  es: {
    title: "IA que se siente como en casa",
    intro: "En PalamaLab creamos IA para tu escritorio, tu navegador y tu día a día.",
    explore: "Ver productos", about: "El laboratorio", products: "Nuestros productos", soon: "Próximamente",
    descriptions: ["Delega tareas entre aplicaciones de Windows, archivos y la terminal.", "Pregunta sobre la página que lees y compara información entre pestañas.", "Habla o escribe a un asistente personal que recuerda tus preferencias y te ayuda a planificar el día."],
    headings: ["Todo en su sitio.", "De pestañas a respuestas.", "Ayuda en el momento justo."],
    request: "Agrupa las facturas de esta semana por cliente.", folders: "Carpetas de clientes", note: "Antes de salir, lleva el cuaderno azul.", mission: "Diseñamos software para las pequeñas decisiones de cada día. ¿Qué requiere mi atención? ¿En qué fuente puedo confiar? ¿Qué puedo delegar?", meet: "Conócenos", example: "Ver ejemplo", reset: "Reiniciar",
    more: "Ver casos de uso", contact: "Contacto", news: "Noticias",
  },
  zh: {
    title: "让 AI 自然融入日常",
    intro: "PalamaLab 打造的 AI 陪你处理桌面任务、浏览网页，安排日常生活。",
    explore: "探索产品", about: "关于实验室", products: "我们的产品", soon: "即将推出",
    descriptions: ["将跨 Windows 应用、文件和终端的任务交给助手。", "针对正在阅读的网页提问，比较多个标签页的信息。", "通过语音或文字与个人助手交流，让它记住你的偏好，帮你安排一天。"],
    headings: ["井然有序。", "从标签页中找到答案。", "恰到好处的提醒。"],
    request: "按客户整理本周的发票。", folders: "客户文件夹", note: "出门前，记得带上蓝色笔记本。", mission: "我们从日常生活中的小问题出发设计软件。哪些事值得关注？哪些来源可以信赖？哪些任务可以交给助手？", meet: "了解我们", example: "查看示例", reset: "重置",
    more: "查看使用场景", contact: "联系我们", news: "新闻",
  },
  ja: {
    title: "暮らしになじむAI",
    intro: "PalamaLabは、パソコンでの作業や調べもの、日常を支えるAIを開発しています。",
    explore: "製品を見る", about: "ラボについて", products: "製品紹介", soon: "近日公開",
    descriptions: ["Windowsアプリやファイル、ターミナルをまたぐ作業を任せられます。", "読んでいるページについて質問し、複数のタブの情報を比較できます。", "好みを覚えて一日の予定を整えるパーソナルアシスタントに、声や文字で相談できます。"],
    headings: ["すべてを整理。", "タブから答えへ。", "必要なときに、ひと声。"],
    request: "今週の請求書を顧客ごとに整理して。", folders: "顧客フォルダ", note: "出かける前に、青いノートを忘れずに。", mission: "日々の小さな判断を助けるソフトウェアを開発しています。何に集中するか。どの情報を信じるか。どの作業を任せるか。", meet: "私たちについて", example: "例を見る", reset: "リセット",
    more: "活用例を見る", contact: "お問い合わせ", news: "ニュース",
  },
};

const brandCopy = {
  en: {
    headline: "AI that feels ", accent: "at home.",
    meetMilo: "Meet Milo", cultureTitle: "Milo f darna.",
    cultureBody: "Guests are on their way. You have half an hour. Ask Milo to turn the rush into a plan, from picking up pastries to putting the tea on.",
    about: "From Morocco, for everyone.",
  },
  ar: {
    headline: "ذكاء اصطناعي ", accent: "منّا وفينا.",
    meetMilo: "تعرّف على ميلو", cultureTitle: "ميلو فدارنا.",
    cultureBody: "الضياف فالطريق وباقي غير نص ساعة؟ قول لميلو يرتّب ليكم شكون يجيب الحلوة، شكون يوجّد الصالون وفاش تحطّو أتاي.",
    about: "من المغرب للعالم.",
  },
  es: {
    headline: "IA que se siente ", accent: "como en casa.",
    meetMilo: "Conoce a Milo", cultureTitle: "Milo f darna.",
    cultureBody: "Las visitas llegan en media hora. Pídele a Milo que organice los preparativos, desde comprar los dulces hasta preparar el té.",
    about: "Desde Marruecos para el mundo.",
  },
  zh: {
    headline: "让 AI 自然融入", accent: "日常。",
    meetMilo: "认识 Milo", cultureTitle: "Milo f darna.",
    cultureBody: "客人半小时后就到。从买点心到泡茶，让 Milo 帮全家安排好分工。",
    about: "源自摩洛哥，面向世界。",
  },
  ja: {
    headline: "暮らしになじむ", accent: "AI。",
    meetMilo: "Miloに会う", cultureTitle: "Milo f darna.",
    cultureBody: "来客まであと30分。お菓子の買い出しからお茶の支度まで、家族の分担をMiloに相談しましょう。",
    about: "モロッコから世界へ。",
  },
};

const products = [
  {
    name: "Palama Co-Worker",
    icon: <>
      <path d="M3 26.4 4.8 13C5.6 6.9 10.6 3 16.8 3 23.3 3 28 7.3 28 13.3 28 20 22.8 24.7 15.3 24.7a3 3 0 0 1 0-6c4 0 6.4-2.2 6.4-5.4 0-2.6-1.8-4.3-4.9-5.9-3.4 1.5-5.2 3.3-5.6 6.2L9.4 27a3.22 3.22 0 0 1-6.4-.6Z" />
      <circle cx="16.6" cy="13.6" r="2.7" fill="var(--orange)" stroke="none" />
    </>,
  },
  {
    name: "Palama Browser",
    icon: <>
      <circle cx="16" cy="16" r="13" />
      <path d="M22.7 9.3 19 19l-9.7 3.7L13 13Z" />
      <circle cx="16" cy="16" r="1.6" fill="currentColor" stroke="none" />
    </>,
  },
  {
    name: "Milo",
    icon: <>
      <g transform="scale(1.333333)" strokeWidth="1.45">
        <rect x="1" y="6" width="22" height="12" rx="6" />
        <rect x="4.6" y="9.5" width="14.8" height="5" rx="2.5" fill="currentColor" stroke="none" />
        <path d="M10.5 11.4v1.2m3-1.2v1.2" stroke="white" strokeWidth="1.1" />
      </g>
    </>,
  },
];

export default function LabHome({ lang }: { lang: Language }) {
  const c = homeCopy[lang];
  const brand = brandCopy[lang];
  const urls = [localized(lang, "/download"), localized(lang, "/browser"), localized(lang, "/milo")];
  return (
    <div id="home" className={s.home} lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <section className={s.hero}>
        <div className={s.lead}>
          <h1>{brand.headline}<span>{brand.accent}</span></h1>
          <p>{c.intro}</p>
          <div className={s.heroActions}>
            <a href="#products" className={s.primaryCta}>{c.explore}<ArrowDown size={17} /></a>
            <Link href={urls[2]} className={s.secondaryCta}>{brand.meetMilo}<ArrowUpRight size={17} /></Link>
          </div>
        </div>
        <div className={s.panorama}>
          <Image src="/brand/marrakech.webp" alt="" fill sizes="(max-width: 650px) 165vw, 100vw" priority />
        </div>
        <div className={s.shortcuts}>
          {products.map(({ name, icon }, i) => (
            <Link key={name} href={urls[i]}>
              <svg className={s.mark} viewBox="0 0 32 32" aria-hidden="true" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {icon}
              </svg>
              <bdi>{name}</bdi>
              {i === 2 && <small>{c.soon}</small>}
              <ArrowUpRight size={20} />
            </Link>
          ))}
        </div>
      </section>
      <section className={s.products} id="products">
        <div className={s.heading}>
          <h2>{c.products}</h2>
          <Link href={localized(lang, "/use-cases")}>{c.more}<ArrowUpRight size={18} /></Link>
        </div>
        <ProductStage names={products.map(p => p.name)} urls={urls} copy={c} />
      </section>
      <section className={s.culture}>
        <div className={s.cultureCopy}>
          <bdi className={s.tag} dir="rtl">#بالاما_فدارنا</bdi>
          <h2>{brand.cultureTitle}</h2>
          <p>{brand.cultureBody}</p>
          <Link href={urls[2]} className={s.cultureLink}>{brand.meetMilo}<ArrowUpRight size={18} /></Link>
        </div>
        <Image className={s.tea} src="/brand/darna-home.webp" alt="" width={1402} height={1122} sizes="(max-width:760px) 90vw, 42vw" />
      </section>
        {lang === "en" && (
          <div className={s.answers}>
            <details>
              <summary>What is an AI agent?</summary>
              <p>An AI agent uses tools to carry out a task you describe. For example, you can ask <Link href="/download">Palama Co-Worker</Link> to sort invoices into client folders and list the files it couldn’t match.</p>
            </details>
            <details>
              <summary>What is an AI browser?</summary>
              <p>An AI browser lets you ask questions about the pages you have open. In <Link href="/browser">Palama Browser</Link>, open two product pages and ask the assistant to compare prices, warranties and return windows in a table.</p>
            </details>
          </div>
        )}
      <section className={s.lab}>
        <div className={s.labIntro}>
          <div className={s.labKicker}>{c.about}</div>
          <h2>{brand.about}</h2>
          <p>{c.mission}</p>
        </div>
        <div className={s.labLinks}>
          <Link href={localized(lang, "/company")}>{c.meet}<ArrowUpRight size={18}/></Link>
          <Link href={localized(lang, "/news")}>{c.news}<ArrowUpRight size={18}/></Link>
          <Link href={localized(lang, "/contact")}>{c.contact}<ArrowUpRight size={18}/></Link>
        </div>
      </section>
    </div>
  );
}
