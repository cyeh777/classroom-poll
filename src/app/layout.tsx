import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Classroom Design Poll',
  description: 'Real-time classroom design voting application',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '2rem 1rem' }}>
          {children}
        </main>
      </body>
    </html>
  );
}
