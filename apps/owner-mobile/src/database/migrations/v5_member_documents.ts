/**
 * GymDeck Owner Mobile - Migration V5: Add documents_json to gym_members
 *
 * Adds documents_json column to gym_members table for local-first KYC/document persistence.
 */

import { DB } from '@op-engineering/op-sqlite';
import { Migration } from './types';
import { Logger } from '../../observability';

export const v5MemberDocuments: Migration = {
  version: 5,
  name: 'v5_member_documents',
  checksum: 'v5_sha256_member_documents',
  up: async (db: DB): Promise<void> => {
    try {
      await db.execute('ALTER TABLE gym_members ADD COLUMN documents_json TEXT;');
      Logger.info('[Migration V5] Added documents_json column to gym_members');
    } catch (err: any) {
      Logger.info('[Migration V5] documents_json column already exists or skipped', { message: err?.message });
    }
  },
};
