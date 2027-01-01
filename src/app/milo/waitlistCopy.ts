import type { Language } from "@/lib/locales";
import type { SignupField, interests } from "@/lib/milo-signup";

type WaitlistText = {
  join: string;
  title: string;
  intro: string;
  name: string;
  email: string;
  country: string;
  platform: string;
  other: string;
  choose: string;
  interest: string;
  reasons: Record<typeof interests[number], string>;
  consent: string;
  privacy: string;
  pending: string;
  success: string;
  thanks: string;
  done: string;
  close: string;
  limited: string;
  failed: string;
  errors: Record<SignupField, string>;
};

export const waitlistCopy: Record<Language, WaitlistText> = {
  ar: {
    join: "سجّل فاللائحة", title: "لائحة انتظار ميلو",
    intro: "خلّي لينا الإيميل ديالك وغنخبروك ملي يولي ميلو متاح على جهازك.",
    name: "الاسم", email: "الإيميل", country: "البلد أو المنطقة", platform: "فين بغيتي تجرّب ميلو؟",
    other: "جهاز آخر", choose: "اختار من هنا", interest: "فاش بغيتي ميلو يعاونك؟ (اختياري)",
    reasons: { planning: "تنظيم نهاري", study: "القراية", work: "الخدمة", family: "الدار والعائلة", other: "شي حاجة أخرى" },
    consent: "موافق نتوصّل بإيميل ملي يخرج ميلو.", privacy: "سياسة الخصوصية",
    pending: "كنسجّلوك…", success: "راك فاللائحة!", thanks: "شكراً ليك. غنصيفطو ليك إيميل ملي يولي ميلو متاح على جهازك.",
    done: "واخا", close: "سدّ النافذة", limited: "محاولات كثيرة. تسنّى دقيقة وعاود جرّب.",
    failed: "ما قدرناش نأكدو التسجيل دابا. عاود جرّب.",
    errors: { name: "كتب سميتك.", email: "تأكّد من الإيميل ديالك.", country: "اختار البلد أو المنطقة.", platform: "اختار الجهاز ديالك.", interest: "اختار من اللائحة.", consent: "خاصك توافق باش نخبروك بالإطلاق." },
  },
  en: {
    join: "Join the waitlist", title: "Milo waitlist", intro: "Get an email when Milo is available on your device.",
    name: "First name", email: "Email address", country: "Country or region", platform: "Where would you like to try Milo?",
    other: "Other", choose: "Select an option", interest: "What would you like help with? (optional)",
    reasons: { planning: "Planning my day", study: "Studying", work: "Work", family: "Home and family", other: "Something else" },
    consent: "I agree to receive an email when Milo launches.", privacy: "Privacy policy",
    pending: "Joining…", success: "You’re on the list!", thanks: "Thanks for joining. We’ll email you when Milo is available on your device.",
    done: "Done", close: "Close", limited: "Too many attempts. Please wait a minute and try again.",
    failed: "We couldn’t confirm your signup. Please try again.",
    errors: { name: "Enter your first name.", email: "Check your email address.", country: "Choose your country or region.", platform: "Choose a device.", interest: "Choose an option from the list.", consent: "Please agree to the launch email to join." },
  },
  es: {
    join: "Unirme a la lista", title: "Lista de espera de Milo", intro: "Te avisaremos por correo cuando Milo esté disponible en tu dispositivo.",
    name: "Nombre", email: "Correo electrónico", country: "País o región", platform: "¿Dónde quieres probar Milo?",
    other: "Otro", choose: "Elige una opción", interest: "¿En qué te gustaría recibir ayuda? (opcional)",
    reasons: { planning: "Organizar mi día", study: "Estudios", work: "Trabajo", family: "Hogar y familia", other: "Otra cosa" },
    consent: "Acepto recibir un correo cuando se lance Milo.", privacy: "Política de privacidad",
    pending: "Guardando…", success: "¡Ya estás en la lista!", thanks: "Gracias por apuntarte. Te avisaremos por correo cuando Milo esté disponible en tu dispositivo.",
    done: "Listo", close: "Cerrar", limited: "Demasiados intentos. Espera un minuto y vuelve a intentarlo.",
    failed: "No hemos podido confirmar tu registro. Inténtalo de nuevo.",
    errors: { name: "Escribe tu nombre.", email: "Comprueba tu correo.", country: "Selecciona tu país o región.", platform: "Elige un dispositivo.", interest: "Elige una opción de la lista.", consent: "Acepta el aviso por correo para unirte." },
  },
  zh: {
    join: "加入等候名单", title: "Milo 等候名单", intro: "Milo 在你的设备上推出后，我们会通过邮件通知你。",
    name: "名字", email: "电子邮箱", country: "国家或地区", platform: "你想在哪种设备上体验 Milo？",
    other: "其他", choose: "请选择", interest: "你希望 Milo 帮你做什么？（选填）",
    reasons: { planning: "安排日程", study: "学习", work: "工作", family: "家庭事务", other: "其他" },
    consent: "我同意接收 Milo 上线通知邮件。", privacy: "隐私政策",
    pending: "正在加入…", success: "你已加入等候名单！", thanks: "感谢加入。Milo 在你的设备上推出时，我们会发邮件通知你。",
    done: "完成", close: "关闭", limited: "尝试次数过多，请稍等一分钟再试。", failed: "无法确认是否已加入，请重试。",
    errors: { name: "请输入名字。", email: "请检查邮箱地址。", country: "请选择国家或地区。", platform: "请选择设备。", interest: "请从列表中选择。", consent: "请同意接收上线通知邮件。" },
  },
  ja: {
    join: "事前登録する", title: "Milo の事前登録", intro: "お使いの端末で Milo が利用可能になったら、メールでお知らせします。",
    name: "お名前", email: "メールアドレス", country: "国または地域", platform: "どの端末で Milo を使いたいですか？",
    other: "その他", choose: "選択してください", interest: "何を手伝ってほしいですか？（任意）",
    reasons: { planning: "予定の管理", study: "勉強", work: "仕事", family: "家事や家族のこと", other: "その他" },
    consent: "Milo の提供開始を知らせるメールの受信に同意します。", privacy: "プライバシーポリシー",
    pending: "登録中…", success: "事前登録が完了しました！", thanks: "ご登録ありがとうございます。お使いの端末で利用可能になったらメールでお知らせします。",
    done: "完了", close: "閉じる", limited: "試行回数が多すぎます。1 分後にもう一度お試しください。", failed: "登録を確認できませんでした。もう一度お試しください。",
    errors: { name: "お名前を入力してください。", email: "メールアドレスをご確認ください。", country: "国または地域を選択してください。", platform: "端末を選択してください。", interest: "一覧から選択してください。", consent: "お知らせメールの受信に同意してください。" },
  },
};
