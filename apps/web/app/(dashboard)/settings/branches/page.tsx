"use client";

import { Building2, Check, MapPin, Pencil, Phone, Plus, Store } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AddBranchDialog } from "@/components/layout/add-branch-dialog";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useBranch } from "@/hooks/use-branch";
import {
  useManagedBranches,
  useUpdateManagedBranch,
  type ManagedBranch,
} from "@/hooks/use-settings";
import { ApiError } from "@/lib/api";

export default function BranchesSettingsPage() {
  const { branchId, setBranchId } = useBranch();
  const { data: branches, isLoading } = useManagedBranches();
  const updateBranch = useUpdateManagedBranch();
  const { data: me } = useCurrentUser();
  const user = me?.user;

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedBranch | null>(null);

  const canManageBranches =
    user?.roleName === "OWNER" ||
    user?.roleName === "ADMINISTRATOR" ||
    hasPermission(user, "settings.manage");

  const activeCount = (branches ?? []).filter((b) => b.isActive).length;

  const handleToggleActive = (branch: ManagedBranch, nextActive: boolean) => {
    if (!nextActive && activeCount <= 1) {
      toast.error("At least one active branch is required");
      return;
    }
    updateBranch.mutate(
      { id: branch.id, dto: { isActive: nextActive } },
      {
        onSuccess: () => {
          toast.success(
            nextActive
              ? `"${branch.name}" activated`
              : `"${branch.name}" deactivated`,
          );
        },
        onError: (err) => {
          toast.error(err instanceof ApiError ? err.message : "Could not update branch");
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Manage all restaurant locations and switch between branches
          </p>
        </div>
        {canManageBranches && (
          <>
            <Button onClick={() => setAddDialogOpen(true)} className="gap-2 shrink-0 self-start sm:self-auto">
              <Plus className="h-4 w-4" />
              <span>Add branch</span>
            </Button>
            <AddBranchDialog open={addDialogOpen} onOpenChange={setAddDialogOpen} />
          </>
        )}
      </div>

      <SettingsTabs />

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : !branches || branches.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          No branches found. Click <strong>Add branch</strong> to create your first location.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {branches.map((branch) => {
            const isCurrent = branch.id === branchId;
            return (
              <Card
                key={branch.id}
                className="flex flex-col justify-between gap-4 p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Store className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-foreground truncate">
                          {branch.name}
                        </h3>
                        {isCurrent && (
                          <Badge className="bg-primary/15 text-primary border-primary/30 text-[11px]">
                            Current
                          </Badge>
                        )}
                        <Badge
                          variant={branch.isActive ? "secondary" : "outline"}
                          className="text-[11px]"
                        >
                          {branch.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      <div className="mt-1.5 flex flex-col gap-1 text-xs text-muted-foreground">
                        {branch.address && (
                          <span className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{branch.address}</span>
                          </span>
                        )}
                        {branch.phone && (
                          <span className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 shrink-0" />
                            <span>{branch.phone}</span>
                          </span>
                        )}
                        {branch.gstNumber && (
                          <span className="flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Tax ID / GSTIN: {branch.gstNumber}</span>
                          </span>
                        )}
                        {!branch.address && !branch.phone && !branch.gstNumber && (
                          <span>No address or contact details configured yet</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {canManageBranches && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        aria-label={`Toggle ${branch.name} active status`}
                        checked={branch.isActive}
                        disabled={
                          updateBranch.isPending || (branch.isActive && activeCount <= 1)
                        }
                        onCheckedChange={(v) => handleToggleActive(branch, v)}
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                  {branch.isActive && !isCurrent ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => {
                        setBranchId(branch.id);
                        toast.success(`Switched active branch to "${branch.name}"`);
                      }}
                    >
                      <Check className="h-3.5 w-3.5 mr-1" />
                      Switch to branch
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {isCurrent ? "Selected for branch-wise settings" : "Activate to switch"}
                    </span>
                  )}

                  {canManageBranches && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => setEditing(branch)}
                    >
                      <Pencil className="h-3.5 w-3.5 mr-1" />
                      Edit
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {editing && (
        <EditBranchDialog
          branch={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function EditBranchDialog({
  branch,
  onClose,
}: {
  branch: ManagedBranch;
  onClose: () => void;
}) {
  const updateBranch = useUpdateManagedBranch();
  const [name, setName] = useState(branch.name);
  const [address, setAddress] = useState(branch.address ?? "");
  const [phone, setPhone] = useState(branch.phone ?? "");
  const [gstNumber, setGstNumber] = useState(branch.gstNumber ?? "");

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Branch name is required");
      return;
    }
    updateBranch.mutate(
      {
        id: branch.id,
        dto: {
          name: name.trim(),
          address: address.trim() || null,
          phone: phone.trim() || null,
          gstNumber: gstNumber.trim() || null,
        },
      },
      {
        onSuccess: () => {
          toast.success(`Branch "${name.trim()}" updated`);
          onClose();
        },
        onError: (err) => {
          toast.error(err instanceof ApiError ? err.message : "Could not update branch");
        },
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Branch</DialogTitle>
          <DialogDescription>Update details for {branch.name}.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="edit-branch-name">
              Branch Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="edit-branch-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-branch-address">Address</Label>
            <Input
              id="edit-branch-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, area, city, pincode"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-branch-phone">Phone</Label>
              <Input
                id="edit-branch-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 98765 43210"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-branch-gst">GSTIN / Tax ID</Label>
              <Input
                id="edit-branch-gst"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value)}
                placeholder="e.g. 24AAAAA0000A1Z5"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={updateBranch.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateBranch.isPending}>
              {updateBranch.isPending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
