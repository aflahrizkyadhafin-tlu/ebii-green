"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  MapPin,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  User,
  Waves,
  X,
} from "lucide-react";
import TablePagination from "@/components/TablePagination";
import { MOCK_USERS } from "@/data/mockUsers";
import {
  addManagedPond,
  deleteManagedPond,
  togglePondMonitoring,
  updateManagedPond,
  useManagedPonds,
} from "@/lib/pondRegistry";
import type { ManagedPond } from "@/lib/pondRegistry";

type StatusFilter = "all" | "active" | "inactive";

interface PondForm {
  name: string;
  location: string;
  area: string;
  userId: string;
  monitoringEnabled: boolean;
}

const PETAMBAK_USERS = MOCK_USERS.filter((user) => user.role === "petambak");
const EMPTY_FORM: PondForm = {
  name: "",
  location: "",
  area: "",
  userId: PETAMBAK_USERS[0].id,
  monitoringEnabled: true,
};

export default function PondsPage() {
  const ponds = useManagedPonds();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [editingPond, setEditingPond] = useState<ManagedPond | null>(null);
  const [form, setForm] = useState<PondForm>(EMPTY_FORM);
  const [formOpen, setFormOpen] = useState(false);

  const filteredPonds = useMemo(() => ponds.filter((pond) => {
    const keyword = search.trim().toLowerCase();
    const matchesKeyword = !keyword
      || pond.name.toLowerCase().includes(keyword)
      || pond.location.toLowerCase().includes(keyword)
      || pond.owner.toLowerCase().includes(keyword);
    const matchesStatus = statusFilter === "all"
      || (statusFilter === "active" ? pond.monitoringEnabled : !pond.monitoringEnabled);
    return matchesKeyword && matchesStatus;
  }), [ponds, search, statusFilter]);

  const pageSize = 5;
  const activePage = Math.min(page, Math.max(1, Math.ceil(filteredPonds.length / pageSize)));
  const pagedPonds = filteredPonds.slice((activePage - 1) * pageSize, activePage * pageSize);
  const activeCount = ponds.filter((pond) => pond.monitoringEnabled).length;
  const totalArea = ponds.reduce((total, pond) => total + (Number.parseFloat(String(pond.area)) || 0), 0);

  function openCreateForm() {
    setEditingPond(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function openEditForm(pond: ManagedPond) {
    setEditingPond(pond);
    setForm({
      name: pond.name,
      location: pond.location,
      area: String(pond.area).replace(/\s*ha$/i, ""),
      userId: pond.userId,
      monitoringEnabled: pond.monitoringEnabled,
    });
    setFormOpen(true);
  }

  function closeForm() {
    setEditingPond(null);
    setFormOpen(false);
  }

  function savePond(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const assignedUser = PETAMBAK_USERS.find((user) => user.id === form.userId);
    const area = Number.parseFloat(form.area.replace(",", "."));
    if (!assignedUser || !Number.isFinite(area) || area <= 0) return;

    const pondData = {
      name: form.name.trim(),
      location: form.location.trim(),
      area: `${area} ha`,
      owner: assignedUser.name,
      userId: assignedUser.id,
      monitoringEnabled: form.monitoringEnabled,
    };
    if (editingPond) {
      updateManagedPond(editingPond.id, pondData);
    } else {
      addManagedPond(pondData);
    }
    closeForm();
    setPage(1);
  }

  function removePond(pond: ManagedPond) {
    const confirmed = window.confirm(`Hapus ${pond.name}? Tambak ini juga akan hilang dari seluruh menu monitoring.`);
    if (confirmed) {
      deleteManagedPond(pond.id);
      setPage(1);
    }
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl bg-linear-to-r from-teal-700 to-emerald-600 p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-100">Master Data Tambak</p>
            <h2 className="mt-2 text-xl font-bold">Kelola tambak dan cakupan monitoring</h2>
            <p className="mt-2 max-w-2xl text-sm text-teal-50">
              Tambak yang diaktifkan langsung tersedia di Dashboard, Monitoring Sensor, AI, serta Energi &amp; Karbon.
              Tambak nonaktif tetap tersimpan dan dapat diaktifkan kembali kapan saja.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-teal-700 shadow-sm transition-colors hover:bg-teal-50"
          >
            <Plus className="h-4 w-4" />
            Tambah Tambak
          </button>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Total Tambak", value: ponds.length, icon: <Waves className="h-5 w-5" />, color: "bg-teal-50 text-teal-600" },
          { label: "Aktif Monitoring", value: activeCount, icon: <Activity className="h-5 w-5" />, color: "bg-emerald-50 text-emerald-600" },
          { label: "Nonaktif", value: ponds.length - activeCount, icon: <Power className="h-5 w-5" />, color: "bg-amber-50 text-amber-600" },
          { label: "Total Area (Ha)", value: totalArea.toFixed(1), icon: <MapPin className="h-5 w-5" />, color: "bg-blue-50 text-blue-600" },
        ].map((card) => (
          <section key={card.label} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className={`mb-3 flex h-9 w-9 items-center justify-center rounded-lg ${card.color}`}>{card.icon}</div>
            <p className="text-2xl font-bold text-gray-800">{card.value}</p>
            <p className="mt-0.5 text-xs text-gray-500">{card.label}</p>
          </section>
        ))}
      </div>

      <section className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <label className="relative min-w-56 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, lokasi, atau petambak..."
              className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-4 text-sm outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
            />
          </label>
          <div className="flex gap-2">
            {([
              ["all", "Semua"],
              ["active", "Aktif"],
              ["inactive", "Nonaktif"],
            ] as const).map(([value, label]) => (
              <button
                type="button"
                key={value}
                onClick={() => {
                  setStatusFilter(value);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                  statusFilter === value ? "bg-teal-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-gray-50 px-5 py-4">
          <Waves className="h-4 w-4 text-teal-600" />
          <h3 className="text-sm font-semibold text-gray-700">Daftar Tambak ({filteredPonds.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left font-medium">Tambak</th>
                <th className="px-5 py-3 text-left font-medium">Lokasi &amp; Luas</th>
                <th className="px-5 py-3 text-left font-medium">Penanggung Jawab</th>
                <th className="px-5 py-3 text-left font-medium">Monitoring Dashboard</th>
                <th className="px-5 py-3 text-center font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {pagedPonds.map((pond) => (
                <tr key={pond.id} className="border-b border-gray-50 transition-colors hover:bg-gray-50">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-gray-800">{pond.name}</p>
                    <p className="mt-0.5 text-[11px] text-gray-400">ID: {pond.id}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="text-xs font-medium text-gray-700">{pond.location}</p>
                    <p className="mt-0.5 text-[11px] text-gray-400">{pond.area}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="inline-flex items-center gap-2 text-xs text-gray-600">
                      <User className="h-3.5 w-3.5 text-teal-500" />
                      {pond.owner}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => togglePondMonitoring(pond.id)}
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                        pond.monitoringEnabled
                          ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                          : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${pond.monitoringEnabled ? "bg-emerald-500" : "bg-gray-400"}`} />
                      {pond.monitoringEnabled ? "Aktif Monitoring" : "Nonaktif"}
                    </button>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(pond)}
                        aria-label={`Edit ${pond.name}`}
                        className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-teal-50 hover:text-teal-600"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePond(pond)}
                        aria-label={`Hapus ${pond.name}`}
                        className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredPonds.length === 0 && (
            <div className="py-12 text-center text-sm text-gray-400">Tidak ada tambak yang sesuai filter.</div>
          )}
        </div>
        <TablePagination page={activePage} pageSize={pageSize} totalItems={filteredPonds.length} onPageChange={setPage} />
      </section>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4">
          <form onSubmit={savePond} className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h3 className="font-bold text-gray-800">{editingPond ? "Edit Tambak" : "Tambah Tambak Baru"}</h3>
                <p className="mt-0.5 text-xs text-gray-400">Profil ini terhubung ke semua halaman operasional.</p>
              </div>
              <button type="button" onClick={closeForm} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <label className="sm:col-span-2 text-xs font-semibold text-gray-600">
                Nama Tambak
                <input
                  required
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Contoh: Tambak Sekuro D"
                  className="mt-1.5 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
                />
              </label>
              <label className="text-xs font-semibold text-gray-600">
                Lokasi
                <input
                  required
                  value={form.location}
                  onChange={(event) => setForm({ ...form, location: event.target.value })}
                  placeholder="Jepara, Jawa Tengah"
                  className="mt-1.5 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
                />
              </label>
              <label className="text-xs font-semibold text-gray-600">
                Luas (hektare)
                <input
                  required
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={form.area}
                  onChange={(event) => setForm({ ...form, area: event.target.value })}
                  placeholder="2.5"
                  className="mt-1.5 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
                />
              </label>
              <label className="sm:col-span-2 text-xs font-semibold text-gray-600">
                Penanggung Jawab / Petambak
                <select
                  value={form.userId}
                  onChange={(event) => setForm({ ...form, userId: event.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-200"
                >
                  {PETAMBAK_USERS.map((user) => (
                    <option key={user.id} value={user.id}>{user.name} ({user.status})</option>
                  ))}
                </select>
              </label>
              <label className="sm:col-span-2 flex items-center justify-between rounded-xl border border-teal-100 bg-teal-50 px-4 py-3">
                <span>
                  <span className="block text-sm font-semibold text-teal-800">Aktifkan untuk monitoring</span>
                  <span className="block text-xs text-teal-600">Tampilkan di dashboard, sensor, AI, dan laporan energi.</span>
                </span>
                <input
                  type="checkbox"
                  checked={form.monitoringEnabled}
                  onChange={(event) => setForm({ ...form, monitoringEnabled: event.target.checked })}
                  className="h-4 w-4 accent-teal-600"
                />
              </label>
            </div>
            <div className="flex justify-end gap-3 border-t border-gray-100 px-6 py-4">
              <button type="button" onClick={closeForm} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-500 hover:bg-gray-100">
                Batal
              </button>
              <button type="submit" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">
                {editingPond ? "Simpan Perubahan" : "Tambahkan Tambak"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
