"use client";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Image from "next/image";
import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";

export default function EmceesManagementPage() {
        const [rowsDropdownOpen, setRowsDropdownOpen] = useState(false);
      const sortColumns = [
        { label: "Stage Name", value: "stage_name" },
        { label: "Real Name", value: "real_name" },
        { label: "Birthdate", value: "birthdate" },
        { label: "Debut Year", value: "debut_year" },
        { label: "Sex", value: "sex" },
        { label: "Status", value: "is_active" },
        { label: "Created At", value: "created_at" },
      ];
        // Helper for sort label
        function sortByLabel(val: string) {
          return sortColumns.find(opt => opt.value === val)?.label || val;
        }
        // Handler for sort change
        function handleSortChange(val: string) {
          setSortBy(val);
          setSortDropdownOpen(false);
          setPage(1);
        }
      const [sortBy, setSortBy] = useState<string>(sortColumns[0].value);
      const [sortAsc, setSortAsc] = useState<boolean>(true);
      const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
    const [filter, setFilter] = useState("");
  const [emcees, setEmcees] = useState<any[]>([]);
  const [error, setError] = useState<any>(null);
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  useEffect(() => {
    const fetchEmcees = async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("emcees")
        .select("id, image_url, stage_name, real_name, aliases, sex, birthdate, death_date, debut_year, bio_markdown, is_active")
        .order("created_at", { ascending: false });
      if (error) setError(error);
      else setEmcees(data || []);
    };
    fetchEmcees();
  }, []);

  // Live filter and sort logic
  let filteredEmcees = filter.trim() === ""
    ? emcees
    : emcees.filter((emcee) => {
        const q = filter.toLowerCase();
        return (
          (emcee.stage_name && emcee.stage_name.toLowerCase().includes(q)) ||
          (emcee.real_name && emcee.real_name.toLowerCase().includes(q)) ||
          (emcee.aliases && emcee.aliases.toLowerCase().includes(q))
        );
      });
  filteredEmcees = [...filteredEmcees].sort((a, b) => {
    const aVal = a[sortBy] ?? "";
    const bVal = b[sortBy] ?? "";
    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });
  const totalPages = filteredEmcees.length ? Math.ceil(filteredEmcees.length / pageSize) : 1;
  const paginatedEmcees = filteredEmcees.slice((page - 1) * pageSize, page * pageSize);

  const handlePageInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = parseInt(e.target.value, 10);
    if (isNaN(val) || val < 1) val = 1;
    if (val > totalPages) val = totalPages;
    setPage(val);
  };

  const handlePageSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setPageSize(Number(e.target.value));
    setPage(1);
  };

  if (error) {
    return (
      <div className="w-full">
        <h1 className="text-3xl font-bold mb-3">Emcees</h1>
        <p className="text-red-400">Error loading emcees: {error.message}</p>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col h-dvh">

      <div className="flex items-center justify-between p-4 gap-4 flex-wrap">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold">Emcees</h1>
          <p className="text-zinc-400 mt-1 text-sm">View and manage the official roster entries.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <button
              type="button"
              className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-2 py-1.5 flex items-center gap-2 min-w-[180px] hover:bg-zinc-800"
              onClick={() => setSortDropdownOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={sortDropdownOpen}
            >
              <span>{sortColumns.find(opt => opt.value === sortBy)?.label}</span>
              <span className={`ml-2 px-2 py-0.5 rounded text-xs border ${sortAsc ? 'bg-zinc-800 text-zinc-200 border-zinc-700' : 'bg-zinc-900 text-zinc-400 border-zinc-700'}`}>{sortAsc ? 'Asc' : 'Desc'}</span>
              <ChevronDown size={16} />
            </button>
            {sortDropdownOpen && (
              <div className="absolute left-0 mt-1 w-full bg-zinc-900 border border-zinc-700 rounded shadow-lg z-50">
                {sortColumns.map(opt => (
                  <button
                    key={opt.value}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 ${sortBy === opt.value ? 'bg-zinc-800 text-red-500 font-semibold' : 'text-zinc-200'}`}
                    onClick={() => { setSortBy(opt.value); setSortDropdownOpen(false); setPage(1); }}
                    type="button"
                  >
                    {opt.label}
                  </button>
                ))}
                <div className="border-t border-zinc-800 mt-1 flex items-center justify-between px-3 py-2">
                  <span className="text-xs text-zinc-400">Sort direction</span>
                  <button
                    className={`rounded border border-zinc-700 px-2 py-0.5 text-xs ml-2 ${sortAsc ? 'bg-zinc-800 text-zinc-200' : 'bg-zinc-900 text-zinc-400'}`}
                    onClick={() => { setSortAsc(a => !a); setPage(1); }}
                    aria-label="Toggle sort direction"
                    type="button"
                  >
                    {sortAsc ? 'Asc' : 'Desc'}
                  </button>
                </div>
              </div>
            )}
          </div>
          <input
            type="text"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter emcees..."
            className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px]"
            aria-label="Filter emcees"
          />
          <Link
            href="/admin/emcees/add"
            className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
          >
            Add New Emcee
          </Link>
        </div>
      </div>

      {!emcees || emcees.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 p-6 text-zinc-400">
          No emcees found yet. Add your first emcee to populate the roster.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1450px] text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[180px] w-[180px] border-r border-zinc-700 font-mono text-xs">
                    ID
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-[180px] z-50 bg-zinc-800 text-zinc-200 border-r border-zinc-700">
                    Stage Name
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">
                    Real Name
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">
                    Aliases
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">
                    Sex
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">
                    Birthdate
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">
                    Death Date
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">
                    Debut Year
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">
                    Bio
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">
                    Is Active
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {paginatedEmcees.map((emcee) => (
                  <tr key={emcee.id} className="group hover:bg-zinc-800/50">
                    <td className="px-3 py-2 text-xs font-mono whitespace-nowrap sticky left-0 z-30 bg-zinc-900 text-zinc-200 group-hover:bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-800">
                      {emcee.id}
                    </td>
                    <td className="px-3 py-2 font-semibold text-zinc-200 whitespace-nowrap sticky left-[180px] z-30 bg-zinc-900 group-hover:bg-zinc-800 border-r border-zinc-800">
                      <span className="inline-block align-middle mr-3">
                        <span
                          className="h-7 w-7 overflow-hidden bg-zinc-800 border border-zinc-700 relative"
                          style={{
                            display: "inline-block",
                            verticalAlign: "middle",
                          }}
                        >
                          {emcee.image_url ? (
                            <Image
                              src={emcee.image_url}
                              alt={emcee.stage_name}
                              fill
                              style={{ objectFit: "cover" }}
                            />
                          ) : null}
                        </span>
                      </span>
                      {emcee.stage_name}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap">{emcee.real_name}</td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap">{emcee.aliases}</td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap">{emcee.sex ? (emcee.sex.charAt(0).toUpperCase() + emcee.sex.slice(1)) : ""}</td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap">{emcee.birthdate ? new Date(emcee.birthdate).toLocaleDateString() : ""}</td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap">{emcee.death_date ? new Date(emcee.death_date).toLocaleDateString() : ""}</td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap">{emcee.debut_year}</td>
                    <td className="px-2 py-1 text-zinc-300 max-w-[200px] truncate">{emcee.bio_markdown}</td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap">{emcee.is_active ? "Active" : "Inactive"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Pagination footer always at the bottom of the container */}
          <div
            className="bg-zinc-900 border-x border-b border-zinc-800 w-full px-0 py-2"
            style={{
              // Not sticky, just at the bottom of flex column
              boxShadow: '0 -2px 8px 0 rgba(0,0,0,0.12)',
            }}
          >
            <div className="flex justify-between items-center px-4 max-w-full">
              <div className="flex items-center gap-2">
                <button
                  className="h-7 w-7 flex items-center justify-center rounded border border-zinc-700 bg-zinc-800 text-zinc-400 disabled:opacity-40"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  aria-label="Previous page"
                  type="button"
                >
                  <ChevronLeft size={18} />
                </button>
                <span className="text-xs text-zinc-400">Page</span>
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={page}
                  onChange={handlePageInput}
                  className="w-10 h-7 text-center rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-xs focus:outline-none focus:ring-1 focus:ring-red-600"
                  style={{ appearance: 'textfield' }}
                />
                <span className="text-xs text-zinc-400">of {totalPages}</span>
                <button
                  className="h-7 w-7 flex items-center justify-center rounded border border-zinc-700 bg-zinc-800 text-zinc-400 disabled:opacity-40"
                  disabled={page === totalPages}
                  onClick={() => setPage(page + 1)}
                  aria-label="Next page"
                  type="button"
                >
                  <ChevronRight size={18} />
                </button>
                <div className="relative ml-4">
                  <button
                    type="button"
                    className="px-2 h-7 rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-xs flex items-center gap-1 focus:outline-none"
                    onClick={() => setRowsDropdownOpen((o) => !o)}
                    aria-haspopup="listbox"
                    aria-expanded={rowsDropdownOpen}
                  >
                    {pageSize} rows <ChevronDown size={14} />
                  </button>
                  {rowsDropdownOpen && (
                    <div className="absolute left-0 bottom-8 mb-1 w-full bg-zinc-900 border border-zinc-700 rounded shadow-lg z-50">
                      {pageSizeOptions.map((size) => (
                        <button
                          key={size}
                          className={`w-full text-left px-3 py-2 text-xs hover:bg-zinc-800 ${pageSize === size ? 'bg-zinc-800 text-red-500 font-semibold' : 'text-zinc-200'}`}
                          onClick={() => { setPageSize(size); setPage(1); setRowsDropdownOpen(false); }}
                          type="button"
                        >
                          {size} rows
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <span className="text-xs text-zinc-400">
                {emcees.length} record{emcees.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
