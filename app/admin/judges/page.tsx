"use client";
import { createClient } from "@/lib/supabase/client";
import { useState, useRef, useEffect } from "react";
import useSWR from "swr";
import { createJudgeAction, deleteJudgeAction, updateJudgeAction } from "./actions";
import JudgeForm from "@/components/admin/forms/judge-form";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/loading-state";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Loader2,
  Pencil,
  SquareUser,
} from "@/components/ui/icons";

type JudgeRow = {
  id: string;
  guest_name: string | null;
  emcee_id: string | null;
  emcee: { id: string; stage_name: string } | null;
  display_name: string;
  is_emcee: boolean;
};

export default function JudgesManagementPage() {
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [editJudge, setEditJudge] = useState<JudgeRow | null>(null);
  
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  
  const [editError, setEditError] = useState<string | null>(null);
  
  const [isDeleting, setIsDeleting] = useState(false);

  const openEditSheet = (judge: JudgeRow) => {
    setEditJudge(judge);
    setEditSheetOpen(true);
    setEditError(null);
    setDeleteConfirmOpen(false);
    setDeleteConfirmName("");
  };

  const expectedDeleteName = (editJudge?.display_name || "").trim();
  const canConfirmDelete =
    !!expectedDeleteName && deleteConfirmName.trim() === expectedDeleteName;

  const deleteJudge = async () => {
    if (!editJudge?.id) {
      return;
    }

    setIsDeleting(true);
    setEditError(null);

    try {
      const result = await deleteJudgeAction(editJudge.id);

      if (!result.ok) {
        setEditError(result.error || "Unable to delete judge.");
        return;
      }

      await mutate();
      setDeleteConfirmOpen(false);
      setDeleteConfirmName("");
      setEditSheetOpen(false);
      setEditJudge(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Unable to delete judge.");
    } finally {
      setIsDeleting(false);
    }
  };

  const sortColumns: Array<{ label: string; value: keyof JudgeRow }> = [
    { label: "Name", value: "display_name" },
    { label: "Type", value: "is_emcee" },
  ];
  const [sortBy, setSortBy] = useState<keyof JudgeRow>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const fetchJudges = async (): Promise<JudgeRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("judges")
      .select(`
        id, guest_name, emcee_id,
        emcee:emcees(id, stage_name)
      `);

    if (error) {
      throw new Error(error.message || "Unable to fetch judges.");
    }

    return (data as any[]).map((row) => {
      const emceeObj = Array.isArray(row.emcee) ? row.emcee[0] : row.emcee;
      return {
        ...row,
        emcee: emceeObj || null,
        display_name: row.guest_name || emceeObj?.stage_name || "Unknown",
        is_emcee: !!row.emcee_id,
      };
    });
  };

  const { data: judges, error, isLoading, mutate } = useSWR<JudgeRow[]>(
    "judges-list",
    fetchJudges,
    { revalidateOnFocus: false },
  );

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        sortDropdownRef.current &&
        !sortDropdownRef.current.contains(event.target as Node)
      ) {
        setSortDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  if (error) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-red-500">Error loading judges: {error.message}</div>
      </div>
    );
  }

  const filteredJudges = (judges || []).filter((j) => {
    if (!filter) return true;
    const search = filter.toLowerCase();
    return j.display_name.toLowerCase().includes(search);
  });

  const sortedJudges = [...filteredJudges].sort((a, b) => {
    const aVal = a[sortBy];
    const bVal = b[sortBy];

    if (typeof aVal === "string" && typeof bVal === "string") {
      return sortAsc ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
    }
    
    if (typeof aVal === "boolean" && typeof bVal === "boolean") {
      return sortAsc ? (aVal === bVal ? 0 : aVal ? -1 : 1) : (aVal === bVal ? 0 : aVal ? 1 : -1);
    }

    return 0;
  });

  const totalPages = Math.ceil(sortedJudges.length / pageSize) || 1;
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const visibleJudges = sortedJudges.slice(startIndex, startIndex + pageSize);

  const toggleSort = (col: keyof JudgeRow) => {
    if (sortBy === col) {
      setSortAsc(!sortAsc);
    } else {
      setSortBy(col);
      setSortAsc(true);
    }
    setSortDropdownOpen(false);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-neutral-800 p-6">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tighter text-white">
            Judges Management
          </h1>
          <p className="mt-1 text-sm text-neutral-400">
            Create and edit judges for events.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={() => setAddSheetOpen(true)}
            className="rounded-none bg-white text-black hover:bg-neutral-200"
          >
            Add Judge
          </Button>
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-4 border-b border-neutral-800 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-4">
          <div className="w-full max-w-sm">
            <Input
              type="text"
              placeholder="Search judges..."
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-none border-neutral-800 bg-black text-white focus-visible:ring-1 focus-visible:ring-purple-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative" ref={sortDropdownRef}>
            <Button
              variant="outline"
              onClick={() => setSortDropdownOpen(!sortDropdownOpen)}
              className="flex w-[200px] items-center justify-between rounded-none border-neutral-800 bg-black text-neutral-300 hover:bg-neutral-900 hover:text-white"
            >
              <span className="flex items-center gap-2">
                <ArrowUpDown className="h-4 w-4" />
                {sortColumns.find((c) => c.value === sortBy)?.label}
              </span>
              {sortAsc ? (
                <ArrowUp className="h-4 w-4 text-neutral-500" />
              ) : (
                <ArrowDown className="h-4 w-4 text-neutral-500" />
              )}
            </Button>

            {sortDropdownOpen && (
              <div className="absolute right-0 top-full z-50 mt-1 w-48 border border-neutral-800 bg-black shadow-xl">
                <div className="px-3 py-2 text-xs font-semibold tracking-wider text-neutral-500">
                  SORT BY
                </div>
                {sortColumns.map((col) => (
                  <button
                    key={col.value}
                    onClick={() => toggleSort(col.value)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm text-neutral-300 hover:bg-neutral-900"
                  >
                    {col.label}
                    {sortBy === col.value &&
                      (sortAsc ? (
                        <ArrowUp className="h-4 w-4" />
                      ) : (
                        <ArrowDown className="h-4 w-4" />
                      ))}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="relative min-h-[400px] flex-1 overflow-x-auto bg-black">
        {isLoading ? (
          <LoadingState message="Loading judges..." />
        ) : visibleJudges.length === 0 ? (
          <div className="flex h-[400px] flex-col items-center justify-center text-neutral-500">
            <SquareUser className="mb-4 h-12 w-12 text-neutral-800" />
            <p className="text-lg font-semibold">No judges found</p>
            <p className="text-sm">Try adjusting your search or add a new judge.</p>
          </div>
        ) : (
          <table className="w-full text-left text-sm text-neutral-300">
            <thead className="sticky top-0 z-10 bg-black text-xs uppercase tracking-wider text-neutral-500">
              <tr>
                <th className="border-b border-neutral-800 px-6 py-4 font-semibold">
                  Name
                </th>
                <th className="border-b border-neutral-800 px-6 py-4 font-semibold">
                  Type
                </th>
                <th className="border-b border-neutral-800 px-6 py-4 text-right font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {visibleJudges.map((judge) => (
                <tr
                  key={judge.id}
                  className="group transition-colors hover:bg-neutral-900/50"
                >
                  <td className="px-6 py-4">
                    <div className="font-semibold text-white">
                      {judge.display_name}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${
                        judge.is_emcee
                          ? "border border-purple-500/20 bg-purple-500/10 text-purple-400"
                          : "border border-neutral-700 bg-neutral-800 text-neutral-400"
                      }`}
                    >
                      {judge.is_emcee ? "Emcee" : "Guest"}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditSheet(judge)}
                      className="rounded-none text-neutral-400 hover:bg-neutral-800 hover:text-white"
                    >
                      <Pencil className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <AdminTableFooter
        page={safePage}
        totalPages={totalPages}
        totalItems={filteredJudges.length}
        pageSize={pageSize}
        pageSizeOptions={pageSizeOptions}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        itemName="judges"
      />

      <Sheet open={addSheetOpen} onOpenChange={setAddSheetOpen}>
        <SheetContent className="flex w-full flex-col border-l border-neutral-800 bg-black p-0 sm:max-w-[600px]">
          <SheetHeader className="shrink-0 border-b border-neutral-800 p-6">
            <SheetTitle className="text-xl font-black uppercase tracking-tight text-white">
              Add New Judge
            </SheetTitle>
            <SheetDescription className="text-neutral-400">
              Create a new judge profile.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-hidden">
            <JudgeForm
              mode="add"
              action={async (fd) => {
                const res = await createJudgeAction(fd);
                if (res.ok) mutate();
                return res;
              }}
              onClose={() => setAddSheetOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={editSheetOpen} onOpenChange={setEditSheetOpen}>
        <SheetContent className="flex w-full flex-col border-l border-neutral-800 bg-black p-0 sm:max-w-[600px]">
          <SheetHeader className="shrink-0 border-b border-neutral-800 p-6">
            <SheetTitle className="text-xl font-black uppercase tracking-tight text-white">
              Edit Judge
            </SheetTitle>
            <SheetDescription className="text-neutral-400">
              Update details or delete this judge.
            </SheetDescription>
          </SheetHeader>
          
          <div className="flex h-12 shrink-0 items-center border-b border-neutral-800 bg-neutral-900/50 px-6">
            <div className="flex gap-6 text-sm font-semibold">
              <button className="border-b-2 border-purple-500 pb-3 pt-3 text-white">
                Details
              </button>
            </div>
          </div>
          
          <div className="min-h-0 flex-1 overflow-hidden">
             <JudgeForm
              mode="edit"
              initialValues={editJudge || {}}
              action={async (fd) => {
                const res = await updateJudgeAction(fd);
                if (res.ok) mutate();
                return res;
              }}
              onClose={() => setEditSheetOpen(false)}
            />
          </div>
          <div className="border-t border-neutral-800 bg-black p-6 shrink-0">
            <div className="mb-4 rounded-none border border-red-900/30 bg-red-950/10 p-4">
              <h4 className="mb-1 flex items-center gap-2 text-sm font-bold text-red-500">
                <AlertTriangle className="h-4 w-4" />
                Danger Zone
              </h4>
              <p className="mb-4 text-xs text-red-400/80">
                Deleting this judge is permanent. You cannot delete a judge if they have battle judgments.
              </p>
              <Button
                variant="destructive"
                onClick={() => setDeleteConfirmOpen(true)}
                className="w-full rounded-none font-bold uppercase tracking-wider"
              >
                Delete Judge
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent className="rounded-none border border-neutral-800 bg-black sm:max-w-[425px]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-500">
              Delete Judge
            </AlertDialogTitle>
            <AlertDialogDescription className="text-neutral-400">
              This action cannot be undone. To confirm, please type{" "}
              <strong className="text-white">
                {expectedDeleteName}
              </strong>{" "}
              below.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="my-4">
            <Input
              value={deleteConfirmName}
              onChange={(e) => setDeleteConfirmName(e.target.value)}
              placeholder="Type judge name here..."
              className="rounded-none border-neutral-800 bg-neutral-900 text-white"
            />
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={isDeleting}
              className="rounded-none border-neutral-800 bg-transparent text-white hover:bg-neutral-900 hover:text-white"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                deleteJudge();
              }}
              disabled={!canConfirmDelete || isDeleting}
              className="rounded-none bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
            >
              {isDeleting ? "Deleting..." : "Delete Judge"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
