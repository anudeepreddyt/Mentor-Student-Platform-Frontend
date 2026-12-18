import "./globals.css";
export const metadata = {
  title: "CodeRoom · Private coding sessions",
  description: "Meet, write code and learn together.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
