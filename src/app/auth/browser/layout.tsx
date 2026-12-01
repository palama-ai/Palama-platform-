import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Palama Browser | Connect Account",
  description: "Sign in once with your Palama account to authorize Palama Browser.",
};

export default function BrowserAuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
