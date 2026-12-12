import "server-only";
import { randomUUID } from "node:crypto";
import {
  BaseSheetRepository,
  type SheetRowObject,
} from "@/repositories/base.repository";
import { parseSheetBoolean, parseSheetInt } from "@/schemas/google-record.schema";
import {
  rolePermissionsMatrixSchema,
  roleRecordSchema,
  type RolePermissionsMatrix,
  type RoleRecord,
} from "@/schemas/user.schema";

export class RolesRepository extends BaseSheetRepository<RoleRecord> {
  constructor() {
    super("Roles", { usePublicCache: false });
  }

  protected fromRowMap(row: SheetRowObject): RoleRecord {
    const parsedPermissions = JSON.parse(row.permissionsJson || "{}") as unknown;
    return roleRecordSchema.parse({
      id: row.id,
      name: row.name,
      permissions: rolePermissionsMatrixSchema.parse(parsedPermissions),
      description: row.description ?? "",
      isSystemRole: parseSheetBoolean(row.isSystemRole, false),
      updatedAt: row.updatedAt,
      version: parseSheetInt(row.version, 1),
    });
  }

  protected toRowMap(record: RoleRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      name: record.name,
      permissionsJson: JSON.stringify(record.permissions),
      description: record.description,
      isSystemRole: record.isSystemRole,
      updatedAt: record.updatedAt,
      version: record.version,
    };
  }

  public async findByName(name: string, spreadsheetId?: string): Promise<RoleRecord | null> {
    const roles = await this.listAll({ spreadsheetId });
    return roles.find((r) => r.name.toLowerCase() === name.trim().toLowerCase()) ?? null;
  }

  public async create(
    input: {
      id?: string;
      name: string;
      permissions: RolePermissionsMatrix;
      description?: string;
      isSystemRole?: boolean;
    },
    spreadsheetId?: string
  ): Promise<RoleRecord> {
    const record = roleRecordSchema.parse({
      id: input.id ?? randomUUID(),
      name: input.name,
      permissions: input.permissions,
      description: input.description ?? "",
      isSystemRole: input.isSystemRole ?? false,
      updatedAt: new Date().toISOString(),
      version: 1,
    });
    return this.insertRecord(record, spreadsheetId);
  }

  public async update(
    id: string,
    input: {
      name?: string;
      permissions?: RolePermissionsMatrix;
      description?: string;
      expectedVersion: number;
    },
    spreadsheetId?: string
  ): Promise<RoleRecord> {
    return this.updateRecordWithOptimisticLock(
      id,
      input.expectedVersion,
      (current) =>
        roleRecordSchema.parse({
          ...current,
          name: input.name ?? current.name,
          permissions: input.permissions ?? current.permissions,
          description: input.description ?? current.description,
          id: current.id,
          isSystemRole: current.isSystemRole,
          updatedAt: new Date().toISOString(),
          version: current.version + 1,
        }),
      spreadsheetId
    );
  }
}

export const rolesRepository = new RolesRepository();
