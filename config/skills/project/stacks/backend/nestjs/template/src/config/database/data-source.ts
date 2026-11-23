// For the TypeORM CLI only (run from dist/ after `nest build`): the app builds its own.
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { validateEnv } from '../env/validate-env';
import { buildDataSourceOptions } from './data-source.options';

export default new DataSource(buildDataSourceOptions(validateEnv(process.env)));
