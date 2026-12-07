import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

export function configureApp(app: INestApplication, webUrl: string) {
  app.setGlobalPrefix('api');
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cookieParser());
  // In production the web app proxies /api, so requests are same-origin.
  // CORS is only for running the web app straight against the API in development.
  app.enableCors({ origin: webUrl, credentials: true });
  app.enableShutdownHooks();
}

export function setupSwagger(app: INestApplication) {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Agendaí API')
      .setDescription('Agendamento online para negócios de serviço: salões, barbearias, clínicas.')
      .setVersion('1.0')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('api/docs', app, document, { customSiteTitle: 'Agendaí API' });
}
