import "server-only";
import { randomUUID } from "node:crypto";
import {
  BaseSheetRepository,
  type RepositoryQueryOptions,
  type SheetRowObject,
} from "@/repositories/base.repository";
import {
  parseJsonStringArray,
  parseSheetInt,
  serializeJsonStringArray,
} from "@/schemas/google-record.schema";
import {
  createUserInputSchema,
  userRecordSchema,
  type CreateUserInput,
  type UpdateUserInput,
  type UserRecord,
} from "@/schemas/user.schema";

export class UsersRepository extends BaseSheetRepository<UserRecord> {
  constructor() {
    super("Users", { usePublicCache: false });
  }

  protected fromRowMap(row: SheetRowObject): UserRecord {
    return userRecordSchema.parse({
      id: row.id,
      email: row.email,
      displayName: row.displayName,
      avatarDriveFileId: row.avatarDriveFileId ?? "",
      bio: row.bio ?? "",
      roleIds: parseJsonStringArray(row.roleIds),
      status: row.status || "active",
      authProvider: row.authProvider || "google",
      sessionVersion: parseSheetInt(row.sessionVersion, 1),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: parseSheetInt(row.version, 1),
    });
  }

  protected toRowMap(record: UserRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      email: record.email,
      displayName: record.displayName,
      avatarDriveFileId: record.avatarDriveFileId,
      bio: record.bio,
      roleIds: serializeJsonStringArray(record.roleIds),
      status: record.status,
      authProvider: record.authProvider,
      sessionVersion: record.sessionVersion,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      version: record.version,
    };
  }

  public async findByEmail(
    email: string,
    options: RepositoryQueryOptions = {}
  ): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    const users = await this.listAll(options);
    return users.find((u) => u.email === normalized) ?? null;
  }

  public async create(
    input: CreateUserInput,
    spreadsheetId?: string
  ): Promise<UserRecord> {
    const parsed = createUserInputSchema.parse(input);
    const existing = await this.findByEmail(parsed.email, { bypassCache: true, spreadsheetId });
    if (existing) {
      throw new Error(`User with email "${parsed.email}" already exists.`);
    }

    const now = new Date().toISOString();
    const record = userRecordSchema.parse({
      ...parsed,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
      version: 1,
    });
    return this.insertRecord(record, spreadsheetId);
  }

  public async update(
    id: string,
    input: UpdateUserInput,
    spreadsheetId?: string
  ): Promise<UserRecord> {
    return this.updateRecordWithOptimisticLock(
      id,
      input.expectedVersion,
      (current) =>
        userRecordSchema.parse({
          ...current,
          ...input,
          id: current.id,
          createdAt: current.createdAt,
          updatedAt: new Date().toISOString(),
          version: current.version + 1,
        }),
      spreadsheetId
    );
  }
}

export const usersRepository = new UsersRepository();
