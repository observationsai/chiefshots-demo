import "./globals.css";
export const metadata = {
  title: "CHIEFSHOTS | Portrait studio",
  description: "Corporate shoot management demo by Observation Labs",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
