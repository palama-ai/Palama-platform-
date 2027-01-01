import type { Language } from "@/lib/locales";

export type CaseId = "business" | "developers" | "personal" | "teams" | "home";
type Three = [string, string, string];
type Example = {
  name: string; title: string; prompt: string;
  steps: [[string, string], [string, string], [string, string]];
  outcome: string;
};
export type Copy = Record<CaseId, Example> & {
  title: string; accent: string; intro: string; choose: string; copy: string; copied: string; selected: string;
  play: string; pause: string; replay: string; next: string; previous: string; preview: string; result: string;
  download: string; dashboard: string; upcoming: string;
  invoice: [Three, Three, Three]; matched: string; review: string;
  tabs: [string, string, string, string]; topics: Three; groups: string; counts: [string,string];
  teamFiles: Three; days: Three; tasks: Three;
  homeFiles: Three; family: Three; chores: Three; times: Three;
};

export const useCases: Record<Language, Copy> = {
  en: {
    title: "See Palama ", accent: "in action.", intro: "Pick a task, step through the example and copy the prompt to try it yourself.",
    choose: "Choose a use case", copy: "Copy prompt", copied: "Copied", selected: "Text selected",
    play: "Play", pause: "Pause", replay: "Replay", next: "Next step", previous: "Previous step",
    preview: "Example", result: "Example result", download: "Get Co-Worker", dashboard: "Get started", upcoming: "Coming soon",
    business: {
      name: "Business", title: "Spot a billing mistake",
      prompt: "Check this week’s invoices in Gmail against my expense sheet. Flag any differences without changing the original.",
      steps: [
        ["Gather invoices", "Find three PDF invoices and read the totals."],
        ["Compare amounts", "Invoice 106 says $240. The spreadsheet says $210."],
        ["Flag the difference", "Two invoices match. The third needs a second look."],
      ], outcome: "2 matched · $30 difference",
    },
    developers: {
      name: "Developers", title: "Fix a failing test",
      prompt: "Find out why my cart test fails for an empty order. Fix the calculation and run the tests again.",
      steps: [
        ["Reproduce the failure", "The average price is NaN for an empty cart."],
        ["Fix the calculation", "Return zero before dividing by the number of items."],
        ["Run the tests again", "Both the empty cart and the regular order pass."],
      ], outcome: "2 tests passed",
    },
    personal: {
      name: "Personal", title: "Tidy up open tabs",
      prompt: "Group my open tabs by topic. Keep pinned tabs in place and don’t close anything.",
      steps: [
        ["Read tab titles", "Identify the four open pages in this window."],
        ["Group related pages", "Keep train times and the hotel map together."],
        ["Check the result", "All tabs are still open and pinned tabs haven’t moved."],
      ], outcome: "4 tabs open · 3 groups",
    },
    teams: {
      name: "Teams", title: "Turn notes into a plan",
      prompt: "Turn our launch notes in Google Drive into a Notion draft. Include each task, who owns it and when it’s due. Don’t publish it.",
      steps: [
        ["Read the notes", "Find the agreed tasks in the launch meeting notes."],
        ["Match tasks to people", "Pair each person with a task and its deadline."],
        ["Prepare a draft", "The team can review the update before it goes out."],
      ], outcome: "Draft ready · Not published",
    },
    home: {
      name: "At home", title: "Guests in 20 minutes!",
      prompt: "Guests are coming in 20 minutes. Split the living room, tea and snacks between Dad, Salma and me. Leave us five minutes to spare.",
      steps: [
        ["List what’s needed", "Three jobs and only 15 minutes to get them done."],
        ["Divide the work", "Everyone can start at the same time."],
        ["Check the timing", "The longest task takes 15 minutes, leaving five to spare."],
      ], outcome: "Ready in 15 min · 5 min to spare",
    },
    invoice: [["Vendor","Invoice","Total"],["Invoice","PDF","Sheet"],["Vendor","Total","Status"]],
    matched: "Matched", review: "Review",
    tabs: ["Train times","Recipe ideas","Hotel map","Design notes"], topics: ["Travel","Cooking","Reading"], groups: "Tab groups", counts: ["2 tabs","1 tab"],
    teamFiles: ["Launch meeting notes","Action items","Notion · Draft"], days: ["Tuesday","Wednesday","Thursday"], tasks: ["Review mobile layout","Test the release","Prepare launch copy"],
    homeFiles: ["Before the guests arrive","Who does what","Family checklist"], family: ["Dad","Salma","Me"], chores: ["Tidy the living room","Set out snacks","Make mint tea"], times: ["15 min","5 min","10 min"],
  },
  ar: {
    title: "شوف بالاما ", accent: "فالخدمة.", intro: "اختار مهمة، شوف كيفاش كتدار خطوة بخطوة ونسخ الطلب باش تجرّبو.",
    choose: "اختار مثال", copy: "نسخ الطلب", copied: "تنسخ الطلب", selected: "تحدّد النص",
    play: "شغّل", pause: "وقّف", replay: "عاود العرض", next: "الخطوة الجاية", previous: "الخطوة السابقة",
    preview: "مثال", result: "نتيجة المثال", download: "حمّل Co-Worker", dashboard: "بدا دابا", upcoming: "قريباً",
    business: {
      name: "الأعمال", title: "فين كاين الفرق فالفواتير؟",
      prompt: "قارن فواتير هاد السيمانة فـ Gmail مع جدول المصاريف ديالي. ورّيني فين كاين الفرق بلا ما تبدّل الملف الأصلي.",
      steps: [
        ["جمع الفواتير", "لقينا ثلاث فواتير PDF وقرينا المبلغ ديال كل وحدة."],
        ["مقارنة المبالغ", "الفاتورة 106 فيها 240 دولار، وفالجدول مكتوب 210."],
        ["تحديد الفرق", "جوج فواتير مطابقين، والثالثة خاصها مراجعة."],
      ], outcome: "جوج مطابقين · الفرق 30 دولار",
    },
    developers: {
      name: "المطوّرين", title: "صلّح الاختبار اللي فشل",
      prompt: "شوف علاش الاختبار كيفشل ملي كتكون السلّة خاوية. صلّح الحساب وعاود شغّل الاختبارات.",
      steps: [
        ["تحديد المشكل", "ملي كتكون السلّة خاوية، المتوسط كيعطي NaN."],
        ["تصحيح الحساب", "إلا كانت السلّة خاوية، نرجّعو صفر قبل القسمة."],
        ["إعادة الاختبار", "دازو بجوج، اختبار السلّة الخاوية واختبار الطلب العادي."],
      ], outcome: "نجحو الاختبارين",
    },
    personal: {
      name: "شخصي", title: "رتّب الصفحات المفتوحة",
      prompt: "جمع الصفحات المفتوحة حسب الموضوع. خلّي الصفحات المثبتة فبلاصتها وما تسدّ حتى وحدة.",
      steps: [
        ["قراءة العناوين", "عندنا أربع صفحات مفتوحة فنفس النافذة."],
        ["تجميع الصفحات", "مواقيت القطار وخريطة الفندق بجوج كيتعلّقو بالسفر."],
        ["مراجعة النتيجة", "الصفحات باقين مفتوحين والمثبّتين بقاو فبلاصتهم."],
      ], outcome: "4 صفحات مفتوحة · 3 مجموعات",
    },
    teams: {
      name: "الفِرق", title: "من ملاحظات الاجتماع لخطة",
      prompt: "حوّل ملاحظات اجتماع الإطلاق من Google Drive لمسودة فـ Notion. حدّد المهمة ديال كل واحد وآخر أجل، وما تنشر والو.",
      steps: [
        ["قراءة الملاحظات", "نحدّدو المهام اللي اتّفق عليها الفريق فالاجتماع."],
        ["توزيع المهام", "نربطو كل مهمة بالمسؤول عليها وآخر أجل."],
        ["تحضير المسودة", "الفريق يقدر يراجع المسودة قبل النشر."],
      ], outcome: "المسودة واجدة · ما تنشراتش",
    },
    home: {
      name: "فالدار", title: "الضياف جايين من هنا لـ20 دقيقة!",
      prompt: "ميلو، الضياف غيوصلو من هنا لعشرين دقيقة. قسّم ترتيب الصالون وأتاي والحلوى بين بابا وسلمى وبيني، وخلّي لينا خمس دقايق احتياط.",
      steps: [
        ["شنو خاصنا؟", "عندنا ثلاث مهام وربع ساعة باش نوجدو كلشي."],
        ["شكون يدير شنو؟", "كل واحد يقدر يبدا خدمتو دابا مع الآخرين."],
        ["واش يكفينا الوقت؟", "أطول مهمة غتاخد ربع ساعة. غيبقاو لينا خمس دقايق."],
      ], outcome: "نوجدو فـ15 دقيقة · تبقى 5 دقايق",
    },
    invoice: [["المورّد","الفاتورة","المبلغ"],["الفاتورة","PDF","الجدول"],["المورّد","المبلغ","الحالة"]],
    matched: "مطابقة", review: "للمراجعة",
    tabs: ["مواقيت القطار","وصفات","خريطة الفندق","ملاحظات التصميم"], topics: ["السفر","الطبخ","القراءة"], groups: "مجموعات الصفحات", counts: ["جوج صفحات","صفحة وحدة"],
    teamFiles: ["ملاحظات الاجتماع","المهام","Notion · مسودة"], days: ["الثلاثاء","الأربعاء","الخميس"], tasks: ["مراجعة واجهة الهاتف","اختبار النسخة","تحضير نص الإطلاق"],
    homeFiles: ["قبل ما يوصلو الضياف","تقسيم الخدمة","لائحة العائلة"], family: ["بابا","سلمى","أنا"], chores: ["ترتيب الصالون","تقديم الحلوى","تحضير أتاي"], times: ["15 دقيقة","5 دقايق","10 دقايق"],
  },
  es: {
    title: "Palama ", accent: "en acción.", intro: "Elige una tarea, mira los pasos y copia la petición para probarla.",
    choose: "Elige un ejemplo", copy: "Copiar petición", copied: "Copiada", selected: "Texto seleccionado",
    play: "Reproducir", pause: "Pausar", replay: "Repetir", next: "Paso siguiente", previous: "Paso anterior",
    preview: "Ejemplo", result: "Resultado del ejemplo", download: "Descargar Co-Worker", dashboard: "Empezar", upcoming: "Próximamente",
    business: {
      name: "Empresas", title: "Detecta errores en las facturas",
      prompt: "Compara las facturas de Gmail de esta semana con mi hoja de gastos. Señala las diferencias sin cambiar el original.",
      steps: [["Recopilar facturas", "Hay tres facturas en PDF con sus importes."], ["Comparar importes", "La factura 106 indica 240 dólares y la hoja, 210."], ["Señalar la diferencia", "Dos facturas coinciden y la tercera necesita revisión."]],
      outcome: "2 coinciden · 30 USD de diferencia",
    },
    developers: {
      name: "Desarrollo", title: "Corrige una prueba fallida",
      prompt: "Averigua por qué falla la prueba con el carrito vacío. Corrige el cálculo y repite las pruebas.",
      steps: [["Reproducir el fallo", "El precio medio de un carrito vacío devuelve NaN."], ["Corregir el cálculo", "Si el carrito está vacío, devuelve cero antes de dividir."], ["Repetir las pruebas", "Pasan las pruebas del carrito vacío y del pedido normal."]],
      outcome: "2 pruebas superadas",
    },
    personal: {
      name: "Personal", title: "Ordena tus pestañas",
      prompt: "Agrupa las pestañas abiertas por tema. Mantén las fijadas en su sitio y no cierres ninguna.",
      steps: [["Leer los títulos", "Hay cuatro páginas abiertas en esta ventana."], ["Agrupar por tema", "Los trenes y el mapa del hotel van en viajes."], ["Verificar las pestañas", "Siguen todas abiertas y las fijadas no se han movido."]],
      outcome: "4 pestañas abiertas · 3 grupos",
    },
    teams: {
      name: "Equipos", title: "Convierte notas en un plan",
      prompt: "Pasa las notas del lanzamiento de Google Drive a un borrador de Notion. Incluye tareas, responsables y plazos. No lo publiques.",
      steps: [["Leer las notas", "Identifica las tareas acordadas en la reunión."], ["Asignar tareas", "Asocia cada tarea con su responsable y su fecha."], ["Preparar el borrador", "El equipo puede revisarlo antes de publicarlo."]],
      outcome: "Borrador listo · Sin publicar",
    },
    home: {
      name: "En casa", title: "¡Llegan en 20 minutos!",
      prompt: "Tenemos invitados en 20 minutos. Reparte el salón, el té y la merienda entre papá, Salma y yo. Deja cinco minutos de margen.",
      steps: [["Hacer la lista", "Hay tres tareas y 15 minutos para terminarlas."], ["Repartir el trabajo", "Los tres podemos empezar a la vez."], ["Comprobar el tiempo", "La tarea más larga dura 15 minutos. Nos sobran cinco."]],
      outcome: "15 minutos · 5 de margen",
    },
    invoice: [["Proveedor","Factura","Total"],["Factura","PDF","Hoja"],["Proveedor","Total","Estado"]], matched: "Coincide", review: "Revisar",
    tabs: ["Trenes","Recetas","Mapa del hotel","Diseño"], topics: ["Viajes","Cocina","Lectura"], groups: "Grupos de pestañas", counts: ["2 pestañas","1 pestaña"],
    teamFiles: ["Notas de la reunión","Tareas","Notion · Borrador"], days: ["Martes","Miércoles","Jueves"], tasks: ["Revisar diseño móvil","Probar la versión","Preparar el texto"],
    homeFiles: ["Antes de la visita","Reparto","Lista familiar"], family: ["Papá","Salma","Yo"], chores: ["Ordenar el salón","Servir la merienda","Preparar el té"], times: ["15 min","5 min","10 min"],
  },
  zh: {
    title: "看看 Palama ", accent: "怎么做。", intro: "选择一项任务，查看每个步骤，复制指令亲自试试。",
    choose: "选择示例", copy: "复制指令", copied: "已复制", selected: "已选中文本",
    play: "播放", pause: "暂停", replay: "重播", next: "下一步", previous: "上一步",
    preview: "示例", result: "示例结果", download: "下载 Co-Worker", dashboard: "开始使用", upcoming: "即将推出",
    business: {
      name: "商务", title: "找出发票金额差异",
      prompt: "核对本周 Gmail 中的发票和我的费用表。标出差异，保留原始数据。",
      steps: [["收集发票", "找到三张 PDF 发票并读取金额。"],["对比金额", "106 号发票是 240 美元，费用表里是 210 美元。"],["标出差异", "两张发票一致，第三张需要复核。"]], outcome: "2 张一致 · 相差 30 美元",
    },
    developers: {
      name: "开发", title: "修复失败的测试",
      prompt: "查明购物车为空时测试失败的原因。修复计算逻辑并重新运行测试。",
      steps: [["复现问题", "购物车为空时，平均价格返回 NaN。"],["修复计算", "如果没有商品，在进行除法前直接返回零。"],["重新测试", "空购物车和普通订单的测试都通过了。"]], outcome: "2 项测试通过",
    },
    personal: {
      name: "个人", title: "整理浏览器标签页",
      prompt: "按主题整理打开的标签页。保留固定标签页的位置，不要关闭任何页面。",
      steps: [["读取标题", "识别当前窗口中打开的四个页面。"],["按主题分组", "将火车时刻表和酒店地图放在旅行组。"],["核对结果", "全部页面仍然打开，固定标签页的位置没有改变。"]], outcome: "4 个标签页 · 3 组",
    },
    teams: {
      name: "团队", title: "把会议记录变成计划",
      prompt: "将 Google Drive 中的发布会议记录整理成 Notion 草稿。列出任务、负责人和期限，不要发布。",
      steps: [["阅读会议记录", "提取发布会上商定的任务。"],["明确分工", "为每项任务匹配负责人和截止日期。"],["准备草稿", "团队可以在发布前审核内容。"]], outcome: "草稿已准备好 · 未发布",
    },
    home: {
      name: "家庭", title: "客人 20 分钟后就到！",
      prompt: "客人还有 20 分钟到。请给爸爸、萨尔玛和我分配收拾客厅、泡茶和准备点心的任务，留出五分钟。",
      steps: [["列出清单", "要在 15 分钟内完成三件事。"],["分配任务", "三个任务可以同时开始。"],["确认时间", "最长的任务需要 15 分钟，还剩五分钟。"]], outcome: "15 分钟完成 · 预留 5 分钟",
    },
    invoice: [["供应商","发票","总额"],["发票","PDF","费用表"],["供应商","总额","状态"]], matched: "一致", review: "待复核",
    tabs: ["列车时刻","食谱","酒店地图","设计笔记"], topics: ["旅行","烹饪","阅读"], groups: "标签页分组", counts: ["2 个标签页","1 个标签页"],
    teamFiles: ["发布会议记录","任务","Notion · 草稿"], days: ["周二","周三","周四"], tasks: ["检查手机布局","测试发布版本","准备发布文案"],
    homeFiles: ["客人到来之前","分工","家庭清单"], family: ["爸爸","萨尔玛","我"], chores: ["整理客厅","准备点心","泡薄荷茶"], times: ["15 分钟","5 分钟","10 分钟"],
  },
  ja: {
    title: "Palama の", accent: "活用例。", intro: "作業を選んで手順を確認し、依頼文をコピーして試してみましょう。",
    choose: "活用例を選ぶ", copy: "依頼文をコピー", copied: "コピーしました", selected: "テキストを選択しました",
    play: "再生", pause: "一時停止", replay: "もう一度", next: "次の手順", previous: "前の手順",
    preview: "実行例", result: "結果の例", download: "Co-Worker を入手", dashboard: "始める", upcoming: "近日公開",
    business: {
      name: "ビジネス", title: "請求金額の差を発見",
      prompt: "今週 Gmail に届いた請求書と経費表を照合して。元のデータを変えずに差額を教えて。",
      steps: [["請求書を集める", "PDF の請求書 3 件から金額を読み取ります。"],["金額を照合する", "請求書 106 は 240 ドル、経費表は 210 ドルです。"],["差額を示す", "2 件は一致し、残り 1 件は確認が必要です。"]], outcome: "2 件一致 · 差額 30 ドル",
    },
    developers: {
      name: "開発", title: "テストの失敗を解消",
      prompt: "空のカートでテストが失敗する原因を調べて。計算を修正し、もう一度テストして。",
      steps: [["失敗を再現する", "空のカートの平均価格が NaN になります。"],["計算を修正する", "商品数がゼロなら割り算の前にゼロを返します。"],["テストを再実行", "空のカートと通常注文の両方で成功しました。"]], outcome: "テスト 2 件成功",
    },
    personal: {
      name: "個人", title: "開いているタブを整理",
      prompt: "開いているタブをテーマごとにまとめて。固定タブは動かさず、どのページも閉じないで。",
      steps: [["タイトルを読む", "開いている 4 ページを確認します。"],["テーマで分類する", "電車の時刻とホテルの地図は旅行にまとめます。"],["結果を確認する", "全ページが開いたままで、固定タブの位置も同じです。"]], outcome: "4 タブ · 3 グループ",
    },
    teams: {
      name: "チーム", title: "議事録を計画に変える",
      prompt: "Google Drive のリリース会議のメモから Notion の下書きを作って。作業、担当者、期限を書いて、公開はしないで。",
      steps: [["メモを読む", "会議で決まった作業を確認します。"],["担当を整理する", "担当者と期限を各作業に対応させます。"],["下書きを作る", "公開前にチームが内容を確認できます。"]], outcome: "下書き作成済み · 未公開",
    },
    home: {
      name: "家庭", title: "あと 20 分で来客！",
      prompt: "20 分後にお客さんが来ます。父とサルマと私で居間の片付け、お茶、お菓子の準備を分担して。5 分余裕を残してね。",
      steps: [["準備をリスト化", "15 分で 3 つの作業を済ませます。"],["分担を決める", "全員同時に始められます。"],["時間を確認する", "最長の作業が 15 分なので、5 分残ります。"]], outcome: "15 分で準備 · 5 分の余裕",
    },
    invoice: [["取引先","請求書","金額"],["請求書","PDF","経費表"],["取引先","金額","状態"]], matched: "一致", review: "要確認",
    tabs: ["電車の時刻","レシピ","ホテルの地図","デザインメモ"], topics: ["旅行","料理","読み物"], groups: "タブグループ", counts: ["2 タブ","1 タブ"],
    teamFiles: ["会議メモ","作業リスト","Notion · 下書き"], days: ["火曜","水曜","木曜"], tasks: ["モバイル画面確認","リリース版テスト","告知文の準備"],
    homeFiles: ["来客までに","分担","家族のチェックリスト"], family: ["父","サルマ","私"], chores: ["居間を片付ける","お菓子を出す","ミントティーをいれる"], times: ["15 分","5 分","10 分"],
  },
};
