import type { Language } from "@/lib/locales";

const en = {
  autoOn: "Auto-renewal on", autoOff: "Auto-renewal off", cancel: "Cancel subscription",
  title: (name: string) => `Cancel ${name}?`,
  trial: "Your trial ends immediately.", stop: "Automatic renewal will stop.",
  until: (date: string) => `Your paid access continues until ${date}.`,
  warning: "Cancellation cannot be undone and does not request a refund.",
  error: "We couldn’t confirm cancellation. Check your billing status before retrying.",
  portal: "Manage billing", contact: "Contact support", keep: "Keep plan", wait: "Cancelling…",
  confirm: "Confirm cancellation", cancelled: "Renewal cancelled.", syncing: "Renewal cancelled. Account update pending.",
};

export const renewalCopy: Record<Language, typeof en> = {
  en,
  ar: {
    autoOn: "التجديد التلقائي مفعّل", autoOff: "التجديد التلقائي موقوف", cancel: "إلغاء الاشتراك",
    title: name => `واش بغيتي تلغي اشتراك ${name}؟`,
    trial: "الفترة التجريبية غتسالي دابا.", stop: "غيتوقف التجديد التلقائي.",
    until: date => `الخدمة المدفوعة غتبقى خدامة حتى ${date}.`,
    warning: "ما يمكنش ترجع فهاد القرار، والإلغاء ما كيقدّمش طلب استرجاع الفلوس.",
    error: "ما قدرناش نأكدو الإلغاء. تأكّد من حالة الاشتراك قبل ما تعاود تحاول.",
    portal: "تدبير الاشتراك", contact: "تواصل مع الدعم", keep: "خلّي الاشتراك", wait: "كنلغيو الاشتراك…",
    confirm: "تأكيد الإلغاء", cancelled: "توقف التجديد.", syncing: "توقف التجديد وباقي كيتحدّث الحساب.",
  },
  es: {
    autoOn: "Renovación activada", autoOff: "Renovación desactivada", cancel: "Cancelar suscripción",
    title: name => `¿Cancelar ${name}?`, trial: "Tu periodo de prueba terminará de inmediato.", stop: "Se desactivará la renovación automática.",
    until: date => `Conservarás el acceso de pago hasta el ${date}.`,
    warning: "La cancelación es irreversible y no solicita un reembolso.",
    error: "No pudimos confirmar la cancelación. Comprueba tu suscripción antes de reintentar.",
    portal: "Gestionar suscripción", contact: "Contactar con soporte", keep: "Mantener el plan", wait: "Cancelando…",
    confirm: "Confirmar cancelación", cancelled: "Renovación cancelada.", syncing: "Renovación cancelada. Actualización de la cuenta pendiente.",
  },
  zh: {
    autoOn: "已开启自动续订", autoOff: "已关闭自动续订", cancel: "取消订阅",
    title: name => `取消 ${name} 订阅？`, trial: "试用期将立即结束。", stop: "自动续订将停止。",
    until: date => `付费权限保留至 ${date}。`, warning: "取消后无法撤销，也不会自动申请退款。",
    error: "无法确认取消结果。请先检查订阅状态再重试。",
    portal: "管理订阅", contact: "联系支持", keep: "保留方案", wait: "正在取消…",
    confirm: "确认取消", cancelled: "已取消续订。", syncing: "已取消续订，等待账户更新。",
  },
  ja: {
    autoOn: "自動更新オン", autoOff: "自動更新オフ", cancel: "解約する",
    title: name => `${name} を解約しますか？`, trial: "トライアルはすぐに終了します。", stop: "自動更新が停止します。",
    until: date => `${date} まで有料機能を利用できます。`, warning: "解約は取り消せません。返金申請は行われません。",
    error: "解約を確認できませんでした。再試行する前に契約状況をご確認ください。",
    portal: "契約を管理", contact: "サポートに連絡", keep: "契約を続ける", wait: "解約中…",
    confirm: "解約を確定", cancelled: "自動更新を停止しました。", syncing: "自動更新を停止しました。アカウントに反映中です。",
  },
};
