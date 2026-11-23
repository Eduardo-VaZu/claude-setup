import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { DatabaseCheck } from './database.check';

@Injectable()
export class DatabaseCheckAdapter extends DatabaseCheck {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async isUp(): Promise<boolean> {
    try {
      await this.dataSource.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }
}
