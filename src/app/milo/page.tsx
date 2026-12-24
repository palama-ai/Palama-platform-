import { sitePageMetadata } from "@/lib/site-metadata";
import Preview from "./Preview";
import styles from "./milo.module.css";

export const metadata = {
  ...sitePageMetadata({
    title: "Milo — Your personal AI assistant",
    path: "/milo",
    description: "Meet Milo, a personal assistant from PalamaLab. Preview how Milo handles reminders, remembers preferences and helps you plan your day.",
  }),
  robots: { index: false, follow: false },
};

export default function MiloPage() {
  return (
    <div className={styles.page}>
      <Preview />
      <section className={styles.privacy}>
        <h2>You decide what Milo can access.</h2>
        <p>Start with a conversation. Connect your calendar or email when you need it. Computer control stays off until you enable it in Milo’s settings.</p>
        <details>
          <summary>Can I talk to Milo?</summary>
          <p>Yes. Start a voice call in the app or send a message. You can switch back to typing when you need a quiet moment.</p>
        </details>
        <details>
          <summary>Where do reminders appear?</summary>
          <p>Milo can show a reminder in a small floating island at the top of your desktop, even when the chat is in the background.</p>
        </details>
        <details>
          <summary>Can I use Milo today?</summary>
          <p>Milo is in development. The examples on this page run locally and have no access to your accounts.</p>
        </details>
      </section>
    </div>
  );
}
