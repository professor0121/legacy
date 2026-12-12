"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { RolePermissionsMatrix } from "@/schemas/user.schema";

interface RoleItem {
  id: string;
  name: string;
  description: string;
  isSystemRole: boolean;
  permissions: RolePermissionsMatrix;
  version: number;
}

const RESOURCES = ["posts", "pages", "categories", "tags", "media", "users", "settings"] as const;
const ACTIONS = ["view", "create", "edit", "editOwnOnly", "delete", "publish"] as const;

const DEFAULT_CUSTOM_PERMISSIONS: RolePermissionsMatrix = {
  posts: { view: true, create: true, edit: true, editOwnOnly: true, delete: false, publish: false },
  pages: { view: true, create: false, edit: false, editOwnOnly: false, delete: false, publish: false },
  categories: { view: true, create: false, edit: false, editOwnOnly: false, delete: false, publish: false },
  tags: { view: true, create: false, edit: false, editOwnOnly: false, delete: false, publish: false },
  media: { view: true, create: true, edit: false, editOwnOnly: true, delete: false, publish: false },
  users: { view: false, create: false, edit: false, editOwnOnly: false, delete: false, publish: false },
  settings: { view: false, create: false, edit: false, editOwnOnly: false, delete: false, publish: false },
  adminDashboardAccess: true,
};

async function fetchRoles(): Promise<{ roles: RoleItem[] }> {
  const res = await fetch("/api/admin/roles", { cache: "no-store" });
  if (!res.ok) {
    const err = (await res.json()) as { error?: string };
    throw new Error(err.error ?? "Failed to load roles");
  }
  return (await res.json()) as { roles: RoleItem[] };
}

export function RolesManager() {
  const queryClient = useQueryClient();
  const [roleName, setRoleName] = useState("");
  const [roleDesc, setRoleDesc] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin-roles"],
    queryFn: fetchRoles,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: roleName,
          description: roleDesc,
          permissions: DEFAULT_CUSTOM_PERMISSIONS,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to create role");
      return json;
    },
    onSuccess: () => {
      setRoleName("");
      setRoleDesc("");
      setFeedback("Custom role created.");
      void queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Error creating role"),
  });

  const togglePermissionMutation = useMutation({
    mutationFn: async (input: {
      role: RoleItem;
      nextPermissions: RolePermissionsMatrix;
    }) => {
      const res = await fetch(`/api/admin/roles/${input.role.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          permissions: input.nextPermissions,
          expectedVersion: input.role.version,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to update role");
      return json;
    },
    onSuccess: () => {
      setFeedback("Permissions updated.");
      void queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Update failed"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/roles/${id}`, { method: "DELETE" });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Delete failed");
      return json;
    },
    onSuccess: () => {
      setFeedback("Role deleted.");
      void queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Delete failed"),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Create Custom Role</CardTitle>
          <CardDescription>
            Define custom RBAC roles on top of the 6 built-in system roles.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              setFeedback(null);
              createMutation.mutate();
            }}
          >
            <input
              type="text"
              required
              placeholder="Role name (e.g. Managing Editor)"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Description"
              value={roleDesc}
              onChange={(e) => setRoleDesc(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <Button type="submit" disabled={createMutation.isPending}>
              <Plus className="h-4 w-4" />
              {createMutation.isPending ? "Creating..." : "Create Role"}
            </Button>
          </form>
          {feedback ? <p className="mt-3 text-xs text-muted-foreground">{feedback}</p> : null}
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading roles...</p>
      ) : isError ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Failed to load roles"}
        </p>
      ) : (
        <div className="space-y-4">
          {(data?.roles ?? []).map((role) => (
            <Card key={role.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base">{role.name}</CardTitle>
                    {role.isSystemRole ? <Badge variant="secondary">System Role</Badge> : null}
                  </div>
                  <CardDescription className="mt-1">{role.description}</CardDescription>
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={role.permissions.adminDashboardAccess}
                      disabled={role.name === "Super Admin" || togglePermissionMutation.isPending}
                      onChange={(e) => {
                        const next = structuredClone(role.permissions);
                        next.adminDashboardAccess = e.target.checked;
                        togglePermissionMutation.mutate({ role, nextPermissions: next });
                      }}
                    />
                    Admin Access
                  </label>
                  {!role.isSystemRole ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteMutation.mutate(role.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-1.5 pr-4">Resource</th>
                      {ACTIONS.map((action) => (
                        <th key={action} className="px-2 py-1.5 text-center capitalize">
                          {action === "editOwnOnly" ? "Own Only" : action}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {RESOURCES.map((resource) => (
                      <tr key={resource}>
                        <td className="py-2 pr-4 font-medium capitalize">{resource}</td>
                        {ACTIONS.map((action) => (
                          <td key={action} className="px-2 py-2 text-center">
                            <input
                              type="checkbox"
                              aria-label={`${role.name} ${resource} ${action}`}
                              checked={role.permissions[resource][action]}
                              disabled={
                                role.name === "Super Admin" || togglePermissionMutation.isPending
                              }
                              onChange={(e) => {
                                const next = structuredClone(role.permissions);
                                next[resource][action] = e.target.checked;
                                togglePermissionMutation.mutate({ role, nextPermissions: next });
                              }}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
