import Document, { Html, Head, Main, NextScript } from "next/document";
import { tag } from "@/lib/locales";

export default class SiteDocument extends Document {
  render() {
    const lang = this.props.__NEXT_DATA__.props.pageProps?.lang ?? "en";
    return <Html lang={tag(lang)} dir={lang === "ar" ? "rtl" : "ltr"}>
      <Head />
      <body><Main /><NextScript /></body>
    </Html>;
  }
}
