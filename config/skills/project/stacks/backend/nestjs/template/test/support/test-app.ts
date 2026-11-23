import 'reflect-metadata';
import { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';

export type TestApp = { app: INestApplication; server: Server };

// The real AppModule, globals included, migrated to head. Imports src/ relatively: the test
// runner shares no alias resolver with the app.
export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  await app.get(DataSource).runMigrations();
  const server: unknown = app.getHttpServer();
  if (!(server instanceof Server)) throw new Error('the HTTP adapter did not expose a node:http Server');
  return { app, server };
}
