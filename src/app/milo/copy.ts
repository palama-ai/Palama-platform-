import type { Language } from "@/lib/locales";

type Example = [label: string, question: string, reply: string, followUp: string, result: string];
type MiloCopy = {
  greeting: string;
  name: string;
  intro: string;
  soon: string;
  replay: string;
  seeExamples: string;
  illustration: string;
  examplesTitle: string;
  choose: string;
  examples: [Example, Example, Example, Example, Example];
  faq: string;
  answers: [string, string][];
};

export const miloCopy: Record<Language, MiloCopy> = {
  en: {
    greeting: "Meet ", name: "Milo",
    intro: "Your personal AI assistant. Milo checks your inbox, finds the details you need and helps you plan your day.",
    soon: "Coming soon",
    replay: "Watch again",
    seeExamples: "See examples",
    illustration: "A star in a red fez pours mint tea while a pink traveller points to her watch and holds up two train tickets.",
    examplesTitle: "A day with Milo",
    choose: "Pick an example to see the conversation.",
    examples: [
      ["Morning", "Can I fit in a run before my first call?", "Your call is at 10. You have time for a 30-minute run and a shower.", "Remind me at 9:50", "I’ll remind you ten minutes before the call."],
      ["Email", "Did the hotel confirm our booking?", "Yes. Your confirmation email says you can check in on Friday from 3 pm.", "Show booking details", "Two nights in a double room, breakfast included. Check out on Sunday by 11 am."],
      ["Memory", "What was that cake Dad loved?", "The lemon cake from Nora’s. You saved a note after his birthday.", "Remind me to order it tomorrow", "Tomorrow at 9 am, I’ll remind you to order Dad’s cake."],
      ["Guests", "My cousins will be here in 30 minutes. What do I do first?", "Tidy the living room, set out the glasses and pastries, then put the kettle on ten minutes before they arrive.", "Remind me about the tea", "I’ll remind you in 20 minutes. That leaves ten minutes for the tea."],
      ["Breaks", "I’ve been at my desk all afternoon.", "You have half an hour before dinner. How about a short walk?", "Give me ten minutes", "I’ll remind you to take a walk in ten minutes."],
    ],
    faq: "Getting to know Milo",
    answers: [
      ["Can I talk to Milo?", "You can speak or type in the app."],
      ["Who decides what Milo can access?", "You do. Connect email or your calendar when you need them. Computer control stays off until you turn it on."],
      ["Where will I see reminders?", "On your desktop, a reminder can appear at the top of the screen while you’re using another app."],
      ["Can I use Milo today?", "Milo is still in development. These examples don’t access your accounts or set real reminders."],
    ],
  },
  ar: {
    greeting: "أنا ", name: "ميلو",
    intro: "مساعدك الشخصي. كنعاونك ترتّب نهارك، تقلّب على إيميل مهم وتوجد للمواعيد ديالك.",
    soon: "قريباً",
    replay: "عاود شوف",
    seeExamples: "شوف الأمثلة",
    illustration: "النجمة بالطربوش كتصبّ أتاي، وصاحبتها فوق الفاليزة كتشير للساعة وفيدها جوج تذاكر.",
    examplesTitle: "نهار مع ميلو",
    choose: "اختار شي مثال وشوف كيفاش كيجاوبك ميلو.",
    examples: [
      ["الصباح", "واش نلحق نجري قبل أول مكالمة؟", "المكالمة مع العشرة. عندك الوقت تجري نص ساعة وتدوش.", "فكّرني قبل المكالمة بعشر دقايق", "واخا، نفكّرك عشر دقايق قبل المكالمة."],
      ["الإيميل", "واش الأوطيل أكّد لينا الحجز؟", "إيه، صيفطو ليك التأكيد فالإيميل. تقدر تدخل نهار الجمعة من التلاتة دالعشية.", "ورّيني التفاصيل", "جوج ليالي فبيت لجوج، والفطور داخل فالثمن. الخروج نهار الحد قبل الحداش دالصباح."],
      ["الذاكرة", "آش من حلوة عجبات بابا العام اللي فات؟", "ديك الطورطة بالحامض من عند نورة. قلتيها ليا من بعد عيد ميلادو.", "فكّرني نوصّي عليها غدا", "غدا مع التسعود دالصباح نفكّرك توصي على الطورطة."],
      ["الضياف", "جايين عندنا الضياف من هنا لنص ساعة. باش نبدا؟", "رتّب الصالون، وحطّ الكيسان والحلوة. ملي يبقاو عشر دقايق دير الما يسخن.", "فكّرني بأتاي", "واخا، نفكّرك من هنا لعشرين دقيقة. غيبقاو ليك عشر دقايق توجّد أتاي."],
      ["الراحة", "عييت، العشية كاملة وأنا قدّام البيسي.", "باقي نص ساعة للعشا. آش بان ليك تخرج تدور شوية؟", "عطيني عشر دقايق", "واخا، من هنا لعشر دقايق نفكّرك تخرج تتمشّى."],
    ],
    faq: "باش تعرف ميلو كثر",
    answers: [
      ["واش نقدر نهضر مع ميلو؟", "فالتطبيق تقدر تهضر معاه ولا تكتب ليه."],
      ["آش يقدر يشوف ميلو؟", "نتا اللي كتختار واش تربط الإيميل ولا التقويم. ميلو ما يقدرش يتحكّم فالكمبيوتر حتى تسمح ليه."],
      ["فين غيبان ليا التذكير؟", "فالكمبيوتر يقدر يبان ليك التذكير فوق فالشاشة، حتى إلا كنتي خدام فتطبيق آخر."],
      ["واش نقدر نستعمل ميلو دابا؟", "ما زال كنوجدو ميلو. هادو غير أمثلة، ما كيدخلوش لحساباتك وما كيبرمجوش تذكيرات حقيقية."],
    ],
  },
  es: {
    greeting: "Hola, soy ", name: "Milo",
    intro: "Tu asistente personal de IA. Milo revisa tu correo, encuentra la información que necesitas y te ayuda a organizar el día.",
    soon: "Próximamente",
    replay: "Volver a ver",
    seeExamples: "Ver ejemplos",
    illustration: "Una estrella con fez sirve té. Su amiga señala el reloj con los billetes en la mano.",
    examplesTitle: "Un día con Milo",
    choose: "Elige un ejemplo para ver la conversación.",
    examples: [
      ["Mañana", "¿Puedo salir a correr antes de mi primera llamada?", "Es a las diez. Te da tiempo a correr media hora y ducharte.", "Avísame a las 9:50", "Te avisaré diez minutos antes de la llamada."],
      ["Correo", "¿El hotel confirmó la reserva?", "Sí, según el correo puedes entrar el viernes a partir de las tres de la tarde.", "Ver la reserva", "Dos noches en habitación doble con desayuno. Salida el domingo antes de las once."],
      ["Memoria", "¿Qué tarta le gustó tanto a papá?", "La de limón de Nora. Guardaste una nota después de su cumpleaños.", "Recuérdame pedirla mañana", "Mañana a las nueve te recordaré que encargues la tarta."],
      ["Visitas", "Mis primos llegan en media hora. ¿Por dónde empiezo?", "Ordena el salón, prepara los vasos y los dulces y pon el agua a hervir diez minutos antes de que lleguen.", "Recuérdame lo del té", "Te avisaré en veinte minutos. Tendrás diez minutos para preparar el té."],
      ["Descanso", "Llevo toda la tarde trabajando.", "Queda media hora para cenar. ¿Te apetece dar un paseo?", "Dame diez minutos", "Te recordaré que salgas a caminar en diez minutos."],
    ],
    faq: "Conoce a Milo",
    answers: [
      ["¿Puedo hablar con Milo?", "En la aplicación puedes hablar o escribir."],
      ["¿Qué puede ver Milo?", "Tú eliges si conectas el correo o el calendario. El control del ordenador solo se activa si das permiso."],
      ["¿Dónde veré los recordatorios?", "En la parte superior de la pantalla del ordenador, incluso mientras usas otra aplicación."],
      ["¿Ya puedo usar Milo?", "Milo sigue en desarrollo. Estos ejemplos no acceden a tus cuentas ni crean recordatorios reales."],
    ],
  },
  zh: {
    greeting: "你好，我是 ", name: "Milo",
    intro: "你的个人 AI 助手。Milo 帮你查邮件、找信息、安排一天的日程。",
    soon: "即将上线",
    replay: "再看一次",
    seeExamples: "查看示例",
    illustration: "戴红帽的星星在倒茶，粉色的朋友拿着两张车票，指着手表。",
    examplesTitle: "和 Milo 的一天",
    choose: "选择一个场景，看看对话示例。",
    examples: [
      ["早晨", "第一次通话前来得及跑步吗？", "十点才开始，你有时间跑半小时再洗个澡。", "九点五十分提醒我", "我会在通话前十分钟提醒你。"],
      ["邮件", "酒店确认预订了吗？", "确认了，邮件说周五下午三点起可以入住。", "查看预订详情", "双人间两晚，含早餐。周日上午十一点前退房。"],
      ["记忆", "爸爸喜欢哪款蛋糕来着？", "诺拉家的柠檬蛋糕。上次他过完生日你记了下来。", "明天提醒我订蛋糕", "明天上午九点提醒你订蛋糕。"],
      ["来客", "亲戚半小时后就到，先做什么？", "先整理客厅，摆好茶杯和点心，他们到之前十分钟开始烧水。", "提醒我泡茶", "二十分钟后提醒你，还剩十分钟泡茶。"],
      ["休息", "我坐了一下午了。", "离晚饭还有半小时，出去走走怎么样？", "再等十分钟", "十分钟后提醒你出去走走。"],
    ],
    faq: "了解 Milo",
    answers: [
      ["能和 Milo 说话吗？", "在应用里可以说话或打字。"],
      ["Milo 能看到什么？", "由你决定是否连接邮箱或日历。只有你主动开启后，Milo 才能操作电脑。"],
      ["在哪里查看提醒？", "使用其他应用时，提醒也可以出现在电脑屏幕顶部。"],
      ["现在能用 Milo 吗？", "Milo 仍在开发中。演示不会访问你的账号或创建真实提醒。"],
    ],
  },
  ja: {
    greeting: "こんにちは、", name: "Miloです",
    intro: "あなた専用の AI アシスタント。メールの確認、必要な情報の検索、予定の整理をお手伝いします。",
    soon: "近日公開",
    replay: "もう一度見る",
    seeExamples: "使い方の例を見る",
    illustration: "赤い帽子の星がお茶を注ぎ、ピンクの友達が切符を持って時計を指しています。",
    examplesTitle: "Milo と過ごす一日",
    choose: "場面を選ぶと、会話の例が表示されます。",
    examples: [
      ["朝", "最初の通話の前に走れる？", "通話は10時から。30分走ってシャワーを浴びる時間があります。", "9時50分に教えて", "通話の10分前にお知らせします。"],
      ["メール", "ホテルから予約確認が来た？", "はい。メールによると金曜日の午後3時からチェックインできます。", "予約の詳細を見る", "朝食付きのダブルルームに2泊です。日曜日の午前11時までにチェックアウトしてください。"],
      ["記憶", "お父さんが気に入ったケーキは？", "ノラのレモンケーキです。誕生日の後にメモしていました。", "明日注文するよう教えて", "明日の朝9時にお知らせします。"],
      ["来客", "あと30分でいとこが来る。何から始めよう？", "居間を片付け、お菓子とグラスを並べて、到着の10分前にお湯を沸かしましょう。", "お茶の時間を教えて", "20分後にお知らせします。お茶を用意する時間が10分あります。"],
      ["休憩", "午後はずっと机に向かっていたよ。", "夕食まであと30分。少し散歩しませんか？", "あと10分待って", "10分後に散歩の時間をお知らせします。"],
    ],
    faq: "Milo について",
    answers: [
      ["Milo と話せますか？", "アプリでは音声でも文字でも会話できます。"],
      ["Milo は何にアクセスしますか？", "メールとカレンダーは必要に応じて接続できます。パソコンの操作は許可するまで無効です。"],
      ["リマインダーはどこに表示されますか？", "他のアプリを使っていても、パソコンの画面上部に表示できます。"],
      ["今すぐ使えますか？", "Milo は開発中です。このデモではアカウントにアクセスせず、実際のリマインダーも設定しません。"],
    ],
  },
};
