import { locales, type Language } from "./locales";

export const countries = (
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ " +
  "NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ " +
  "UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW"
).split(" ");

export const platforms = ["android", "ios", "ipados", "other"] as const;
export const interests = ["planning", "study", "work", "family", "other"] as const;

export type MiloSignup = {
  name: string;
  email: string;
  country: string;
  platform: typeof platforms[number];
  interest: typeof interests[number] | null;
  locale: Language;
  consent: true;
};

export type SignupField = Exclude<keyof MiloSignup, "locale">;

export function validateSignup(input: unknown): { data: MiloSignup } | { error: SignupField | "invalid" } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "invalid" };
  const fields = input as Record<string, unknown>;
  const clean = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const name = clean(fields.name).replace(/\s+/gu, " ");
  const email = clean(fields.email).toLowerCase();
  const country = clean(fields.country).toUpperCase();
  const platform = platforms.find(key => key === fields.platform);
  const interest = interests.find(key => key === fields.interest);
  const locale = locales.find(key => key === fields.locale);
  if (!locale) return { error: "invalid" };
  if (name.length > 80 || !/\p{L}/u.test(name) || /\p{Cc}|[<>]/u.test(name)) return { error: "name" };
  if (email.length > 254 || !/^[a-z0-9!#$%&'*+/=?^_`{|}~.-]{1,64}@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email) ||
    email.startsWith(".") || email.includes("..") || email.includes(".@") ||
    email.split("@")[1].split(".").some(label => !label || label.length > 63 || label.startsWith("-") || label.endsWith("-"))) {
    return { error: "email" };
  }
  if (!countries.includes(country)) return { error: "country" };
  if (!platform) return { error: "platform" };
  if (fields.interest != null && fields.interest !== "" && !interest) return { error: "interest" };
  if (fields.consent !== true) return { error: "consent" };
  return { data: { name, email, country, platform, interest: interest ?? null, locale, consent: true } };
}
