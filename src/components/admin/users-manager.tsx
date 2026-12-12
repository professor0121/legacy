"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, RefreshCw, ShieldAlert, Trash2, UserCheck, UserX } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface UserDto {
  id: string;
  email: string;
  displayName: string;
  roleIds: string[];
  status: "active" | "invited" | "suspended";
  authProvider: "google" | "external_idp";
  sessionVersion: number;
  updatedAt: string;
  version: number;
}

interface RoleDto {
  id: string;
  name: string;
  description: string;
  isSystemRole: boolean;
}

interface UsersResponse {
  users: UserDto[];
  roles: RoleDto[];
}

async function fetchUsers(): Promise<UsersResponse> {
  const res = await fetch("/api/admin/users", { cache: "no-store" });
  if (!res.ok) {
    const err = (await res.json()) as { error?: string };
    throw new Error(err.error ?? "Failed to load users");
  }
  return (await res.json()) as UsersResponse;
}

export function UsersManager({ currentUserId }: { currentUserId: string }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newRoleId, setNewRoleId] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-users"],
    queryFn: fetchUsers,
  });

  const roleMap = useMemo(() => {
    const map = new Map<string, RoleDto>();
    for (const r of data?.roles ?? []) {
      map.set(r.id, r);
    }
    return map;
  }, [data?.roles]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.users ?? []).filter(
      (u) => !q || u.email.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q)
    );
  }, [data?.users, search]);

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newEmail,
          displayName: newName,
          roleIds: newRoleId ? [newRoleId] : [],
          status: "active",
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to create user");
      return json;
    },
    onSuccess: () => {
      setNewEmail("");
      setNewName("");
      setFeedback("User created.");
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Error creating user"),
  });

  const patchMutation = useMutation({
    mutationFn: async (input: {
      id: string;
      expectedVersion: number;
      status?: "active" | "invited" | "suspended";
      roleIds?: string[];
      forceLogoutAll?: boolean;
    }) => {
      const res = await fetch(`/api/admin/users/${input.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Update failed");
      return json;
    },
    onSuccess: () => {
      setFeedback("User updated.");
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Update failed"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Delete failed");
      return json;
    },
    onSuccess: () => {
      setFeedback("User deleted.");
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Delete failed"),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Add Staff / User Account</CardTitle>
          <CardDescription>
            Users authenticate via Google OAuth 2.0 or verified Email OTP. Passwords are never
            stored in Google Sheets.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 sm:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault();
              setFeedback(null);
              createMutation.mutate();
            }}
          >
            <input
              type="email"
              required
              placeholder="user@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Display Name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <select
              value={newRoleId}
              onChange={(e) => setNewRoleId(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Select role...</option>
              {(data?.roles ?? []).map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
            <Button type="submit" disabled={createMutation.isPending}>
              <Plus className="h-4 w-4" />
              {createMutation.isPending ? "Adding..." : "Create User"}
            </Button>
          </form>
          {feedback ? <p className="mt-3 text-xs text-muted-foreground">{feedback}</p> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Users ({filteredUsers.length})</CardTitle>
            <CardDescription>Manage roles, account status, and active sessions.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="search"
              placeholder="Filter email or name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-52 rounded-md border border-input bg-background px-3 text-sm"
            />
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-6 text-sm text-muted-foreground">Loading users...</p>
          ) : isError ? (
            <p className="py-6 text-sm text-destructive">
              {error instanceof Error ? error.message : "Failed to load users"}
            </p>
          ) : filteredUsers.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No users found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="py-2 pr-4">User</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Session v#</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredUsers.map((user) => (
                    <tr key={user.id}>
                      <td className="py-3 pr-4">
                        <div className="font-medium">{user.displayName}</div>
                        <div className="text-xs text-muted-foreground">{user.email}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <select
                          aria-label={`Role for ${user.email}`}
                          value={user.roleIds[0] ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            patchMutation.mutate({
                              id: user.id,
                              expectedVersion: user.version,
                              roleIds: val ? [val] : [],
                            });
                          }}
                          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                        >
                          <option value="">No role</option>
                          {(data?.roles ?? []).map((role) => (
                            <option key={role.id} value={role.id}>
                              {role.name}
                            </option>
                          ))}
                        </select>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {user.roleIds.map((rid) => (
                            <Badge key={rid} variant="secondary" className="text-[10px]">
                              {roleMap.get(rid)?.name ?? rid}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={user.status === "active" ? "success" : "warning"}>
                          {user.status}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs">v{user.sessionVersion}</td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            title="Revoke all sessions"
                            onClick={() =>
                              patchMutation.mutate({
                                id: user.id,
                                expectedVersion: user.version,
                                forceLogoutAll: true,
                              })
                            }
                          >
                            <ShieldAlert className="h-4 w-4" />
                          </Button>
                          {user.id !== currentUserId ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                title={
                                  user.status === "active" ? "Suspend user" : "Activate user"
                                }
                                onClick={() =>
                                  patchMutation.mutate({
                                    id: user.id,
                                    expectedVersion: user.version,
                                    status: user.status === "active" ? "suspended" : "active",
                                  })
                                }
                              >
                                {user.status === "active" ? (
                                  <UserX className="h-4 w-4" />
                                ) : (
                                  <UserCheck className="h-4 w-4" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                title="Delete user"
                                onClick={() => deleteMutation.mutate(user.id)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
