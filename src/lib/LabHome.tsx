import ProductStage from "./ProductStage";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { localized, type Language } from "./locales";
import s from "./LabHome.module.css";

export const homeCopy = {
  en: {
    title: "AI Desktop Assistant and AI Browser for Windows",
    intro: "Automate tasks across Windows apps with Palama Co-Worker, or use Palama Browser to compare sources across tabs.",
    explore: "Explore products", about: "About the lab", products: "Our products", soon: "Coming soon",
    descriptions: ["Delegate tasks across Windows apps, files, and the terminal.", "Ask questions about the page you’re reading and compare information across tabs.", "Talk or type to a personal assistant that remembers your preferences and helps plan your day."],
    headings: ["Everything in its place.", "From open tabs to answers.", "A little help, right on time."],
    request: "Group this week’s invoices by client.", folders: "Client folders", note: "Before you go, bring the blue notebook.", mission: "We build software around the small decisions people make every day. What needs my attention? Which source should I trust? What can I hand off?", meet: "About PalamaLab", example: "See example", reset: "Reset",
    more: "Explore use cases", contact: "Get in touch", news: "Newsroom",
  },
  ar: {
    title: "ذكاء اصطناعي لسطح المكتب والتصفح والحياة اليومية",
    intro: "نطوّر في PalamaLab أدوات تساعدك على الكمبيوتر، وأثناء التصفح، وفي تفاصيل يومك.",
    explore: "استكشف المنتجات", about: "عن المختبر", products: "منتجاتنا", soon: "قريبًا",
    descriptions: ["فوّض مهامك بين تطبيقات ويندوز والملفات وسطر الأوامر.", "اطرح أسئلتك حول الصفحة التي تقرأها وقارن المعلومات بين التبويبات.", "تحدّث أو اكتب إلى مساعد شخصي يتذكّر تفضيلاتك ويساعدك في تنظيم يومك."],
    headings: ["كل شيء في مكانه.", "من التبويبات إلى الإجابات.", "مساعدة في وقتها."],
    request: "رتّب فواتير هذا الأسبوع حسب العميل.", folders: "مجلدات العملاء", note: "قبل أن تخرج، خذ الدفتر الأزرق معك.", mission: "نصمّم برامجنا حول أسئلة نطرحها كل يوم. ما الذي يستحق انتباهي؟ أيّ المصادر أصدّق؟ وما المهام التي يمكنني تفويضها؟", meet: "تعرّف علينا", example: "جرّب المثال", reset: "إعادة",
    more: "استكشف الاستخدامات", contact: "تواصل معنا", news: "الأخبار",
  },
  es: {
    title: "IA para tu escritorio, tu navegador y tu día a día",
    intro: "En PalamaLab creamos IA para tu escritorio, tu navegador y tu día a día.",
    explore: "Ver productos", about: "El laboratorio", products: "Nuestros productos", soon: "Próximamente",
    descriptions: ["Delega tareas entre aplicaciones de Windows, archivos y la terminal.", "Pregunta sobre la página que lees y compara información entre pestañas.", "Habla o escribe a un asistente personal que recuerda tus preferencias y te ayuda a planificar el día."],
    headings: ["Todo en su sitio.", "De pestañas a respuestas.", "Ayuda en el momento justo."],
    request: "Agrupa las facturas de esta semana por cliente.", folders: "Carpetas de clientes", note: "Antes de salir, lleva el cuaderno azul.", mission: "Diseñamos software para las pequeñas decisiones de cada día. ¿Qué requiere mi atención? ¿En qué fuente puedo confiar? ¿Qué puedo delegar?", meet: "Conócenos", example: "Ver ejemplo", reset: "Reiniciar",
    more: "Ver casos de uso", contact: "Contacto", news: "Noticias",
  },
  zh: {
    title: "面向桌面、浏览器和日常生活的人工智能",
    intro: "PalamaLab 打造的 AI 陪你处理桌面任务、浏览网页，安排日常生活。",
    explore: "探索产品", about: "关于实验室", products: "我们的产品", soon: "即将推出",
    descriptions: ["将跨 Windows 应用、文件和终端的任务交给助手。", "针对正在阅读的网页提问，比较多个标签页的信息。", "通过语音或文字与个人助手交流，让它记住你的偏好，帮你安排一天。"],
    headings: ["井然有序。", "从标签页中找到答案。", "恰到好处的提醒。"],
    request: "按客户整理本周的发票。", folders: "客户文件夹", note: "出门前，记得带上蓝色笔记本。", mission: "我们从日常生活中的小问题出发设计软件。哪些事值得关注？哪些来源可以信赖？哪些任务可以交给助手？", meet: "了解我们", example: "查看示例", reset: "重置",
    more: "查看使用场景", contact: "联系我们", news: "新闻",
  },
  ja: {
    title: "デスクトップ、ブラウザ、日常のためのAI",
    intro: "PalamaLabは、パソコンでの作業や調べもの、日常を支えるAIを開発しています。",
    explore: "製品を見る", about: "ラボについて", products: "製品紹介", soon: "近日公開",
    descriptions: ["Windowsアプリやファイル、ターミナルをまたぐ作業を任せられます。", "読んでいるページについて質問し、複数のタブの情報を比較できます。", "好みを覚えて一日の予定を整えるパーソナルアシスタントに、声や文字で相談できます。"],
    headings: ["すべてを整理。", "タブから答えへ。", "必要なときに、ひと声。"],
    request: "今週の請求書を顧客ごとに整理して。", folders: "顧客フォルダ", note: "出かける前に、青いノートを忘れずに。", mission: "日々の小さな判断を助けるソフトウェアを開発しています。何に集中するか。どの情報を信じるか。どの作業を任せるか。", meet: "私たちについて", example: "例を見る", reset: "リセット",
    more: "活用例を見る", contact: "お問い合わせ", news: "ニュース",
  },
};

const products = [
  {
    name: "Palama Co-Worker",
    icon: (
      <>
        <path d="M2 7.5 6.1 3.4Q6.8 2.7 8 2.7h8a6.1 6.1 0 0 1 0 12.2h-3.2l4.5-4.5a1.8 1.8 0 0 0-1.3-3.1H6.5Q4 7.3 2 7.5Z" />
        <path d="M3.5 21.6v-6.8L7 11.3h6l-3.2 3.2v1.3Z" />
      </>
    ),
  },
  {
    name: "Palama Browser",
    icon: (
      <>
        <path d="m2 21.8 3.4-13A8.5 8.5 0 1 1 14 19H8Z" />
        <path d="m9.2 10.8 8.1-3.5-3.5 8.1-1.2-3.3Z" />
      </>
    ),
  },
  {
    name: "Milo",
    icon: (
      <>
        <rect x="1" y="6" width="22" height="12" rx="6" />
        <rect x="4.6" y="9.5" width="14.8" height="5" rx="2.5" fill="currentColor" stroke="none" />
        <path d="M10.5 11.4v1.2m3-1.2v1.2" stroke="white" strokeWidth="1.1" />
      </>
    ),
  },
];

export default function LabHome({ lang }: { lang: Language }) {
  const c = homeCopy[lang];
  const urls = [localized(lang, "/download"), localized(lang, "/browser"), "/milo"];
  return (
    <div id="home" className={s.home}>
      <section className={s.hero}>
        <div className={s.lead}>
          <h1 dir="ltr">PalamaLab<span>.</span></h1>
          <div>
            <p>{c.intro}</p>
            <a href="#products" className={s.cta}>{c.explore}<ArrowDown size={18} /></a>
          </div>
        </div>
        <Image src="/lab/gallery.webp" alt="" width={2022} height={778} priority unoptimized className={s.art} />
        <div className={s.shortcuts}>
          {products.map(({ name, icon }, i) => (
            <Link key={name} href={urls[i]}>
              <svg className={s.mark} aria-hidden="true" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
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
        {lang === "en" && (
          <div className={s.answers}>
            <div>
              <h2>What is an AI agent?</h2>
              <p>An AI agent uses tools to carry out a task you describe. For example, you can ask <Link href="/download">Palama Co-Worker</Link> to sort invoices into client folders and list the files it couldn’t match.</p>
            </div>
            <div>
              <h2>What is an AI browser?</h2>
              <p>An AI browser lets you ask questions about the pages you have open. In <Link href="/browser">Palama Browser</Link>, open two product pages and ask the assistant to compare prices, warranties and return windows in a table.</p>
            </div>
          </div>
        )}
      </section>
      <section className={s.lab}>
        <Image src="/lab/studio.webp" alt="" width={1536} height={1024} unoptimized />
        <div>
          <h2>{c.about}</h2>
          <p>{c.mission}</p>
          <Link href={localized(lang, "/company")}>{c.meet}<ArrowUpRight size={18}/></Link>
          <Link href="/news">{c.news}<ArrowUpRight size={18}/></Link>
          <Link href={localized(lang, "/contact")}>{c.contact}<ArrowUpRight size={18}/></Link>
        </div>
      </section>
    </div>
  );
}
