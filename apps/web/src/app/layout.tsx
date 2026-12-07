import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/onest';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: { default: 'Agendaí · agendamento online para o seu negócio', template: '%s · Agendaí' },
  description:
    'Compartilhe um link e deixe seus clientes marcarem horário sozinhos. Para barbearias, salões, estúdios e clínicas.',
};

export const viewport: Viewport = {
  themeColor: '#172036',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
