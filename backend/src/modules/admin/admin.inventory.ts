import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { inTransaction, pool } from '../../db/pool';
import { HttpError } from '../../middleware/error-handler';
import { isRecord } from '../../utils/validation';
import * as economy from '../gamification/gamification.repository';
import { BOOSTER_SPECS } from '../gamification/gamification.rewards';
import type { BoosterKind, ShopItemRow } from '../gamification/gamification.types';

interface InventoryRow extends RowDataPacket {
  id: number;
  code: string;
  name: string;
  slot: ShopItemRow['slot'];
  active: number;
  owned: number;
  equipped: number;
  kind: BoosterKind | null;
  charges: number | null;
  expires_at: Date | null;
  booster_duration_minutes: number;
  booster_charges: number;
}

export async function listInventory(userId: number) {
  const [[user]] = await pool.execute<RowDataPacket[]>('SELECT id FROM users WHERE id = ?', [userId]);
  if (!user) throw new HttpError(404, 'User not found.');
  const [rows] = await pool.execute<InventoryRow[]>(
    `SELECT s.id, s.code, s.name, s.slot, s.active,
            (i.item_id IS NOT NULL) AS owned, (e.item_id IS NOT NULL) AS equipped,
            COALESCE(b.kind, s.booster_kind) AS kind, b.charges, b.expires_at,
            s.booster_duration_minutes, s.booster_charges
     FROM shop_items s
     LEFT JOIN user_inventory i ON i.item_id = s.id AND i.user_id = ?
     LEFT JOIN user_equipment e ON e.item_id = s.id AND e.user_id = ? AND e.slot = s.slot
     LEFT JOIN user_boosters b ON b.item_id = s.id AND b.user_id = ?
       AND (b.charges > 0 OR b.expires_at > NOW())
     ORDER BY s.sort_order, s.id`,
    [userId, userId, userId],
  );
  return rows.map((row) => {
    const legacy = BOOSTER_SPECS[row.code];
    return {
      id: Number(row.id),
      name: row.name,
      slot: row.slot,
      active: Boolean(row.active),
      owned: Boolean(row.owned || row.equipped || row.charges || row.expires_at),
      equipped: Boolean(row.equipped),
      booster_kind: row.kind ?? legacy?.kind ?? null,
      charges: Number(row.charges ?? 0),
      expires_at: row.expires_at ? row.expires_at.toISOString() : null,
      suggested_charges: Number(row.booster_charges) || legacy?.charges || 1,
      suggested_minutes: Number(row.booster_duration_minutes) || (legacy?.durationMs ?? 0) / 60_000 || 30,
    };
  });
}

async function requireItem(connection: PoolConnection, userId: number, itemId: number) {
  if (!(await economy.lockEconomyUser(connection, userId))) throw new HttpError(404, 'User not found.');
  const item = await economy.getShopItem(connection, itemId, false);
  if (!item) throw new HttpError(404, 'Shop item not found.');
  return item;
}

function invalidInventory(): never {
  throw new HttpError(422, 'Provide valid equipment, charges or an expiry for this item.', ['INVALID_INVENTORY']);
}

async function resetEquipment(connection: PoolConnection, userId: number, item: ShopItemRow) {
  const [result] = await connection.execute<import('mysql2').ResultSetHeader>(
    'DELETE FROM user_equipment WHERE user_id = ? AND slot = ? AND item_id = ?',
    [userId, item.slot, item.id],
  );
  if (result.affectedRows === 0) return;
  const fallback = await economy.getDefaultCosmetic(connection, item.slot);
  if (fallback && Number(fallback.id) !== Number(item.id)) {
    await economy.ensureOwned(connection, userId, fallback);
    await economy.equipItem(connection, userId, fallback.slot, fallback.id);
  }
}

export async function saveInventoryItem(userId: number, itemId: number, raw: unknown): Promise<void> {
  if (!isRecord(raw)) invalidInventory();
  await inTransaction(async (connection) => {
    const item = await requireItem(connection, userId, itemId);
    if (item.slot !== 'booster') {
      if (Object.keys(raw).some((field) => field !== 'equipped')
        || (raw.equipped !== undefined && typeof raw.equipped !== 'boolean')) invalidInventory();
      await economy.ensureOwned(connection, userId, item);
      if (raw.equipped === true) await economy.equipItem(connection, userId, item.slot, item.id);
      if (raw.equipped === false) await resetEquipment(connection, userId, item);
      return;
    }

    const kind = item.booster_kind ?? BOOSTER_SPECS[item.code]?.kind;
    if (!kind) invalidInventory();
    let charges = 0;
    let expiresAt: Date | null = null;
    if (kind === 'xp_multiplier') {
      if (Object.keys(raw).length !== 1 || typeof raw.expires_at !== 'string'
        || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(raw.expires_at)) invalidInventory();
      expiresAt = new Date(raw.expires_at);
      if (!(expiresAt.getTime() > Date.now())) invalidInventory();
    } else {
      if (Object.keys(raw).length !== 1 || typeof raw.charges !== 'number'
        || !Number.isInteger(raw.charges) || raw.charges < 1 || raw.charges > 4_294_967_295) invalidInventory();
      charges = raw.charges;
    }
    await connection.execute(
      `INSERT INTO user_boosters (user_id, item_id, kind, charges, expires_at)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE kind = VALUES(kind), charges = VALUES(charges), expires_at = VALUES(expires_at)`,
      [userId, item.id, kind, charges, expiresAt],
    );
  });
}

export async function removeInventoryItem(userId: number, itemId: number): Promise<void> {
  await inTransaction(async (connection) => {
    const item = await requireItem(connection, userId, itemId);
    if (item.slot === 'booster') {
      await connection.execute('DELETE FROM user_boosters WHERE user_id = ? AND item_id = ?', [userId, itemId]);
      return;
    }
    await resetEquipment(connection, userId, item);
    await connection.execute('DELETE FROM user_inventory WHERE user_id = ? AND item_id = ?', [userId, itemId]);
  });
}
