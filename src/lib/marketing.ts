import type { Language, Section } from "./locales";

type Copy = {
  pages: Record<Section, [string, string, string]>;
  examples: string[];
  steps: string[];
  actions: [string, string, string, string, string, string];
};

export const marketing: Record<Exclude<Language, "en">, Copy> = {
  ar: {
    pages: {
      "/": ["الرئيسية", "مساعد ذكاء اصطناعي لسطح المكتب والمتصفح على Windows", "صف ما تريد إنجازه بلغتك. يجمع Palama بين تطبيقاتك وملفاتك والمتصفح وسطر الأوامر لتنفيذ خطوات المهمة في مساحة عمل واحدة."],
      "/products": ["المنتجات", "اكتشف منتجات Palama لنظام Windows", "اختر Co-Worker للمهام التي تتنقل فيها بين التطبيقات والملفات، أو استخدم Palama Browser إذا كان عملك يبدأ وينتهي على الويب."],
      "/browser": ["المتصفح", "Palama Browser متصفح بمساعد ذكاء اصطناعي مدمج", "تصفّح الويب باستخدام Chromium وافتح المساعد في اللوحة الجانبية لتلخيص الصفحات ومقارنة المعلومات في جداول Markdown. يتشارك المتصفح وCo-Worker حصة الاستخدام نفسها."],
      "/download": ["التنزيل", "تنزيل Palama Co-Worker لنظام Windows", "ثبّت مساعد سطح المكتب من Microsoft Store وابدأ بمهمة صغيرة مثل مقارنة ملفين أو تلخيص ملاحظات مشروع."],
      "/use-cases": ["أمثلة", "أربع مهام يمكنك أتمتتها مع Palama", "ابدأ بأحد الطلبات التالية وحدّد الملفات أو الصفحات المطلوبة وشكل النتيجة التي تريد مراجعتها."],
      "/pricing": ["الأسعار", "خطط Palama وأسعار الاشتراك", "ابدأ مجانًا مع Access أو اختر Flow أو Prime لزيادة سعة الاستخدام الأسبوعية. الأسعار بالدولار الأمريكي."],
      "/company": ["الشركة", "عن PalamaLab", "نطوّر برامج ذكاء اصطناعي تساعدك على إنجاز العمل على Windows، من البحث في صفحات الويب إلى معالجة الملفات المحلية وإعداد التقارير."],
      "/contact": ["تواصل معنا", "تحدث مع مستشار PalamaLab الصوتي", "ناقش احتياجات فريقك مع مستشار الذكاء الاصطناعي واسأل عن بنية النظام أو دمج المتصفح أو نشر Palama على أجهزة الفريق."]
    },
    examples: ["قارن الفواتير بسجل المدفوعات وضع المبالغ غير المتطابقة في جدول.", "شغّل الاختبارات وحدّد سبب الفشل واقترح تعديلًا ثم أعد الاختبار.", "صنّف علامات التبويب المفتوحة حسب المشروع وحدّد الصفحات المكررة.", "حوّل ملاحظاتي إلى تحديث للفريق يوضّح الإنجازات والعوائق والخطوة التالية."],
    steps: ["افتح صفحة Palama Co-Worker في متجر Microsoft.", "اختر التثبيت ثم افتح التطبيق من قائمة ابدأ.", "سجّل الدخول وحدّد الملفات اللازمة واكتب طلبك ثم راجع النتيجة."],
    actions: ["افتح في Microsoft Store", "شهريًا", "سنويًا", "اختيار الخطة", "بدء الاستشارة", "بالإنجليزية"]
  },
  es: {
    pages: {
      "/": ["Inicio", "Asistente de IA para el escritorio y el navegador en Windows", "Describe tu objetivo. Palama trabaja con tus aplicaciones, archivos, navegador y terminal para completar tareas de varios pasos en un mismo espacio."],
      "/products": ["Productos", "Herramientas de IA de Palama para Windows", "Elige Co-Worker para trabajar entre aplicaciones y archivos locales, o Palama Browser para investigar y comparar información en la web."],
      "/browser": ["Navegador", "Palama Browser, un navegador con IA integrada", "Explora la web con Chromium. Resume páginas y compara datos en tablas Markdown desde el panel lateral. El navegador comparte tu cuota de uso con Co-Worker."],
      "/download": ["Descargar", "Descarga Palama Co-Worker para Windows", "Instala el asistente de escritorio desde Microsoft Store. Empieza con una tarea sencilla, como comparar dos archivos o resumir las notas de un proyecto."],
      "/use-cases": ["Ejemplos", "Cuatro tareas que puedes automatizar con Palama", "Prueba estas instrucciones con tus propios datos. Indica qué archivos o páginas consultar y en qué formato quieres revisar el resultado."],
      "/pricing": ["Precios", "Planes y precios de Palama", "Empieza gratis con Access o amplía tu capacidad semanal con Flow o Prime. Los precios se indican en dólares estadounidenses."],
      "/company": ["Empresa", "Conoce PalamaLab", "Desarrollamos software de IA para trabajar en Windows, desde la investigación en la web hasta el análisis de archivos locales y la preparación de informes."],
      "/contact": ["Contacto", "Habla con el asesor de voz de PalamaLab", "Cuéntale a nuestro asesor de IA qué necesita tu equipo. Pregunta por la arquitectura, la integración del navegador o la instalación en varios equipos."]
    },
    examples: ["Compara las facturas con los pagos y muestra las diferencias en una tabla.", "Ejecuta las pruebas, identifica la causa del fallo, propón una corrección y repite las pruebas.", "Agrupa las pestañas por proyecto e identifica las páginas duplicadas.", "Redacta un resumen para el equipo con los avances, los obstáculos y el siguiente paso."],
    steps: ["Abre la ficha de Palama Co-Worker en Microsoft Store.", "Selecciona Instalar y abre la aplicación desde el menú Inicio.", "Inicia sesión, selecciona los archivos necesarios, escribe tu petición y revisa el resultado."],
    actions: ["Abrir en Microsoft Store", "al mes", "al año", "Elegir plan", "Iniciar consulta", "en inglés"]
  },
  zh: {
    pages: {
      "/": ["首页", "适用于 Windows 桌面和浏览器的 AI 助手", "用自然语言描述目标，Palama 就能在同一个工作区中协调应用、文件、浏览器和终端，逐步完成任务。"],
      "/products": ["产品", "探索 Palama 的 Windows AI 工具", "需要跨应用处理本地文件时，可以使用 Co-Worker。如果主要工作是在线查找和对比资料，可以选择 Palama Browser。"],
      "/browser": ["浏览器", "Palama Browser 内置 AI 助手的浏览器", "在基于 Chromium 的浏览器中打开侧边栏，即可总结网页内容，并用 Markdown 表格对比信息。浏览器与 Co-Worker 共享使用额度。"],
      "/download": ["下载", "下载 Windows 版 Palama Co-Worker", "从 Microsoft Store 安装桌面 AI 助手。可以先尝试比较两个文件，或整理项目笔记。"],
      "/use-cases": ["使用示例", "用 Palama 自动完成四类日常任务", "试试下面的指令。指定要查看的文件或网页，并说明希望以何种格式检查结果。"],
      "/pricing": ["价格", "Palama 套餐与订阅价格", "免费使用 Access，或选择 Flow 和 Prime 获得更高的每周使用额度。价格以美元计。"],
      "/company": ["公司", "关于 PalamaLab", "我们为 Windows 开发 AI 软件，帮助用户从网页调研、处理本地文件到撰写报告，逐步完成工作。"],
      "/contact": ["联系我们", "与 PalamaLab AI 语音顾问交流", "向语音顾问介绍团队需求，了解系统架构、浏览器集成或多台设备的部署方式。"]
    },
    examples: ["核对发票和付款记录，用表格列出金额不一致的项目。", "运行测试，找出失败原因，提出修复方案并重新测试。", "按项目整理打开的标签页，并标记重复页面。", "根据笔记撰写团队周报，列出进展、障碍和下一步计划。"],
    steps: ["在 Microsoft Store 中打开 Palama Co-Worker 页面。", "选择安装，然后从开始菜单打开应用。", "登录后选择所需文件，输入任务指令并检查结果。"],
    actions: ["在 Microsoft Store 中打开", "每月", "每年", "选择套餐", "开始咨询", "英语"]
  },
  ja: {
    pages: {
      "/": ["ホーム", "Windows のデスクトップとブラウザで使える AI アシスタント", "やりたいことを言葉で伝えると、Palama がアプリ、ファイル、ブラウザ、ターミナルを一つの作業環境で連携させ、複数の手順を進めます。"],
      "/products": ["製品", "Windows 向け Palama の AI ツール", "アプリをまたいでローカルファイルを扱うなら Co-Worker、ウェブでの調査や情報の比較には Palama Browser が便利です。"],
      "/browser": ["ブラウザ", "AI アシスタント搭載の Palama Browser", "Chromium ベースのブラウザでサイドパネルを開き、ウェブページを要約したり、Markdown の表で情報を比較したりできます。利用枠は Co-Worker と共通です。"],
      "/download": ["ダウンロード", "Windows 版 Palama Co-Worker をダウンロード", "Microsoft Store からデスクトップ用 AI アシスタントをインストールできます。まずはファイルの比較やプロジェクトメモの要約を試してみましょう。"],
      "/use-cases": ["活用例", "Palama で自動化できる日常業務の例 4 選", "以下の指示例を参考に、対象のファイルやページと、結果を確認したい形式を指定してください。"],
      "/pricing": ["料金", "Palama の料金とプラン", "無料の Access から始められます。週ごとの利用枠を増やすには Flow または Prime を選択してください。料金は米ドル表示です。"],
      "/company": ["会社情報", "PalamaLab について", "ウェブでの調査からローカルファイルの処理、レポートの作成まで、Windows での作業を支援する AI ソフトウェアを開発しています。"],
      "/contact": ["お問い合わせ", "PalamaLab の AI 音声アドバイザーに相談", "チームの要望を伝え、システム構成、ブラウザとの連携、複数の端末への導入について質問できます。"]
    },
    examples: ["請求書と支払い記録を照合し、金額が一致しない項目を表にまとめてください。", "テストを実行し、失敗の原因を調べ、修正案を示して再テストしてください。", "開いているタブをプロジェクト別に整理し、重複するページを特定してください。", "メモを基に、進捗、課題、次の作業をまとめたチーム向けの報告を書いてください。"],
    steps: ["Microsoft Store で Palama Co-Worker のページを開きます。", "インストールを選択し、スタートメニューからアプリを開きます。", "サインインして必要なファイルを選び、指示を入力して結果を確認します。"],
    actions: ["Microsoft Store で開く", "月額", "年額", "プランを選択", "相談を始める", "英語"]
  }
};
