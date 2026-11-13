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
    <div data-pagination className="dashboard-pagination">
      <p className="text-[11px] text-gray-400">
        {startItem}<Text>-</Text>{endItem}<Text> dari </Text>{totalItems}<Text> data | Halaman </Text>{activePage}<Text> dari </Text>{totalPages}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={t("Halaman sebelumnya")}
          onClick={() => onPageChange(activePage - 1)}
          disabled={activePage === 1}
          className="dashboard-button dashboard-button-small dashboard-button-icon"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {Array.from({ length: lastVisiblePage - firstVisiblePage + 1 }, (_, index) => firstVisiblePage + index).map((itemPage) => (
          <button
            key={itemPage}
            aria-current={itemPage === activePage ? "page" : undefined}
            type="button"
            onClick={() => onPageChange(itemPage)}
            className="dashboard-button dashboard-button-small dashboard-button-icon"
          >
            {itemPage}
          </button>
        ))}
        <button
          type="button"
          aria-label={t("Halaman berikutnya")}
          onClick={() => onPageChange(activePage + 1)}
          disabled={activePage === totalPages}
          className="dashboard-button dashboard-button-small dashboard-button-icon"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
