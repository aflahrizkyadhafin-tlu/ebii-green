"use client";

import { Text, usePreferences } from "@/components/PreferencesProvider";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePetambakExperience } from "./PetambakExperience";
import { usePetambakMode } from "@/lib/petambakModeContext";

interface TablePaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}

export default function TablePagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
}: TablePaginationProps) {
  const { t } = usePreferences();
  const farmer = usePetambakExperience();
  const { mode } = usePetambakMode();
  const visibleCount = farmer && mode === "simple" ? 3 : 5;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const activePage = Math.min(Math.max(1, page), totalPages);
  const startItem = totalItems === 0 ? 0 : (activePage - 1) * pageSize + 1;
  const endItem = Math.min(activePage * pageSize, totalItems);
  let firstVisiblePage = Math.max(1, activePage - Math.floor(visibleCount / 2));
  const lastVisiblePage = Math.min(totalPages, firstVisiblePage + visibleCount - 1);
  firstVisiblePage = Math.max(1, lastVisiblePage - visibleCount + 1);

  return (
    <div data-pagination className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-3">
      <p className="text-[11px] text-gray-400">
        {startItem}<Text>-</Text>{endItem}<Text> dari </Text>{totalItems}<Text> data | Halaman </Text>{activePage}<Text> dari </Text>{totalPages}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={t("Halaman sebelumnya")}
          onClick={() => onPageChange(activePage - 1)}
          disabled={activePage === 1}
          className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {Array.from({ length: lastVisiblePage - firstVisiblePage + 1 }, (_, index) => firstVisiblePage + index).map((itemPage) => (
          <button
            key={itemPage}
            aria-current={itemPage === activePage ? "page" : undefined}
            type="button"
            onClick={() => onPageChange(itemPage)}
            className={`h-7 w-7 rounded-lg text-[11px] font-semibold transition-colors ${
              itemPage === activePage
                ? "bg-teal-600 text-white shadow-sm"
                : "text-gray-500 hover:bg-gray-100"
            }`}
          >
            {itemPage}
          </button>
        ))}
        <button
          type="button"
          aria-label={t("Halaman berikutnya")}
          onClick={() => onPageChange(activePage + 1)}
          disabled={activePage === totalPages}
          className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
