import "./globals.css";

export const metadata = {
  title: "BusinessIQ | AI-Powered Business Analytics",

  description:
    "Transform sales data into interactive dashboards, revenue forecasts, AI-generated business insights and downloadable PDF reports.",

  applicationName: "BusinessIQ",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}